/**
 * What the scenarios of kept images and of a restart during a build share
 * (specs/016-build-from-source, T098, T099; contracts/runner.md RB11, RB12,
 * RB14, RB15, "Tests" fifth to seventh bullets): a deploy of `web` with
 * Dockerfile builds of a version of the project's code, its pieces staged
 * as `pack` stages them, or not, as for a rollback; the runner program run
 * with the stand-in for Docker's proc folder and a folder for work folders
 * of its own; and what a test reads back of the state, of `kept/`, of the
 * images Docker holds and of its build clients.
 */
import { builtImageName } from "@workspace/core"
import { existsSync, readdirSync } from "node:fs"
import { dirname, join } from "node:path"

import { APP, serverKey, stage, stateOf, type Ready } from "./build-checks"
import {
  dockerfileBuild,
  file,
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
import { changeModel, strayTags, type Model } from "./docker/model"
import { isAlive, session } from "./helpers"

/** The project's code as its `n`th version: one file says which, so each version has its own pack and key. */
export const code = (n: number): PackFile[] => [
  ...project(),
  file("src/version.ts", `export const version = ${n}\n`),
]

/** What `deployOf` is told; each part has a default. */
export type Change = {
  /** The app's number the deploy is made against: 1 when not said. */
  readonly previous?: number
  /** The code: its first version when not said. */
  readonly files?: readonly PackFile[]
  /** One Dockerfile build of the code for each, all from the same pieces: one plain build when not said. */
  readonly builds?: readonly Partial<BuildRecipeInput>[]
  /** Whether the pieces are staged, as `pack` stages them: false for a rollback, whose pieces zekno never sends. */
  readonly staged?: boolean
}

/**
 * A deploy of `web` signed by the admin against the newer team list, with a
 * Dockerfile build of the code for each change, sealed for this server.
 * Gives the request to send, the pieces' fingerprints sorted, and the
 * builds' keys in the deploy's order, which is key order (CO1).
 */
export async function deployOf(w: Ready, change: Change = {}) {
  const previous = change.previous ?? 1
  const pack = packOf(change.files ?? code(1))
  const pieces = sealAll(pack.tar, serverKey(w))
  const signed = { hash: pack.hash, size: pack.tar.length }
  const { envelope, records } = await buildDeployV2({
    trust: w.newer.trust,
    serverId: w.serverId,
    signer: w.signer,
    previous,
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
    fingerprints: pieces.map((piece) => piece.fingerprint).sort(),
    keys,
  }
}

/**
 * What the runner program is given besides its folder and Docker: the
 * stand-in's proc folder for `/proc` (RB15) and a folder for work folders
 * of its own, never the real ones.
 */
export const envOf = (w: Ready): Record<string, string> => ({
  ZEKNO_RUNNER_UNPACKED: w.unpacked,
  ZEKNO_RUNNER_PROC: w.docker.procRoot,
})

/** Sends one `deploy` on a session of its own, through the stand-in itself unless another path is given. */
export const sendDeploy = (w: Ready, input: unknown, docker = w.docker.path) =>
  deployV2({ home: w.home, docker: { path: docker } }, input, {
    env: envOf(w),
  })

/** One request on a session of its own, and its result. */
export async function askRunner(
  w: Ready,
  command: string,
  input?: unknown
): Promise<Record<string, unknown>> {
  const s = session(w.home, w.docker.path, envOf(w))
  const { result } = await s.request(
    input === undefined ? { command } : { command, input }
  )
  await s.close()
  return result
}

/** An image the state records. */
export type Recorded = { key: string; manifest: string; config: string }

/** `web`'s entry in the state's `builds` (CO13). */
export type WebEntry = {
  running: number | null
  images: Recorded[]
  deploys: { sequence: number; keys: string[] }[]
  drop: Recorded[]
  fresh: { base: string; sequence: number }[]
  last: {
    sequence: number
    outcome: string
    reason: string | null
    at: string
  } | null
}

/** `web`'s entry in the state as it is on disk; undefined before anything of its builds was written. */
export const webOf = (home: string): WebEntry | undefined =>
  (stateOf(home).builds as Record<string, WebEntry>)[APP]

/** The keys of `images` or `drop`, sorted. */
export const keysOf = (images: readonly { key: string }[]) =>
  images.map((image) => image.key).sort()

/** The keys `kept/web/` holds a build record for, sorted. */
export function keptKeys(home: string): string[] {
  const folder = join(home, "kept", APP)
  if (!existsSync(folder)) return []
  return readdirSync(folder)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -".json".length))
    .sort()
}

/** The tag of `web`'s image built for `key`. */
export const tagOf = (key: string) => builtImageName(APP, key)

/** The `zekno.invalid/` tags Docker holds, sorted. */
export const builtTags = (w: Ready) =>
  w.docker
    .model()
    .images.map((image) => image.tag)
    .filter((tag) => tag.startsWith("zekno.invalid/"))
    .sort()

/** The image Docker holds under `key`'s tag, as the state would record it; undefined when there is none. */
export function imageOf(w: Ready, key: string): Recorded | undefined {
  const image = w.docker.model().images.find((each) => each.tag === tagOf(key))
  return image && { key, manifest: image.manifest, config: image.config }
}

/** Every `zekno.invalid/` tag the state names neither in `images` nor in `drop` (SC-012). */
export const strays = (w: Ready) =>
  strayTags(w.docker.model(), stateOf(w.home) as never)

/** Changes the stand-in's model by hand, under its lock; its folder holds its proc folder. */
export const changeDocker = <T>(w: Ready, change: (model: Model) => T): T =>
  changeModel(dirname(w.docker.procRoot), change)

/** The arguments of each Docker call made since the `from`th, in order. */
export const callsSince = (w: Ready, from: number) =>
  w.docker
    .calls()
    .slice(from)
    .map((call) => call.args)

/** Stops every build client of a test's stand-in that still runs, whatever the test left. */
export function stopClients(w: Ready): void {
  for (const build of w.docker.model().builds)
    if (isAlive(build.pid)) process.kill(build.pid, "SIGKILL")
}

/** Whether the stand-in was asked to build since the `from`th build; a model read while a call writes it reads as not yet. */
export function builtSince(w: Ready, from: number): boolean {
  try {
    return w.docker.model().builds.length > from
  } catch {
    return false
  }
}
