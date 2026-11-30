/**
 * A deploy whose build fails, against the real runner program in a session
 * and the stand-in for Docker (specs/016-build-from-source, T095;
 * contracts/runner.md RB3 B1, B2 and the bullets under its table, RB6,
 * RB9 to RB12, RB16 and "Tests" second bullet; quickstart.md US3; FR-031,
 * FR-031a, FR-039, FR-040, FR-043, FR-067, SC-005, SC-007, SC-012).
 *
 * Each starts from an app whose built deploy runs, then sends a deploy of
 * changed code whose build fails: `step_failed` (with its `build_error`),
 * `out_of_memory` (a step killed, exit 137), `wrong_processor`,
 * `time_limit`, `out_of_disk` (the builder's error, and a stand-in figure
 * read during the build) and `cache_used` (a fresh build). Each uses the
 * number, never reaches `up`, leaves the running deploy, its image, its
 * record and its Compose text as they were, removes Docker's record of the
 * build and every image the deploy tagged, and leaves nothing of the code
 * or of what the builder printed under `<home>`.
 *
 * The figure for the disk can only be given in this process: the deploy
 * whose disk falls below the floor during its build runs here, as a
 * session runs it, with RB10's bounds in milliseconds, as
 * `start-limit.test.ts` passes its own limit.
 */
import { afterEach, describe, expect, test } from "bun:test"
import {
  builtImageName,
  LIMITS,
  parseMessage,
  RunnerReportSchema,
} from "@workspace/core"
import { join } from "node:path"

import { refsNow } from "../../src/builder/history"
import type { WatchBounds } from "../../src/builder/watch"
import { deploy } from "../../src/commands/deploy"
import type { BuildFrame } from "../../src/commands/deploy-build"
import type { StatFs } from "../../src/disk/free"
import { APP, ready, stateOf, type Ready } from "../support/build-checks"
import {
  deployWith,
  holding,
  linesOf,
  sendThrough,
  statesOf,
  type DeployChange,
} from "../support/build-deploys"
import { file, project } from "../support/code-packs"
import { strayTags } from "../support/docker/model"
import { filesUnder } from "../support/helpers"

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
/** Two deploys, a build and the runner's steps around them, on a loaded machine. */
const TEST_MS = 60_000

const NAMES = ["ZEKNO_DOCKER", "ZEKNO_RUNNER_UNPACKED"]
const saved = Object.fromEntries(NAMES.map((name) => [name, process.env[name]]))
afterEach(() => {
  for (const name of NAMES)
    if (saved[name] === undefined) delete process.env[name]
    else process.env[name] = saved[name]
})

/** A text placed in the code of the deploy that fails: it must reach no file under `<home>` (SC-007). */
const MARKER = `zekno-t095-marker-${crypto.randomUUID()}`
/** The code of the deploy that fails: the project with the marker in one file more. */
const markedProject = () => [
  ...project(),
  file("src/marker.ts", `export const marker = "${MARKER}"\n`),
]

type Entry = Record<string, unknown>
const webOf = (state: Record<string, unknown>) =>
  (state.builds as Record<string, Entry>)[APP]!

/**
 * A runner whose app `web` runs a built deploy (number 2), and what a
 * failed deploy must leave as it is: the state, the Compose text, the
 * build records in `kept/`, and the running deploy's image.
 */
async function runningBuilt() {
  const w = await ready()
  const first = await deployWith(w)
  expect((await sendThrough(w, w.docker.path, first.input)).result).toEqual({
    outcome: "started",
    app: APP,
    sequence: 2,
  })
  const key = first.keys[0]!
  return {
    w,
    was: {
      key,
      state: stateOf(w.home),
      apps: filesUnder(join(w.home, "apps")),
      kept: filesUnder(join(w.home, "kept")),
      image: w.docker
        .model()
        .images.find((each) => each.tag === builtImageName(APP, key))!,
    },
  }
}
type Was = Awaited<ReturnType<typeof runningBuilt>>["was"]

/** A deploy of the marked code against number 2, its pieces staged; each build as `builds` says. */
const failingDeploy = (w: Ready, builds?: DeployChange["builds"]) =>
  deployWith(w, { previous: 2, files: markedProject(), builds })

/** Sends `input` to the runner program, giving its events, its result and the Docker calls it made. */
async function sent(w: Ready, input: unknown) {
  const calls = w.docker.calls().length
  const { events, result } = await sendThrough(w, w.docker.path, input)
  const made = w.docker
    .calls()
    .slice(calls)
    .map((call) => call.args)
  return { events, result, made }
}

