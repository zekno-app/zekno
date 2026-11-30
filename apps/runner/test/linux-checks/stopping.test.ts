/**
 * Check L5, asserting through the runner's restart path (specs/016-build-
 * from-source, T160; contracts/runner.md RB7 "The client's time limit" and
 * RB15; quickstart.md US3, "Linux stand-in (L5)"; item 27 (a), as L5
 * settled it on 2026-11-28). It runs only in the Linux stand-in `gate.ts`
 * names; without ZEKNO_LINUX_SERVER it prints its one skip line. In `checks`
 * at the floor on both stores.
 *
 * One runner of the check's own (`through-runner/`), set up for a team made
 * in the run; each deploy signed in the test and sent to a session started
 * in the background (`background.ts`), so the runner can be killed with
 * SIGKILL while the deploy holds the number. Four kills, each followed by
 * what must take the build up:
 *
 * 1. During a silent step (a 600-second limit): the client is
 *    `/usr/bin/timeout -k 2 <seconds left> docker buildx build ...`, the list
 *    after `docker` the one args.ts builds, and it outlives its runner; the
 *    next request that takes the deploy lock, the same deploy sent again
 *    (`replayed`), takes it up.
 * 2. During a silent step signed with a 30-second limit: no request comes,
 *    and the client stops at its limit by `timeout` alone; then `status`
 *    alone, asked until the build is cleared, takes it up.
 * 3. Between the number and the client's start (the runner stopped with
 *    SIGSTOP the moment its state holds the build, then killed): the next
 *    request that takes the deploy lock takes it up.
 * 4. The same, taken up by `status` alone.
 *
 * After each: no process carries the run token, Docker's record of the
 * build is gone and its ref file too, no image of the run is left, and the
 * state's build is cleared with `last` recording `runner_restarted`. It
 * prints its record line, `L5 <engine> <store>: ...`, then asserts. Every
 * command runs in the stand-in; it stops every process of the runs it
 * started, and removes what it and the runner made, by name, also after a
 * failure.
 */
import { describe, expect, test } from "bun:test"

import { BASE, buildLines, requestLine, RUNNER } from "../support/real-build"
import { policyListed } from "../support/linux-server/build-runs/builder-output"
import { newRunToken } from "../support/linux-server/build-runs/rb7"
import {
  alive,
  stopTagged,
  tagged,
} from "../support/linux-server/build-runs/stand-in-processes"
import {
  expectedList,
  silentFiles,
  timeoutClientOf,
  workOf,
} from "../support/linux-server/checks/stopping-client"
import { gate } from "../support/linux-server/gate"
import { record } from "../support/linux-server/jobs/record"
import type { InStandIn } from "../support/linux-server/build-runs/rb7"
import {
  cmdlineOf,
  framesSoFar,
  frozenAt,
  killNow,
  launch,
  pidOf,
} from "../support/linux-server/through-runner/background"
import {
  builtTags,
  readsEnv,
  recordCount,
  refFiles,
  sessionOf,
  stateNow,
} from "../support/linux-server/through-runner/calls"
import {
  lastBuildOf,
  tagOf,
} from "../support/linux-server/through-runner/places"
import {
  throughRunner,
  type RunnerWorld,
} from "../support/linux-server/through-runner/world"

const CHECK = "L5"
const open = gate(CHECK)
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
const ROOT = "/tmp/zekno-check-stopping-runner"
const APP = "check-stopping"
/** How long the silent step sleeps: longer than any wait here. */
const STEP_SECONDS = 300
/** The signed limit of check 2, which `timeout` must hold alone. */
const SHORT_LIMIT = 30
/** Grace past the limit and `-k 2`, for the looks every second and a loaded machine. */
const LIMIT_SLACK_MS = 20_000

type Building = { sequence: number; run: string; phase: string }

type Killed = {
  readonly key: string
  readonly sequence: number
  readonly run: string
  /** The same deploy's session text with no piece, to send it again. */
  readonly again: string
  /** The client's arguments, read before the kill (checks 1 and 2). */
  readonly cmdline?: readonly string[]
  /** What carried the run token a moment after the kill. */
  readonly outlived: readonly string[]
  /** Checks 3 and 4: the tries until the runner was stopped before any client started. */
  readonly tries?: number
  /** Check 2: seconds from first seeing the client to its end, with no request. */
  readonly stoppedAfter?: number
}

