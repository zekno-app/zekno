/**
 * The words of a failed build, and of the busy server once the wait ran out
 * (specs/016-build-from-source, design/lines.md part E and its section
 * "Written after the approval of 2026-11-27"; boards `BuildFailed`,
 * `BuildFailedWhy` and `BuildNewLines`; tasks T145, T153, T154): each lead
 * with which deploy runs, each line of what to do, the panel's rows and its
 * first line, written with lines.md's example values (`web` failing on
 * `prod-1`, `shop` running deploy 6, the new deploy 7, team list v3, Ada) and
 * pinned word for word against its row (test/support/build-rows.ts). A lead's
 * first sentence fits one line of 100 columns beside `✖`, and its whole lead
 * too; each ends the run with exit status 1.
 */
import { describe, expect, test } from "bun:test"

import {
  archWords,
  E15,
  E15a,
  E17,
  E4,
  E6,
  ERROR_LABEL,
  failedPlain,
  failedWords,
  leadText,
  panelRow,
  STEP_LABEL,
} from "../../src/shared/build-failed-words"
import {
  exitStatusOf,
  lineText,
  type LineOf,
} from "../../src/shared/build-lines"
import type { FailedLead } from "../../src/shared/deploy-build"
import { pins, pinsRefusal, spanWith } from "../support/build-rows"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"

const FAILED = { service: "web", server: "prod-1", app: "shop", running: 6 }

/** Each lead of lines.md part E, by its reason, with the example values. */
const LEADS: FailedLead[] = [
  { id: "E1", ...FAILED },
  { id: "E2", service: "web", server: "prod-1", app: "shop" },
  { id: "E7", ...FAILED, path: ".env", kind: "secrets", include: [] },
  { id: "E8", ...FAILED },
  { id: "E9", ...FAILED, limit: 1800 },
  { id: "E10", ...FAILED },
  { id: "E11", ...FAILED, image: "arm64", host: "amd64" },
  { id: "E12", ...FAILED },
  { id: "E13", ...FAILED, team: 3, signer: "Ada", deploy: 7 },
  { id: "E20", ...FAILED },
]

describe("E1, E2, E7 to E13 and E20: each lead and its line of what to do (T145, T154)", () => {
  test.each(LEADS.map((lead) => [lead.id, lead] as const))(
    "%s, word for word",
    (id, lead) => {
      const words = failedWords(lead)
      const said = leadText(words)
      pins(id, `✖ ${said}`)
      if (words.next !== undefined) pins(id, words.next)
      // The first sentence alone is bold and fits one line with its mark; the whole lead fits 100 columns too.
      fitsOneLine(said)
      expect(`✖ ${said}`.length).toBeLessThanOrEqual(100)
      keepsTheHabits(`${said} ${words.next ?? ""}`)
      expect(lineText(lead)).toBe(said)
      expect(exitStatusOf(id)).toBe(1)
    }
  )

  test("E1 and E2 carry no line of their own: E6 follows them at a terminal, nothing with no terminal (E18)", () => {
    expect(failedWords(LEADS[0]!).next).toBeUndefined()
    expect(failedWords(LEADS[1]!).next).toBeUndefined()
    expect(failedPlain(LEADS[0]!)).toBe(
      "The build of web failed on prod-1. shop still runs deploy 6."
    )
  })

  test("E8's lead does not say which deploy runs: the server may have stopped it", () => {
    const words = failedWords(LEADS[3]!)
    expect(words.runs).toBeUndefined()
    expect(words.first).toBe(
      "The build of web ran out of memory on prod-1 and was stopped."
    )
  })

  test("with no terminal, the lead and its line of what to do as one line, backticks kept (E18)", () => {
    for (const lead of LEADS.slice(2)) {
      const words = failedWords(lead)
      expect(failedPlain(lead)).toBe(`${leadText(words)} ${words.next!}`)
    }
    expect(failedPlain(LEADS[2]!)).toBe(
      "The build of web failed on prod-1. shop still runs deploy 6. Its Dockerfile copies .env, which zekno left out: it looks like it holds secrets. Remove that COPY line, and run `zekno secret import .env` to give its values to the running app."
    )
  })

  test("nothing running yet, a private key, a processor reported as other: their forms approved on 2026-11-30 (test/shared/build-forms.test.ts)", () => {
    // Which deploy runs, in E2's words, for every reason that says it, E8 among them since 2026-11-30.
    for (const lead of LEADS.slice(2)) {
      const none = failedWords({ ...lead, running: null } as FailedLead)
      expect(none.runs).toBe("shop has no deploy running yet.")
    }
    // E8 leaves out `shop among them` and its sentence on the deploy that runs.
    const e8 = failedWords({ id: "E8", ...FAILED, running: null }).next
    expect(e8).not.toContain("zekno status")
    expect(e8).not.toContain("shop among them")
    expect(
      failedWords({
        id: "E7",
        ...FAILED,
        path: "id_rsa",
        kind: "private_key",
        include: [],
      }).next
    ).toContain(
      "it looks like a private key. To send it, run `zekno settings set web.include id_rsa`"
    )
    expect(archWords("amd64")).toBe("x86-64")
    expect(archWords("arm64")).toBe("ARM64")
  })
})

