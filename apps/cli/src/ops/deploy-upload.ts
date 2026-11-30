/**
 * The upload of a deploy that builds, and what can interrupt it
 * (specs/016-build-from-source, contracts/cli.md CL7 step 12 and "The
 * answer"; FR-029, FR-029a, FR-044, FR-045, SC-004; tasks T130, T131,
 * T133). `deliver` (deploy-send.ts) hands each `deploy` of a deploy that
 * builds, and of a rollback, to `carryDeploy`, with its events. What comes
 * back is the runner's last answer, or a stop that ends the run with exit
 * status 1 (CL11):
 *
 * - `pack_missing`: each piece named is sent with `pack`, one at a time, its
 *   line in 64 KiB pieces (server/line-pieces.ts), each answer waited for.
 *   The bytes acknowledged and the share of the line written are D2's values
 *   in the first round and D3's in a later one. Then `deploy` again with the
 *   same envelope. At most three rounds, then D20. `low_disk` to a `pack` is
 *   R14 and `too_large` is said as today (deploy-answer.ts, `buildRefusal`).
 *   A rollback sends no piece: `pack_missing` to it is G43 or G44, found by
 *   the runner, when it names an image of the builds the rollback signed;
 *   else it goes on as it came, and deploy-answer.ts says G47.
 * - `busy` with `building` (another app's deploy builds, plan item 29 (a)):
 *   `builds` with `check` for this deploy's keys, then the pieces of each
 *   build not `kept` sent with `pack`, which never waits for a build. Then
 *   `deploy` again every 10 seconds, bounded by that build's remaining limit,
 *   with D19's values. Once the bound has run out: E15, or E15a by the last
 *   answer's phase.
 * - A connection that drops while a `pack` is sent (`deploy-drops.ts`): the
 *   session is opened again, at most twice in the run, and `deploy` sent
 *   again, so only what `pack_missing` then names is sent (D3). Still
 *   failing: D14. A drop during `deploy` itself is D16 during the build
 *   stage (`buildStage`), else as today.
 * - Ctrl-C at a terminal (`interrupts`, deploy-drops.ts): during the upload
 *   or the wait, D14; during the build stage, D15, and the caller ends the
 *   run while the build goes on; at any other time, as today.
 *
 * Whenever it stops before the runner used a number (D14, D20, E15, E15a,
 * G43, G44), the deploy's `sent` entry leaves the history. No sentence is
 * written here: each line is said by its row (shared/build-lines.ts; FR-092).
 */
import { readFileSync, statSync } from "node:fs"

import {
  type Build,
  type Envelope,
  RunnerBuildsSchema,
  RunnerPackSchema,
  RunnerReportSchema,
  type RunnerReport,
  type SessionEvent,
} from "@workspace/core"

import { CliError, RunnerRefused } from "../cli/errors"
import type { SealedPiece } from "../pack/chunks"
import { type Building, type Missing, Refused } from "../server/refused"
import { UNEXPECTED } from "../server/session"
import type { LineOf } from "../shared/build-lines"
import type { DeployInfo } from "../shared/deploy"
import type { DeployCallbacks } from "./deploy"
import {
  CLOCK,
  type Clock,
  dropped,
  forgetting,
  isDrop,
  type Interrupts,
  type Link,
  linkOf,
  reopen,
  stop,
  takenBy,
} from "./deploy-drops"
import type { Going } from "./deploy-send"
import type { ShownBuild } from "../shared/deploy-build"
import { builtOf, shownBuilds } from "./deploy-send-build"

/** The rounds of sending what the runner lacks, before D20 (CL7 step 12). */
export const ROUNDS = 3
/** How often `deploy` is sent again while another app builds (CL7 step 12, `busy` with `building`). */
export const WAIT_EVERY_MS = 10_000

/**
 * What a deploy that builds is told beyond `DeployCallbacks`, while its code
 * is sent and while it waits (taken in by `BuildCallbacks`,
 * deploy-send-build.ts):
 *
 * - `live`: at a terminal and in the app, the live line under the stage row,
 *   each time its values change: D2 or D3 while the code is sent, D19 while
 *   zekno waits for another app's build. Without it, nothing is said while
 *   the code is sent, and D19 is said once, through `line`, when the wait
 *   starts (with no terminal, its line on standard error).
 * - `interrupts`: Ctrl-C at a terminal (deploy-drops.ts).
 * - `clock`: the time and the pauses of the wait; the real ones when left
 *   out. A seam for tests, as the deploy's other bounds are.
 */