type Recovered = {
  readonly answer?: Record<string, unknown>
  readonly statuses?: number
  readonly carrying: readonly string[]
  readonly building: unknown
  readonly last: Record<string, unknown> | null
  readonly records: number
  readonly refs: readonly string[]
  readonly image: boolean
}

const entryOf = (token: string) => `ZEKNO_BUILD_RUN=${token}`

/** The processes alive that carry `token`. */
const carrying = async (run: InStandIn, token: string) =>
  (await tagged(run, [entryOf(token)])).filter(alive)

/** Looks every half second until `ready` gives a value, up to `ms`; throws `why` past it. */
async function until<T>(
  ms: number,
  why: string,
  ready: () => Promise<T | undefined>
): Promise<T> {
  const end = performance.now() + ms
  for (;;) {
    const value = await ready()
    if (value !== undefined) return value
    if (performance.now() > end) throw new Error(why)
    await Bun.sleep(500)
  }
}

/** The check's world and what it started, so everything is stopped whatever happens. */
function stopping(run: InStandIn, world: RunnerWorld) {
  const tokens: string[] = []
  const runners: number[] = []
  let count = 0

  const building = async (): Promise<Building | undefined> => {
    const state = await stateNow(run, world.places)
    const now = state.building as Building | null
    return now === null ? undefined : now
  }

  /** A deploy whose step prints nothing, sent in the background; its runner's pid. */
  async function send(limit: number, freeze: boolean) {
    const token = newRunToken().slice(0, 12)
    const signed = await world.sign(
      APP,
      silentFiles(BASE, token, STEP_SECONDS),
      {
        timeout: limit,
      }
    )
    count += 1
    const files = await launch(
      run,
      world.places,
      `deploy-${count}`,
      signed.text(),
      {
        freeze,
      }
    )
    const pid = await pidOf(run, files)
    runners.push(pid)
    return { token, signed, files, pid }
  }

  /** Checks 1 and 2: killed while the client runs the silent step. */
  async function duringStep(limit: number): Promise<Killed> {
    const { token, signed, files, pid } = await send(limit, false)
    const seen = await until(
      5 * MINUTE,
      "the silent step never ran",
      async () => {
        const now = await building()
        if (now === undefined) return undefined
        if (!tokens.includes(now.run)) tokens.push(now.run)
        const holders = await carrying(run, now.run)
        const lines = buildLines((await framesSoFar(run, files)).events)
        const step = lines.some((line) => line.includes(`RUN : ${token}`))
        return holders.length > 0 && step ? { now, holders } : undefined
      }
    )
    const firstSeen = performance.now()
    await Bun.sleep(5000)
    const client = (await carrying(run, seen.now.run)).find(
      (proc) => proc.comm === "timeout"
    )
    const cmdline =
      client === undefined ? undefined : await cmdlineOf(run, client.pid)
    await killNow(run, pid)
    world.used(APP, seen.now.sequence)
    await Bun.sleep(3000)
    const outlived = (await carrying(run, seen.now.run)).map(
      (proc) => proc.comm
    )
    let stoppedAfter: number | undefined
    if (limit === SHORT_LIMIT) {
      // No request arrives: only `timeout` can stop the client.
      await until(
        (SHORT_LIMIT + 2) * 1000 + LIMIT_SLACK_MS + 30_000,
        "the client outlived its signed limit with no request",
        async () =>
          (await carrying(run, seen.now.run)).length === 0 ? true : undefined
      )
      stoppedAfter = Math.round((performance.now() - firstSeen) / 1000)
    }
    return {
      key: signed.key,
      sequence: seen.now.sequence,
      run: seen.now.run,
      again: signed.text(false),
      cmdline,
      outlived,
      stoppedAfter,
    }
  }

  /** Checks 3 and 4: killed between the number and the client's start; tried again, taken up each time, while a client got there first. */
  async function beforeClient(
    takeUp: (killed: Killed) => Promise<Recovered>
  ): Promise<Killed> {
    for (let tries = 1; ; tries++) {
      const { signed, files, pid } = await send(600, true)
      await until(
        2 * MINUTE,
        "the runner was never stopped at its number",
        () => frozenAt(run, files)
      )
      const now = await building()
      if (now === undefined)
        throw new Error("the runner stopped with no build in its state")
      if (!tokens.includes(now.run)) tokens.push(now.run)
      // A client the runner had forked just before it stopped shows by now.
      await Bun.sleep(2000)
      const holders = (await carrying(run, now.run)).map((proc) => proc.comm)
      await killNow(run, pid)
      world.used(APP, now.sequence)
      const killed = {
        key: signed.key,
        sequence: now.sequence,
        run: now.run,
        again: signed.text(false),
        outlived: holders,
        tries,
      }
      if (holders.length === 0 || tries === 3) return killed
      await takeUp(killed)
    }
  }

  /** What is left of the killed deploy. */
  async function left(
    killed: Killed
  ): Promise<Omit<Recovered, "answer" | "statuses">> {
    const state = await stateNow(run, world.places)
    return {
      carrying: (await carrying(run, killed.run)).map((proc) => proc.comm),
      building: state.building,
      last: lastBuildOf(state, APP),
      records: (await recordCount(run, world.places)) - world.w.records,
      refs: await refFiles(run, world.places),
      image: (await builtTags(run, APP)).includes(tagOf(APP, killed.key)),
    }
  }

  /** The next request that takes the deploy lock: the same deploy sent again, with no piece; its number is used, so `replayed`. */
  async function byDeploy(killed: Killed): Promise<Recovered> {
    const frames = await sessionOf(run, world.places, killed.again, 5 * MINUTE)
    return { answer: frames.results.at(-1), ...(await left(killed)) }
  }

  /** `status` alone, asked every five seconds until the build is cleared, for up to three minutes. */
  async function byStatus(killed: Killed): Promise<Recovered> {
    let statuses = 0
    const end = performance.now() + 3 * MINUTE
    do {
      statuses += 1
      await sessionOf(run, world.places, requestLine("status"), 2 * MINUTE)
      if ((await building()) === undefined) break
      await Bun.sleep(5000)
    } while (performance.now() < end)
    return { statuses, ...(await left(killed)) }
  }

  /** Stops every runner started that still runs, and every process of the runs; gives those that would not stop. */
  async function stopAll(): Promise<string[]> {
    const stayed: string[] = []
    for (const pid of runners) {
      // Only while that pid is still the runner: a pid freed may be another process's now.
      const args = await cmdlineOf(run, pid)
      if (args?.includes(RUNNER)) await killNow(run, pid)
    }
    if (tokens.length > 0)
      for (const proc of await stopTagged(run, tokens.map(entryOf)))
        stayed.push(`process ${proc.pid} (${proc.comm})`)
    return stayed
  }

  return { duringStep, beforeClient, byDeploy, byStatus, stopAll }
}

