/**
 * The words of the Dockerfile's stops that had no row until 2026-11-30
 * (specs/016-build-from-source, design/lines.md, "Written on 2026-11-29"
 * part A: C34 to C38; tasks T156). Each form is written with lines.md's
 * example values (`Dockerfile`, `web`, `Node:22`, line 1, 2 and 12) and
 * pinned word for word against the two sentences of its own form in its row
 * (test/support/build-rows.ts), its first sentence within one line of 100
 * columns with its mark. A stop is a CliError, exit status 1, its message its
 * row's words; a name read from the file is cleaned before it is shown, and
 * C36's shortened in its middle with `…` as C7 shortens a path.
 */
import { describe, expect, test } from "bun:test"

import { CliError, WrongInput } from "../../src/cli/errors"
import { ImageNameStop, type OwnImageLine } from "../../src/dockerfile/images"
import {
  DOCKERFILE_BYTES,
  DOCKERFILE_LINES,
  DockerfileStop,
  type OwnDockerfileLine,
} from "../../src/dockerfile/lex"
import {
  C34,
  C35,
  C36,
  C37,
  C38,
  dockerfileStopText,
  imageStopText,
} from "../../src/dockerfile/words"
import { pinsRefusal, spanFrom, spanWith } from "../support/build-rows"
import { ON_1201, pinsIn } from "../support/build-rows-sections"
import {
  firstSentence,
  fitsOneLine,
  keepsTheHabits,
} from "../support/line-rules"

/** The lexer's bounds. */
const BOUNDS = { bytes: DOCKERFILE_BYTES, lines: DOCKERFILE_LINES }

/**
 * The one form of row `id` whose first sentence starts with `first` and whose
 * rest holds `rest`, as one refusal: a form with a long path holds the words
 * of its form with `Dockerfile` whole (2026-12-01).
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

describe("C34: the Dockerfile past 1 MiB or 20,000 lines (dockerfile_size)", () => {
  test("bytes, said 1 MB; lines, said 20,000; the file named, not a service", () => {
    const bytes = C34(
      { id: "dockerfile_size", why: "bytes", file: "Dockerfile" },
      BOUNDS
    )
    keepsTheRow("C34", bytes)
    expect(bytes).toBe(formOf("C34", "Dockerfile is larger", "Shorten it"))
    const lines = C34(
      { id: "dockerfile_size", why: "lines", file: "Dockerfile" },
      BOUNDS
    )
    keepsTheRow("C34", lines)
    expect(lines).toBe(formOf("C34", "Dockerfile has more", "Shorten it"))
  })

  test("a Dockerfile the settings name by its path", () => {
    expect(
      C34(
        { id: "dockerfile_size", why: "lines", file: "docker/web.Dockerfile" },
        BOUNDS
      )
    ).toStartWith(
      "docker/web.Dockerfile has more than the 20,000 lines zekno reads in a Dockerfile."
    )
  })
})

describe("C35: a directive set twice, or an escape Docker does not take (dockerfile_directive)", () => {
  test("a second # escape= line, and a second # check= line, in the same words", () => {
    const escape = C35({
      id: "dockerfile_directive",
      why: "repeated",
      name: "escape",
      file: "Dockerfile",
      at: 2,
    })
    keepsTheRow("C35", escape)
    expect(escape).toBe(
      formOf("C35", "Dockerfile has a second # escape=", "Keep one")
    )
    const check = C35({
      id: "dockerfile_directive",
      why: "repeated",
      name: "check",
      file: "Dockerfile",
      at: 2,
    })
    expect(check).toBe(
      escape.replace("a second # escape= line", "a second # check= line")
    )
    fitsOneLine(check)
  })

  test("a second # syntax= line has its own second part", () => {
    const said = C35({
      id: "dockerfile_directive",
      why: "repeated",
      name: "syntax",
      file: "Dockerfile",
      at: 2,
    })
    keepsTheRow("C35", said)
    expect(said).toBe(
      formOf("C35", "Dockerfile has a second # syntax=", "Remove both lines")
    )
  })

  test("# escape= set to a character other than \\ or the backtick", () => {
    const said = C35({
      id: "dockerfile_directive",
      why: "escape",
      name: "escape",
      file: "Dockerfile",
      at: 1,
    })
    keepsTheRow("C35", said)
    expect(said).toBe(
      formOf("C35", "Dockerfile sets # escape=", "or a backtick")
    )
  })
})

describe("C36: a name that is neither a stage nor an image name (dockerfile_reference)", () => {
  test("its words, the name read from the file", () => {
    const said = C36({
      id: "dockerfile_reference",
      service: "web",
      name: "Node:22",
      line: 1,
    })
    keepsTheRow("C36", said)
    expect(said).toBe(
      "The Dockerfile of web names Node:22, which is neither a stage nor an image name (line 1). Name a stage by its AS name, or an image such as node:22-slim, then deploy again. Nothing was signed."
    )
  })

  test("cleaned before it is shown, then shortened in its middle with … when the first sentence would pass 100 columns", () => {
    const hostile = C36({
      id: "dockerfile_reference",
      service: "web",
      name: "Bad\u001b[2J‮:Name",
      line: 3,
    })
    expect(firstSentence(hostile)).toBe(
      "The Dockerfile of web names Bad:Name, which is neither a stage nor an image name (line 3)."
    )
    const long = `ghcr.io/Acme/${"nested/".repeat(12)}Tool:1`
    const said = C36({
      id: "dockerfile_reference",
      service: "web",
      name: long,
      line: 7,
    })
    fitsOneLine(said)
    const first = firstSentence(said)
    expect(first).toStartWith("The Dockerfile of web names ghcr.io/")
    expect(first).toContain("…/")
    expect(first).toEndWith(
      "/Tool:1, which is neither a stage nor an image name (line 7)."
    )
    expect(said.slice(first.length + 1)).toBe(spanWith("C36", "AS name"))
  })
})

describe("C37 and C38 (found beside the list)", () => {
  test("C37: a Dockerfile with no FROM line (dockerfile_no_stage)", () => {
    const said = C37({ id: "dockerfile_no_stage", service: "web" })
    keepsTheRow("C37", said)
    expect(said).toBe(
      "The Dockerfile of web has no FROM line, so it has nothing to build. Check that build.dockerfile names the Dockerfile, or set it with `zekno settings set web.dockerfile <path>`. Nothing was signed."
    )
  })

  test("C38: a line that may start a heredoc whose name zekno does not work out (dockerfile_heredoc)", () => {
    const said = C38({ id: "dockerfile_heredoc", file: "Dockerfile", at: 12 })
    keepsTheRow("C38", said)
    expect(said).toBe(formOf("C38", "Dockerfile has a line", "heredoc (<<)"))
  })
})

describe('C34, C35 and C38 with a path that would pass one line: shortened by C7\'s rule (lines.md, "Written on 2026-12-01")', () => {
  /** lines.md's stand-in, named by build.dockerfile. */
  const LONG = "services/payments/api/docker/production.Dockerfile"
  /** A refusal's parts after its first sentence. */
  const restOf = (said: string): string =>
    said.slice(firstSentence(said).length + 1)

  test.each([
    [
      "C34, bytes",
      { id: "dockerfile_size", why: "bytes" },
      "services/payments/…/production.Dockerfile is larger",
    ],
    [
      "C34, lines",
      { id: "dockerfile_size", why: "lines" },
      "services/…/production.Dockerfile has more",
    ],
    [
      "C35, the escape character",
      { id: "dockerfile_directive", why: "escape", name: "escape", at: 1 },
      "services/…/production.Dockerfile sets",
    ],
    [
      "C35, # escape= twice",
      { id: "dockerfile_directive", why: "repeated", name: "escape", at: 2 },
      "services/payments/…/docker/production.Dockerfile has a second # escape=",
    ],
    [
      "C35, # syntax= twice",
      { id: "dockerfile_directive", why: "repeated", name: "syntax", at: 2 },
      "services/payments/…/docker/production.Dockerfile has a second # syntax=",
    ],
    [
      "C38",
      { id: "dockerfile_heredoc", at: 12 },
      "services/payments/…/production.Dockerfile has a line",
    ],
  ] as const)(
    "%s: its row's first sentence, then the second part of its form with Dockerfile",
    (_, line, start) => {
      const said = dockerfileStopText(
        { ...line, file: LONG } as OwnDockerfileLine,
        BOUNDS
      )
      const short = dockerfileStopText(
        { ...line, file: "Dockerfile" } as OwnDockerfileLine,
        BOUNDS
      )
      expect(firstSentence(said)).toBe(spanFrom(id(line), start))
      pinsIn(ON_1201, id(line), firstSentence(said))
      pinsRefusal(id(line), said)
      expect(restOf(said)).toBe(restOf(short))
      fitsOneLine(said)
      keepsTheHabits(said)
      // 93 to 100 columns with its mark.
      expect(`✖ ${firstSentence(said)}`.length).toBeGreaterThanOrEqual(93)
    }
  )

  /** The row of a lexer's stop. */
  function id(line: { id: OwnDockerfileLine["id"] }): string {
    return line.id === "dockerfile_size"
      ? "C34"
      : line.id === "dockerfile_directive"
        ? "C35"
        : "C38"
  }

  test("the path is cleaned before it is shortened", () => {
    const said = C38({
      id: "dockerfile_heredoc",
      file: "services/payments/api/\u001b[31mdocker/production.Dockerfile",
      at: 12,
    })
    expect(said).not.toMatch(/[\u0000-\u001f]/)
    fitsOneLine(said)
  })
})