describe("E3, E4 and E6: the panel and the last line (T145)", () => {
  test("E3's rows, labelled, as plain output prints them after `remote:`", () => {
    pins("E3", panelRow(STEP_LABEL, "RUN npm ci  (Dockerfile, line 9)"))
    pins(
      "E3",
      panelRow(
        ERROR_LABEL,
        'process "/bin/sh -c npm ci" did not complete successfully: exit code: 1'
      )
    )
    const e3: LineOf<"E3"> = {
      id: "E3",
      step: "RUN npm ci  (Dockerfile, line 9)",
      error: "boom",
      lines: ["#9 ERROR"],
    }
    expect(lineText(e3)).toBe(
      "step   RUN npm ci  (Dockerfile, line 9)\nerror  boom\n#9 ERROR"
    )
  })

  test("E4 with the count's thousands apart; E6 word for word", () => {
    const e4: LineOf<"E4"> = { id: "E4", shown: 40, total: 1252 }
    pins("E4", E4(e4))
    expect(lineText(e4)).toBe(E4(e4))
    pins("E6", E6)
    expect(lineText({ id: "E6" })).toBe(E6)
  })
})

describe("E15, E15a and E17: refusals, exit status 1 (T145, T153)", () => {
  test("E15, its times from the runner's seconds and limit", () => {
    const e15: LineOf<"E15"> = {
      id: "E15",
      server: "prod-1",
      app: "blog",
      seconds: 240,
      limit: 1800,
    }
    pinsRefusal("E15", E15(e15))
    fitsOneLine(E15(e15))
    expect(lineText(e15)).toBe(E15(e15))
    expect(E15({ ...e15, seconds: 45, limit: 90 })).toStartWith(
      "prod-1 is busy building blog, which started 45 seconds ago and may run up to 90 seconds."
    )
    expect(E15({ ...e15, seconds: 61 })).toContain("started 1 minute ago")
    expect(exitStatusOf("E15")).toBe(1)
  })

  test("E15a, its two forms, each for its own phase", () => {
    const firsts = { stopping: "still stopping", starting: "starting blog" }
    for (const phase of ["stopping", "starting"] as const) {
      const line: LineOf<"E15a"> = {
        id: "E15a",
        server: "prod-1",
        app: "blog",
        phase,
      }
      pinsRefusal("E15a", E15a(line))
      expect(E15a(line)).toBe(
        `${spanWith("E15a", firsts[phase], "Then")} ${spanWith("E15a", "Nothing of this deploy ran.", "First sentence")}`
      )
      fitsOneLine(E15a(line))
      keepsTheHabits(E15a(line))
      expect(lineText(line)).toBe(E15a(line))
    }
    expect(exitStatusOf("E15a")).toBe(1)
  })

  test("E17, `zekno logs --build` with nothing saved", () => {
    const e17: LineOf<"E17"> = { id: "E17", app: "shop" }
    pins("E17", E17(e17))
    fitsOneLine(E17(e17))
    expect(lineText(e17)).toBe(E17(e17))
    expect(exitStatusOf("E17")).toBe(1)
  })
})
