/**
 * The watches and the stop (specs/016-build-from-source, contracts/runner.md
 * RB10, RB6; FR-039, FR-040, FR-044). During each build three things watch
 * the client: a timer at the signed time limit; the disk, read every second
 * against the floor (RB6; every 5 seconds until security review S1-4, which
 * found one build can pass the floor's margin in less); and the team list
 * watch, every 5 seconds and before each build: `state.json` read without a
 * lock (the runner writes it atomically) and, when its team lists differ
 * from those K17 checked against, core's `stillAllowed` (CO9).
 *
 * At the limit, below the floor, or when `stillAllowed` fails, the client is
 * asked to stop and killed after 2 seconds (as `stopChild` does); under S,
 * `building.phase` becomes `stopping` and `building.stopped` the time. Then
 * the wait: up to 120 seconds, until Docker's record of the build is no
 * longer running. A client with no ref file gets no wait. The caller skips
 * the builds not yet run; when the record still runs after the wait, it
 * answers `build_failed` with the reason, keeps `building` with phase
 * `stopping` and the ref file, and releases D (RB15 takes it up).
 *
 *   if (!teamAllows(dir, team)) …              // before each build: team_changed
 *   const watched = await watchBuild({ dir, run, client, limitMs, places, team })
 *   if (watched.outcome === "stopped" && !watched.settled) …   // still running
 *
 * The bounds (1 s, 5 s, 2 s, 120 s and the rest) are an options object with the
 * contract's figures when not said; in-process tests pass milliseconds. The
 * watch never throws, and makes no Docker call while it holds S (RB1).
 */
import {
  readRunnerState,
  stillAllowed,
  withBuilding,
  type StoredRunnerState,
  type TeamTrust,
  type VerifiedDeployV2,
} from "@workspace/core"

import { belowFloor, leastFree, type StatFs } from "../disk/free"
import { readState, writeState } from "../home/home"
import { STATE_WAIT_MS, withStateLock } from "../home/locks"
import { recordState, type BuildRef } from "./history"

/**
 * What the watch needs of a running build client (`run.ts` starts it).
 * A `Bun.Subprocess` gives the first two; the ref comes from `newRef`
 * (history.ts), started with the client.
 */
export type RunningClient = {
  /** Settles with the client's exit status once it has ended. Never rejects. */
  readonly exited: Promise<number>
  /** Sends the client a signal: SIGTERM asks it to stop, SIGKILL ends it. */
  kill(signal: "SIGTERM" | "SIGKILL"): void
  /** This build's ref, once buildx wrote its file; undefined when the client ended without one. Settles once the client has ended. */
  readonly ref: Promise<BuildRef | undefined>
}

/** What the team list watch compares against. */
export type TeamWatch = {
  /** The team lists of the state K17 checked the deploy against. */
  readonly checked: TeamTrust
  /** The deploy as K17 verified it: its signer and every secret record it used. */
  readonly verified: VerifiedDeployV2
}

/** RB10's bounds, each the contract's figure when not said. */
export type WatchBounds = {
  /** How often the team lists are read during a build: 5 seconds. */
  readonly everyMs?: number
  /** How often the disk is read during a build: 1 second, and never less often than the team lists. */
  readonly diskEveryMs?: number
  /** How long a client asked to stop has before it is killed: 2 seconds. */
  readonly graceMs?: number
  /** How long the record is waited for once the client stopped: 120 seconds. */
  readonly waitMs?: number
  /** How often the record is looked at during that wait: 1 second. */
  readonly lookEveryMs?: number
  /** How long one look at the record may take: 10 seconds. */
  readonly lookMs?: number
  /** How long a killed client is waited for before it counts as not seen to end: 10 seconds. */
  readonly goneWithinMs?: number
  /** How long the state write of the stop waits for S: RB1's 120 seconds. */
  readonly stateWaitMs?: number
}

/** Why the runner stopped a build (RB16's first three reasons). */
export type StopReason = "time_limit" | "out_of_disk" | "team_changed"

/**
 * How a watched build ended. `ended`: the client ended by itself, with its
 * exit status. `stopped`: the runner stopped it, or `/usr/bin/timeout` did
 * at the limit. `settled` is true when Docker's record of the build no
 * longer runs, or no ref was found; false when it still ran after the wait,
 * or the client was not seen to end even after SIGKILL.
 */
