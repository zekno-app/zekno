/**
 * The rows of specs/016-build-from-source/design/lines.md's sections
 * "Written on 2026-11-28" and "Written on 2026-11-29", both approved by the
 * maintainer on 2026-11-30, for the tests that pin the program's forms
 * against them. `build-rows.ts` reads every other part of the file and
 * leaves the section of 2026-11-28 out; here a row is read from the section
 * named only, so an id used in several parts gives the form of that section.
 * Its sentences are the backtick spans of its Sentence cell, the third of
 * the section's tables (`#`, When it shows, Sentence, Asked by): a When cell
 * quotes what the program says today, and is never read.
 */
import { expect } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { spansIn } from "./build-rows"

const LINES = readFileSync(
  join(
    import.meta.dir,
    "../../../../specs/016-build-from-source/design/lines.md"
  ),
  "utf8"
).split("\n")

/** The headings of the two sections, and of the section written on 2026-12-01, approved as written ("Follow your picks"). */
export const ON_28 = "## Written on 2026-11-28"
export const ON_29 = "## Written on 2026-11-29"
export const ON_1201 = "## Written on 2026-12-01"

/** The cells of a table line, trimmed: lines.md escapes no `|`. */
const cellsOf = (line: string): string[] =>
  line
    .replace(/^\|/, "")
    .replace(/\|\s*$/, "")
    .split("|")
    .map((cell) => cell.trim())

/** Every sentence of the rows `id` in the section under `heading`, from their Sentence cells. */
export function sectionSpans(heading: string, id: string): string[] {
  const from = LINES.indexOf(heading)
  expect({ heading, found: from !== -1 }).toEqual({ heading, found: true })
  const to = LINES.findIndex((line, at) => at > from && line.startsWith("## "))
  const rows = LINES.slice(from, to === -1 ? undefined : to).filter((line) =>
    line.startsWith(`| ${id} |`)
  )
  expect({ heading, id, found: rows.length > 0 }).toEqual({
    heading,
    id,
    found: true,
  })
  return rows.flatMap((row) => spansIn(cellsOf(row)[2] ?? ""))
}

/** Fails unless `said` is one of the sentences of the rows `id` in the section under `heading`, word for word. */
export function pinsIn(heading: string, id: string, said: string): void {
  expect({
    heading,
    id,
    said,
    inRow: sectionSpans(heading, id).includes(said),
  }).toEqual({ heading, id, said, inRow: true })
}

/**
 * Fails unless `said` is two sentences of the rows `id` in the section under
 * `heading`, a space between them: a refusal whose both parts that section
 * writes out.
 */
export function pinsRefusalIn(heading: string, id: string, said: string): void {
  const spans = sectionSpans(heading, id)
  const found = spans.some(
    (first) =>
      said.startsWith(`${first} `) &&
      spans.includes(said.slice(first.length + 1))
  )
  expect({ heading, id, said, inRow: found }).toEqual({
    heading,
    id,
    said,
    inRow: true,
  })
}
