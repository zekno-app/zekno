/**
 * B1 and B2 of a deploy that builds (specs/016-build-from-source, T086;
 * contracts/runner.md RB3 B1, B2 and the bullets under its table, RB9 to
 * RB12, RB16; core.md CO10, CO11; FR-031a, FR-043, FR-070). The deploy runs
 * in this process, as a session runs it, against the stand-in for Docker,
 * with RB10's bounds in milliseconds and a free-space figure, as
 * `deploy-disk.test.ts` passes its own. Each failure uses the number, never
 * reaches `up`, removes Docker's record, the pieces, the work folder and
 * every image the deploy tagged, writes `last` and clears `building`, and
 * answers `build_failed` with the build's key and reason. The deploy
 * scenarios against the runner program are T095's.
 */
import { afterEach, describe, expect, test } from "bun:test"
import {
  builtImageName,
  createSigner,
  generateMemberKeyPair,
  parseMessage,
  proposeRoster,
  RunnerReportSchema,
} from "@workspace/core"

import { writeFileSync } from "node:fs"

import { refsNow } from "../../src/builder/history"
import {
  APP,
  FACTS_AND_DISK,
  stateFile,
  stateOf,
} from "../support/build-checks"
import {
  BOUNDS,
  deployOf,
  failedAndClean,
  ISO,
  keepEnv,
  send,
  states,
  world,
} from "../support/build-in-process"
import { buildDeployV2 } from "../support/deploy-v2"
import { runner, waitFor } from "../support/helpers"

afterEach(keepEnv())

