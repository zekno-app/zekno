/**
 * G22's forms for `zekno settings compose` in a folder with no zekno.json,
 * approved by the maintainer on 2026-11-30 (specs/016-build-from-source,
 * design/lines.md, "Written on 2026-11-28" and "Written on 2026-11-29" part
 * B): the note that the image name takes the app's name at deploy, said
 * after the service's other note, and (step 1b) the note of a build with
 * secrets where no server is known, with the image line that holds both
 * placeholders. Each pinned word for word against its row of that section
 * (test/support/build-rows-sections.ts). Until then each was said by its id.
 * The command itself: test/scenarios/settings-compose-build.test.ts.
 */
import { describe, expect, test } from "bun:test"

import { MADE_AT_DEPLOY, UNNAMED_APP } from "../../src/ops/settings-build"
import { G22 } from "../../src/settings/build-words"
import {
  exitStatusOf,
  lineText,
  type LineOf,
} from "../../src/shared/build-lines"
import { pins } from "../support/build-rows"
import { ON_28, ON_29, pinsIn } from "../support/build-rows-sections"
import { keepsTheHabits } from "../support/line-rules"

const g22 = (made: LineOf<"G22">["made"], server: string): LineOf<"G22"> => ({
  id: "G22",
  service: "web",
  server,
  made,
})

describe("G22 in a folder with no zekno.json", () => {
  test("the note for the app's name, and its image line with the placeholder <app>", () => {
    const said = G22(g22("no_zekno_json", ""))
    pinsIn(ON_28, "G22", said!)
    expect(lineText(g22("no_zekno_json", ""))).toBe(said!)
    pinsIn(ON_28, "G22", `image: zekno.invalid/${UNNAMED_APP}:3f9a1c2b7d4e…`)
    keepsTheHabits(said!)
    expect(exitStatusOf("G22")).toBeUndefined()
  })

  test("(step 1b) a build with secrets where no server is known: `the server`, both placeholders in the image line", () => {
    const said = G22(g22("secrets", ""))
    pinsIn(ON_29, "G22", said!)
    expect(lineText(g22("secrets", ""))).toBe(said!)
    pinsIn(
      ON_29,
      "G22",
      `image: zekno.invalid/${UNNAMED_APP}:${MADE_AT_DEPLOY}`
    )
  })

  test("a server named, as approved", () => {
    pins("G22", G22(g22("secrets", "prod-1"))!)
  })
})
