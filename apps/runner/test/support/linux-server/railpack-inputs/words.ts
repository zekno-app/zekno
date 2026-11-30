/**
 * What the Railpack checks R4, R7 to R10 say in their record lines
 * (specs/016-build-from-source, T220): a `railpack prepare` run, a build's
 * outcome, its vertexes and which were cached, what a plan's two runs
 * differ in, and where a value was found. Record lines are written plainly,
 * as the step 1 checks write theirs; none is a sentence of lines.md. Pure;
 * no value a check made is ever put in a word here by these functions: the
 * check passes every line through `hide` before it records it.
 */
import type { Progress, Vertex } from "../build-runs/build-progress"

/** What T217's `prepareInStandIn` and `prepareWithVariables` give. */
export type PreparedRun = {
  readonly code: number
  readonly seconds: number
  readonly output: string
  readonly plan: Uint8Array | undefined
}

const sha256 = (bytes: Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")

/** `exit 0 in 5.2 s, a plan 2b8fbe2a69e0… (4081 bytes)`, or the exit and the first of what it printed. */
export function preparedWords(made: PreparedRun): string {
  const ran =
    made.code === -1
      ? `stopped at its time limit after ${made.seconds.toFixed(1)} s`
      : `exit ${made.code} in ${made.seconds.toFixed(1)} s`
  if (made.plan === undefined)
    return `${ran}, no plan; it printed: ${made.output.trim().slice(0, 300) || "nothing"}`
  return `${ran}, a plan ${sha256(made.plan).slice(0, 12)}… (${made.plan.length} bytes)`
}

/** `built in 42.1 s`, or `not built in 3.0 s: <the builder's first error>`. */
export function outcomeWords(built: {
  readonly built: boolean
  readonly seconds: number
  readonly error?: string
}): string {
  const time = `${built.seconds.toFixed(1)} s`
  return built.built
    ? `built in ${time}`
    : `not built in ${time}: ${built.error ?? "no error read"}`
}

const SHOWN = 60
const MOST = 6

const shortName = (name: string) =>
  name.length > SHOWN ? `${name.slice(0, SHOWN - 1)}…` : name

/** `a, b and 3 more`, each name cut to 60 characters. */
function names(vertexes: readonly Vertex[]): string {
  const shown = vertexes.slice(0, MOST).map((vertex) => shortName(vertex.name))
  const more =
    vertexes.length > MOST ? ` and ${vertexes.length - MOST} more` : ""
  return `${shown.join(", ")}${more}`
}

/**
 * `14 vertexes, 3 cached, 11 run (a, b, …)`, and the first that failed:
 * what the builder did, whatever the frontend named its steps.
 */
export function vertexWords(progress: Progress): string {
  const all = progress.vertexes
  if (all.length === 0) return "no vertex read"
  const cached = all.filter((vertex) => vertex.cached)
  const ran = all.filter((vertex) => !vertex.cached && vertex.started)
  const failed = all.filter((vertex) => vertex.error !== undefined)
  const parts = [
    `${all.length} vertexes`,
    `${cached.length} cached`,
    `${ran.length} run${ran.length > 0 ? ` (${names(ran)})` : ""}`,
  ]
  const words = parts.join(", ")
  return failed.length === 0
    ? words
    : `${words}; failed: ${shortName(failed[0]!.name)}`
}

/** Whether any vertex whose name holds `word` ran, rather than being cached. */
export function ranStep(progress: Progress, word: string): boolean {
  return progress.vertexes.some(
    (vertex) => vertex.name.includes(word) && vertex.started && !vertex.cached
  )
}

/** `found` or `not found`. */
export const foundWord = (found: boolean): string =>
  found ? "found" : "not found"

/** `yes` or `no`. */
export const yesNo = (yes: boolean): string => (yes ? "yes" : "no")
