/**
 * An app that writes the time every second, for a check that deploys it
 * through the runner and then shows that a failed build leaves it alone
 * (specs/016-build-from-source, T161 and T162; SC-005; checks L6 and L9),
 * as the gated real-Docker set's app does (`real-build.ts`, START), with no
 * port and no route. The pack and the judgement are pure; the reads go
 * through `calls.ts` and `real-build-calls.ts`, in the stand-in.
 *
 *   await world.deploy(app, tickingFiles(BASE, token))
 *   const was = await runningNow(run, app)
 *   // ... a deploy whose build fails ...
 *   const now = await stillRunning(run, app, was)
 *   now.same, now.seconds, now.gap, now.last
 */
import { file, type PackFile } from "../../code-packs"
import { longestGap } from "../../real-build"
import { ticksOf } from "../../real-build-calls"
import type { InStandIn } from "../build-runs/rb7"
import { appContainer } from "./calls"

const TOKEN = /^[a-z0-9]{8,32}$/

/** What the app runs: a line with the time each second into `/data/ticks`, as `ticksOf` reads it. */
export const TICKING =
  'CMD ["sh", "-c", "mkdir -p /data && while :; do date +%s >> /data/ticks; sleep 1; done"]'

/** The app's pack: the base, a step that holds the run's token so no earlier build serves it, the command. */
export function tickingFiles(base: string, token: string): PackFile[] {
  if (!TOKEN.test(token))
    throw new Error(`${JSON.stringify(token)} is not a check's token`)
  return [file("Dockerfile", `FROM ${base}\nRUN : ${token}\n${TICKING}\n`)]
}

/** The app's one running container, and its clock when read. */
export type Running = { readonly container: string; readonly from: number }

/** Since `Running`: the same container or not, the app's clock now and how long since, the longest stretch with no tick, the last tick. */
export type Still = {
  readonly same: boolean
  readonly now: number
  readonly seconds: number
  readonly gap: number
  readonly last: number | undefined
}

/** What `ticks` say since `was`, read at `now` in `container`. */
export function stillOf(
  was: Running,
  container: string,
  now: number,
  ticks: readonly number[]
): Still {
  const since = ticks.filter((tick) => tick >= was.from)
  return {
    same: container === was.container,
    now,
    seconds: now - was.from,
    gap: longestGap(ticks, was.from, now),
    last: since.length === 0 ? undefined : Math.max(...since),
  }
}

/** `the same container, writing for 42 s, the longest gap 1 s`. */
export function stillWords(still: Still): string {
  return [
    still.same ? "the same container" : "another container",
    `writing for ${still.seconds} s`,
    `the longest gap ${still.gap} s`,
  ].join(", ")
}

/** The app's running container and its clock now. */
export async function runningNow(
  run: InStandIn,
  app: string
): Promise<Running> {
  const container = await appContainer(run, app)
  const { now } = await ticksOf(run, container)
  return { container, from: now }
}

/** The app since `was`: `appContainer` throws when it has no running container, or more than one. */
export async function stillRunning(
  run: InStandIn,
  app: string,
  was: Running
): Promise<Still> {
  const container = await appContainer(run, app)
  const { now, ticks } = await ticksOf(run, container)
  return stillOf(was, container, now, ticks)
}