describe("DockerfileStop and ImageNameStop: CliErrors, exit status 1, their row's words as their message", () => {
  test("each line of the lexer", () => {
    const lines: OwnDockerfileLine[] = [
      { id: "dockerfile_size", why: "bytes", file: "Dockerfile" },
      { id: "dockerfile_size", why: "lines", file: "Dockerfile" },
      {
        id: "dockerfile_directive",
        why: "repeated",
        name: "syntax",
        file: "Dockerfile",
        at: 2,
      },
      {
        id: "dockerfile_directive",
        why: "escape",
        name: "escape",
        file: "Dockerfile",
        at: 1,
      },
      { id: "dockerfile_heredoc", file: "Dockerfile", at: 12 },
    ]
    for (const line of lines) {
      const stop = new DockerfileStop(line)
      expect(stop).toBeInstanceOf(CliError)
      expect(stop).not.toBeInstanceOf(WrongInput)
      expect(stop.line).toBe(line)
      expect(stop.message).toBe(dockerfileStopText(line, BOUNDS))
    }
  })

  test("each line of the images", () => {
    const lines: OwnImageLine[] = [
      { id: "dockerfile_reference", service: "web", name: "Node:22", line: 1 },
      { id: "dockerfile_no_stage", service: "web" },
    ]
    for (const line of lines) {
      const stop = new ImageNameStop(line)
      expect(stop).toBeInstanceOf(CliError)
      expect(stop).not.toBeInstanceOf(WrongInput)
      expect(stop.line).toBe(line)
      expect(stop.message).toBe(imageStopText(line))
    }
    expect(imageStopText(lines[0]!)).toBe(C36(lines[0] as never))
    expect(imageStopText(lines[1]!)).toBe(C37(lines[1] as never))
  })
})
