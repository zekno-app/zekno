/**
 * Docker's image store (specs/016-build-from-source, step 2; contracts/
 * runner.md RB5 "The image store", RB17; core.md CO10, CO12; pick 7 of
 * 2026-12-01, research/step2-decisions.md).
 *
 * On the overlay2 store every Railpack build of checks R1 to R10 failed at
 * once (`requested experimental feature mergeop has been disabled on the
 * build server: only enabled with containerd image store backend`, the
 * floor, the Mac's ARM64 stand-in, 2026-12-01), while on the containerd
 * store they built. So a Railpack build not kept is refused before the
 * number on any other store (`no_containerd_store`, K14b), and `builder`
 * says the store as `docker.store`. A Dockerfile build never asks.
 *
 * How Docker names its store in `DriverStatus` is remembered, not shown by
 * a check, so the reading takes the safe direction: only the containerd
 * snapshotter's own pair reads as `containerd`; any other answer of a
 * Docker that answered is `other`; anything that does not read so is
 * `null`, which refuses a Railpack build too. T246's R1, through the runner
 * on both stores, shows it. The runner never changes Docker's settings.
 *
 *   await dockerStore(dir)   // "containerd" | "other" | null
 */
import type { DOCKER_STORES } from "@workspace/core"

import { runDocker } from "../docker/run"

/** The image store as `builder` says it (CO12): null when Docker did not say. */
export type DockerStore = (typeof DOCKER_STORES)[number] | null

/** The template the store is asked with (RB5). */
export const STORE_FORMAT = "{{json .DriverStatus}}"

/** The pair Docker lists in `DriverStatus` when it uses the containerd image store. */
export const CONTAINERD_PAIR = [
  "driver-type",
  "io.containerd.snapshotter.v1",
] as const

/** A pair of `DriverStatus`: two texts. */
const isPair = (value: unknown): value is [string, string] =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every((part) => typeof part === "string")

/**
 * The store from Docker's answer (RB5): `containerd` when it exited 0 and
 * printed a JSON array of pairs that holds `CONTAINERD_PAIR` exactly;
 * `other` when it exited 0 and printed such an array without it, or the
 * JSON `null`; null for any other status (a failure, a call cut at its
 * limit, no Docker) and any other output.
 */
export function readStore(answer: {
  readonly code: number
  readonly stdout: string
}): DockerStore {
  if (answer.code !== 0) return null
  let shown: unknown
  try {
    shown = JSON.parse(answer.stdout)
  } catch {
    return null
  }
  if (shown === null) return "other"
  if (!Array.isArray(shown) || !shown.every(isPair)) return null
  const named = shown.some(
    ([key, value]) => key === CONTAINERD_PAIR[0] && value === CONTAINERD_PAIR[1]
  )
  return named ? "containerd" : "other"
}

/**
 * Docker's image store, from one `docker info --format '{{json
 * .DriverStatus}}'` in the runner's folder `dir` through `runDocker`, with
 * its 60-second limit, or `timeoutMs`, given only by tests. Never throws.
 */
export async function dockerStore(
  dir: string,
  options: { timeoutMs?: number } = {}
): Promise<DockerStore> {
  const limit =
    options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }
  return readStore(
    await runDocker(dir, ["info", "--format", STORE_FORMAT], limit)
  )
}
