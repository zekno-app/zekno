/**
 * The packs of checks L3, L4 and L4b as the runner builds them, and the
 * reading of what its deploys said (specs/016-build-from-source, T159;
 * FR-035, FR-061, SC-004; plan item 14 (A), as check L4b settled it on
 * 2026-11-28; data-model.md, the pack's "Time"). Pure;
 * `test/linux-checks/cache-and-identity.test.ts` signs and deploys them
 * through the runner in the stand-in. Each Dockerfile is `build-reuse.ts`'s,
 * with a command that keeps the app's container running once the runner
 * starts it.
 *
 *   cachePack(base, token)          // L3: one pack for every build
 *   sawIn(lines, token)             // the builds an L3 step saw in its cache mount
 *   identityFiles(base, token)      // L4
 *   timesFiles(base, token)         // L4b
 *   keptDigests(state, app, key)    // what the runner recorded of an image
 */
import { file, type PackFile } from "../../code-packs"
import type { PackFile as TarFile } from "../build-runs/pack-tar"
import {
  CACHE_TAG,
  cacheMountDockerfile,
  identityPack,
  sawOf,
  timesPacks,
} from "./build-reuse"

/** What keeps an app's container running: busybox's `sleep`, for a day. */
export const KEEP_RUNNING = 'CMD ["sleep", "86400"]'

/** `dockerfile` with the command that keeps its container running after it. */
export function withKeepRunning(dockerfile: string): string {
  return `${dockerfile.endsWith("\n") ? dockerfile : `${dockerfile}\n`}${KEEP_RUNNING}\n`
}

/** A pack of a check's files as the runner's deploys carry it, each Dockerfile kept running. */
function asPack(files: readonly TarFile[]): PackFile[] {
  return files.map((each) =>
    file(
      each.path,
      each.path === "Dockerfile" && typeof each.data === "string"
        ? withKeepRunning(each.data)
        : each.data
    )
  )
}

/** L3: the same pack for every build of either app; the build argument names each build. */
export function cachePack(base: string, token: string): PackFile[] {
  return asPack([
    { path: "Dockerfile", data: cacheMountDockerfile(base, token) },
  ])
}

/** L4: a base, a file of the run, a step that reads it. */
export function identityFiles(base: string, token: string): PackFile[] {
  return asPack(identityPack(base, token))
}

/** L4b: a base and a file of the run copied into the image; the runner gives it the build's start as its time. */
export function timesFiles(base: string, token: string): PackFile[] {
  return asPack(timesPacks(base, token)[0])
}

/** A build line's text after its `#<n> ` and the seconds a step's own line carries; undefined for a line of no vertex. */
export function stepText(line: string): string | undefined {
  const found = /^#\d+ (?:\d+\.\d+ )?(.*)$/.exec(line)
  return found ? found[1] : undefined
}

/**
 * The builds an L3 step saw in its cache mount (`a1`), from the line it
 * printed tagged `CACHE_TAG` among a deploy's build lines; undefined when
 * it printed none. The step's own name line also holds the tag, and is
 * never read.
 */
export function sawIn(
  lines: readonly string[],
  token: string
): string[] | undefined {
  for (const line of lines) {
    const text = stepText(line)
    if (text !== undefined && text.startsWith(CACHE_TAG))
      return sawOf(text, token)
  }
  return undefined
}

/** The digests the runner recorded for `app`'s image `key` in its state (CO13), or undefined. */
export function keptDigests(
  state: Record<string, unknown>,
  app: string,
  key: string
): { manifest: string; config: string } | undefined {
  const builds = state.builds as Record<string, Record<string, unknown>>
  const images = (builds?.[app]?.images ?? []) as {
    key: string
    manifest: string
    config: string
  }[]
  const image = images.find((each) => each.key === key)
  return image === undefined
    ? undefined
    : { manifest: image.manifest, config: image.config }
}

/** A file's time as `stat -c %Y` printed it, in whole seconds. */
export function secondsIn(stdout: string): number | undefined {
  const text = stdout.trim()
  return /^\d+$/.test(text) ? Number(text) : undefined
}
