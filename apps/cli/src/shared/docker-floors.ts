/**
 * The versions a server's Docker needs to build (specs/016-build-from-source,
 * contracts/cli.md CL7 step 8 and "The answer", CL9; plan item 11 (a), as
 * check L2 settled it on 2026-11-28): Docker Engine 29.5.0 and its build
 * plugin, buildx, 0.34.1, the plugin the floor engine was checked with.
 *
 * The runner decides whether a server can build and answers `docker_too_old`
 * with the versions it found. zekno only tells which of the two is below its
 * floor, to say F4 or F4a before signing, R12 or R12a for the runner's
 * refusal, and G34 or G34a in `zekno doctor`. The engine is said first: when
 * both are old, updating Docker comes first. Step 1b compares the versions
 * with those the runner was checked with for build secrets (F4b).
 */

/** The engine's floor (FR-034a). */
export const ENGINE_FLOOR = "29.5.0"

/** The build plugin's floor (plan item 11 (a)). */
export const BUILDX_FLOOR = "0.34.1"

/**
 * A floor as a sentence names it: a last `.0` left out, as lines.md writes
 * the engine's floor (`29.5`, in F4, R12 and G34); `0.34.1` stays whole.
 */
export const floorShown = (floor: string): string => floor.replace(/\.0$/, "")

/** The three numbers of a version such as `29.8.2` or `0.34.1-desktop.1`, or none when it has not three. */
function numbersOf(version: string): [number, number, number] | undefined {
  const found = /^(\d+)\.(\d+)\.(\d+)/.exec(version)
  if (found === null) return undefined
  return [Number(found[1]), Number(found[2]), Number(found[3])]
}

/** Whether `version` comes before `floor`. A version that cannot be read is not said to be below. */
export function below(version: string, floor: string): boolean {
  const a = numbersOf(version)
  const b = numbersOf(floor)
  if (a === undefined || b === undefined) return false
  for (let at = 0; at < 3; at++) if (a[at] !== b[at]) return a[at]! < b[at]!
  return false
}

/**
 * Which part of a server's Docker, as `builder` reports it, is newer than
 * the versions its runner was checked with for build secrets (`covered`;
 * plan item 12 (i), step 1b), compared as the runner compares them: the
 * first three numbers, part by part, so `29.10.1-1` is not newer than
 * `29.10.1`. The engine first, as `tooOld` says it. Undefined when neither
 * is newer, or a version is not known or cannot be read: the runner then
 * decides (R12b).
 */
export function newerThanCovered(
  docker: { readonly engine: string | null; readonly buildx: string | null },
  covered: { readonly engine: string; readonly buildx: string }
): { part: "engine" | "buildx"; version: string } | undefined {
  if (docker.engine !== null && below(covered.engine, docker.engine))
    return { part: "engine", version: docker.engine }
  if (docker.buildx !== null && below(covered.buildx, docker.buildx))
    return { part: "buildx", version: docker.buildx }
  return undefined
}

/**
 * Which part of a Docker the runner found too old is below its floor: the
 * build plugin only when the engine is not and the plugin's version is known
 * and below 0.34.1; else the engine, as the runner of step 1 said it.
 */
export function tooOld(docker: {
  readonly engine: string | null
  readonly buildx: string | null
}): "engine" | "buildx" {
  const engineOld = docker.engine === null || below(docker.engine, ENGINE_FLOOR)
  if (
    !engineOld &&
    docker.buildx !== null &&
    below(docker.buildx, BUILDX_FLOOR)
  )
    return "buildx"
  return "engine"
}
