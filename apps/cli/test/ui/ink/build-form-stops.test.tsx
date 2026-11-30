/**
 * The stops whose forms were said with a row's id or a sentence not quite
 * true, approved by the maintainer on 2026-11-30 (specs/016-build-from-source,
 * design/lines.md, "Written on 2026-11-29" part B: G47, F4b, H20, B15, C1,
 * C2, C11, C18, F1; "Written on 2026-11-28": G43 for a deploy whose build
 * failed), at a stand-in terminal 100 columns wide and with no terminal: as
 * part C's stops are said, `✖`, the first sentence bold on one line with its
 * mark, the rest dim under it, set in by two, commands without their
 * backticks; with no terminal one line on standard error, its backticks
 * kept, nothing on standard output. Each is the message of its `BuildStop`,
 * so `run` says it and ends with exit status 1. The words are pinned in
 * test/shared/build-forms.test.ts, test/dockerfile/words-forms.test.ts and
 * test/pack/words-forms.test.ts.
 */
import { describe, expect, test } from "bun:test"

import { withoutBackticks } from "../../../src/ui/ink/marks"
import { plainUi } from "../../../src/ui/plain/plain"
import { FORM_STOPS } from "../../support/build-form-stops"
import { firstSentence } from "../../support/line-rules"
import { shows, terminal } from "../../support/terminal"

describe("at a terminal: as part C's stops", () => {
  test("G47, C18 and G43 as the boards draw part C's", async () => {
    const t = terminal(100, 30)
    for (const at of [0, 12, 14]) t.ui.error(FORM_STOPS[at]!.message)
    await shows(
      t,
      "✖ The build of deploy 2 failed, so prod-1 never kept an image of it."
    )
    expect(t.lines()).toEqual([
      "✖ prod-1 asked for the code of a build, and a rollback sends no code.",
      "  Nothing of this rollback ran. To go back to it, deploy that code again from a checkout.",
      "✖ The Dockerfile of web has no stage named release.",
      "  None of its stages has a name. Name one with AS in its FROM line, or remove the setting with zekno",
      "  settings unset web.stage. Nothing was signed.",
      "✖ The build of deploy 2 failed, so prod-1 never kept an image of it.",
      "  To go back to it, deploy that code again from a checkout. Nothing was signed.",
    ])
    await t.ui.close()
  })

  test("each: `✖` and its first sentence alone on its line, the rest set in by two under it", async () => {
    const t = terminal(100, 80)
    for (const stop of FORM_STOPS) t.ui.error(stop.message)
    await shows(t, `✖ ${firstSentence(FORM_STOPS.at(-1)!.message)}`)
    const lines = t.lines()
    for (const stop of FORM_STOPS) {
      const first = `✖ ${firstSentence(stop.message)}`
      const at = lines.indexOf(first)
      expect({ first, found: at >= 0 }).toEqual({ first, found: true })
      expect(lines[at + 1]).toStartWith("  ")
    }
    for (const line of lines) expect([...line].length).toBeLessThanOrEqual(100)
    expect(lines.join(" ").replace(/\s+/g, " ")).toContain(
      withoutBackticks(
        FORM_STOPS[2]!.message.slice(
          firstSentence(FORM_STOPS[2]!.message).length + 1
        )
      )
    )
    await t.ui.close()
  })
})

describe("with no terminal: one line each on standard error", () => {
  test("its backticks kept, nothing on standard output", () => {
    const out: string[] = []
    const err: string[] = []
    const ui = plainUi(
      (line) => out.push(line),
      (line) => err.push(line)
    )
    for (const stop of FORM_STOPS) ui.error(stop.message)
    expect(err).toEqual(FORM_STOPS.map((stop) => stop.message))
    expect(err[2]).toBe(
      "prod-1's build plugin 0.40.0 is newer than this runner was checked with for build secrets. A build that reads a secret waits for a runner checked with that version: run `zekno server update prod-1` once one is out, or take NPM_TOKEN off web's build secrets. Nothing was signed."
    )
    expect(out).toEqual([])
    for (const line of err) {
      expect(line).not.toContain("\n")
      expect(line).not.toMatch(/^[A-Z]\d+[a-z]?$/)
    }
  })
})