export type Watched =
  | { readonly outcome: "ended"; readonly code: number }
  | {
      readonly outcome: "stopped"
      readonly reason: StopReason
      readonly ref: BuildRef | undefined
      readonly settled: boolean
    }

/** What `watchBuild` is given for one build. */
export type WatchInput = {
  /** The runner's folder, `<home>`. */
  readonly dir: string
  /** The run token of the state's `building`, which the stop marks. */
  readonly run: string
  readonly client: RunningClient
  /** When the client started, on `Date.now()`'s scale; now when not said. */
  readonly startedAt?: number
  /**
   * How long the build may run from `startedAt`: what is left of the signed
   * limit, the same figure the client's `/usr/bin/timeout` prefix is given.
   */
  readonly limitMs: number
  /** The places a build writes to (`buildPlaces`), read once per deploy. */
  readonly places: readonly (string | undefined)[]
  /** Stands for `fs.statfsSync` on each place: a seam for tests. */
  readonly statfs?: StatFs
  readonly team: TeamWatch
  readonly bounds?: WatchBounds
}

const EVERY_MS = 5000
const DISK_EVERY_MS = 1000
const GRACE_MS = 2000
const WAIT_MS = 120_000
const LOOK_EVERY_MS = 1000
const LOOK_MS = 10_000
const GONE_WITHIN_MS = 10_000

/**
 * The status `/usr/bin/timeout` ends with when it stopped its command at
 * its limit (item 27 (a)). buildx never ends with it by itself.
 */
const TIMEOUT_STATUS = 124

type Bounds = Required<WatchBounds>

const boundsOf = (bounds: WatchBounds = {}): Bounds => ({
  everyMs: bounds.everyMs ?? EVERY_MS,
  diskEveryMs:
    bounds.diskEveryMs ?? Math.min(DISK_EVERY_MS, bounds.everyMs ?? EVERY_MS),
  graceMs: bounds.graceMs ?? GRACE_MS,
  waitMs: bounds.waitMs ?? WAIT_MS,
  lookEveryMs: bounds.lookEveryMs ?? LOOK_EVERY_MS,
  lookMs: bounds.lookMs ?? LOOK_MS,
  goneWithinMs: bounds.goneWithinMs ?? GONE_WITHIN_MS,
  stateWaitMs: bounds.stateWaitMs ?? STATE_WAIT_MS,
})

/** Waits until `ended` settles or `ms` has passed; true when it settled. */
async function endsWithin(ended: Promise<void>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const settled = await Promise.race([
    ended.then(() => true),
    new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), Math.max(0, ms))
    }),
  ])
  clearTimeout(timer)
  return settled
}

/**
 * The team list watch, before each build and every 5 seconds during one
 * (RB10): `state.json` read without a lock. True while its team lists are
 * those K17 checked against, or `stillAllowed` passes against them; false
 * once the signer, or a secret record the deploy used, is no longer allowed
 * (`team_changed`). A state that does not read changes nothing here: B3
 * reads it again under S.
 */
export function teamAllows(dir: string, team: TeamWatch): boolean {
  let state: StoredRunnerState
  try {
    state = readRunnerState(readState(dir))
  } catch {
    return true
  }
  if (Bun.deepEquals(state.team, team.checked)) return true
  try {
    return stillAllowed(state, team.verified)
  } catch {
    return false
  }
}

/** One look of the watches that are due, in RB16's order: the disk, then the team lists. */
function lookAround(
  input: WatchInput,
  due: { readonly disk: boolean; readonly team: boolean }
): StopReason | undefined {
  if (due.disk && belowFloor(leastFree(input.places, input.statfs)))
    return "out_of_disk"
  if (due.team && !teamAllows(input.dir, input.team)) return "team_changed"
  return undefined
}

/** Sends a signal; a client gone in between is nothing to stop. */
function send(client: RunningClient, signal: "SIGTERM" | "SIGKILL"): void {
  try {
    client.kill(signal)
  } catch {
    // Gone already.
  }
}

/**
 * The stop: SIGTERM, then SIGKILL once the grace has passed, then a bounded
 * wait for its end. True when the client was seen to end.
 */