export type UploadCallbacks = {
  live?: (line: LineOf<"D2" | "D3" | "D19">) => void
  interrupts?: Interrupts
  clock?: Clock
}

/** A `deploy` as `deliver` hands it here. */
export type Carrying = {
  going: Going
  info: DeployInfo
  /** The envelope signed, which every `deploy` and `pack` of this run carries. */
  envelope: Envelope
  /** The `deploy` request's input. */
  input: unknown
  /** The builds signed, in the plan's order; left out of a rollback to a deploy that built nothing. */
  signed?: readonly Build[]
  /** Each event of each `deploy`, as `deliver` reads them. */
  onEvent: (event: SessionEvent) => unknown
}

/** Where a deploy is, for what Ctrl-C and a dropped connection mean (deploy-drops.ts). */
export type Phase = "deploying" | "uploading" | "waiting" | "building"

/** A deploy as it is carried. */
export type Carry = {
  readonly c: Carrying
  readonly callbacks: DeployCallbacks & UploadCallbacks
  readonly clock: Clock
  readonly link: Link
  phase: Phase
  /** Ctrl-C took the deploy during the upload or the wait: it ends with D14. */
  stopped: boolean
  /** Ends the pause of the wait at once, for Ctrl-C. */
  wake: () => void
  /** Aborted by Ctrl-C during the upload or the wait: a session being opened again stops at once. */
  readonly abort: AbortController
  rounds: number
  reopenings: number
  /** The pieces the runner staged for this deploy in this run, by fingerprint. */
  readonly staged: Set<string>
  /** The first service of the build that runs, or of the next one between two builds, for D15 and D16. */
  service: string
  /** When the wait for another app's build ends, by that build's remaining limit at the first `busy`. */
  until?: number
  /** Once the wait began: the last `busy` answer's `building`, and when it came. */
  waited?: { last: Building; at: number }
}

/** The deploy's server, as every line names it. */
const serverOf = (s: Carry) => s.c.going.plan.server.name

/**
 * Carries one deploy (CL7 step 12) until the runner's answer, through the
 * rounds of `pack_missing`, the wait while another app builds, dropped
 * connections and Ctrl-C. A refusal it does not take is thrown as it came,
 * for `deployAnswer` to say.
 */
export function carryDeploy(c: Carrying): Promise<RunnerReport> {
  const callbacks = c.going.callbacks as DeployCallbacks & UploadCallbacks
  const built = builtOf(c.going.plan)
  const shown =
    c.signed === undefined || built === undefined
      ? []
      : shownBuilds(built, c.signed)
  const s: Carry = {
    c,
    callbacks,
    clock: callbacks.clock ?? CLOCK,
    link: c.going.link ?? linkOf(c.going.session),
    phase: "deploying",
    stopped: false,
    wake: () => {},
    abort: new AbortController(),
    rounds: 0,
    reopenings: 0,
    staged: new Set(),
    service: shown[0]?.services[0] ?? "",
  }
  const quiet = callbacks.interrupts?.listen(() => takenBy(s)) ?? (() => {})
  return carry(s, buildStage(shown)).finally(quiet)
}

/**
 * The build stage (CL7, "The answer"), from the `build` events of the builds
 * this deploy signed; a key it did not sign moves nothing. It begins with
 * the first build that runs and ends once each ended or one failed, as the
 * stage row's Building does (deploy-send-build.ts): Ctrl-C is D15 during
 * it, and a dropped connection D16.
 */
function buildStage(shown: readonly ShownBuild[]) {
  const ended = new Set<string>()
  let began = false
  return (s: Carry, event: SessionEvent) => {
    if (event.event !== "build") return
    const build = shown.find((each) => each.key === event.key)
    if (build === undefined) return
    if (event.state === "building") began = true
    else ended.add(event.key)
    const next = shown.find((each) => !ended.has(each.key))
    const during = began && event.state !== "failed" && next !== undefined
    s.phase = during ? "building" : "deploying"
    // Between two builds, D15 and D16 name the one that comes next.
    const service = event.state === "building" ? build : next
    if (during) s.service = service?.services[0] ?? s.service
  }
}

