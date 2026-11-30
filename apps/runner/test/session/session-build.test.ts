/**
 * The frames of a deploy that builds, in a session (specs/016-build-from-
 * source, T086; core.md CO11; contracts/runner.md RB9). A reader far behind
 * loses `build_line` frames past 8 MiB unsent, as it loses `progress`; a
 * `build_error`, a build's state and the result are never dropped. Every
 * event of a deploy comes before its result, and none after it. The sink is
 * tested on a stand-in for standard output that never drains; the order of
 * the frames against the real runner program and the stand-in for Docker.
 */
import { describe, expect, test } from "bun:test"
import { parseMessage, SessionFrameSchema } from "@workspace/core"

import {
  stdoutSink,
  UNSENT_BYTES,
  type FrameOutput,
} from "../../src/session/session"
import { ready, send, stage, withBuild } from "../support/build-checks"
import { session } from "../support/helpers"

const KEY = "a".repeat(64)

/** Standard output whose reader never takes anything: every write after the first says it is backed up. */
function stuckOutput() {
  const lines: string[] = []
  const out: FrameOutput = {
    write(line) {
      lines.push(line)
      return false
    },
    on: () => out,
  }
  return { out, lines }
}

describe("a deploy's frames when the reader is far behind", () => {
  test("build_line frames past 8 MiB unsent are dropped; a build_error, a build's state and the result are not", () => {
    const { out, lines } = stuckOutput()
    const sink = stdoutSink(out)
    const line = "x".repeat(4096)
    const frame = { event: "build_line" as const, key: KEY, line }
    const each = Buffer.byteLength(`${JSON.stringify(frame)}\n`)
    const fit = Math.ceil(UNSENT_BYTES / each) + 10
    for (let i = 0; i < fit; i++) sink.write(frame)
    const written = lines.length
    // Some were dropped once 8 MiB were held.
    expect(written).toBeLessThan(fit)
    expect(written * each).toBeLessThanOrEqual(UNSENT_BYTES + 2 * each)

    // Another line that does not fit either, and a progress line, as before this feature.
    sink.write(frame)
    sink.write({ event: "progress", line })
    expect(lines).toHaveLength(written)

    // At its bounds, larger than a line, so it could never slip into the room left.
    sink.write({
      event: "build_error",
      key: KEY,
      step: "s".repeat(1024),
      error: "e".repeat(4096),
    })
    sink.write({ event: "build", key: KEY, state: "failed" })
    sink.write({ result: { outcome: "build_failed" } })
    const kept = lines.slice(written).map((each) => JSON.parse(each))
    expect(kept.map((each) => each.event ?? "result")).toEqual([
      "build_error",
      "build",
      "result",
    ])
  })
})

describe("a deploy that builds, in a session", () => {
  test("each build's state and its lines come before the result, and nothing after it", async () => {
    const w = await ready()
    const built = await withBuild(w)
    stage(w, built.envelope, 1, built.pieces)
    const s = session(w.home, w.watch.path, {
      ZEKNO_RUNNER_UNPACKED: w.unpacked,
    })
    const { events, result } = await s.request({
      command: "deploy",
      input: built.input,
    })
    expect(result).toMatchObject({ outcome: "started", sequence: 2 })
    for (const event of events)
      expect(parseMessage(SessionFrameSchema, event).ok).toBe(true)
    const builds = events.filter((event) => event.event === "build")
    expect(builds).toEqual([
      { event: "build", key: built.key, state: "building" },
      { event: "build", key: built.key, state: "built" },
    ])
    const lines = events.filter((event) => event.event === "build_line")
    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) expect(line.key).toBe(built.key)
    // Every line comes between the two states.
    const first = events.indexOf(builds[0]!)
    const last = events.indexOf(builds[1]!)
    for (const line of lines) {
      expect(events.indexOf(line)).toBeGreaterThan(first)
      expect(events.indexOf(line)).toBeLessThan(last)
    }

    // The next frame after the result is the next request's own.
    const after = await s.request({ command: "version" })
    expect(after.events).toEqual([])
    expect((await s.close()).code).toBe(0)
  }, 30_000)

  test("a deploy every build of which is kept says each reused, and nothing more", async () => {
    const w = await ready()
    const first = await withBuild(w)
    stage(w, first.envelope, 1, first.pieces)
    expect((await send(w, first.input)).result).toMatchObject({
      outcome: "started",
    })
    const again = await withBuild(w, { previous: 2 })
    expect(again.key).toBe(first.key)
    const { events, result } = await send(w, again.input)
    expect(result).toMatchObject({ outcome: "started", sequence: 3 })
    expect(events).toEqual([
      { event: "build", key: first.key, state: "reused" },
    ])
  }, 30_000)
})
