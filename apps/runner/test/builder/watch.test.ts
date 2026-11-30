/**
 * The time limit and the stop (specs/016-build-from-source, T083;
 * contracts/runner.md RB10; FR-039, FR-045): a build still running at its
 * limit is asked to stop and killed after the grace; under S its `building`
 * becomes `stopping` with the time; then Docker's record of the build is
 * waited for, and one still running after the wait is said so, for the
 * deploy to keep `building` and the ref file. Docker is the stand-in
 * (`test/support/docker/`), its build clients real processes; the bounds
 * are milliseconds. Real Docker: check L5 on both stores, and B4's 30-second
 * limit.
 */
import { afterEach, beforeAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"

import { refFile, refsNow } from "../../src/builder/history"
import { recordEnded, watchBuild } from "../../src/builder/watch"
import type { BuildWorld } from "../support/docker/build-client"
import {
  fakeClient,
  makeTeam,
  place,
  plenty,
  startClient,
  stateOf,
  stopClients,
  teamWatch,
  TOKEN,
  type Team,
} from "./watch-world"

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

const saved = process.env.ZEKNO_DOCKER
afterEach(() => {
  if (saved === undefined) delete process.env.ZEKNO_DOCKER
  else process.env.ZEKNO_DOCKER = saved
  stopClients()
})

let team: Team
beforeAll(async () => {
  team = await makeTeam()
})

/** The watch's input for `w`, with millisecond bounds and plenty of disk. */
const inputOf = (
  w: BuildWorld,
  client: Parameters<typeof watchBuild>[0]["client"],
  limitMs: number,
  bounds: Parameters<typeof watchBuild>[0]["bounds"] = {}
) => ({
  dir: w.home,
  run: TOKEN,
  client,
  startedAt: Date.now(),
  limitMs,
  places: [w.home],
  statfs: plenty(),
  team: teamWatch(team),
  bounds: {
    everyMs: 100,
    graceMs: 1000,
    waitMs: 5000,
    lookEveryMs: 100,
    ...bounds,
  },
})

/** The Docker calls made since `from`, each as its words. */
const callsSince = (w: BuildWorld, from: number) =>
  w.docker
    .calls()
    .slice(from)
    .map((call) => call.args)

describe("the time limit (RB10)", () => {
  test("a hanging step is stopped at the limit: asked, it stops; building becomes stopping with the time; its record is waited for and the ref file stays for B2", async () => {
    const w = place(team, { hang: true })
    const { child, client } = await startClient(w)
    const [ref] = refsNow(w.home)
    const from = w.docker.calls().length
    const input = inputOf(w, client, 400)

    const watched = await watchBuild(input)
    expect(watched).toEqual({
      outcome: "stopped",
      reason: "time_limit",
      ref: ref!,
      settled: true,
    })
    expect(Date.now() - input.startedAt).toBeGreaterThanOrEqual(400)
    // Asked with SIGTERM, it stopped as buildx does: no kill was needed.
    expect(await child.exited).toBe(130)
    expect(child.signalCode).toBeNull()

    const state = stateOf(w)
    expect(state.building).toMatchObject({
      phase: "stopping",
      run: TOKEN,
      stopped: expect.stringMatching(ISO),
    })
    // The number stays used, and nothing else of the state changed.
    expect(state.lastSequence).toEqual({ web: 1 })
    expect(state.builds).toEqual({})

    // Only looks at the record, none under S (RB1); B2 removes it, not the watch.
    const calls = callsSince(w, from)
    expect(calls.length).toBeGreaterThan(0)
    expect(
      calls.every(
        (call) => call === `buildx history inspect --builder default ${ref!.id}`
      )
    ).toBe(true)
    expect(
      w.docker
        .calls()
        .slice(from)
        .every((call) => !call.stateLock)
    ).toBe(true)
    expect(existsSync(refFile(ref!))).toBe(true)
  }, 60_000)

  test("a client ignoring SIGTERM is killed once the grace has passed", async () => {
    const w = place(team, { hang: true, ignoreTerm: true })
    const { child, client } = await startClient(w)
    const input = inputOf(w, client, 300, { graceMs: 600 })

    const watched = await watchBuild(input)
    expect(watched).toMatchObject({
      outcome: "stopped",
      reason: "time_limit",
      settled: true,
    })
    // The limit, then the whole grace before the kill.
    expect(Date.now() - input.startedAt).toBeGreaterThanOrEqual(900)
    await child.exited
    expect(child.signalCode).toBe("SIGKILL")
    expect(stateOf(w).building).toMatchObject({ phase: "stopping" })
  }, 60_000)

  test("a record still running after the wait: not settled, the ref named, the ref file and building with phase stopping kept", async () => {
    const w = place(team, { hang: true, recordRuns: "forever" })
    const { child, client } = await startClient(w)
    const [ref] = refsNow(w.home)
    const input = inputOf(w, client, 300, { waitMs: 700 })

    const watched = await watchBuild(input)
    expect(watched).toEqual({
      outcome: "stopped",
      reason: "time_limit",
      ref: ref!,
      settled: false,
    })
    // The limit, then the whole wait.
    expect(Date.now() - input.startedAt).toBeGreaterThanOrEqual(1000)
    expect(await child.exited).toBe(130)
    expect(existsSync(refFile(ref!))).toBe(true)
    expect(stateOf(w).building).toMatchObject({
      phase: "stopping",
      run: TOKEN,
      stopped: expect.stringMatching(ISO),
    })
  }, 60_000)

  test("a record that runs on a little past the stop is waited for, then settled", async () => {
    const w = place(team, { hang: true, recordRuns: 1 })
    const { client } = await startClient(w)
    const input = inputOf(w, client, 200)

    const watched = await watchBuild(input)
    expect(watched).toMatchObject({ outcome: "stopped", settled: true })
    // Its record ran on a second past the client's end.
    expect(Date.now() - input.startedAt).toBeGreaterThanOrEqual(1200)
  }, 60_000)

  test("a build that ends before its limit is `ended`, with its status: nothing stopped, nothing written, no Docker call", async () => {
    const w = place(team)
    const before = stateOf(w)
    const { child, client } = await startClient(w)
    const from = w.docker.calls().length

    expect(await watchBuild(inputOf(w, client, 60_000))).toEqual({
      outcome: "ended",
      code: 0,
    })
    expect(child.signalCode).toBeNull()
    expect(stateOf(w)).toEqual(before)
    expect(callsSince(w, from)).toEqual([])
  }, 60_000)

  test("a build that fails by itself before its limit is `ended` with its status", async () => {
    const w = place(team, { fail: "step" })
    const { client } = await startClient(w)
    expect(await watchBuild(inputOf(w, client, 60_000))).toEqual({
      outcome: "ended",
      code: 1,
    })
    expect(stateOf(w).building).toMatchObject({ phase: "building" })
  }, 60_000)
})

describe("the stop, with a client that is not a process", () => {
  test("SIGTERM first, SIGKILL only once the grace has passed", async () => {
    const w = place(team)
    const fake = fakeClient({ endsOn: "SIGKILL" })
    const input = inputOf(w, fake.client, 100, { graceMs: 400 })
    expect(await watchBuild(input)).toEqual({
      outcome: "stopped",
      reason: "time_limit",
      ref: undefined,
      settled: true,
    })
    expect(fake.signals.map((each) => each.signal)).toEqual([
      "SIGTERM",
      "SIGKILL",
    ])
    expect(fake.signals[1]!.at - fake.signals[0]!.at).toBeGreaterThanOrEqual(
      400
    )
  }, 60_000)

  test("a stopped client with no ref file gets no wait: no Docker call", async () => {
    const w = place(team)
    const from = w.docker.calls().length
    const fake = fakeClient()
    const input = inputOf(w, fake.client, 100, { waitMs: 60_000 })
    const started = Date.now()
    expect(await watchBuild(input)).toEqual({
      outcome: "stopped",
      reason: "time_limit",
      ref: undefined,
      settled: true,
    })
    expect(callsSince(w, from)).toEqual([])
    // Far less than the wait it was given.
    expect(Date.now() - started).toBeLessThan(30_000)
    expect(stateOf(w).building).toMatchObject({ phase: "stopping" })
  }, 60_000)

  test("a client not seen to end even after SIGKILL: not settled, and no record looked at", async () => {
    const w = place(team)
    const from = w.docker.calls().length
    const fake = fakeClient({ endsOn: "never" })
    const input = inputOf(w, fake.client, 100, {
      graceMs: 200,
      goneWithinMs: 300,
    })
    expect(await watchBuild(input)).toEqual({
      outcome: "stopped",
      reason: "time_limit",
      ref: undefined,
      settled: false,
    })
    expect(fake.signals.map((each) => each.signal)).toEqual([
      "SIGTERM",
      "SIGKILL",
    ])
    expect(callsSince(w, from)).toEqual([])
    expect(stateOf(w).building).toMatchObject({ phase: "stopping" })
  }, 60_000)

  test("a client /usr/bin/timeout stopped at the limit (status 124) is the time limit's stop: nothing more to signal", async () => {
    const w = place(team)
    const fake = fakeClient()
    setTimeout(() => fake.end(124), 100)
    expect(await watchBuild(inputOf(w, fake.client, 60_000))).toEqual({
      outcome: "stopped",
      reason: "time_limit",
      ref: undefined,
      settled: true,
    })
    expect(fake.signals).toEqual([])
    expect(stateOf(w).building).toMatchObject({ phase: "stopping" })
  }, 60_000)

  test("a client that built, and ended just as its limit came, is `ended`: nothing signalled, nothing written", async () => {
    const built = place(team)
    const done = fakeClient()
    done.end(0)
    expect(await watchBuild(inputOf(built, done.client, 0))).toEqual({
      outcome: "ended",
      code: 0,
    })
    expect(done.signals).toEqual([])
    expect(stateOf(built).building).toMatchObject({ phase: "building" })
  }, 60_000)

  test("a stop already marked keeps its time, and a building of another run is left as it is", async () => {
    const w = place(team)
    const first = fakeClient()
    await watchBuild(inputOf(w, first.client, 0))
    const stopped = stateOf(w).building!.stopped
    expect(stopped).toMatch(ISO)
    await Bun.sleep(5)
    const second = fakeClient()
    await watchBuild({ ...inputOf(w, second.client, 0) })
    expect(stateOf(w).building!.stopped).toBe(stopped)

    const other = place(team)
    const fake = fakeClient()
    await watchBuild({
      ...inputOf(other, fake.client, 0),
      run: "f".repeat(32),
    })
    expect(stateOf(other).building).toMatchObject({
      phase: "building",
      stopped: null,
    })
  }, 60_000)
})

describe("recordEnded", () => {
  test("no ref: no wait, no Docker call", async () => {
    const w = place(team)
    const from = w.docker.calls().length
    expect(await recordEnded(undefined, { waitMs: 60_000 })).toBe(true)
    expect(callsSince(w, from)).toEqual([])
  })
})