type Seen = {
  readonly policyReset: boolean
  readonly checks: readonly {
    readonly name: string
    readonly killed: Killed
    readonly recovered: Recovered
  }[]
}

async function observe(run: InStandIn, world: RunnerWorld): Promise<Seen> {
  const help = await run([
    ...readsEnv(world.places),
    "docker",
    "buildx",
    "build",
    "--help",
  ])
  const s = stopping(run, world)
  const checks: Seen["checks"][number][] = []
  let failure: { error: unknown } | undefined
  try {
    const one = await s.duringStep(600)
    checks.push({
      name: "during a silent step, then the next deploy",
      killed: one,
      recovered: await s.byDeploy(one),
    })
    const two = await s.duringStep(SHORT_LIMIT)
    checks.push({
      name: "during a silent step with a 30-second limit, then status alone",
      killed: two,
      recovered: await s.byStatus(two),
    })
    const three = await s.beforeClient(s.byDeploy)
    checks.push({
      name: "between the number and the client, then the next deploy",
      killed: three,
      recovered: await s.byDeploy(three),
    })
    const four = await s.beforeClient(s.byStatus)
    checks.push({
      name: "between the number and the client, then status alone",
      killed: four,
      recovered: await s.byStatus(four),
    })
  } catch (error) {
    failure = { error }
  }
  // Whatever happened, no process of the runs is left before the world is removed.
  const stayed = await s.stopAll()
  if (failure !== undefined) throw failure.error
  if (stayed.length > 0)
    throw new Error(`L5 could not stop ${stayed.join(", ")}`)
  return { policyReset: policyListed(help.stdout), checks }
}

