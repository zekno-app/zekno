/**
 * The settings rows written after the approval of 2026-11-27
 * (specs/016-build-from-source, design/lines.md, its section "Written after
 * the approval of 2026-11-27"; board `BuildNewLines`; tasks T153): G20's form
 * for an image under `zekno.invalid` (exit status 2), and G22's note for a
 * Dockerfile build and its note for a fresh build with the placeholder, each
 * pinned word for word against its row
 * (test/support/build-rows.ts). G22's forms for a folder with no zekno.json,
 * approved on 2026-11-30: test/settings/build-compose-forms.test.ts.
 * `zekno settings compose` itself, its text on standard output and its notes
 * on standard error: test/scenarios/settings-compose-build.test.ts.
 */
import { describe, expect, test } from "bun:test"

import { MADE_AT_DEPLOY } from "../../src/ops/settings-build"
import { G20, G22 } from "../../src/settings/build-words"
import {
  BuildValueRefused,
  exitStatusOf,
  lineText,
  type LineOf,
} from "../../src/shared/build-lines"
import { pinsRefusal, spanWith } from "../support/build-rows"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"

describe("G20: an image name under zekno.invalid (T153)", () => {
  test("in CS7's form, its rule in C29's words; a refusal of `set`, exit status 2", () => {
    const line: LineOf<"G20"> = { id: "G20", refused: "image" }
    const said = G20(line)!
    pinsRefusal("G20", said)
    fitsOneLine(said)
    keepsTheHabits(said)
    expect(lineText(line)).toBe(said)
    expect(new BuildValueRefused(line).message).toBe(said)
    expect(exitStatusOf("G20")).toBe(2)
  })
})

describe("G22: the notes of `zekno settings compose` for a built service (T153)", () => {
  const g22 = (made: LineOf<"G22">["made"]): LineOf<"G22"> => ({
    id: "G22",
    service: "web",
    server: "prod-1",
    made,
  })

  test("from the code in this folder, and for a fresh build the server reports, with the placeholder", () => {
    // Each form to its own words, never another form of G22 (step 1b's, step 2's, or the draft for no zekno.json).
    expect(G22(g22("from_code"))).toBe(spanWith("G22", "comes from the code"))
    expect(G22(g22("fresh"))).toBe(spanWith("G22", "had a fresh build"))
    expect(`image: zekno.invalid/shop:${MADE_AT_DEPLOY}`).toBe(
      spanWith("G22", "shop:<made at deploy>")
    )
    for (const made of ["from_code", "fresh"] as const) {
      expect(lineText(g22(made))).toBe(G22(g22(made))!)
      keepsTheHabits(G22(g22(made))!)
    }
    expect(exitStatusOf("G22")).toBeUndefined()
  })

  test("the form for a folder with no zekno.json says its words since the approval of 2026-11-30", () => {
    expect(lineText(g22("no_zekno_json"))).toBe(G22(g22("no_zekno_json")))
    expect(lineText(g22("no_zekno_json"))).not.toBe("G22")
  })
})
