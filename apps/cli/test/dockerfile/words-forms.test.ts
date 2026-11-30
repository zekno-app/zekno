/**
 * The forms of what zekno finds in a Dockerfile that the program said with
 * a sentence not quite true, approved by the maintainer on 2026-11-30
 * (specs/016-build-from-source, design/lines.md, "Written on 2026-11-29"
 * part B): H3 and H20 for a build that reads several secrets, B15 and H20
 * for a `// syntax=` line and for a Dockerfile that is a JSON object, C11
 * when no one variable can be given a default, and C18 when no stage has a
 * name. Each written with lines.md's example values and pinned word for
 * word against its row of that section (test/support/build-rows-sections.ts),
 * a part it gives as the approved row's against that row. Which form a line
 * core's `syntaxLinesOf` found has is read from the file's own text
 * (`syntaxFormAt`), as core finds them.
 */
import { describe, expect, test } from "bun:test"

import { syntaxLinesOf } from "@workspace/core"

import { syntaxFormAt } from "../../src/dockerfile/syntax-form"
import { B15, C11, C18, H20, H3 } from "../../src/dockerfile/words"
import {
  exitStatusOf,
  lineText,
  type LineOf,
} from "../../src/shared/build-lines"
import { pins } from "../support/build-rows"
import {
  ON_1201,
  ON_29,
  pinsIn,
  pinsRefusalIn,
} from "../support/build-rows-sections"
import { firstSentence, fitsOneLine } from "../support/line-rules"

/** A refusal's first sentence and its rest. */
const parts = (said: string): [string, string] => {
  const first = firstSentence(said)
  return [first, said.slice(first.length + 1)]
}

const TWO = ["NPM_TOKEN", "SENTRY_AUTH_TOKEN"]

describe("H3 and H20 for a build that reads two or more secrets", () => {
  test("H3: the names joined; then B14's dim line", () => {
    const { text, dim } = H3({
      id: "H3",
      service: "web",
      image: "node:22-slim",
      secrets: TWO,
    })
    pinsIn(ON_29, "H3", `! ${text}`)
    pins("B14", dim)
  })

  test("H20: the first sentence says build secrets, then H20's approved second part; with one, as approved", () => {
    const line = {
      id: "H20",
      service: "web",
      secrets: TWO,
      line: 1,
      server: "prod-1",
    } as const
    const said = H20(line)
    const [first, rest] = parts(said)
    pinsIn(ON_29, "H20", first)
    pins("H20", rest)
    fitsOneLine(said)
    expect(lineText(line)).toBe(said)
    const one = H20({ ...line, secrets: ["NPM_TOKEN"] })
    expect(firstSentence(one)).toBe(
      "The build of web reads NPM_TOKEN, and its Dockerfile has a # syntax= line (line 1)."
    )
  })
})

describe("B15 and H20 for the two other forms BuildKit reads as a request for another reader", () => {
  const B15_LINE = {
    id: "B15",
    service: "web",
    line: 1,
    server: "prod-1",
  } as const
  const H20_LINE: LineOf<"H20"> = {
    id: "H20",
    service: "web",
    secrets: ["NPM_TOKEN"],
    line: 1,
    server: "prod-1",
  }

  test("B15, a `// syntax=` line: its first sentence, then B15's second part", () => {
    const said = B15({ ...B15_LINE, form: "//" })
    const [first, rest] = parts(said)
    pinsIn(ON_29, "B15", first)
    pins("B15", rest)
    fitsOneLine(said)
    expect(exitStatusOf("B15")).toBe(1)
  })

  test("B15, a Dockerfile that is a JSON object: both its parts", () => {
    const said = B15({ ...B15_LINE, form: "json" })
    pinsRefusalIn(ON_29, "B15", said)
    fitsOneLine(said)
  })

  test("B15, a `# syntax=` line, as approved, with the form named or left out", () => {
    const said = B15(B15_LINE)
    expect(B15({ ...B15_LINE, form: "#" })).toBe(said)
    expect(firstSentence(said)).toBe(
      "The Dockerfile of web asks for another Dockerfile version with # syntax= (line 1)."
    )
  })

  test("H20, a `// syntax=` line: its first sentence, then H20's second part", () => {
    const said = H20({ ...H20_LINE, form: "//" })
    const [first, rest] = parts(said)
    pinsIn(ON_29, "H20", first)
    pins("H20", rest)
    fitsOneLine(said)
  })

  test("H20, a Dockerfile that is a JSON object: both its parts", () => {
    const said = H20({ ...H20_LINE, form: "json" })
    pinsRefusalIn(ON_29, "H20", said)
    fitsOneLine(said)
  })

  test("two secrets and another form: build secrets, and the form's own words", () => {
    expect(
      firstSentence(H20({ ...H20_LINE, secrets: TWO, form: "json" }))
    ).toBe(
      "The build of web reads build secrets, and its Dockerfile is a JSON object (line 1)."
    )
    expect(firstSentence(H20({ ...H20_LINE, secrets: TWO, form: "//" }))).toBe(
      "The build of web reads build secrets, and its Dockerfile has a // syntax= line (line 1)."
    )
  })
})

