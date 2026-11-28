/**
 * What the app's deploy screen draws of a deploy that builds
 * (specs/016-build-from-source, design/lines.md part J; board
 * `BuildAppDeploy`; tasks T148, T150), with the words of parts B, D and E:
 *
 * - J4: the summary's block above the panel: each block's title and rows,
 *   its warnings after `!` in the warning colour, then its notes, dim. When
 *   it does not fit, the notes give way first, then the block's rows from
 *   its end, the warnings last (decided on 2026-11-28). The same block,
 *   without its notes, is the body of the first-time question (J12).
 * - J3: the live line under the stage row: the code sent (D2, D3), the wait
 *   for another app's build (D19), the builder's latest line (D4, D5), a
 *   build reused (D6); once the deploy ended, each build reused stays dim
 *   under the stage row (choice D-b (a)).
 * - J6, J7: a failed build: its whole lead after `✖`, its first sentence
 *   bold, which deploy runs after it in the text colour; the panel "Docker
 *   said" with E4 first and dim, E3's `step` and `error` rows, then the
 *   builder's last lines that fit; then the line of what to do, dim (E6, or
 *   the row's own).
 * - J8: the header's time, past one minute in minutes and seconds.
 *
 * Every line is drawn already broken (`wrapPieces`), so the screen knows the
 * rows each part takes and gives Docker's output what is left. A deploy that
 * does not build draws none of these.
 */
import { Box, Text } from "ink"

import { lineText } from "../../shared/build-lines"
import {
  E4,
  E6,
  ERROR_LABEL,
  failedWords,
  PANEL_LABEL_WIDTH,
  STEP_LABEL,
} from "../../shared/build-failed-words"
import { D19Live, deployTime } from "../../shared/build-words"
import type { BuildFailure } from "../../shared/deploy-build"
import { summaryLabelWidth } from "../../ui/ink/build-summary"
import { MARK, withoutBackticks } from "../../ui/ink/marks"
import { wrapPieces, type Piece } from "../../ui/ink/wrap"
import { Panel } from "../../ui/parts/panel"
import { useTheme } from "../../ui/terminal/theme"
import type { AppDeploy, BuildLive, DeployBlock } from "../state/types"

/** J8: the header's time, and the result's: past one minute `1m 12s`, under it today's `48.2s` (choice D-d (b)). */
export const elapsedShown = deployTime

/** Rows and notes of the block are set in by two, as on the board. */
const INDENT = "  "

/** One part of the block, the rows it is drawn in, and what it is, for what gives way first. */
export type BlockUnit = {
  kind: "title" | "row" | "warning" | "note"
  lines: Piece[][]
}

/** `pieces` broken into lines `columns` wide, each set in by `indent`. */
function setIn(
  pieces: readonly Piece[],
  columns: number,
  indent: string
): Piece[][] {
  return wrapPieces(pieces, Math.max(1, columns - indent.length)).map((line) =>
    indent === "" ? line : [{ text: indent }, ...line]
  )
}

/** A dim text set in by two: a note, or the line under a warning. */
const dimLines = (text: string, columns: number): Piece[][] =>
  setIn([{ text: withoutBackticks(text), dim: true }], columns, INDENT)

/** A warning after `!` in the warning colour, its words going on under themselves, and its dim line under it. */
function warningLines(
  warning: { text: string; dim?: string },
  columns: number,
  color: string
): Piece[][] {
  const words = setIn(
    [{ text: withoutBackticks(warning.text) }],
    columns,
    INDENT
  )
  words[0] = [{ text: MARK.warn, color }, { text: " " }, ...words[0]!.slice(1)]
  return warning.dim === undefined
    ? words
    : [...words, ...dimLines(warning.dim, columns)]
}

/**
 * The block's parts in the order drawn, `columns` wide: for each block its
 * title (bold, its words dim after it), its rows (the label in a column as
 * the terminal's, a reason dim after the value, a row with no label going on
 * under the one before), its warnings and its notes; then the summary's
 * warnings and notes. `color`: the warning colour.
 */
