/**
 * The stops before signing that had no row until 2026-11-30, and C1a, at a
 * stand-in terminal 100 columns wide and with no terminal
 * (specs/016-build-from-source, design/lines.md, "Written on 2026-11-29"
 * part A: C32 to C38; "Written on 2026-11-28": C1a; tasks T156, T152): as
 * part C's stops are said, `✖`, the first sentence bold on one line with its
 * mark, the rest dim under it, set in by two, commands without their
 * backticks; with no terminal one line on standard error, its backticks
 * kept, nothing on standard output. Each is the message of the stop the
 * reader throws, so `run` says it and ends with exit status 1.
 */
import { describe, expect, test } from "bun:test"

import { ImageNameStop } from "../../../src/dockerfile/images"
import { DockerfileStop } from "../../../src/dockerfile/lex"
import { IgnoreStop } from "../../../src/pack/ignore"
import { BuildStop } from "../../../src/shared/build-lines"
import { withoutBackticks } from "../../../src/ui/ink/marks"
import { plainUi } from "../../../src/ui/plain/plain"
import { firstSentence } from "../../support/line-rules"
import { shows, terminal } from "../../support/terminal"

/** Each stop, with lines.md's example values. */
const STOPS: Error[] = [
  new IgnoreStop({
    id: "ignore_pattern",
    why: "class",
    file: ".dockerignore",
    at: 4,
  }),
  new IgnoreStop({
    id: "ignore_file",
    why: "not_a_file",
    file: ".dockerignore",
    at: null,
  }),
  new DockerfileStop({
    id: "dockerfile_size",
    why: "bytes",
    file: "Dockerfile",
  }),
  new DockerfileStop({
    id: "dockerfile_directive",
    why: "repeated",
    name: "syntax",
    file: "Dockerfile",
    at: 2,
  }),
  new DockerfileStop({ id: "dockerfile_heredoc", file: "Dockerfile", at: 12 }),
  new ImageNameStop({
    id: "dockerfile_reference",
    service: "web",
    name: "Node:22",
    line: 1,
  }),
  new ImageNameStop({ id: "dockerfile_no_stage", service: "web" }),
  new BuildStop({ id: "C1a", pieces: 76, bound: 64, folders: 3 }),
  // lines.md's long build.dockerfile path: the first sentence shortened by C7's rule (2026-12-01).
  new IgnoreStop({
    id: "ignore_pattern",
    why: "class",
    file: "services/payments/api/docker/production.Dockerfile.dockerignore",
    at: 4,
  }),
  new DockerfileStop({
    id: "dockerfile_heredoc",
    file: "services/payments/api/docker/production.Dockerfile",
    at: 12,
  }),
]

describe("at a terminal: as part C's stops", () => {
  test("C32, C37 and C1a as the boards draw part C's", async () => {
    const t = terminal(100, 30)
    for (const stop of [STOPS[0]!, STOPS[6]!, STOPS[7]!])
      t.ui.error(stop.message)
    await shows(
      t,
      "✖ This deploy would send its code in 76 pieces, over the 64 a deploy can carry."
    )
    expect(t.lines()).toEqual([
      "✖ zekno cannot read line 4 of .dockerignore exactly as Docker does.",
      "  Write that bracket with plain characters and ranges only, such as [a-z0-9], then deploy again.",
      "  Nothing was signed.",
      "✖ The Dockerfile of web has no FROM line, so it has nothing to build.",
      "  Check that build.dockerfile names the Dockerfile, or set it with zekno settings set web.dockerfile",
      "  <path>. Nothing was signed.",
      "✖ This deploy would send its code in 76 pieces, over the 64 a deploy can carry.",
      "  It sends 3 folders, each in pieces of up to 8 MB. Build more services from one folder, or list",
      "  what the builds do not need in .dockerignore. Nothing was signed.",
    ])
    await t.ui.close()
  })

  test("each: `✖` and its first sentence alone on its line, the rest set in by two under it", async () => {
    const t = terminal(100, 60)
    for (const stop of STOPS) t.ui.error(stop.message)
    const last = STOPS.at(-1)!.message
    await shows(t, `✖ ${firstSentence(last)}`)
    const lines = t.lines()
    for (const stop of STOPS) {
      const first = `✖ ${firstSentence(stop.message)}`
      const at = lines.indexOf(first)
      expect({ first, found: at >= 0 }).toEqual({ first, found: true })
      expect(lines[at + 1]).toStartWith("  ")
    }
    // The long path's forms: their row's first sentence of 2026-12-01, alone on one line with its mark.
    expect(lines).toContain(
      "✖ zekno cannot read line 4 of services/…/production.Dockerfile.dockerignore exactly as Docker does."
    )
    expect(lines).toContain(
      "✖ services/payments/…/production.Dockerfile has a line zekno cannot read as Docker does (line 12)."
    )
    // Every line within the window; the rest's words in order, without backticks.
    for (const line of lines) expect([...line].length).toBeLessThanOrEqual(100)
    expect(lines.join(" ").replace(/\s+/g, " ")).toContain(
      withoutBackticks(
        STOPS[6]!.message.slice(firstSentence(STOPS[6]!.message).length + 1)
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
    for (const stop of STOPS) ui.error(stop.message)
    expect(err).toEqual(STOPS.map((stop) => stop.message))
    expect(err[6]).toBe(
      "The Dockerfile of web has no FROM line, so it has nothing to build. Check that build.dockerfile names the Dockerfile, or set it with `zekno settings set web.dockerfile <path>`. Nothing was signed."
    )
    expect(out).toEqual([])
    for (const line of err) expect(line).not.toContain("\n")
  })
})