async function stopClient(
  client: RunningClient,
  ended: Promise<void>,
  over: boolean,
  bounds: Bounds
): Promise<boolean> {
  if (over) return true
  send(client, "SIGTERM")
  if (await endsWithin(ended, bounds.graceMs)) return true
  send(client, "SIGKILL")
  return endsWithin(ended, bounds.goneWithinMs)
}

/**
 * The stop's state write, under S with the state read again: while
 * `building` is still this run's and not yet stopped, phase `stopping`
 * and `stopped` the time now. Nothing when S stays held past its wait or
 * the state does not read: RB15 sets both when it takes the build up.
 */
async function markStopping(
  dir: string,
  run: string,
  waitMs: number
): Promise<void> {
  try {
    await withStateLock(
      dir,
      () => {
        const state = readRunnerState(readState(dir))
        const building = state.building
        if (building === null || building.run !== run) return
        if (building.stopped !== null) return
        writeState(
          dir,
          withBuilding(state, {
            ...building,
            phase: "stopping",
            stopped: new Date().toISOString(),
          })
        )
      },
      { waitMs }
    )
  } catch {
    // The state did not read or could not be written: left for RB15.
  }
}

/**
 * The wait (RB10): Docker's record of `ref` looked at until it no longer
 * runs, for up to `waitMs`. A record Docker could not be asked about is not
 * known to have ended, so it counts as running, as in RB15. True when it
 * ended, or there is no ref (no wait); false when it still ran after the
 * wait. Called with no lock held.
 */
export async function recordEnded(
  ref: BuildRef | undefined,
  bounds: WatchBounds = {}
): Promise<boolean> {
  if (ref === undefined) return true
  const { waitMs, lookEveryMs, lookMs } = boundsOf(bounds)
  const until = Date.now() + waitMs
  for (;;) {
    if ((await recordState(ref, lookMs)) === "ended") return true
    const left = until - Date.now()
    if (left <= 0) return false
    await Bun.sleep(Math.min(lookEveryMs, left))
  }
}

/**
 * Watches one build until its client ends or a watch stops it (RB10). The
 * timer fires at `startedAt + limitMs`; the disk is read every
 * `diskEveryMs`, the team lists every `everyMs`. A client that ends by
 * itself is `ended`, unless it failed with `/usr/bin/timeout`'s status or at
 * the limit: the prefix stopped it there, and it is `stopped` with
 * `time_limit`. A stopped build is marked
 * `stopping` under S, then its record waited for with no lock held.
 */
export async function watchBuild(input: WatchInput): Promise<Watched> {
  const bounds = boundsOf(input.bounds)
  const deadline = (input.startedAt ?? Date.now()) + input.limitMs
  let code: number | undefined
  const ended = input.client.exited.then(
    (status) => {
      code = status
    },
    () => {
      code = -1
    }
  )
  let nextDisk = Date.now() + bounds.diskEveryMs
  let nextTeam = Date.now() + bounds.everyMs
  let reason: StopReason | undefined
  let over: boolean
  // The first wait is none: it only lets a client that has already ended be seen as such.
  let wait = 0
  for (;;) {
    over = await endsWithin(ended, wait)
    if (over) {
      const status = code ?? -1
      if (status === 0) return { outcome: "ended", code: status }
      if (status !== TIMEOUT_STATUS && Date.now() < deadline)
        return { outcome: "ended", code: status }
      reason = "time_limit"
      break
    }
    if (Date.now() >= deadline) {
      reason = "time_limit"
      break
    }
    const now = Date.now()
    const due = { disk: now >= nextDisk, team: now >= nextTeam }
    if (due.disk || due.team) {
      reason = lookAround(input, due)
      if (reason !== undefined) break
      if (due.disk) nextDisk = Date.now() + bounds.diskEveryMs
      if (due.team) nextTeam = Date.now() + bounds.everyMs
    }
    wait = Math.min(nextDisk, nextTeam, deadline) - Date.now()
  }

  const gone = await stopClient(input.client, ended, over, bounds)
  await markStopping(input.dir, input.run, bounds.stateWaitMs)
  // Not seen to end: a step may still run, so the deploy keeps `building`.
  if (!gone)
    return { outcome: "stopped", reason, ref: undefined, settled: false }
  const ref = await input.client.ref.catch(() => undefined)
  return {
    outcome: "stopped",
    reason,
    ref,
    settled: await recordEnded(ref, bounds),
  }
}
