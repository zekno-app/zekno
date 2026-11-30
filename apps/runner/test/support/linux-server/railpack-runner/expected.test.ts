/**
 * What the Railpack checks expect of the runner on each store (T246; pick
 * 7): a build on containerd's, `no_containerd_store` before the number on
 * overlay2, and the words and faults a check prints before it asserts.
 */
import { describe, expect, test } from "bun:test"

import {
  MERGEOP_ERROR,
  railpackOn,
  refusalFaults,
  resultWords,
  startedFaults,
} from "./expected"

describe("railpackOn", () => {
  test("containerd builds; overlay2 is refused with no_containerd_store; any other store is not known", () => {
    expect(railpackOn("containerd")).toEqual({ builds: true })
    expect(railpackOn("overlay2")).toEqual({
      builds: false,
      reason: "no_containerd_store",
    })
    expect(() => railpackOn("unknown")).toThrow(
      'the store of this leg is "unknown"'
    )
  })

  test("the builder's error on overlay2, as T221 recorded it, reads as the mergeop one", () => {
    const recorded =
      "failed to solve: requested experimental feature mergeop  has been disabled on the build server: only enabled with containerd image store backend"
    expect(MERGEOP_ERROR.test(recorded)).toBe(true)
    expect(
      MERGEOP_ERROR.test("failed to solve: process did not complete")
    ).toBe(false)
  })
})

describe("a deploy's result", () => {
  test("in a record's words", () => {
    expect(resultWords({ outcome: "started", app: "a", sequence: 2 })).toBe(
      "started, deploy 2"
    )
    expect(
      resultWords({ outcome: "refused", reason: "no_containerd_store" })
    ).toBe("refused: no_containerd_store")
    expect(resultWords({ outcome: "ok" })).toBe('{"outcome":"ok"}')
  })

  test("a refusal before the number has the reason and no number; anything else says what was seen", () => {
    expect(
      refusalFaults(
        { outcome: "refused", reason: "pack_mismatch" },
        "pack_mismatch"
      )
    ).toEqual([])
    expect(
      refusalFaults(
        { outcome: "started", app: "a", sequence: 1 },
        "pack_mismatch"
      )
    ).toEqual([
      "answered started, deploy 1, not refused: pack_mismatch",
      "its answer names deploy 1",
    ])
    expect(
      refusalFaults(
        { outcome: "refused", reason: "unsupported_version" },
        "pack_mismatch"
      )
    ).toEqual(["refused with unsupported_version, not pack_mismatch"])
  })

  test("a deploy that started as the number given, of its app", () => {
    expect(
      startedFaults({ outcome: "started", app: "a", sequence: 1 }, "a", 1)
    ).toEqual([])
    expect(
      startedFaults(
        { outcome: "refused", reason: "no_containerd_store" },
        "a",
        1
      )
    ).toEqual([
      "a answered refused: no_containerd_store, not started as deploy 1",
    ])
    expect(
      startedFaults({ outcome: "started", app: "a", sequence: 2 }, "a", 1)
    ).toHaveLength(1)
  })
})
