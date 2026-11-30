/**
 * The rows of specs/016-build-from-source/design/lines.md, read from the file
 * itself, for the tests that pin feature 016's words against them (tasks
 * T140 to T142): a row is every table line whose first cell is its id, in
 * every part of the file and in its section of rows written after the
 * approval; its sentences are the text between the backticks of the cells
 * of its table's sentence columns (`SENTENCE_COLUMNS`), a span in double
 * backticks holding a command in single ones. The other cells (When, Asks,
 * State and the like) quote old, removed or draft sentences, and are never
 * read. A sentence written with lines.md's example values must be one of
 * them, word for word. The section "Written on 2026-11-28" (`DRAFTS`) held
 * drafts until the maintainer approved it on 2026-11-30: this reader still
 * leaves it out, and its rows are read through `build-rows-sections.ts`.
 */
import { expect } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const LINES = join(
  import.meta.dir,
  "../../../../specs/016-build-from-source/design/lines.md"
)

/** The heading of lines.md's section this reader leaves out, drafts until 2026-11-30. */
export const DRAFTS = "## Written on 2026-11-28"

/** lines.md's lines, the section of drafts left out, up to the next section. */
const LINES_READ = ((all: string[]) => {
  const from = all.indexOf(DRAFTS)
  if (from === -1) return all
  const next = all.findIndex((line, at) => at > from && line.startsWith("## "))
  return [...all.slice(0, from), ...(next === -1 ? [] : all.slice(next))]
})(readFileSync(LINES, "utf8").split("\n"))

/** Every table line of lines.md whose first cell is `id`, but in the section of drafts. */
export function rowsOf(id: string): string[] {
  return LINES_READ.filter((line) => line.startsWith(`| ${id} |`))
}

/** The columns of lines.md's tables whose cells hold the sentences a person reads. */
const SENTENCE_COLUMNS = new Set([
  "Line",
  "First sentence",
  "Then",
  "Sentence",
  "Next step",
  "Set name",
  "Row",
  "Change label",
  "Question",
  "Not set (dim)",
])

/** The cells of a table line, trimmed: lines.md escapes no `|`. */
const cellsOf = (line: string): string[] =>
  line
    .replace(/^\|/, "")
    .replace(/\|\s*$/, "")
    .split("|")
    .map((cell) => cell.trim())

/** A table's separator line, under its header. */
const SEPARATOR = /^\|(?:\s*:?-+:?\s*\|)+\s*$/

/** Each sentence cell of every table line whose first cell is `id`, by its column's name. */
function sentenceCells(id: string): { column: string; text: string }[] {
  const lines = LINES_READ
  const found: { column: string; text: string }[] = []
  let header: string[] = []
  lines.forEach((line, at) => {
    if (SEPARATOR.test(line) && at > 0) header = cellsOf(lines[at - 1]!)
    if (!line.startsWith(`| ${id} |`)) return
    cellsOf(line).forEach((text, column) => {
      const name = header[column]
      if (name !== undefined && SENTENCE_COLUMNS.has(name))
        found.push({ column: name, text })
    })
  })
  return found
}

/** The backtick spans of a text: `a` and ``b `c` d``, as Markdown reads them, one space inside double backticks dropped. */
export function spansIn(text: string): string[] {
  const spans: string[] = []
  let at = 0
  while (at < text.length) {
    const open = text.indexOf("`", at)
    if (open === -1) break
    const double = text.startsWith("``", open)
    const fence = double ? "``" : "`"
    const close = text.indexOf(fence, open + fence.length)
    if (close === -1) break
    let span = text.slice(open + fence.length, close)
    if (double && span.startsWith(" ") && span.endsWith(" "))
      span = span.slice(1, -1)
    spans.push(span)
    at = close + fence.length
  }
  return spans
}

/** Every sentence the row `id` gives, from the sentence columns of each of its table lines; `but` leaves one column out. */
export function spansOf(id: string, but?: string): string[] {
  const rows = rowsOf(id)
  expect({ id, found: rows.length > 0 }).toEqual({ id, found: true })
  return sentenceCells(id)
    .filter(({ column }) => column !== but)
    .flatMap(({ text }) => spansIn(text))
}

/**
 * The one sentence of the row `id` that holds `part`, for a test that pins
 * one form of a row to its own words rather than to any of the row's: a
 * reason, a phase, or a note. Fails unless exactly one sentence holds it
 * (the same words in two parts of lines.md count once); `but` as `spansOf`.
 */
export function spanWith(id: string, part: string, but?: string): string {
  const found = [
    ...new Set(spansOf(id, but).filter((span) => span.includes(part))),
  ]
  expect({ id, part, found: found.length }).toEqual({ id, part, found: 1 })
  return found[0]!
}

/**
 * The one sentence of the row `id` that starts with `start`, for a form whose
 * words another form of the row holds whole, such as C32 to C38 with a short
 * path beside their forms with a long one (2026-12-01). Fails unless exactly
 * one sentence starts so.
 */
export function spanFrom(id: string, start: string): string {
  const found = [
    ...new Set(spansOf(id).filter((span) => span.startsWith(start))),
  ]
  expect({ id, start, found: found.length }).toEqual({ id, start, found: 1 })
  return found[0]!
}

/** Fails unless `said` is one of the sentences of the row `id`, word for word. */
export function pins(id: string, said: string): void {
  expect({ id, said, inRow: spansOf(id).includes(said) }).toEqual({
    id,
    said,
    inRow: true,
  })
}

/**
 * Fails unless `said` is a refusal of the row `id`: one of its sentences, a
 * space, and another of them; the first never from a Then cell, the rest
 * never from a First sentence cell.
 */
export function pinsRefusal(id: string, said: string): void {
  const firsts = spansOf(id, "Then")
  const rests = spansOf(id, "First sentence")
  const found = firsts.some(
    (first) =>
      said.startsWith(`${first} `) &&
      rests.includes(said.slice(first.length + 1))
  )
  expect({ id, said, inRow: found }).toEqual({ id, said, inRow: true })
}

/** A row of a block as the boards draw it: its label padded to `max(10, its length + 2)`, then its value and its reason. */
export const drawnRow = (row: {
  label: string
  value: string
  reason?: string
}): string =>
  `${row.label.padEnd(Math.max(10, row.label.length + 2))}${row.value}${row.reason === undefined ? "" : ` ${row.reason}`}`