/**
 * What every failed build leaves: the answer of RB16's reason for the key,
 * a report zekno reads; the build's states `building` then `failed`; the
 * number used; no `up`; the running deploy, its image, its record and its
 * Compose text as they were, `last` written and `building` cleared;
 * Docker's record removed and its ref file gone; no piece, no work folder,
 * no tag the state does not name; and none of `printed`, each a text of a
 * line the builder printed, nor the marker of the code, under `<home>`.
 */
function failedLeavingRunning(
  w: Ready,
  was: Was,
  outcome: {
    key: string
    result: Record<string, unknown>
    events: Record<string, unknown>[]
    made: string[]
    build: Record<string, unknown>
    printed: string[]
  }
) {
  const { key, result, events, made } = outcome
  expect(result).toEqual({
    outcome: "build_failed",
    app: APP,
    sequence: 3,
    build: { key, ...outcome.build },
  })
  expect(parseMessage(RunnerReportSchema, result).ok).toBe(true)
  expect(statesOf(events)).toEqual([
    { event: "build", key, state: "building" },
    { event: "build", key, state: "failed" },
  ])
  expect(made.some((args) => args.startsWith("compose "))).toBe(false)
  expect(made.some((args) => args.startsWith("buildx history rm "))).toBe(true)

  const state = stateOf(w.home)
  expect(state.lastSequence).toEqual({ [APP]: 3 })
  expect(state.building).toBeNull()
  expect(webOf(state)).toEqual({
    ...webOf(was.state),
    last: {
      sequence: 3,
      outcome: "build_failed",
      reason: outcome.build.reason,
      at: expect.stringMatching(ISO),
    },
  })
  expect(filesUnder(join(w.home, "apps"))).toEqual(was.apps)
  expect(filesUnder(join(w.home, "kept"))).toEqual(was.kept)
  expect(w.docker.model().images).toEqual([was.image])
  expect(strayTags(w.docker.model(), state as never)).toEqual([])

  expect(w.docker.model().records.every((record) => record.deleted)).toBe(true)
  expect(refsNow(w.home)).toEqual([])
  for (const place of ["packs", "building", "buildx"])
    expect(filesUnder(join(w.home, place))).toEqual([])
  expect(filesUnder(w.unpacked)).toEqual([])

  const lines = linesOf(events)
  for (const text of outcome.printed) {
    expect(lines.some((line) => line.includes(text))).toBe(true)
    expect(holding(w.home, text)).toEqual([])
  }
  expect(holding(w.home, MARKER)).toEqual([])
}

describe("a build that fails: the running deploy stays", () => {
  test(
    "step_failed: the failed step said once as build_error, just before failed",
    async () => {
      const { w, was } = await runningBuilt()
      w.docker.script({ build: { fail: "step" } })
      const failing = await failingDeploy(w)
      const key = failing.keys[0]!
      const { events, result, made } = await sent(w, failing.input)
      const errors = events.filter((event) => event.event === "build_error")
      expect(errors).toEqual([
        {
          event: "build_error",
          key,
          step: expect.stringContaining("RUN npm ci"),
          error: expect.stringContaining("exit code: 1"),
        },
      ])
      expect(events.indexOf(errors[0]!)).toBe(events.length - 2)
      failedLeavingRunning(w, was, {
        key,
        result,
        events,
        made,
        build: { reason: "step_failed" },
        printed: ["npm error code E404", "RUN npm ci"],
      })
    },
    TEST_MS
  )

  test(
    "out_of_memory: a step killed with exit code 137; no build_error, which only step_failed says",
    async () => {
      const { w, was } = await runningBuilt()
      w.docker.script({ build: { fail: "killed" } })
      const failing = await failingDeploy(w)
      const { events, result, made } = await sent(w, failing.input)
      expect(events.some((event) => event.event === "build_error")).toBe(false)
      failedLeavingRunning(w, was, {
        key: failing.keys[0]!,
        result,
        events,
        made,
        build: { reason: "out_of_memory" },
        printed: ["Killed", "exit code: 137"],
      })
    },
    TEST_MS
  )

  test(
    "wrong_processor: an image of another processor, both named; the image it tagged removed",
    async () => {
      const { w, was } = await runningBuilt()
      w.docker.script({ build: { arch: "arm64" } })
      const failing = await failingDeploy(w)
      const key = failing.keys[0]!
      const { events, result, made } = await sent(w, failing.input)
      expect(made).toContain(`image rm ${builtImageName(APP, key)}`)
      failedLeavingRunning(w, was, {
        key,
        result,
        events,
        made,
        build: {
          reason: "wrong_processor",
          arch: { image: "arm64", server: "amd64" },
        },
        printed: ["added 42 packages", "RUN npm ci"],
      })
    },
    TEST_MS
  )

  test(
    "cache_used: a fresh build that showed a cached step; the image it tagged removed, no generation recorded",
    async () => {
      const { w, was } = await runningBuilt()
      w.docker.script({ build: { cachedStep: true } })
      const failing = await failingDeploy(w, [{ fresh: 3 }])
      const key = failing.keys[0]!
      const { events, result, made } = await sent(w, failing.input)
      const [, build] = w.docker.model().builds
      expect(build!.args).toContain("--no-cache")
      expect(made).toContain(`image rm ${builtImageName(APP, key)}`)
      failedLeavingRunning(w, was, {
        key,
        result,
        events,
        made,
        build: { reason: "cache_used" },
        printed: ["CACHED", "RUN npm ci"],
      })
    },
    TEST_MS
  )

  test(
    "time_limit: a step that never ends, stopped at the signed limit of three seconds",
    async () => {
      const { w, was } = await runningBuilt()
      w.docker.script({ build: { hang: true } })
      // Three seconds, so that on a loaded machine the stand-in has started and reached its step before the limit.
      const failing = await failingDeploy(w, [{ timeout: 3 }])
      const began = Date.now()
      const { events, result, made } = await sent(w, failing.input)
      expect(Date.now() - began).toBeGreaterThanOrEqual(3000)
      const [, build] = w.docker.model().builds
      expect(build!.ended).toBe("stopped")
      failedLeavingRunning(w, was, {
        key: failing.keys[0]!,
        result,
        events,
        made,
        build: { reason: "time_limit" },
        printed: ["still building 0"],
      })
    },
    TEST_MS
  )

  test(
    "out_of_disk: the builder's error says no space was left on the device",
    async () => {
      const { w, was } = await runningBuilt()
      w.docker.script({ build: { fail: "no_space" } })
      const failing = await failingDeploy(w)
      const { events, result, made } = await sent(w, failing.input)
      failedLeavingRunning(w, was, {
        key: failing.keys[0]!,
        result,
        events,
        made,
        build: { reason: "out_of_disk" },
        printed: ["ENOSPC"],
      })
    },
    TEST_MS
  )
})