async function carry(
  s: Carry,
  stage: (s: Carry, event: SessionEvent) => void
): Promise<RunnerReport> {
  for (;;) {
    s.phase = "deploying"
    try {
      return await s.link.session.request("deploy", RunnerReportSchema, {
        input: s.c.input,
        onEvent: (event) => {
          stage(s, event)
          return s.c.onEvent(event)
        },
      })
    } catch (error) {
      if (s.stopped) throw stop(s, { id: "D14" })
      if (!(error instanceof RunnerRefused)) throw dropped(s, error)
      if (!(error instanceof Refused)) throw error
      await refused(s, error)
    }
  }
}

/** A refusal of `deploy`: sends what is missing, or waits, or throws what is said. */
async function refused(s: Carry, error: Refused): Promise<void> {
  const { plan } = s.c.going
  if (error.reason === "pack_missing" && error.missing !== undefined) {
    if (plan.rollback === true) {
      const line = notKept(s, error.missing)
      if (line === undefined) throw error
      throw stop(s, line)
    }
    if (s.c.signed === undefined) throw error
    // A round sent while another app built counts too, so the rounds stay bounded whatever comes first.
    if (s.rounds >= ROUNDS) throw stop(s, { id: "D20", server: serverOf(s) })
    await upload(s, error.missing.pieces)
    return
  }
  if (
    error.reason === "busy" &&
    error.building !== undefined &&
    s.c.signed !== undefined &&
    plan.rollback !== true
  ) {
    await waitFor(s, error.building)
    return
  }
  throw error
}

/**
 * G43 or G44 for `pack_missing` to a rollback, found by the runner, from the
 * images it names of the builds this rollback signed: one whose image
 * changed is G44, else G43. Undefined when it names none of them, a rollback
 * that signed no build among them: the refusal goes on as it came, and
 * deploy-answer.ts says G47.
 */
function notKept(
  s: Carry,
  missing: Missing
): LineOf<"G43" | "G44"> | undefined {
  const keys = new Set((s.c.signed ?? []).map((build) => build.key))
  const images = missing.images.filter((image) => keys.has(image.key))
  if (images.length === 0) return undefined
  const line = {
    server: serverOf(s),
    deploy: s.c.going.plan.rollbackOf ?? s.c.info.sequence,
    found: "runner" as const,
  }
  return images.some((image) => image.state === "changed")
    ? { id: "G44", ...line }
    : { id: "G43", ...line }
}

/** The sealed pieces of the deploy's builds, by fingerprint, each once: two builds of one pack share them; a Railpack build's plan is one of its own (step 2). */
function piecesOf(s: Carry): Map<string, SealedPiece> {
  const pieces = new Map<string, SealedPiece>()
  for (const build of s.c.going.plan.build?.builds ?? []) {
    for (const piece of build.pack.pieces) pieces.set(piece.fingerprint, piece)
    if (build.plan !== undefined) pieces.set(build.plan.fingerprint, build.plan)
  }
  return pieces
}

/** One round, with a dropped connection opened again (deploy-drops.ts): the next `deploy` says what is still missing. */
async function upload(
  s: Carry,
  fingerprints: readonly string[]
): Promise<void> {
  try {
    await sendRound(s, fingerprints)
  } catch (error) {
    if (s.stopped) throw stop(s, { id: "D14" })
    if (!isDrop(error)) throw forgetting(s, error)
    await reopen(s)
  }
}

/**
 * Sends the pieces `fingerprints` names with `pack`, one at a time, each
 * answer waited for, and tells the live line the bytes sent of the round's
 * total: D2 in the first round, D3 in a later one. Every round counts, an
 * empty one too, so a runner that keeps asking ends with D20.
 */
async function sendRound(
  s: Carry,
  fingerprints: readonly string[]
): Promise<void> {
  s.phase = "uploading"
  s.rounds++
  const again = s.rounds > 1
  const held = piecesOf(s)
  const pieces = [...new Set(fingerprints)].map((fingerprint) => {
    const piece = held.get(fingerprint)
    // A piece this deploy did not seal is not one the runner can lack.
    if (piece === undefined) throw new CliError(UNEXPECTED)
    return { ...piece, size: statSync(piece.file).size }
  })
  const total = pieces.reduce((sum, piece) => sum + piece.size, 0)
  const tell = (sent: number) =>
    s.callbacks.live?.(
      again
        ? { id: "D3", server: serverOf(s), sent, total }
        : { id: "D2", sent, total }
    )
  let acknowledged = 0
  tell(0)
  for (const piece of pieces) {
    const sealed = readFileSync(piece.file)
    const answer = await s.link.session.request("pack", RunnerPackSchema, {
      input: { envelope: s.c.envelope, piece: sealed.toString("base64url") },
      written: (bytes, of) =>
        tell(acknowledged + Math.floor((piece.size * bytes) / of)),
    })
    if (!("staged" in answer) || answer.staged !== piece.fingerprint)
      throw new CliError(UNEXPECTED)
    s.staged.add(piece.fingerprint)
    acknowledged += piece.size
    tell(acknowledged)
  }
}

