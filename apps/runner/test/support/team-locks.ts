/**
 * What the scenarios of the team lists and the locks during a build share
 * (specs/016-build-from-source, T096, T097; contracts/runner.md RB1, RB3,
 * RB10), against the real runner program and the stand-in for Docker:
 *
 * - `heldDocker`, a wrapper around the stand-in that holds the first call
 *   whose words start as the test says, until the test lets it go, and
 *   notes whether `<home>/state.lock` was there when it started holding;
 * - `teamWorld`, a runner whose app `web` runs (deploy 1, a container and
 *   a route) for a team of an admin and two deployers, Bea and Cy;
 * - `deployThatBuilds`, the next deploy of `web` with one Dockerfile build,
 *   signed by one member, its secret set by another, its pieces staged;
 * - `withoutMember`, the next team list with one member taken out;
 * - `cleanUp`, so that no process a test started outlives it.
 */
import {
  createSecret,
  createSigner,
  generateMemberKeyPair,
  proposeRoster,
  type Envelope,
  type Route,
  type SecretRecord,
  type ServerPublicKey,
  type Signer,
  type TeamTrust,
} from "@workspace/core"
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { stagedDeployOf } from "../../src/pack/open"
import { stagePiece } from "../../src/pack/stage"
import { dockerfileBuild, packOf, project, sealAll } from "./code-packs"
import { buildDeployV2, deployV2, payloadOf } from "./deploy-v2"
import { isAlive, session, tempDir, waitFor, world } from "./helpers"
import type { FakeDocker } from "./docker/fake"
import { route } from "./routes"

export const APP = "web"
/** The running app's one route. */
export const ROUTE = route("web.example.com")

/** What the wrapper found when it started holding a call. */
export type HeldCall = { args: string; stateLock: boolean }

/** The processes and holds of the test that runs now, for `cleanUp`. */
const started: {
  sessions: ReturnType<typeof session>[]
  dockers: FakeDocker[]
  holds: string[]
} = { sessions: [], dockers: [], holds: [] }

/**
 * A wrapper around the stand-in for Docker at `standIn`. `hold(prefix)`
 * makes the first call whose words start with `prefix` wait before it
 * reaches the stand-in, until `go()`; `held()` gives that call once it
 * waits, with whether `<home>/state.lock` was there then (`<home>` found
 * as the stand-in finds it). A call waits 150 seconds at most, so a test
 * that failed leaves no shell behind. Its path is what the runner is given.
 */
export function heldDocker(standIn: string) {
  const dir = tempDir("held")
  started.holds.push(dir)
  const path = join(dir, "docker")
  writeFileSync(
    path,
    `#!/bin/sh
d="${dir}"
case "$BUILDX_CONFIG" in */buildx) h="\${BUILDX_CONFIG%/buildx}" ;; *) h="$(pwd -P)" ;; esac
if [ -f "$d/hold" ]; then
  p="$(cat "$d/hold" 2>/dev/null)"
  if [ -n "$p" ]; then
    case "$*" in
      "$p"*)
        if mv "$d/hold" "$d/taken.$$" 2>/dev/null; then
          if [ -e "$h/state.lock" ]; then l=yes; else l=no; fi
          printf '%s\\n%s\\n' "$l" "$*" > "$d/held.$$"
          mv "$d/held.$$" "$d/held"
          i=0
          while [ ! -f "$d/go" ] && [ "$i" -lt 3000 ]; do sleep 0.05; i=$((i + 1)); done
          rm -f "$d/held" "$d/taken.$$"
          rm -f "$d/go"
        fi ;;
    esac
  fi
fi
exec "${standIn}" "$@"
`
  )
  chmodSync(path, 0o755)
  const at = (name: string) => join(dir, name)
  return {
    path,
    /** Holds the next call whose words start with `prefix`. Set while another call is held, it waits for the next. */
    hold: (prefix: string) => writeFileSync(at("hold"), prefix),
    /** The call held now, or undefined. */
    held(): HeldCall | undefined {
      if (!existsSync(at("held"))) return undefined
      try {
        const [lock, ...args] = readFileSync(at("held"), "utf8")
          .replace(/\n$/, "")
          .split("\n")
        return { args: args.join("\n"), stateLock: lock === "yes" }
      } catch {
        return undefined
      }
    },
    /** Lets the held call go on, and waits until it has. */
    async go(): Promise<void> {
      writeFileSync(at("go"), "")
      await waitFor(() => !existsSync(at("go")), "the held call to go on")
    },
  }
}
export type HeldDocker = ReturnType<typeof heldDocker>

/** Waits until `docker` holds a call, and gives it. */
export async function heldNow(docker: HeldDocker): Promise<HeldCall> {
  await waitFor(() => docker.held() !== undefined, "a held call", 30_000)
  return docker.held()!
}

/** A team list and the chain a request carries to reach it. */
export type Team = { trust: TeamTrust; rosters: Envelope[] }

/** The next team list after `team`, signed by the admin, with `change` applied to its members. */
export async function nextTeam(
  team: Team,
  admin: Signer,
  change: (members: TeamTrust["members"]) => TeamTrust["members"] = (members) =>
    members
): Promise<Team> {
  const next = await proposeRoster({
    trust: team.trust,
    members: change(team.trust.members),
    signer: admin,
  })
  return { trust: next.trust, rosters: [...team.rosters, next.envelope] }
}