/** Every place a build writes to has 4 TiB free. */
const PLENTY = { bavail: 2 ** 30, bsize: 4096 }
/** One block free: below the floor. */
const FULL = { bavail: 1, bsize: 4096 }
/**
 * RB10's bounds: the disk is read every 100 ms; the grace before SIGKILL is
 * the contract's 2 seconds and the wait for a record 10, so a loaded machine
 * still stops the client as asked and sees its record end.
 */
const BOUNDS: WatchBounds = {
  everyMs: 100,
  graceMs: 2000,
  waitMs: 10_000,
  lookEveryMs: 100,
  lookMs: 10_000,
  goneWithinMs: 10_000,
}

describe("a build that fails: the disk falls below the floor during it", () => {
  test(
    "out_of_disk (a stand-in figure): the client stopped once the figure is below the floor; the running deploy stays",
    async () => {
      const { w, was } = await runningBuilt()
      w.docker.script({ build: { hang: true } })
      const failing = await failingDeploy(w)
      // The disk holds at K14c, and falls below the floor once the step has printed its first line, so that
      // on a loaded machine the watch never stops the client before it reached the step.
      const events: BuildFrame[] = []
      const building = () =>
        linesOf(events as Record<string, unknown>[]).some((line) =>
          line.includes("still building 0")
        )
      let read = 0
      let low = 0
      const statfs: StatFs = () => {
        read++
        if (!building()) return PLENTY
        low++
        return FULL
      }
      expect(FULL.bavail * FULL.bsize).toBeLessThan(LIMITS.diskFloorBytes)
      process.env.ZEKNO_DOCKER = w.docker.path
      process.env.ZEKNO_RUNNER_UNPACKED = w.unpacked

      const calls = w.docker.calls().length
      const result = await deploy(
        w.home,
        JSON.stringify(failing.input),
        undefined,
        undefined,
        undefined,
        {
          onBuild: (event) => events.push(event),
          statfs,
          bounds: BOUNDS,
          timeoutProgram: null,
        }
      )
      const made = w.docker
        .calls()
        .slice(calls)
        .map((call) => call.args)
      expect(read).toBeGreaterThan(low)
      expect(low).toBeGreaterThan(0)
      const [, build] = w.docker.model().builds
      expect(build!.ended).toBe("stopped")
      failedLeavingRunning(w, was, {
        key: failing.keys[0]!,
        result: result as Record<string, unknown>,
        events: events as Record<string, unknown>[],
        made,
        build: { reason: "out_of_disk" },
        printed: ["still building 0"],
      })
    },
    TEST_MS
  )
})