function seenWords(seen: Seen): string {
  return seen.checks
    .map(({ name, killed, recovered }) => {
      const client = timeoutClientOf(killed.cmdline ?? [])
      return [
        `${name}${killed.tries === undefined ? "" : ` (try ${killed.tries})`}:`,
        killed.cmdline === undefined
          ? "no client read"
          : client === undefined
            ? `the client ran as ${killed.cmdline.slice(0, 5).join(" ")}`
            : `the client ran under timeout -k 2 ${client.seconds}`,
        `after the kill ${killed.outlived.length === 0 ? "nothing carried the token" : `carried by ${killed.outlived.join(", ")}`}`,
        ...(killed.stoppedAfter === undefined
          ? []
          : [
              `it stopped ${killed.stoppedAfter} s after it was seen, with no request`,
            ]),
        recovered.answer === undefined
          ? `${recovered.statuses ?? 0} status requests`
          : `the deploy again answered ${String(recovered.answer.outcome)} ${String(recovered.answer.reason ?? "")}`,
        `then ${recovered.carrying.length} carrying the token, last ${String(recovered.last?.reason ?? recovered.last?.outcome ?? "none")}, ${recovered.records} records and ${recovered.refs.length} ref files left, ${recovered.image ? "an image" : "no image"}`,
      ].join(" ")
    })
    .join(" | ")
}

describe.skipIf(!open.ready)(
  "L5: a runner killed during its build, taken up by the next deploy and by status alone (asserts)",
  () => {
    test(
      "every client of the run stopped, its record and image gone, runner_restarted recorded; the client held to its limit by timeout",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const seen = await throughRunner(
          run,
          { root: ROOT, apps: [APP] },
          (world) => observe(run, world)
        )
        record(CHECK, seenWords(seen))

        for (const { name, killed, recovered } of seen.checks) {
          expect({
            name,
            ...recovered,
            answer: undefined,
            statuses: undefined,
          }).toEqual({
            name,
            answer: undefined,
            statuses: undefined,
            carrying: [],
            building: null,
            last: {
              sequence: killed.sequence,
              outcome: "build_failed",
              reason: "runner_restarted",
              at: expect.any(String),
            },
            records: 0,
            refs: [],
            image: false,
          })
          if (recovered.answer !== undefined)
            expect({ name, answer: recovered.answer }).toMatchObject({
              name,
              answer: { outcome: "refused", reason: "replayed" },
            })
        }
        const [one, two, three, four] = seen.checks
        for (const { killed } of [one!, two!]) {
          const client = timeoutClientOf(killed.cmdline ?? [])
          expect(client).toBeDefined()
          expect(client!.list).toEqual(
            expectedList({
              app: APP,
              key: killed.key,
              network: "default",
              context: "default",
              policyReset: seen.policyReset,
              work: workOf(client!.list) ?? "(no work folder)",
            })
          )
          // The silent step outlived its runner (item 27 (a)).
          expect(killed.outlived.length).toBeGreaterThan(0)
        }
        expect(
          timeoutClientOf(one!.killed.cmdline ?? [])!.seconds
        ).toBeLessThanOrEqual(600)
        expect(
          timeoutClientOf(two!.killed.cmdline ?? [])!.seconds
        ).toBeLessThanOrEqual(SHORT_LIMIT)
        expect(two!.killed.stoppedAfter!).toBeLessThanOrEqual(
          SHORT_LIMIT + 2 + LIMIT_SLACK_MS / 1000
        )
        for (const { killed } of [three!, four!])
          expect({
            tries: killed.tries,
            outlived: killed.outlived,
          }).toMatchObject({
            outlived: [],
          })
      },
      30 * MINUTE
    )
  }
)
