/**
 * What checks R7, R8 and R9 read of a Railpack build through the runner
 * (specs/016-build-from-source, T246; FR-035, FR-036d; picks 3 and 8): the
 * inputs app of T220 (`railpack-inputs/inputs-app.ts`) as the runner's pack
 * holds it, what its build step wrote into the image, read from the app's
 * running container, and what it printed on its tagged line among the
 * runner's build lines. A value is never in either: only its SHA-256 with
 * the app's salt, which `readFaults` compares with the value deployed.
 *
 *   const sent = await deployRailpack(world, app, appPack(config), { plan, build: { args } })
 *   const seen = await seenInApp(run, app)
 *   readFaults(seen, "API_URL", config.salt, value, known)   // [] when the step read `value`
 */
import { file, type PackFile } from "../../code-packs"
import type { InStandIn } from "../build-runs/rb7"
import {
  APP_FOLDER,
  appFiles,
  hashWords,
  type Known,
  saltedHash,
  SEEN_FILE,
  SEEN_TAG,
  type Seen,
  seenOf,
  type AppConfig,
} from "../railpack-inputs/inputs-app"
import type { Variable } from "../railpack-inputs/prepare-vars"
import type { RunnerWorld } from "../through-runner/world"
import { fileOf } from "./reads"
import { deployRailpack } from "./world"

/** The inputs app's files as a pack's. */
export const appPack = (config: AppConfig): PackFile[] =>
  appFiles(config).map((one) => file(one.path, one.data))

/** What the build step wrote into the image, read in the app's running container. */
export async function seenInApp(
  run: InStandIn,
  app: string
): Promise<Seen | undefined> {
  return seenOf(await fileOf(run, app, `${APP_FOLDER}/${SEEN_FILE}`))
}

/** What the build step printed on its tagged line, the last among the runner's build lines; undefined when none is there. */
export function seenInLines(lines: readonly string[]): Seen | undefined {
  for (const line of [...lines].reverse()) {
    const at = line.indexOf(SEEN_TAG)
    if (at >= 0) return seenOf(line.slice(at + SEEN_TAG.length).trim())
  }
  return undefined
}

/**
 * What differs from a build step that read `value` for `name` from its
 * environment, saying which of `known` it read instead, or `another value`.
 */
export function readFaults(
  seen: Seen | undefined,
  name: string,
  salt: string,
  value: string,
  known: readonly Known[]
): string[] {
  const read = seen?.reads[name]
  if (read === undefined) return [`the build step said nothing of ${name}`]
  if (read.env === saltedHash(salt, value)) return []
  return [
    `${name} in the build step's environment: ${hashWords(salt, read.env, known)}`,
  ]
}

/** The names a cache listing holds, or that the step said none. */
export const cacheWords = (seen: Seen | undefined): string =>
  seen?.cache === undefined
    ? "the build step said nothing"
    : seen.cache.length === 0
      ? "nothing"
      : seen.cache.join(", ")

/** A Railpack deploy of the inputs app with `args` as its plain variables, and what its step read, in the image and on its line. */
export async function deployInputs(
  run: InStandIn,
  runner: RunnerWorld,
  app: string,
  input: {
    readonly config: AppConfig
    readonly plan: Uint8Array
    readonly args?: readonly Variable[]
  }
) {
  const sent = await deployRailpack(runner, app, appPack(input.config), {
    plan: input.plan,
    build: {
      args: (input.args ?? []).map(([name, value]) => ({ name, value })),
    },
  })
  const started = sent.result.outcome === "started"
  return {
    result: sent.result,
    key: sent.keys[0]!,
    states: sent.states.map((state) => String(state.state)),
    image: started ? await seenInApp(run, app) : undefined,
    printed: seenInLines(sent.lines),
  }
}
