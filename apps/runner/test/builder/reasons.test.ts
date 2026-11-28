/**
 * The bounded reasons (specs/016-build-from-source, T076; contracts/
 * runner.md RB16; data-model.md, "The bounded reasons"): each reason alone,
 * each pair where the earlier wins, and the builder's text only helping to
 * choose. `reserved_image` comes after `wrong_processor` (T082, item 17
 * (a), as check L9 settled it on 2026-11-28); `runner_restarted` is RB15's
 * (T091). Nothing here runs Docker. What a real out-of-memory build prints
 * is check L6's (job `memory`); nothing is claimed about a real 1 GB server.
 */
import { describe, expect, test } from "bun:test"

import { reasonOf, type Seen } from "../../src/builder/reasons"

/**
 * A build RB7's source policy stopped, as check L9 recorded the builder's
 * error on GitHub `ubuntu-24.04` on 2026-11-28 (results/phase-0-github.md).
 */
const DENIED =
  'failed to solve: zekno.invalid/check-other:k1: failed to resolve source metadata for zekno.invalid/check-other:k1: could not resolve image due to policy: source "docker-image://zekno.invalid/check-other:k1" denied by policy: source denied by policy'

/** The conditions RB16 names, in its order; a reason with two ways to hold has a line for each. */
const CONDITIONS: readonly (readonly [string, Seen])[] = [
  ["time_limit", { atLimit: true }],
  ["out_of_disk", { belowFloor: true }],
  [
    "out_of_disk",
    {
      error:
        "failed to copy files: write /var/lib/docker/x: no space left on device",
    },
  ],
  ["team_changed", { teamChanged: true }],
  ["cache_used", { fresh: true, cached: true }],
  ["wrong_processor", { wrongArch: true }],
  ["wrong_processor", { lastError: "exec /bin/sh: exec format error" }],
  ["reserved_image", { reservedImage: true }],
  ["reserved_image", { lastError: `ERROR: failed to build: ${DENIED}` }],
  [
    "out_of_memory",
    {
      error:
        'process "/bin/sh -c npm ci" did not complete successfully: exit code: 137',
    },
  ],
  [
    "out_of_memory",
    {
      lastError:
        'ERROR: failed to build: failed to solve: ResourceExhausted: process "/bin/sh -c dd if=/dev/zero of=/dev/null bs=1600000000 count=1" did not complete successfully: cannot allocate memory',
    },
  ],
]

const ORDER = [
  "time_limit",
  "out_of_disk",
  "team_changed",
  "cache_used",
  "wrong_processor",
  "reserved_image",
  "out_of_memory",
  "step_failed",
]

/** Two things seen at once: each fact of either, and the texts of both. */
function both(a: Seen, b: Seen): Seen {
  const text = (x?: string, y?: string) =>
    x === undefined ? y : y === undefined ? x : `${x}\n${y}`
  return {
    atLimit: a.atLimit || b.atLimit,
    belowFloor: a.belowFloor || b.belowFloor,
    teamChanged: a.teamChanged || b.teamChanged,
    fresh: a.fresh || b.fresh,
    cached: a.cached || b.cached,
    wrongArch: a.wrongArch || b.wrongArch,
    reservedImage: a.reservedImage || b.reservedImage,
    error: text(a.error, b.error),
    lastError: text(a.lastError, b.lastError),
  }
}

describe("reasonOf", () => {
  test("each reason alone", () => {
    for (const [reason, seen] of CONDITIONS)
      expect(reasonOf(seen)).toBe(reason as never)
    expect(reasonOf({})).toBe("step_failed")
  })

  test("each pair: the earlier reason wins", () => {
    let pairs = 0
    for (const [first, a] of CONDITIONS)
      for (const [second, b] of CONDITIONS) {
        if (ORDER.indexOf(first) >= ORDER.indexOf(second)) continue
        expect(reasonOf(both(a, b))).toBe(first as never)
        expect(reasonOf(both(b, a))).toBe(first as never)
        pairs += 1
      }
    expect(pairs).toBe(51)
  })

  test("reserved_image after wrong_processor and before out_of_memory (T082)", () => {
    expect(reasonOf({ reservedImage: true })).toBe("reserved_image")
    expect(reasonOf({ reservedImage: true, wrongArch: true })).toBe(
      "wrong_processor"
    )
    expect(reasonOf({ reservedImage: true, error: "exit code: 137" })).toBe(
      "reserved_image"
    )
    expect(reasonOf({ reservedImage: true, fresh: true, cached: true })).toBe(
      "cache_used"
    )
  })

  test("a build the source policy stopped is reserved_image, as RB16 reads it (item 17 (c); a reading to confirm, tasks.md open notes)", () => {
    expect(reasonOf({ error: DENIED })).toBe("reserved_image")
    expect(reasonOf({ lastError: `ERROR: failed to build: ${DENIED}` })).toBe(
      "reserved_image"
    )
    // Only an image under zekno.invalid/: another source the builder denies is step_failed.
    expect(
      reasonOf({
        error:
          'could not resolve image due to policy: source "docker-image://docker.io/library/alpine:3.20" denied by policy',
      })
    ).toBe("step_failed")
  })

  test("a stop at the limit whose error says no space is time_limit", () => {
    expect(
      reasonOf({
        atLimit: true,
        error: "write /x: no space left on device",
        lastError: "ERROR: failed to build: no space left on device",
      })
    ).toBe("time_limit")
  })

  test("text the builder printed that names no reason is step_failed", () => {
    for (const error of [
      'process "/bin/sh -c npm ci" did not complete successfully: exit code: 1',
      'failed to compute cache key: "/missing" not found',
      "exit code: 1370",
      "a piece no longer matches",
      "",
    ])
      expect(reasonOf({ error, lastError: error })).toBe("step_failed")
  })

  test("a cached step counts only in a build that may reuse none", () => {
    expect(reasonOf({ cached: true })).toBe("step_failed")
    expect(reasonOf({ fresh: true })).toBe("step_failed")
  })

  test("a step's own command never chooses: only what follows it does", () => {
    const command = (cause: string) =>
      `process "/bin/sh -c echo 'no space left on device' 'exec format error' 'cannot allocate memory' 'exit code: 137' 'source "docker-image://zekno.invalid/x" denied by policy'" did not complete successfully: ${cause}`
    expect(reasonOf({ error: command("exit code: 1") })).toBe("step_failed")
    expect(
      reasonOf({
        lastError: `ERROR: failed to solve: ${command("exit code: 2")}`,
      })
    ).toBe("step_failed")
    expect(reasonOf({ error: command("exit code: 137") })).toBe("out_of_memory")
  })

  test("never runner_restarted", () => {
    const every: Seen = {
      atLimit: true,
      belowFloor: true,
      teamChanged: true,
      fresh: true,
      cached: true,
      wrongArch: true,
      reservedImage: true,
      error: "no space left on device",
      lastError: "exec format error",
    }
    expect(reasonOf(every)).toBe("time_limit")
    for (const [, seen] of CONDITIONS)
      expect(reasonOf(seen)).not.toBe("runner_restarted" as never)
  })
})
