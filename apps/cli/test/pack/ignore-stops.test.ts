/**
 * The words of the ignore file's stops and of C1a (specs/016-build-from-source,
 * design/lines.md, "Written on 2026-11-29" part A: C32 and C33; "Written on
 * 2026-11-28": C1a; all approved on 2026-11-30; tasks T156, T152). Each form
 * is written with lines.md's example values (line 4 and line 12 of
 * .dockerignore; 76 pieces of 3 folders) and pinned word for word against
 * the two sentences of its own form in its row (test/support/build-rows.ts),
 * its first sentence within one line of 100 columns with its mark. A stop is
 * a CliError, exit status 1, its message its row's words; a name read from
 * the folder is cleaned before it is shown.
 */
import { describe, expect, test } from "bun:test"

import { LIMITS } from "@workspace/core"

import { CliError, WrongInput } from "../../src/cli/errors"
import {
  IGNORE_FILE_BYTES,
  IGNORE_LINE_BYTES,
  IgnoreStop,
  type OwnIgnoreLine,
} from "../../src/pack/ignore"
import { C1a, C32, C33, ignoreStopText } from "../../src/pack/words"
import { BuildStop, exitStatusOf, lineText } from "../../src/shared/build-lines"
import { pinsRefusal, spanFrom, spanWith } from "../support/build-rows"
import { ON_1201, pinsIn } from "../support/build-rows-sections"
import {
  firstSentence,
  fitsOneLine,
  keepsTheHabits,
} from "../support/line-rules"

/** The ignore file's bounds, as the reader holds it to them. */
const BOUNDS = { fileBytes: IGNORE_FILE_BYTES, lineBytes: IGNORE_LINE_BYTES }

/**
 * The one form of row `id` whose first sentence starts with `first` and whose
 * rest holds `rest`, as one refusal: a form with a long path holds the words
 * of its form with `.dockerignore` whole (2026-12-01).
 */
const formOf = (id: string, first: string, rest: string): string =>
  `${spanFrom(id, first)} ${spanWith(id, rest)}`

/** Every check a stop's words keep: its row, one line, the habits, the last sentence. */
function keepsTheRow(id: string, said: string): void {
  pinsRefusal(id, said)
  fitsOneLine(said)
  keepsTheHabits(said)
  expect(said.endsWith("Nothing was signed.")).toBe(true)
}

describe("C32: a pattern zekno cannot match exactly as Docker does (ignore_pattern)", () => {
  const at = (why: "class" | "escape" | "syntax" | "text") =>
    C32({ id: "ignore_pattern", why, file: ".dockerignore", at: 4 })

  test("class: a bracket Go reads otherwise than it is written", () => {
    const said = at("class")
    keepsTheRow("C32", said)
    expect(said).toBe(
      formOf("C32", "zekno cannot read line 4 of .dockerignore", "bracket")
    )
    expect(said).toBe(
      "zekno cannot read line 4 of .dockerignore exactly as Docker does. Write that bracket with plain characters and ranges only, such as [a-z0-9], then deploy again. Nothing was signed."
    )
  })

  test("escape: a backslash before a letter or a digit", () => {
    const said = at("escape")
    keepsTheRow("C32", said)
    expect(said).toBe(
      formOf("C32", "zekno cannot read line 4 of .dockerignore", "zekno takes")
    )
  })

  test("syntax: a pattern Docker refuses itself", () => {
    const said = at("syntax")
    keepsTheRow("C32", said)
    expect(said).toBe(
      formOf("C32", "Line 4 of .dockerignore holds", "Fix that line")
    )
  })

  test("text: a line that is not UTF-8", () => {
    const said = at("text")
    keepsTheRow("C32", said)
    expect(said).toBe(
      formOf("C32", "Line 4 of .dockerignore is not", "Save the file")
    )
  })

  test("the file is named as the folder sent holds it, <dockerfile>.dockerignore among them", () => {
    expect(
      C32({
        id: "ignore_pattern",
        why: "syntax",
        file: "docker/web.Dockerfile.dockerignore",
        at: 9,
      })
    ).toStartWith(
      "Line 9 of docker/web.Dockerfile.dockerignore holds a pattern Docker cannot read."
    )
  })
})