/** The seconds the other app's build has run now, from the last `busy` answer and the time since it came. */
const secondsNow = (s: Carry, last: Building, at: number) =>
  last.seconds + Math.max(0, Math.floor((s.clock.now() - at) / 1000))

/** D19's line, from the last `busy` answer. */
const waiting = (s: Carry, last: Building, at: number): LineOf<"D19"> => ({
  id: "D19",
  server: serverOf(s),
  app: last.app,
  seconds: secondsNow(s, last, at),
  limit: last.limit,
})

/**
 * `busy` with `building` (CL7 step 12; plan item 29 (a)). The first time:
 * the pieces of the builds the runner does not keep are sent (`stageNotKept`),
 * the stage row goes to Building, and D19 is said. Each later time, the
 * bound is looked at: once it has run out, E15 or E15a. Then a pause of 10
 * seconds at most, after which `deploy` is sent again.
 */
async function waitFor(s: Carry, building: Building): Promise<void> {
  const at = s.clock.now()
  // That build's remaining limit, at the first answer that named it.
  s.until ??= at + Math.max(0, building.limit - building.seconds) * 1000
  if (s.waited === undefined) {
    try {
      await stageNotKept(s)
    } catch (error) {
      if (s.stopped) throw stop(s, { id: "D14" })
      if (!isDrop(error)) throw forgetting(s, error)
      await reopen(s)
      return
    }
    s.waited = { last: building, at }
    s.callbacks.stage?.("building", s.c.info)
    const line = waiting(s, building, at)
    if (s.callbacks.live !== undefined) s.callbacks.live(line)
    else s.callbacks.line?.(line)
  } else {
    s.waited = { last: building, at }
    if (at >= s.until) throw stop(s, ranOut(s, building))
    s.callbacks.live?.(waiting(s, building, at))
  }
  await pause(s, Math.min(WAIT_EVERY_MS, Math.max(0, s.until - s.clock.now())))
}

/**
 * `builds` with `check` for this deploy's keys, then each piece of the
 * builds not reported `kept`, and not staged in this run already, sent with
 * `pack`, which never waits for a build (FR-044).
 */
async function stageNotKept(s: Carry): Promise<void> {
  const signed = s.c.signed!
  const { app } = s.c.going.plan
  s.phase = "uploading"
  const answer = await s.link.session.request("builds", RunnerBuildsSchema, {
    input: { apps: [app], check: signed.map((build) => build.key) },
  })
  const check =
    "apps" in answer && Object.hasOwn(answer.apps, app)
      ? answer.apps[app]!.check
      : undefined
  if (check === undefined) throw new CliError(UNEXPECTED)
  const wanted = signed
    .filter((build) => check[build.key] !== "kept")
    .flatMap((build) => [
      ...build.pack.chunks,
      ...(build.builder.name === "railpack" ? [build.builder.plan.piece] : []),
    ])
    .filter((fingerprint) => !s.staged.has(fingerprint))
  if (wanted.length > 0) await sendRound(s, wanted)
}

/**
 * Once the wait has run out (CL7, "The answer"): E15 while the last answer
 * says a build runs within its limit; else E15a, for a build being stopped
 * (phase `stopping`, or `building` at or past its limit) or the app starting
 * after its build.
 */
function ranOut(s: Carry, last: Building): LineOf<"E15" | "E15a"> {
  const server = serverOf(s)
  if (last.phase === "building" && last.seconds < last.limit)
    return {
      id: "E15",
      server,
      app: last.app,
      seconds: last.seconds,
      limit: last.limit,
    }
  return {
    id: "E15a",
    server,
    app: last.app,
    phase: last.phase === "starting" ? "starting" : "stopping",
  }
}

/** A pause of the wait, `ms` long, which Ctrl-C ends at once with D14. */
async function pause(s: Carry, ms: number): Promise<void> {
  s.phase = "waiting"
  await Promise.race([
    s.clock.sleep(ms),
    new Promise<void>((resolve) => (s.wake = resolve)),
  ])
  if (s.stopped) throw stop(s, { id: "D14" })
}