describe("B1 and B2: a build that fails", () => {
  test("step_failed: its lines, one build_error, then failed; the answer names the key and the reason", async () => {
    const w = await world({ fail: "step" })
    const { input, keys } = await deployOf(w)
    const { answer, events, made } = await send(w, input)
    expect(answer).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: { key: keys[0]!, reason: "step_failed" },
    })
    expect(parseMessage(RunnerReportSchema, answer).ok).toBe(true)
    expect(events[0]).toEqual({
      event: "build",
      key: keys[0]!,
      state: "building",
    })
    expect(events.at(-1)).toEqual({
      event: "build",
      key: keys[0]!,
      state: "failed",
    })
    const errors = events.filter((event) => event.event === "build_error")
    expect(errors).toEqual([
      {
        event: "build_error",
        key: keys[0]!,
        step: expect.stringContaining("RUN npm ci"),
        error: expect.stringContaining("exit code: 1"),
      },
    ])
    expect(events.indexOf(errors[0]!)).toBe(events.length - 2)
    expect(
      events.filter((event) => event.event === "build_line").length
    ).toBeGreaterThan(0)
    // In order: K14b and K14c; after the number the leftover's look, the build, Docker's record removed; then R.
    expect(made).toEqual([
      ...FACTS_AND_DISK,
      `image inspect --format {{.Id}} ${builtImageName(APP, keys[0]!)}`,
      expect.stringMatching(/^buildx build --builder default /),
      expect.stringMatching(/^buildx history rm --builder default /),
      expect.stringMatching(/^buildx prune --builder default --force /),
    ])
    failedAndClean(w, made, "step_failed")
  }, 30_000)

  test("out_of_memory: a step killed with 137; no build_error, which only a step_failed says", async () => {
    const w = await world({ fail: "killed" })
    const { input, keys } = await deployOf(w)
    const { answer, events, made } = await send(w, input)
    expect(answer).toMatchObject({
      outcome: "build_failed",
      build: { key: keys[0]!, reason: "out_of_memory" },
    })
    expect(events.some((event) => event.event === "build_error")).toBe(false)
    failedAndClean(w, made, "out_of_memory")
  }, 30_000)

  test("reserved_image: a build RB7's source policy stopped, as RB16 reads it; no build_error, which only a step_failed says", async () => {
    const w = await world({ fail: "denied" })
    const { input, keys } = await deployOf(w)
    const { answer, events, made } = await send(w, input)
    expect(answer).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: { key: keys[0]!, reason: "reserved_image" },
    })
    expect(events.some((event) => event.event === "build_error")).toBe(false)
    failedAndClean(w, made, "reserved_image")
  }, 30_000)

  test("reserved_image: a base named by the digest of another app's built image, under another name (security review S1-1)", async () => {
    const other = `sha256:${"1".repeat(64)}`
    const w = await world({
      materials: [
        { uri: `pkg:docker/library/busybox@${other}`, digest: other },
      ],
    })
    const state = stateOf(w.home)
    const otherKey = "f".repeat(64)
    writeFileSync(
      stateFile(w.home),
      JSON.stringify({
        ...state,
        formats: { ...(state.formats as object), api: 2 },
        lastSequence: { ...(state.lastSequence as object), api: 1 },
        builds: {
          ...(state.builds as object),
          api: {
            running: null,
            images: [{ key: otherKey, manifest: other, config: other }],
            deploys: [{ sequence: 1, keys: [otherKey] }],
            drop: [],
            fresh: [],
            last: null,
          },
        },
      }),
      { mode: 0o600 }
    )
    const { input, keys } = await deployOf(w)
    const { answer, made } = await send(w, input)
    expect(answer).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: { key: keys[0]!, reason: "reserved_image" },
    })
    expect(made).toContain(`image rm ${builtImageName(APP, keys[0]!)}`)
    const builds = stateOf(w.home).builds as Record<string, { last: unknown }>
    expect(builds[APP]!.last).toMatchObject({ reason: "reserved_image" })
  }, 30_000)

  test("wrong_processor: the image of another processor, with both named; the image it tagged removed", async () => {
    const w = await world({ arch: "arm64" })
    const { input, keys } = await deployOf(w)
    const { answer, made } = await send(w, input)
    expect(answer).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: {
        key: keys[0]!,
        reason: "wrong_processor",
        arch: { image: "arm64", server: "amd64" },
      },
    })
    expect(parseMessage(RunnerReportSchema, answer).ok).toBe(true)
    expect(made).toContain(`image rm ${builtImageName(APP, keys[0]!)}`)
    failedAndClean(w, made, "wrong_processor")
  }, 30_000)

  test("cache_used: a fresh build that showed a cached step; the image it tagged removed", async () => {
    const w = await world({ cachedStep: true })
    const { input, keys } = await deployOf(w, [{ fresh: 2 }])
    const { answer, made } = await send(w, input)
    expect(answer).toMatchObject({
      outcome: "build_failed",
      build: { key: keys[0]!, reason: "cache_used" },
    })
    expect(made).toContain(`image rm ${builtImageName(APP, keys[0]!)}`)
    failedAndClean(w, made, "cache_used")
  }, 30_000)

  test("two builds, the second fails: the first's image is removed too, and nothing is recorded", async () => {
    const w = await world()
    w.docker.script({ nextBuilds: [{}, { fail: "step" }] })
    const { input, keys } = await deployOf(w, [{}, { network: "none" }])
    const { answer, events } = await send(w, input)
    expect(answer).toMatchObject({
      outcome: "build_failed",
      build: { key: keys[1]!, reason: "step_failed" },
    })
    expect(states(events)).toEqual([
      { event: "build", key: keys[0]!, state: "building" },
      { event: "build", key: keys[0]!, state: "built" },
      { event: "build", key: keys[1]!, state: "building" },
      { event: "build", key: keys[1]!, state: "failed" },
    ])
    expect(w.docker.model().images.map((image) => image.tag)).toEqual([])
    failedAndClean(w, [], "step_failed")
  }, 30_000)
})

