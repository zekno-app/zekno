/**
 * R4 held to T221's record (T246): on containerd network default and fresh
 * each build and run their step, the first reaching github.com; on overlay2
 * each fails with the mergeop error; the `--network none` build is never
 * held to anything.
 */
import { describe, expect, test } from "bun:test"

import { r4Faults, type R4Build, type R4Seen } from "./r4"

const MERGEOP =
  "failed to solve: requested experimental feature mergeop  has been disabled on the build server: only enabled with containerd image store backend"

const built = (network?: string): R4Build => ({
  built: true,
  error: undefined,
  ran: true,
  network,
})
const failed = (error: string): R4Build => ({
  built: false,
  error,
  ran: false,
  network: undefined,
})
const seen = (builds: R4Seen["builds"]): R4Seen => ({ lines: [], builds })

describe("r4Faults", () => {
  test("containerd: T221's record holds; the --network none build is never held to it", () => {
    expect(
      r4Faults(
        seen({
          warm: built("reached"),
          fresh: built("reached"),
          none: failed("anything"),
        }),
        "containerd"
      )
    ).toEqual([])
  })

  test("containerd: a build that failed, a step that did not run, or no connection is said", () => {
    expect(
      r4Faults(
        seen({
          warm: built("not reached (ENETUNREACH)"),
          fresh: { ...built(), ran: false },
        }),
        "containerd"
      )
    ).toEqual([
      "the same code fresh (--no-cache --pull): built, but its build step did not run",
      "network default: its connection to github.com:443: not reached (ENETUNREACH)",
    ])
    expect(
      r4Faults(seen({ warm: failed("boom"), fresh: built() }), "containerd")
    ).toEqual(["network default: not built (boom)"])
  })

  test("overlay2: each fails with the mergeop error; a build, or another error, is said", () => {
    expect(
      r4Faults(
        seen({ warm: failed(MERGEOP), fresh: failed(MERGEOP) }),
        "overlay2"
      )
    ).toEqual([])
    expect(
      r4Faults(seen({ warm: built(), fresh: failed("other") }), "overlay2")
    ).toEqual([
      "network default: built, where T221 saw the mergeop error",
      "the same code fresh (--no-cache --pull): not built with another error (other), where T221 saw the mergeop error",
    ])
  })

  test("no plan, so no build: each said as not made", () => {
    expect(r4Faults(seen({}), "containerd")).toEqual([
      "network default: not made",
      "the same code fresh (--no-cache --pull): not made",
    ])
  })
})