export function blockUnits(
  summary: DeployBlock,
  columns: number,
  color: string
): BlockUnit[] {
  const label = summaryLabelWidth(summary)
  const units: BlockUnit[] = []
  for (const block of summary.blocks) {
    if (block.title !== "")
      units.push({
        kind: "title",
        lines: setIn(
          [
            { text: block.title, bold: true },
            ...(block.detail === undefined
              ? []
              : [{ text: `  ${block.detail}`, dim: true }]),
          ],
          columns,
          ""
        ),
      })
    for (const row of block.rows) {
      const value = setIn(
        [
          { text: row.value },
          ...(row.reason === undefined
            ? []
            : [{ text: ` ${row.reason}`, dim: true }]),
        ],
        columns - INDENT.length,
        " ".repeat(label)
      ).map((line) => [{ text: INDENT }, ...line])
      value[0]![1] = { text: row.label.padEnd(label) }
      // A row with no label goes on under the row before it, and gives way with it.
      const last = units.at(-1)
      if (row.label === "" && last?.kind === "row") last.lines.push(...value)
      else units.push({ kind: "row", lines: value })
    }
    for (const warning of block.warnings ?? [])
      units.push({
        kind: "warning",
        lines: warningLines(warning, columns, color),
      })
    for (const note of block.notes ?? [])
      units.push({ kind: "note", lines: dimLines(note, columns) })
  }
  for (const warning of summary.warnings)
    units.push({
      kind: "warning",
      lines: warningLines(warning, columns, color),
    })
  for (const note of summary.notes)
    units.push({ kind: "note", lines: dimLines(note, columns) })
  return units
}

/** The rows `units` take. */
export const unitRows = (units: readonly BlockUnit[]): number =>
  units.reduce((sum, unit) => sum + unit.lines.length, 0)

/**
 * What of the block fits in `room` rows, in the order drawn (J4, decided on
 * 2026-11-28): the notes give way first, then the block's titles and rows
 * from its end, the warnings last, each from its end. So the warnings are
 * kept from the first as far as they fit; then the titles and rows from the
 * first, in the rows left; then, only once every title and row is kept, the
 * notes from the first. A warning taller than the rows left gives way, and
 * those rows are the block's. Nothing with no room.
 */
export function fitUnits(
  units: readonly BlockUnit[],
  room: number
): BlockUnit[] {
  const kept = units.map(() => false)
  let left = room
  /** Keeps the units of `kinds` from the first while they fit; whether every one was kept. */
  const keep = (kinds: readonly BlockUnit["kind"][]): boolean => {
    for (const [at, unit] of units.entries()) {
      if (!kinds.includes(unit.kind)) continue
      if (unit.lines.length > left) return false
      kept[at] = true
      left -= unit.lines.length
    }
    return true
  }
  keep(["warning"])
  if (keep(["title", "row"])) keep(["note"])
  return units.filter((_, at) => kept[at])
}

/** One line of pieces in their looks; an empty one as a space. */
function Line({ line }: { line: readonly Piece[] }) {
  if (line.length === 0) return <Text> </Text>
  return (
    <Text>
      {line.map((piece, at) => (
        <Text
          key={at}
          bold={piece.bold === true}
          dimColor={piece.dim === true}
          color={piece.color}
        >
          {piece.text}
        </Text>
      ))}
    </Text>
  )
}

/** The block's parts that fit, as `fitUnits` kept them. Nothing with none. */
export function BlockLines({ units }: { units: readonly BlockUnit[] }) {
  if (units.length === 0) return null
  return (
    <Box flexDirection="column" flexShrink={0}>
      {units
        .flatMap((unit) => unit.lines)
        .map((line, at) => (
          <Line key={at} line={line} />
        ))}
    </Box>
  )
}

/** The stages from which Docker's own lines are the live line again: the app starts. */
const STARTING = new Set(["starting", "started", "failed"])

/** A live line's words (J3): D19 as the live line says it, any other by its row. */
const liveWords = (live: BuildLive): string =>
  live.id === "D19" ? D19Live(live) : lineText(live)

/**
 * The live line of a deploy that builds while it runs (J3), or undefined
 * when Docker's own line is the live line: a deploy that does not build, one
 * that said none yet, and from the start of the app on.
 */
export function buildLiveText(deploy: AppDeploy): string | undefined {
  if (deploy.live === undefined || STARTING.has(deploy.stage ?? "")) return
  return liveWords(deploy.live)
}

/** D6 for each build reused, once the deploy ended (choice D-b (a)); none after a failed build. */
export function reusedLines(deploy: AppDeploy): string[] {
  if (deploy.running || deploy.build?.failure !== undefined) return []
  return (deploy.build?.reused ?? []).flatMap(({ service, deploy: was }) =>
    was === null ? [] : [lineText({ id: "D6", service, deploy: was })]
  )
}