describe("C33: the ignore file past its bounds, or not a plain file (ignore_file)", () => {
  test("size: over 1 MiB, said 1 MB as shared/sizes.ts prints it", () => {
    const said = C33(
      { id: "ignore_file", why: "size", file: ".dockerignore", at: null },
      BOUNDS
    )
    keepsTheRow("C33", said)
    expect(said).toBe(
      formOf("C33", ".dockerignore is larger", "Make it shorter")
    )
  })

  test("line: a line of 65,536 bytes or more, the most Docker reads one less", () => {
    const said = C33(
      { id: "ignore_file", why: "line", file: ".dockerignore", at: 12 },
      BOUNDS
    )
    keepsTheRow("C33", said)
    expect(said).toBe(formOf("C33", "Line 12 of .dockerignore", "Shorten it"))
  })

  test("not a file: a link, a pipe, a folder, never followed", () => {
    const said = C33(
      { id: "ignore_file", why: "not_a_file", file: ".dockerignore", at: null },
      BOUNDS
    )
    keepsTheRow("C33", said)
    expect(said).toBe(
      formOf("C33", ".dockerignore is not a plain", "never through a link")
    )
  })
})

describe('C32 and C33 with a path that would pass one line: shortened by C7\'s rule (lines.md, "Written on 2026-12-01")', () => {
  /** lines.md's stand-in: the ignore file of build.dockerfile services/payments/api/docker/production.Dockerfile. */
  const LONG = "services/payments/api/docker/production.Dockerfile.dockerignore"
  /** A refusal's parts after its first sentence. */
  const restOf = (said: string): string =>
    said.slice(firstSentence(said).length + 1)

  /** Every check of a form with the long path: its row of 2026-12-01, the rest as the form with `.dockerignore`, one line. */
  function keepsTheLongForm(id: string, said: string, short: string): void {
    pinsIn(ON_1201, id, firstSentence(said))
    pinsRefusal(id, said)
    expect(restOf(said)).toBe(restOf(short))
    fitsOneLine(said)
    keepsTheHabits(said)
  }

  test.each([
    ["class", "services/…/production.Dockerfile.dockerignore"],
    ["escape", "services/…/production.Dockerfile.dockerignore"],
    ["syntax", "services/…/production.Dockerfile.dockerignore"],
    // 100 columns with its mark: it fits, so the path stays whole.
    ["text", LONG],
  ] as const)("C32 %s: the path as %s", (why, shown) => {
    const line = { id: "ignore_pattern", why, at: 4 } as const
    const said = C32({ ...line, file: LONG })
    keepsTheLongForm("C32", said, C32({ ...line, file: ".dockerignore" }))
    expect(firstSentence(said)).toContain(` ${shown} `)
  })

  test("C32's text form fits at exactly 100 columns with its mark; the class form would be 117 whole", () => {
    const text = C32({ id: "ignore_pattern", why: "text", file: LONG, at: 4 })
    expect(`✖ ${firstSentence(text)}`.length).toBe(100)
    expect(
      `✖ zekno cannot read line 4 of ${LONG} exactly as Docker does.`.length
    ).toBe(117)
  })

  test.each([
    [
      "size",
      null,
      "services/payments/…/docker/production.Dockerfile.dockerignore",
    ],
    // 31 characters for the path: whole folders out is not enough, so characters go too.
    ["line", 12, "services/paymen…le.dockerignore"],
    [
      "not_a_file",
      null,
      "services/payments/…/production.Dockerfile.dockerignore",
    ],
  ] as const)("C33 %s: the path as %s", (why, at, shown) => {
    const line = { id: "ignore_file", why, at } as const
    const said = ignoreStopText(
      { ...line, file: LONG } as OwnIgnoreLine,
      BOUNDS
    )
    const short = { ...line, file: ".dockerignore" } as OwnIgnoreLine
    keepsTheLongForm("C33", said, ignoreStopText(short, BOUNDS))
    expect(firstSentence(said)).toContain(shown)
  })

  test("the path is cleaned before it is shortened: no control character, and the sentence still fits", () => {
    const said = C32({
      id: "ignore_pattern",
      why: "class",
      file: `services/\u001b[2Jpayments/api/docker/‮production.Dockerfile.dockerignore`,
      at: 4,
    })
    expect(firstSentence(said)).toBe(
      "zekno cannot read line 4 of services/…/production.Dockerfile.dockerignore exactly as Docker does."
    )
  })
})

