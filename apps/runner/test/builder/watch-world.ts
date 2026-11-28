/**
 * A runner's folder during a build, for the tests of the watches and the
 * stop (specs/016-build-from-source, T083; contracts/runner.md RB10): a team
 * with two admins and a server, a deploy of `web` signed by the first and
 * verified by core, the state K17 wrote with `building` set, and build
 * clients of the stand-in for Docker started as the runner starts one, each
 * handed to the watch through the small interface `watch.ts` names. Docker
 * is never reached.
 */
import {
  createSigner,
  createTeam,
  generateMemberKeyPair,
  generateServerKeyPair,
  LIMITS,
  newRunnerState,
  proposeRoster,
  readRunnerState,
  verifyDeployV2,
  withBuilding,
  type Signer,
  type StoredRunnerState,
  type TeamTrust,
  type VerifiedDeployV2,
} from "@workspace/core"

import { buildxOnce } from "../../src/builder/facts"
import { newRef, refsNow } from "../../src/builder/history"
import type { RunningClient, TeamWatch } from "../../src/builder/watch"
import type { StatFs } from "../../src/disk/free"
import { readState, writeState } from "../../src/home/home"
import {
  buildWorld,
  clients,
  KEY,
  procEntry,
  startBuild,
  TOKEN,
  type BuildWorld,
} from "../support/docker/build-client"
import type { ScriptedBuild } from "../support/docker/model"
import { buildDeployV2 } from "../support/deploy-v2"
import { waitFor } from "../support/helpers"

export { KEY, TOKEN }

/** The team, its server, and the deploy K17 verified, made once per file. */
export type Team = {
  readonly ada: Signer
  readonly bea: Signer
  readonly trust: TeamTrust
  readonly serverId: string
  readonly verified: VerifiedDeployV2
}

/** Ada and Bea, both admins; the server `prod-1`; a deploy of `web` Ada signed, verified on the server's state. */
export async function makeTeam(): Promise<Team> {
  const ada = createSigner(generateMemberKeyPair().secretKey)
  const bea = createSigner(generateMemberKeyPair().secretKey)
  const founded = await createTeam({ founderName: "Ada", signer: ada })
  const keys = generateServerKeyPair()
  const { trust } = await proposeRoster({
    trust: founded.trust,
    members: [
      ...founded.trust.members,
      { name: "Bea", publicKey: bea.publicKey, role: "admin" },
    ],
    servers: [{ name: "prod-1", publicKey: keys.publicKey }],
    signer: ada,
  })
  const { envelope } = await buildDeployV2({
    trust,
    serverId: keys.serverId,
    signer: ada,
    previous: 0,
    values: {},
  })
  const result = verifyDeployV2({
    envelope,
    records: [],
    held: () => undefined,
    state: newRunnerState({ serverId: keys.serverId, team: trust }),
    now: new Date(),
    via: "session",
  })
  if (!result.ok) throw new Error(`refused: ${result.error.code}`)
  return { ada, bea, trust, serverId: keys.serverId, verified: result.value }
}

/** What the team list watch compares against: the lists K17 checked, and the deploy. */
export const teamWatch = (team: Team): TeamWatch => ({
  checked: team.trust,
  verified: team.verified,
})

/** The team lists with Ada removed by Bea: the deploy's signer is gone. */
export const withoutSigner = async (team: Team): Promise<TeamTrust> =>
  (
    await proposeRoster({
      trust: team.trust,
      members: team.trust.members.filter(
        (member) => member.publicKey !== team.ada.publicKey
      ),
      signer: team.bea,
    })
  ).trust

/** The team lists with a deployer added by Ada: changed, the signer still there. */
export const withNewMember = async (team: Team): Promise<TeamTrust> =>
  (
    await proposeRoster({
      trust: team.trust,
      members: [
        ...team.trust.members,
        {
          name: "Cy",
          publicKey: createSigner(generateMemberKeyPair().secretKey).publicKey,
          role: "deployer",
        },
      ],
      signer: team.ada,
    })
  ).trust

/** A runner's folder whose state is the one K17 wrote for `team`'s deploy, building `KEY` under the run `TOKEN`; Docker is a fresh stand-in. */
export function place(team: Team, script: ScriptedBuild = {}): BuildWorld {
  const w = buildWorld(script)
  process.env.ZEKNO_DOCKER = w.docker.path
  writeState(
    w.home,
    withBuilding(team.verified.nextState, {
      app: "web",
      sequence: team.verified.deploy.sequence,
      keys: [KEY],
      since: new Date().toISOString(),
      limit: 60,
      phase: "building",
      run: TOKEN,
      stopped: null,
    })
  )
  return w
}

/** The state on disk. */
export const stateOf = (w: BuildWorld): StoredRunnerState =>
  readRunnerState(readState(w.home))

/** Writes the state with other team lists, atomically, as a `sync` would. */
export function changeTeam(w: BuildWorld, team: TeamTrust): void {
  writeState(w.home, { ...stateOf(w), team })
}

/**
 * Starts a stand-in build client as the runner does, and gives it as the
 * watch takes it, once its proc entry shows that its stop is handled as
 * scripted, or once it has ended: a build that ends by itself removes its
 * entry, which a loaded machine may never see. Both its outputs are
 * drained.
 */
export async function startClient(w: BuildWorld) {
  // K14b read Docker's facts, buildx's version among them, before any client starts (facts.ts).
  await buildxOnce(w.home)
  const before = refsNow(w.home)
  const child = startBuild(w)
  void new Response(child.stdout).text()
  void new Response(child.stderr).text()
  await waitFor(
    () =>
      child.exitCode !== null ||
      Bun.file(procEntry(w.docker, child.pid)).size > 0,
    "the client's proc entry",
    30_000
  )
  const client: RunningClient = {
    exited: child.exited,
    kill: (signal) => child.kill(signal),
    ref: newRef(w.home, before, child.exited),
  }
  return { child, client }
}

/** Stops every client a test left. */
export function stopClients(): void {
  for (const child of clients.splice(0))
    if (child.exitCode === null) child.kill("SIGKILL")
}

/** A disk with `free()` bytes free at every place, in blocks of 4 KiB, counting its readings. */
export function disk(free: () => number): StatFs & { readings: () => number } {
  let readings = 0
  const statfs = () => {
    readings += 1
    return { bavail: Math.floor(free() / 4096), bsize: 4096 }
  }
  return Object.assign(statfs, { readings: () => readings })
}

/** Ten GiB above the floor everywhere. */
export const plenty = () => disk(() => LIMITS.diskFloorBytes + 10 * 2 ** 30)

/**
 * A client that is not a process, for the parts of the stop no stand-in
 * build needs: it ends when `end` is called or on the signal named, records
 * each signal with its time, and gives `ref` once it has ended.
 */
export function fakeClient(
  options: {
    endsOn?: "SIGTERM" | "SIGKILL" | "never"
    code?: number
    ref?: ReturnType<typeof refsNow>[number]
  } = {}
) {
  const signals: { signal: string; at: number }[] = []
  let end!: (code: number) => void
  const exited = new Promise<number>((resolve) => {
    end = resolve
  })
  const client: RunningClient = {
    exited,
    kill(signal) {
      signals.push({ signal, at: Date.now() })
      const endsOn = options.endsOn ?? "SIGTERM"
      if (endsOn === "never") return
      if (signal === endsOn || signal === "SIGKILL")
        end(signal === "SIGKILL" ? 137 : (options.code ?? 130))
    },
    ref: exited.then(() => options.ref),
  }
  return { client, signals, end }
}