/** The next team list after `team` without the member named `name`. */
export const withoutMember = (team: Team, admin: Signer, name: string) =>
  nextTeam(team, admin, (members) =>
    members.filter((member) => member.name !== name)
  )

/**
 * A runner whose app `web` runs: deploy 1, without a build, with a route
 * and a container, for a team of Ada (the admin who set the server up),
 * Bea and Cy (deployers). Docker keeps its data in a folder that exists,
 * and work folders go to a temporary folder of their own.
 */
export async function teamWorld() {
  const w = await world()
  started.dockers.push(w.docker)
  const bea = createSigner(generateMemberKeyPair().secretKey)
  const cy = createSigner(generateMemberKeyPair().secretKey)
  const team = await nextTeam(
    { trust: w.trust, rosters: w.rosters },
    w.signer,
    (members) => [
      ...members,
      { name: "Bea", publicKey: bea.publicKey, role: "deployer" },
      { name: "Cy", publicKey: cy.publicKey, role: "deployer" },
    ]
  )
  w.docker.app(APP, { web: 1 })
  const first = await buildDeployV2({
    trust: team.trust,
    serverId: w.serverId,
    signer: w.signer,
    previous: 0,
    routes: [ROUTE],
  })
  const { result } = await deployV2(w, { rosters: team.rosters, ...first })
  if (result.outcome !== "started")
    throw new Error(`deploy 1 of web failed: ${JSON.stringify(result)}`)
  w.docker.script({ docker: { dockerRootDir: tempDir("docker-root") } })
  return { ...w, team, bea, cy, unpacked: tempDir("unpacked") }
}
export type TeamWorld = Awaited<ReturnType<typeof teamWorld>>

/**
 * The deploy of `web` made against `previous` (1 when not said) under
 * `team`, with one Dockerfile build of a small project sealed for this
 * server and `routes` (the running app's route when not said); signed by
 * `signer`, its secret GREETING set by `setter`, or the record `secret`
 * listed again, so the same build has the same key. Its pieces are staged
 * as `pack` stages them. Gives the request, the build's key and the record.
 */
export async function deployThatBuilds(
  w: Pick<TeamWorld, "home" | "serverId" | "setup">,
  team: Team,
  options: {
    signer: Signer
    setter: Signer
    previous?: number
    routes?: Route[]
    secret?: SecretRecord
  }
) {
  const previous = options.previous ?? 1
  const pack = packOf(project())
  const pieces = sealAll(
    pack.tar,
    w.setup.json!.serverPublicKey as ServerPublicKey
  )
  const secret =
    options.secret ??
    (await createSecret({
      trust: team.trust,
      serverId: w.serverId,
      app: APP,
      name: "GREETING",
      value: "hello from the build",
      version: previous + 1,
      signer: options.setter,
    }))
  const { envelope } = await buildDeployV2({
    trust: team.trust,
    serverId: w.serverId,
    signer: options.signer,
    previous,
    values: {},
    statements: [secret.envelope],
    routes: options.routes ?? [ROUTE],
    builds: [
      dockerfileBuild({ hash: pack.hash, size: pack.tar.length }, pieces),
    ],
  })
  const key = (payloadOf(envelope).builds as { key: string }[])[0]!.key
  const deploy = stagedDeployOf(envelope, previous)
  for (const piece of pieces)
    stagePiece(w.home, APP, deploy, piece.fingerprint, piece.sealed)
  return {
    // A record listed again is held by the runner, and not sent again.
    input: {
      rosters: team.rosters,
      envelope,
      records: options.secret === undefined ? [secret] : [],
    },
    envelope,
    pieces,
    key,
    secret,
  }
}

/** Sends `input` as a `deploy` on a session of its own through `docker`, work folders in `unpacked`, and gives the session. */
export function startDeploy(
  w: { home: string; unpacked: string },
  docker: string,
  input: unknown
) {
  const s = session(w.home, docker, { ZEKNO_RUNNER_UNPACKED: w.unpacked })
  started.sessions.push(s)
  s.send({ command: "deploy", input })
  return s
}

/** Tracks the stand-in of a world this file did not make, so `cleanUp` stops its builds. */
export const tracked = (docker: FakeDocker) => started.dockers.push(docker)

/** True once the stand-in's build has its whole input and runs; a model read while a call writes it reads as not yet. */
export function buildUnderWay(docker: FakeDocker): boolean {
  try {
    const [run] = docker.model().builds
    return run !== undefined && run.entries.length > 0 && !run.ended
  } catch {
    return false
  }
}

/**
 * Leaves nothing of the test that ran: every held call let go, every
 * session's runner stopped, every stand-in build still alive killed.
 */
export function cleanUp(): void {
  for (const dir of started.holds.splice(0))
    try {
      writeFileSync(join(dir, "go"), "")
    } catch {
      // Its folder is gone.
    }
  for (const s of started.sessions.splice(0))
    if (s.child.exitCode === null) s.child.kill("SIGKILL")
  for (const docker of started.dockers.splice(0)) {
    let pids: number[] = []
    try {
      pids = docker.model().builds.map((run) => run.pid)
    } catch {
      // No model.
    }
    for (const pid of pids)
      if (isAlive(pid))
        try {
          process.kill(pid, "SIGKILL")
        } catch {
          // Gone in between.
        }
  }
}
