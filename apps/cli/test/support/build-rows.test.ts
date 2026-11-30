/**
 * The rows of design/lines.md as the pins read them (specs/016-build-from-
 * source, tasks T140 to T142): only the cells of a table's sentence columns.
 * A When, Asks or State cell quotes an old sentence, a removed form or a
 * board's draft, and a pin must never take one for the row's own.
 */
import { describe, expect, test } from "bun:test"

import { pinsRefusal, rowsOf, spansOf, spanWith } from "./build-rows"

describe("spansOf: the sentence columns only", () => {
  test("a State cell's old sentence, a When cell's words and a removed form are not the row's", () => {
    expect(spansOf("G16")).not.toContain(
      "A service needs an image, so source.image cannot be unset."
    )
    expect(spansOf("G19")).not.toContain(
      "Building from source is not in this version of zekno yet."
    )
    expect(spansOf("C7")).not.toContain("its name is longer than 255 bytes")
    expect(spansOf("C7")).not.toContain("splitsAsUstar")
    expect(spansOf("E1")).not.toContain(
      "prod-1 accepted deploy 7, but the app did not start."
    )
  })

  test("the row's own sentences are read, from its Line, First sentence and Then cells", () => {
    expect(spansOf("E1")).toContain(
      "✖ The build of web failed on prod-1. shop still runs deploy 6."
    )
    expect(spansOf("C7")).toContain(
      "Rename it, or list it in .dockerignore. Nothing was signed."
    )
    // A removed row keeps its sentences where they were, for the test that none is said.
    expect(spansOf("C30")).toContain("zekno.app.json sets a build for web.")
  })

  test("a refusal's first part never comes from a Then cell, nor its rest from a First sentence cell", () => {
    const first =
      "The Dockerfile of web fetches https://example.com/tool.tar.gz with ADD and no checksum (line 12)."
    const rest =
      "Add --checksum=sha256:<hash> to that line. Nothing was signed."
    pinsRefusal("C12", `${first} ${rest}`)
    expect(spansOf("C12", "Then")).toEqual([first])
    expect(spansOf("C12", "First sentence")).toEqual([rest])
    expect(spansOf("C12", "Then")).not.toContain(rest)
  })
})

describe("the section of drafts, and one form of a row", () => {
  test("no row of the section written on 2026-11-28 is read: its drafts are not a row's sentences", () => {
    expect(
      spansOf("K29").some((span) =>
        span.includes("a fingerprint of what the notes before a deploy")
      )
    ).toBe(false)
    // C1a's own row in part C is still read; its line in the drafts is not a second one.
    expect(rowsOf("C1a")).toHaveLength(1)
    // G22's rows of parts G and the approved section, and its form of 2026-11-29 (part B), which this file reads.
    expect(rowsOf("G22")).toHaveLength(3)
  })

  test("spanWith: the one sentence of the row that holds a part, never another form of it", () => {
    expect(spanWith("G30", "out of memory")).toBe(
      "  deploy 8  ✖ build failed: out of memory"
    )
    expect(spanWith("E15a", "still stopping", "Then")).toBe(
      "prod-1 is still stopping a build of blog."
    )
    // The same words in two parts of lines.md count once.
    expect(spanWith("G30", "the runner restarted")).toBe(
      "  deploy 8  ✖ build failed: the runner restarted"
    )
  })
})