describe("syntaxFormAt: the form of the first line core's syntaxLinesOf finds", () => {
  test.each([
    ["# syntax=docker/dockerfile:1\nFROM alpine:3.20\n", "#"],
    ["FROM alpine:3.20\n  #SYNTAX = x\n", "#"],
    ["FROM alpine:3.20\n//syntax=attacker.example/frontend\n", "//"],
    ["﻿// syntax=x\nFROM alpine:3.20\n", "//"],
    ['{"syntax":"attacker.example/frontend"}\n', "json"],
    ['#!/bin/sh\n{"syntax":"attacker.example/frontend"}\n', "json"],
    ['\n\n  {"syntax": "x"}', "json"],
  ] as const)("%j is %s", (text, form) => {
    const bytes = new TextEncoder().encode(text)
    const line = syntaxLinesOf(text)[0]!
    expect(syntaxFormAt(bytes, line)).toBe(form)
  })
})

describe("C11 and C18, the forms whose advice could not be followed", () => {
  test("C11 when no one variable can be given a default", () => {
    const said = C11({
      id: "C11",
      service: "web",
      instruction: "FROM node:${VERSION%.*}",
      line: 1,
      variable: null,
    })
    pinsRefusalIn(ON_29, "C11", said)
    fitsOneLine(said)
  })

  test("C11 of an ADD line names a URL or path, with one second part whatever its variable (approved on 2026-12-01)", () => {
    for (const [source, variable] of [
      ["${URL%/*}", null],
      ["${TOOL_URL}", "TOOL_URL"],
    ] as const) {
      const said = C11({
        id: "C11",
        service: "web",
        instruction: `ADD ${source}`,
        line: 12,
        variable,
      })
      pinsRefusalIn(ON_1201, "C11", said)
      expect(said).toBe(
        `The Dockerfile of web names a URL or path zekno cannot work out: ADD ${source} on line 12. Before signing, zekno checks every URL that ADD fetches. Write the whole URL or path in that line, then deploy again. Nothing was signed.`
      )
      fitsOneLine(said)
    }
  })

  test("C11 of a COPY --from that names a variable: the form with no variable, its approved second part (found beside the list, 2026-12-01)", () => {
    const said = C11({
      id: "C11",
      service: "web",
      instruction: "COPY --from=${TOOLS}",
      line: 7,
      variable: null,
    })
    pinsRefusalIn(ON_1201, "C11", said)
    pinsIn(ON_29, "C11", said.slice(firstSentence(said).length + 1))
    fitsOneLine(said)
  })

  test("C18 when no stage of the Dockerfile has a name", () => {
    const said = C18({
      id: "C18",
      service: "web",
      stage: "release",
      stages: [],
    })
    pinsRefusalIn(ON_29, "C18", said)
    fitsOneLine(said)
  })
})
