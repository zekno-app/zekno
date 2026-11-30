/**
 * The summary before signing a deploy that builds, and the block of the first
 * deploy in a folder with a Dockerfile, at a terminal
 * (specs/016-build-from-source, contracts/cli.md CL5 and CL6; design/lines.md
 * parts A and B; boards `BuildSummary` and `BuildFirstDeploy`; choices A-a
 * (a) and B-b (a)). Drawn as `zekno add` draws its summary: notes before the
 * blocks dim and set in by two (A1); each block's title bold with its dim
 * words after it, its rows set in by two, labels in a column as wide as the
 * summary's longest and two spaces (10 at least, as the panel's), a reason
 * dim after its value, a row with no label under the value before it; the
 * settings file's service in `zekno settings`' look; the proposed
 * `.dockerignore`'s lines dim in a box with a faint border (A5, as `zekno add`
 * draws its box); then each warning after `!`, a dim line under it set in by
 * two; then the notes, dim and set in by two. No empty line between them.
 * Commands are drawn without the backticks plain output keeps.
 */
import { Box, Text } from "ink"

import { Panel } from "../parts/panel"
import { useTheme } from "../terminal/theme"
import type { BuildSummary, BuildSummaryBlock } from "../types"
import { COLOR, MARK, MarkedLine, withoutBackticks } from "./marks"
import { Wrapped, type Piece } from "./wrap"

/** Rows and notes are set in by two, as on the boards. */
const INDENT = 2

/** The narrowest label column: the deploy panel's (B28). */
const LABEL_LEAST = 10

/** `zekno settings`' section column, and its narrowest label column (settings-report.tsx). */
const SECTION_WIDTH = 14
const SETTINGS_LABEL_LEAST = 10

/** The label column of a summary: `max(10, longest label + 2)`, so `also sent` makes it 11 (board `BuildSummary`, B6). */
export function summaryLabelWidth(
  summary: Pick<BuildSummary, "blocks">
): number {
  const longest = Math.max(
    0,
    ...summary.blocks.flatMap((block) =>
      block.rows.map((row) => Bun.stringWidth(row.label))
    )
  )
  return Math.max(LABEL_LEAST, longest + 2)
}

/** A5's box: as wide as its longest line with its border and a space either side, as the board draws it, never wider than the window. */
const boxWidth = (lines: readonly string[], columns: number): number =>
  Math.min(
    Math.max(4, columns),
    Math.max(0, ...lines.map((line) => Bun.stringWidth(line))) + 4
  )

/** A dim line set in by two: a note, or the line under a warning. */
function Dim({ text, columns }: { text: string; columns: number }) {
  return (
    <Box paddingLeft={INDENT}>
      <Wrapped
        pieces={[{ text: withoutBackticks(text), dim: true }]}
        columns={Math.max(1, columns - INDENT)}
      />
    </Box>
  )
}

/** A warning after `!`, and its dim line under it. */
function Warning({
  warning,
  columns,
}: {
  warning: { text: string; dim?: string }
  columns: number
}) {
  return (
    <Box flexDirection="column">
      <MarkedLine
        mark={MARK.warn}
        color={COLOR.warn}
        pieces={[{ text: withoutBackticks(warning.text) }]}
        columns={columns}
      />
      {warning.dim === undefined ? null : (
        <Dim text={warning.dim} columns={columns} />
      )}
    </Box>
  )
}

/** One block: its title and rows, the service of a settings file, and its own warnings and notes. */
function Block({
  block,
  label,
  columns,
}: {
  block: BuildSummaryBlock
  label: number
  columns: number
}) {
  const theme = useTheme()
  const title: Piece[] = [
    { text: block.title, bold: true },
    ...(block.detail === undefined
      ? []
      : [{ text: `  ${block.detail}`, dim: true }]),
  ]
  const service = block.service
  const settingsLabel =
    service === undefined
      ? SETTINGS_LABEL_LEAST
      : Math.max(
          SETTINGS_LABEL_LEAST,
          ...service.rows.map((row) => Bun.stringWidth(row.label) + 2)
        )
  return (
    <Box flexDirection="column">
      {block.title === "" ? null : <Wrapped pieces={title} columns={columns} />}
      {block.rows.map((row, at) => (
        <Box key={`row-${at}`} paddingLeft={INDENT}>
          <Box width={label} flexShrink={0}>
            <Text>{row.label}</Text>
          </Box>
          <Wrapped
            pieces={[
              { text: row.value },
              ...(row.reason === undefined
                ? []
                : [{ text: ` ${row.reason}`, dim: true }]),
            ]}
            columns={Math.max(1, columns - INDENT - label)}
          />
        </Box>
      ))}
      {service === undefined ? null : (
        <Box flexDirection="column" paddingLeft={INDENT}>
          <Text bold color={theme.brand}>
            {service.name}
          </Text>
          {service.rows.map((row, at) => (
            <Box key={`setting-${at}`}>
              <Box width={SECTION_WIDTH} flexShrink={0}>
                <Text bold>{row.section}</Text>
              </Box>
              <Box width={settingsLabel} flexShrink={0}>
                <Text dimColor>{row.label}</Text>
              </Box>
              <Wrapped
                pieces={[{ text: row.value }]}
                columns={Math.max(
                  1,
                  columns - INDENT - SECTION_WIDTH - settingsLabel
                )}
              />
            </Box>
          ))}
        </Box>
      )}
      {block.box === undefined ? null : (
        <Panel width={boxWidth(block.box, columns)}>
          {block.box.map((line, at) => (
            <Text key={`box-${at}`} dimColor wrap="truncate-end">
              {line}
            </Text>
          ))}
        </Panel>
      )}
      {(block.warnings ?? []).map((warning, at) => (
        <Warning key={`warning-${at}`} warning={warning} columns={columns} />
      ))}
      {(block.notes ?? []).map((text, at) => (
        <Dim key={`note-${at}`} text={text} columns={columns} />
      ))}
    </Box>
  )
}

/** The whole summary, drawn `columns` wide. */
export function BuildSummaryBlock({
  summary,
  columns,
}: {
  summary: BuildSummary
  columns: number
}) {
  const label = summaryLabelWidth(summary)
  return (
    <Box flexDirection="column" width={Math.max(4, columns)}>
      {summary.lead.map((text, at) => (
        <Dim key={`lead-${at}`} text={text} columns={columns} />
      ))}
      {summary.blocks.map((block, at) => (
        <Block
          key={`block-${at}`}
          block={block}
          label={label}
          columns={columns}
        />
      ))}
      {summary.warnings.map((warning, at) => (
        <Warning key={`warning-${at}`} warning={warning} columns={columns} />
      ))}
      {summary.notes.map((text, at) => (
        <Dim key={`note-${at}`} text={text} columns={columns} />
      ))}
    </Box>
  )
}