describe("B1 and B2: a build the watches stop", () => {
  test("time_limit: a step that never ends, stopped at the signed limit", async () => {
    const w = await world({ hang: true })
    const { input, keys } = await deployOf(w, [{ timeout: 1 }])
    const started = Date.now()
    const { answer, made } = await send(w, input)
    expect(answer).toMatchObject({
      outcome: "build_failed",
      build: { key: keys[0]!, reason: "time_limit" },
    })
    expect(Date.now() - started).toBeGreaterThanOrEqual(1000)
    failedAndClean(w, made, "time_limit")
  }, 30_000)

  test("team_changed: a `sync` during the build that removes the signer stops it; the answer carries the team list's version", async () => {
    const w = await world({ hang: true })
    const bea = createSigner(generateMemberKeyPair().secretKey)
    const withBea = await proposeRoster({
      trust: w.newer.trust,
      members: [
        ...w.newer.trust.members,
        { name: "Bea", publicKey: bea.publicKey, role: "deployer" },
      ],
      signer: w.signer,
    })
    const rosters = [...w.newer.rosters, withBea.envelope]
    const { input, keys } = await deployOf(w, [{}], {
      signer: bea,
      trust: { trust: withBea.trust, rosters },
    })
    const sent = send(w, input)
    await waitFor(
      () => w.docker.model().builds.length > 0,
      "the build's start",
      20_000
    )
    const without = await proposeRoster({
      trust: withBea.trust,
      members: w.newer.trust.members,
      signer: w.signer,
    })
    expect(
      (
        await runner(w.home, w.docker.path, "sync", {
          rosters: [...rosters, without.envelope],
        })
      ).json
    ).toEqual({ outcome: "ok" })
    const { answer, made } = await sent
    expect(answer).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: {
        key: keys[0]!,
        reason: "team_changed",
        team: { version: without.trust.version },
      },
    })
    failedAndClean(w, made, "team_changed")
  }, 30_000)

  test("a record still running after the wait: build_failed with the reason, `building` kept at phase stopping, the ref file kept for RB15", async () => {
    const w = await world({ hang: true, recordRuns: "forever" })
    const { input, keys } = await deployOf(w, [{ timeout: 1 }])
    // The record never ends, so the wait runs out whatever its length.
    const { answer, made } = await send(w, input, {
      bounds: { ...BOUNDS, waitMs: 1500 },
    })
    expect(answer).toMatchObject({
      outcome: "build_failed",
      build: { key: keys[0]!, reason: "time_limit" },
    })
    expect(made.some((args) => args.startsWith("compose "))).toBe(false)
    const state = stateOf(w.home)
    expect(state.building).toMatchObject({
      sequence: 2,
      phase: "stopping",
      stopped: expect.stringMatching(ISO),
    })
    expect(
      (state.builds as Record<string, Record<string, unknown>>)[APP]!.last
    ).toMatchObject({ sequence: 2, reason: "time_limit" })
    expect(refsNow(w.home)).toHaveLength(1)
    expect(made.some((args) => args.startsWith("buildx history rm "))).toBe(
      false
    )
  }, 30_000)
})

describe("Docker's records left by an earlier build (RB12)", () => {
  test("one whose removal failed is removed at the next deploy, before anything else; with none left, no call", async () => {
    const w = await world()
    w.docker.script({ historyRmFails: 1 })
    const first = await deployOf(w)
    expect((await send(w, first.input)).answer).toMatchObject({
      outcome: "started",
      sequence: 2,
    })
    expect(refsNow(w.home)).toHaveLength(1)

    const { envelope, records } = await buildDeployV2({
      trust: w.newer.trust,
      serverId: w.serverId,
      signer: w.signer,
      previous: 2,
    })
    const input = JSON.stringify({
      rosters: w.newer.rosters,
      envelope,
      records,
    })
    const next = await send(w, input)
    expect(next.answer).toMatchObject({ outcome: "started", sequence: 3 })
    expect(next.made[0]).toMatch(/^buildx history rm --builder default /)
    expect(refsNow(w.home)).toEqual([])

    const { envelope: later, records: none } = await buildDeployV2({
      trust: w.newer.trust,
      serverId: w.serverId,
      signer: w.signer,
      previous: 3,
    })
    const last = await send(
      w,
      JSON.stringify({
        rosters: w.newer.rosters,
        envelope: later,
        records: none,
      })
    )
    expect(last.answer).toMatchObject({ outcome: "started", sequence: 4 })
    expect(last.made.some((args) => args.includes("history"))).toBe(false)
  }, 30_000)
})