describe("IgnoreStop: a CliError, exit status 1, its row's words as its message", () => {
  const lines: OwnIgnoreLine[] = [
    { id: "ignore_pattern", why: "class", file: ".dockerignore", at: 4 },
    { id: "ignore_pattern", why: "escape", file: ".dockerignore", at: 4 },
    { id: "ignore_pattern", why: "syntax", file: ".dockerignore", at: 4 },
    { id: "ignore_pattern", why: "text", file: ".dockerignore", at: 4 },
    { id: "ignore_file", why: "size", file: ".dockerignore", at: null },
    { id: "ignore_file", why: "line", file: ".dockerignore", at: 12 },
    { id: "ignore_file", why: "not_a_file", file: ".dockerignore", at: null },
  ]

  test("each form, its line kept as the reader made it", () => {
    for (const line of lines) {
      const stop = new IgnoreStop(line)
      expect(stop).toBeInstanceOf(CliError)
      expect(stop).not.toBeInstanceOf(WrongInput)
      expect(stop.line).toBe(line)
      expect(stop.message).toBe(ignoreStopText(line, BOUNDS))
      expect(stop.message).toBe(
        line.id === "ignore_pattern" ? C32(line) : C33(line, BOUNDS)
      )
    }
  })

  test("a name the folder holds is cleaned before it is shown: no control character reaches the terminal", () => {
    const said = ignoreStopText(
      {
        id: "ignore_pattern",
        why: "syntax",
        file: "a\u001b]0;x\u0007‮.Dockerfile.dockerignore",
        at: 1,
      },
      BOUNDS
    )
    expect(said).toStartWith("Line 1 of a.Dockerfile.dockerignore holds")
    expect(said).not.toMatch(/[\u0000-\u001f‮]/)
  })
})

describe("C1a: more than 64 pieces for the folders of one deploy (approved on 2026-11-30)", () => {
  test("its words, with the number, core's bound and the folders sent", () => {
    const line = { id: "C1a", pieces: 76, bound: 64, folders: 3 } as const
    const said = C1a(line)
    keepsTheRow("C1a", said)
    expect(said).toBe(
      "This deploy would send its code in 76 pieces, over the 64 a deploy can carry. It sends 3 folders, each in pieces of up to 8 MB. Build more services from one folder, or list what the builds do not need in .dockerignore. Nothing was signed."
    )
    expect(lineText(line)).toBe(said)
    expect(new BuildStop(line).message).toBe(said)
    expect(exitStatusOf("C1a")).toBe(1)
  })

  test("a piece is core's 8 MiB, said 8 MB; the bound is core's", () => {
    expect(LIMITS.chunkBytes).toBe(8 * 1024 * 1024)
    expect(
      lineText({
        id: "C1a",
        pieces: 1204,
        bound: LIMITS.chunksPerDeploy,
        folders: 12,
      })
    ).toStartWith(
      "This deploy would send its code in 1,204 pieces, over the 64 a deploy can carry. It sends 12 folders, each in pieces of up to 8 MB."
    )
  })
})
