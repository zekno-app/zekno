/**
 * Railpack's plan for one build, from the pin to bytes ready to sign
 * (specs/016-build-from-source, contracts/cli.md CL10; tasks T236 to T238),
 * for whatever needs one: a deploy, `zekno settings plan`, the first
 * questions and `zekno settings init`. In CL10's order:
 *
 * 1. Railpack and mise kept and the pin's, each fetched when its kept copy
 *    is missing or changed (kept.ts: I17, I5, I6; stops I20, I21);
 * 2. Railpack run on a copy of the packed files, mise's folder held around
 *    it (run.ts: I7's spinner while it runs, I34 while it waits for another
 *    zekno; stops I24, I32, I33, I35);
 * 3. the plan read strictly, its tags rewritten to the pin's digests and
 *    written in one form (plan.ts: stops I25).
 *
 * Nothing is fetched or run before this is called: a caller that asks first
 * (I1, I2) asks before. The system is the caller's, from `railpackFileFor`,
 * which says I23 for a system the pin has no file for.
 */
import type { Deps } from "../cli/context"
import type { SentEntry } from "../pack/entries"
import { readyTools, type ToolsSay } from "./kept"
import { readPlan, type RailpackPlan } from "./plan"
import type { RailpackRelease, RailpackSystem } from "./release"
import { type PlainVariable, runRailpack } from "./run"

/** How the steps are said: the fetches (kept.ts), I7's spinner around the run, and I34 once a wait starts. */
export type PlanSay = ToolsSay & {
  readonly running?: <T>(work: () => Promise<T>) => Promise<T>
  readonly waiting?: () => void
}

/** A plan ready to sign, and the info file Railpack wrote beside it (at most 1 MiB and one byte), for the summary's facts. */
export type PlannedBuild = {
  readonly plan: RailpackPlan
  readonly info: Uint8Array | undefined
}

/** What one plan is made from. */
export type PlanInput = {
  readonly pin: RailpackRelease
  readonly system: RailpackSystem
  /** This run's own folder, `<profile>/tmp/<random>`. */
  readonly run: string
  /** Pass 1's entries of the folder sent. */
  readonly entries: readonly SentEntry[]
  /** The build's plain variables, never-given names already refused (I37). */
  readonly variables: readonly PlainVariable[]
  /** The settings' start command, given to Railpack when set (run.ts). */
  readonly start?: string | null
  /** The service whose build it is, null at a first deploy. */
  readonly service: string | null
  readonly say?: PlanSay
  /** `/tmp/railpack`, or a test's folder. */
  readonly folder?: string
}

/** Fetches what is missing, runs Railpack and reads its plan (CL10), or stops before anything is signed. */
export async function planBuild(
  deps: Pick<Deps, "fetch" | "home">,
  input: PlanInput
): Promise<PlannedBuild> {
  const say = input.say ?? {}
  const tools = await readyTools(deps, {
    pin: input.pin,
    system: input.system,
    say,
  })
  const run = () =>
    runRailpack({
      tools,
      home: deps.home,
      run: input.run,
      entries: input.entries,
      variables: input.variables,
      service: input.service,
      ...(input.start === undefined ? {} : { start: input.start }),
      ...(say.waiting === undefined ? {} : { waiting: say.waiting }),
      ...(input.folder === undefined ? {} : { folder: input.folder }),
    })
  const prepared = await (say.running ? say.running(run) : run())
  return {
    plan: readPlan(prepared.plan, input.pin, input.service),
    info: prepared.info,
  }
}
