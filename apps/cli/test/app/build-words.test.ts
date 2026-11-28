/**
 * The full-screen app's own lines of feature 016 (specs/016-build-from-source,
 * design/lines.md part J; tasks T149), each pinned word for word against its
 * row: J10 for `d` in a folder with a Dockerfile and no settings file, J13
 * after its `✖`, J14's `services` row, and J19 for the image emptied. The
 * rows of part J that say lines of parts B, D and E are pinned with those
 * parts (test/shared).
 */
import { describe, expect, test } from "bun:test"

import { builtWith, J10, J13, J19 } from "../../src/app/build-words"
import { pins, spansOf } from "../support/build-rows"

describe("part J's own lines, word for word", () => {
  test("J10, in its form for a folder with a Dockerfile (step 1)", () => {
    pins("J10", J10)
    // Step 2's form, for a folder with no Dockerfile, is not said by step 1.
    expect(J10).toContain("a Dockerfile")
  })

  test("J13, after its mark", () => {
    pins("J13", `✖ ${J13}`)
  })

  test("J14, the selected deploy's services row with lines.md's values", () => {
    pins("J14", `services  ${builtWith(["web", "worker"], "Dockerfile")}`)
    expect(spansOf("J14")).toHaveLength(1)
  })

  test("J19, the image of a service with no build emptied", () => {
    pins("J19", J19)
  })

  test("no sentence holds an em dash or calls the runner an agent", () => {
    for (const text of [J10, J13, J19, builtWith(["web"], "Dockerfile")]) {
      expect(text).not.toContain("—")
      expect(text.toLowerCase()).not.toContain("agent")
    }
  })
})
