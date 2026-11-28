/**
 * What the scenarios of a deploy that builds share (specs/016-build-from-
 * source, T095; contracts/runner.md, "Tests" second bullet; quickstart.md
 * US1, US3, US5): a deploy of `web` with Dockerfile builds of a project's
 * code, its pieces staged as `pack` stages them; the runner program's answer
 * through a session; a wrapper around the stand-in for Docker that lists the
 * files a build writes (`packs/`, `building/`, `buildx/`, `kept/` and the
 * work folders) and copies `state.json` as each call finds them, and lists
 * them again once a build's client has ended; and the files under a folder
 * that hold a text, for what must never be written there.
 */
import {
  chmodSync,
  existsSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { join, relative } from "node:path"

import { serverKey, stage, stateFile, type Ready } from "./build-checks"
import {
  dockerfileBuild,
  packOf,
  project,
  sealAll,
  type PackFile,
} from "./code-packs"
import {
  buildDeployV2,
  deployV2,
  payloadOf,
  type BuildRecipeInput,
} from "./deploy-v2"
import { tempDir } from "./helpers"

/** What `deployWith` is told; each part has a default. */
export type DeployChange = {
  /** The app's number the deploy is made against: 1 when not said. */
  readonly previous?: number
  /** The code: `project()` when not said. */
  readonly files?: readonly PackFile[]
  /** One Dockerfile build of the code for each change, in order: one plain build when not said. */
  readonly builds?: readonly Partial<BuildRecipeInput>[]
  /** The secrets set with the deploy: GREETING as every deploy sets it, when not said. */
  readonly values?: Record<string, string>
  /** Whether the pieces are staged for the deploy, as `pack` would: true when not said. */
  readonly staged?: boolean
}

/**
 * A deploy of `web` signed by the admin against the newer team list, with
 * a Dockerfile build of the code for each change, all from the same pieces,
 * sealed for this server. Gives the request to send, the envelope, the
 * pieces and the builds' keys in the order given.
 */
export async function deployWith(w: Ready, change: DeployChange = {}) {
  const previous = change.previous ?? 1
  const pack = packOf(change.files ?? project())
  const pieces = sealAll(pack.tar, serverKey(w))
  const signed = { hash: pack.hash, size: pack.tar.length }
  const { envelope, records } = await buildDeployV2({
    trust: w.newer.trust,
    serverId: w.serverId,
    signer: w.signer,
    previous,
    values: change.values,
    builds: (change.builds ?? [{}]).map((each) =>
      dockerfileBuild(signed, pieces, each)
    ),
  })
  const keys = (payloadOf(envelope).builds as { key: string }[]).map(
    (build) => build.key
  )
  if (change.staged !== false) stage(w, envelope, previous, pieces)
  return {
    input: { rosters: w.newer.rosters, envelope, records },
    envelope,
    pieces,
    keys,
    previous,
  }
}

/** Sends one `deploy` to the runner program through `docker`, with the folder for work folders set. */
export const sendThrough = (w: Ready, docker: string, input: unknown) =>
  deployV2({ home: w.home, docker: { path: docker } }, input, {
    env: { ZEKNO_RUNNER_UNPACKED: w.unpacked },
  })

/** One Docker call as the recording wrapper saw it. */
export type Seen = {
  readonly args: string
  /** The files of the places a build writes to, named from `<home>/` and `<unpacked>/`, sorted. */
  readonly files: readonly string[]
  /** `state.json` as the call found it. */
  readonly state: Record<string, unknown>
}

/**
 * The stand-in for Docker of `w`, behind a script that first notes each
 * call's arguments, the files of `packs/`, `building/`, `buildx/`, `kept/`
 * and the work folders' parent as the call finds them, and the runner's
 * `state.json`. A build's client (`buildx build --builder …`) is run as a
 * child rather than in place of the script, so the files can be listed
 * again once it has ended; a client run so cannot be stopped as asked, so
 * this wrapper is for builds that end by themselves.
 */
export function recording(w: Ready) {
  const dir = tempDir("record")
  const path = join(dir, "docker")
  const places = ["packs", "building", "buildx", "kept"]
    .map((name) => `"${join(w.home, name)}"`)
    .concat(`"${w.unpacked}"`)
    .join(" ")
  writeFileSync(
    path,
    `#!/bin/sh
d="${dir}"
files() { find ${places} -type f 2>/dev/null | LC_ALL=C sort | tr '\\n' '|'; echo; }
printf '%s\\n' "$*" >> "$d/args"
files >> "$d/files"
{ cat "${stateFile(w.home)}"; echo; } >> "$d/states"
if [ "$1 $2 $3" = "buildx build --builder" ]; then
  "${w.docker.path}" "$@"
  s=$?
  files >> "$d/after-build"
  exit $s
fi
exec "${w.docker.path}" "$@"
`
  )
  chmodSync(path, 0o755)
  const lines = (name: string) =>
    existsSync(join(dir, name))
      ? readFileSync(join(dir, name), "utf8").split("\n").slice(0, -1)
      : []
  const named = (line: string) =>
    line
      .split("|")
      .filter(Boolean)
      .map((each) =>
        each.startsWith(`${w.unpacked}/`)
          ? `<unpacked>/${each.slice(w.unpacked.length + 1)}`
          : `<home>/${relative(w.home, each)}`
      )
  return {
    path,
    /** Each call, with the files and the state it found. */
    seen: (): Seen[] => {
      const files = lines("files")
      const states = lines("states")
      return lines("args").map((args, index) => ({
        args,
        files: named(files[index]!),
        state: JSON.parse(states[index]!) as Record<string, unknown>,
      }))
    },
    /** The files as each build's client left them, once it ended. */
    afterBuilds: (): string[][] => lines("after-build").map(named),
  }
}

/** Every regular file under `dir`, as paths from it; none when it is not there. */
function filesIn(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)))
    .sort()
}

/** The files under `dir` whose bytes hold `text`, as paths from it. */
export function holding(dir: string, text: string): string[] {
  const wanted = Buffer.from(text)
  return filesIn(dir).filter((name) =>
    readFileSync(join(dir, name)).includes(wanted)
  )
}

/** The text of each `build_line` event, in order. */
export const linesOf = (events: readonly Record<string, unknown>[]) =>
  events
    .filter((event) => event.event === "build_line")
    .map((event) => String(event.line))

/** The `build` events, each build's state, in order. */
export const statesOf = (events: readonly Record<string, unknown>[]) =>
  events.filter((event) => event.event === "build")