/** Each build reused, dim under the stage row once the deploy ended. */
export function ReusedLines({ lines }: { lines: readonly string[] }) {
  if (lines.length === 0) return null
  return (
    <Box flexDirection="column" flexShrink={0}>
      {lines.map((line, at) => (
        <Text key={at} dimColor wrap="truncate-end">
          {line}
        </Text>
      ))}
    </Box>
  )
}

/** A failed build's lead, as its result line (J6): first sentence bold, which deploy runs after it. */
function leadPieces(failure: BuildFailure): Piece[] {
  const words = failedWords(failure.lead)
  return [
    { text: words.first, bold: true },
    ...(words.runs === undefined ? [] : [{ text: ` ${words.runs}` }]),
  ]
}

/** The line of what to do after a failed build's panel (J7): the row's own, or E6. */
const nextOf = (failure: BuildFailure): string =>
  withoutBackticks(failedWords(failure.lead).next ?? E6)

/** The rows of a failed build beyond those the screen keeps (`FailedRows`). */
export type FailedRows = { lead: number; next: number; panel: number }

/**
 * The rows a failed build takes, `columns` wide: its lead after `✖`; the
 * panel's rows before the builder's lines (E4, then `step` and `error`),
 * `inner` wide; and its line of what to do.
 */
export function failedRows(
  failure: BuildFailure,
  columns: number,
  inner: number
): FailedRows {
  return {
    lead: wrapPieces(leadPieces(failure), Math.max(1, columns - 2)).length,
    next: wrapPieces([{ text: nextOf(failure) }], Math.max(1, columns)).length,
    panel: panelHead(failure, inner).length,
  }
}

/** The lead of a failed build as drawn, `columns` wide: `✖` in the error colour `color`, its words going on under themselves. */
export function leadLines(
  failure: BuildFailure,
  columns: number,
  color: string
): Piece[][] {
  const lines = setIn(leadPieces(failure), columns, INDENT)
  lines[0] = [{ text: MARK.error, color }, { text: " " }, ...lines[0]!.slice(1)]
  return lines
}

/** The lead of a failed build (J6), as `leadLines` draws it. */
export function FailedLead({
  failure,
  columns,
}: {
  failure: BuildFailure
  columns: number
}) {
  const theme = useTheme()
  const lines = leadLines(failure, columns, theme.danger)
  return (
    <Box flexDirection="column" flexShrink={0}>
      {lines.map((line, at) => (
        <Line key={at} line={line} />
      ))}
    </Box>
  )
}

/** E4, when the builder wrote more than the lines kept, then E3's rows with a value: the panel's lines before the builder's. */
function panelHead(failure: BuildFailure, inner: number): Piece[][] {
  const lines: Piece[][] = []
  if (failure.total > failure.lines.length)
    lines.push(
      ...wrapPieces(
        [
          {
            text: E4({
              id: "E4",
              shown: failure.lines.length,
              total: failure.total,
            }),
            dim: true,
          },
        ],
        Math.max(1, inner)
      )
    )
  for (const [label, value] of [
    [STEP_LABEL, failure.step],
    [ERROR_LABEL, failure.error],
  ] as const) {
    if (value === null || value === "") continue
    const rows = setIn([{ text: value }], inner, " ".repeat(PANEL_LABEL_WIDTH))
    rows[0]![0] = { text: label.padEnd(PANEL_LABEL_WIDTH) }
    lines.push(...rows)
  }
  return lines
}

/**
 * The panel "Docker said" of a failed build (J7): E4 and E3's rows, then the
 * builder's last lines that fit in the `rows` left inside it, `inner` wide;
 * `last` keeps whole lines from the end, as Docker's lines are kept.
 */
export function FailedPanel({
  failure,
  rows,
  inner,
  last,
}: {
  failure: BuildFailure
  rows: number
  inner: number
  last: (lines: readonly string[], rows: number, width: number) => string[]
}) {
  const head = panelHead(failure, inner)
  const room = rows - head.length
  return (
    <Panel title="Docker said" tone="danger">
      {head.map((line, at) => (
        <Line key={`head-${at}`} line={line} />
      ))}
      {room > 0
        ? last(failure.lines, room, inner).map((line, at) => (
            <Text key={`line-${at}`}>{line}</Text>
          ))
        : null}
    </Panel>
  )
}

/** The line of what to do after the panel (J7), dim. */
export function FailedNext({
  failure,
  columns,
}: {
  failure: BuildFailure
  columns: number
}) {
  return (
    <Box flexDirection="column" flexShrink={0}>
      {wrapPieces([{ text: nextOf(failure), dim: true }], columns).map(
        (line, at) => (
          <Line key={at} line={line} />
        )
      )}
    </Box>
  )
}
