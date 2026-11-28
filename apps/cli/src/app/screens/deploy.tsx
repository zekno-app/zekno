import { Box, Text, useAnimation } from "ink"
import type { ReactNode } from "react"

import type { DeployProgress } from "../../shared/deploy"
import type { BuildFailure } from "../../shared/deploy-build"
import { PANEL_DOMAINS } from "../../domains/words"
import {
  domainRowsIn,
  numberUsed,
  stagesOf,
  Summary,
} from "../../ui/parts/deploy-summary"
import type { KeyHint } from "../../ui/parts/key-hints"
import { Panel } from "../../ui/parts/panel"
import { Stages } from "../../ui/parts/stages"
import { wrapPieces } from "../../ui/ink/wrap"
import { useTheme } from "../../ui/terminal/theme"
import { Frame, Header, Trail } from "../frame"
import { NoticeLine, noticeRows } from "../notice"
import type { AppDeploy, Screen, State } from "../state/types"
import {
  BlockLines,
  blockUnits,
  elapsedShown,
  FailedLead,
  FailedNext,
  FailedPanel,
  failedRows,
  type FailedRows,
  fitUnits,
  ReusedLines,
  reusedLines,
} from "./deploy-build"
import {
  fitted,
  HttpsLines,
  LiveLines,
  PointedLines,
  type Fit,
} from "./deploy-domains"
import { HINTS } from "./placeholder"

type DeployScreenState = Extract<Screen, { name: "deploy" }>

/** How long the deploy has taken: counting while it runs, fixed once it ended; past one minute in minutes and seconds (J8). */
function Elapsed({ deploy }: { deploy: DeployProgress }) {
  // Redraws this one line ten times a second while the deploy runs, and never after.
  useAnimation({ interval: 100, isActive: deploy.running })
  const end = deploy.endedAt ?? Date.now()
  return <Text dimColor>{elapsedShown(end - deploy.since)}</Text>
}

/** Columns one character takes, generously: every character from the first wide script on counts as two. */
const columnsOf = (char: string) => (char.codePointAt(0)! >= 0x1100 ? 2 : 1)

/** How many terminal lines a line of text takes at `width` columns, never thought shorter than it is drawn. */
function linesFor(text: string, width: number): number {
  let columns = 0
  for (const char of text) columns += columnsOf(char)
  return Math.max(1, Math.ceil(columns / Math.max(width, 1)))
}

/** The end of a line that is too long for `rows` lines on its own, after `…`. */
function tailOf(text: string, rows: number, width: number): string {
  const chars = [...text]
  let room = rows * Math.max(width, 1) - 1
  let start = chars.length
  while (start > 0 && room - columnsOf(chars[start - 1]!) >= 0)
    room -= columnsOf(chars[--start]!)
  return `…${chars.slice(start).join("")}`
}

/**
 * The last of Docker's lines that fit in `rows` lines at `width` columns,
 * whole: the end of Docker's output is where it says what went wrong. A last
 * line too long by itself is shown by its end.
 */
export function lastLines(
  lines: readonly string[],
  rows: number,
  width: number
): string[] {
  const kept: string[] = []
  let used = 0
  for (let index = lines.length - 1; index >= 0; index--) {
    const line = lines[index]!
    const needs = linesFor(line, width)
    if (kept.length === 0 && needs > rows) return [tailOf(line, rows, width)]
    if (used + needs > rows) break
    used += needs
    kept.unshift(line)
  }
  return kept
}

/** Docker's lines, the last that fit. */
function DockerLines({
  lines,
  rows,
  width,
}: {
  lines: readonly string[]
  rows: number
  width: number
}) {
  return (
    <Box flexDirection="column">
      {lastLines(lines, rows, width).map((line, index) => (
        <Text key={index}>{line}</Text>
      ))}
    </Box>
  )
}

/**
 * How it ended: the result line, each new domain's end of the wait for HTTPS
 * under it (B5, B6), and, when its number was used without the app starting,
 * that the number is used. A failed build's result line is its whole lead
 * (specs/016-build-from-source, J6).
 */
function Outcome({
  deploy,
  columns,
  fit,
  failure,
}: {
  deploy: DeployProgress
  columns: number
  fit: Fit
  failure?: BuildFailure
}) {
  if (!deploy.result) return null
  return (
    <Box flexDirection="column" flexShrink={0}>
      {failure === undefined ? (
        <NoticeLine notice={deploy.result} columns={columns} />
      ) : (
        <FailedLead failure={failure} columns={columns} />
      )}
      <HttpsLines deploy={deploy} columns={columns} fit={fit} />
      {numberUsed(deploy) ? (
        <Box paddingLeft={2}>
          <Text dimColor>
            Number {deploy.sequence} is used, so the next deploy will be{" "}
            {deploy.sequence! + 1}.
          </Text>
        </Box>
      ) : null}
    </Box>
  )
}

/**
 * The rows that are surely free beside those `outputRows` gives Docker's
 * lines, when its panel is not shown: none while the deploy runs, whose
 * footer takes them; once it ended, the panel's two borders. A row may stay
 * empty; none is ever pressed out of another.
 */
const FREE = { running: 0, ended: 2 }

/**
 * Lines of the window the deploy screen uses besides Docker's lines: the
 * app's margin rows, the header and the key hints with the gaps between,
 * the summary panel with a deploy's `builds` and `sends` rows, the stage
 * row, the result in the rows it is drawn in (`width` columns, or `result`
 * rows when it is a failed build's lead), the gaps between them, and
 * `extra`, the rows of the panel's `domains` rows, of the new domains' lines
 * that fit (`Fit`) and of a deploy that builds (`buildExtra`).
 */
function outputRows(
  rows: number,
  deploy: DeployProgress,
  status: boolean,
  width: number,
  extra: number,
  result?: number
): number {
  const panel = panelRows(deploy)
  const frame = 3 + 1 + 1 + 1 + (status ? 2 : 0)
  const said =
    (deploy.running || !deploy.result
      ? 1
      : (result ?? noticeRows(deploy.result, width))) + extra
  const lines = said + 1 + (numberUsed(deploy) ? 1 : 0)
  const footer = deploy.running ? 2 : 0
  return rows - frame - panel - 1 - 1 - 1 - lines - 1 - 2 - footer
}

/** The summary panel's rows but its `domains` rows: its top line and bottom border, and app, server, from, a deploy's `builds` and `sends`, secrets and replaces. */
const panelRows = (deploy: DeployProgress): number =>
  2 +
  2 +
  (deploy.from ? 1 : 0) +
  (deploy.buildRows?.length ?? 0) +
  1 +
  (deploy.replaces !== undefined ? 1 : 0)

/** Said at the foot while the deploy runs (J9). */
const LEAVING =
  "Leaving this screen does not cancel the deploy. Quitting zekno waits for it to finish."

/**
 * The rows left empty when Docker's output is not shown, which a deploy that
 * builds gives its block (specs/016-build-from-source, J4), counted as Ink
 * lays the screen out: the window less the header, the hints, the line
 * above them when there is one (`status`, its rows) and the gaps between;
 * then the panel with its `domains` rows, the stage row, and the live line
 * and the foot while it runs or the result once it ended, each with the gap
 * above it; `extra`, the rows of feature 015's lines and of the builds
 * reused that are drawn, gaps included. `width`: the body's columns.
 */
function freeRows(
  rows: number,
  deploy: DeployProgress,
  status: number | undefined,
  width: number,
  extra: number
): number {
  const body = rows - 3 - 1 - 1 - 1 - (status === undefined ? 0 : status + 1)
  const after = deploy.running
    ? 1 + 1 + 1 + 1 + 1 + 1 + wrapPieces([{ text: LEAVING }], width).length
    : 1 +
      1 +
      (deploy.result
        ? 1 + noticeRows(deploy.result, width) + (numberUsed(deploy) ? 1 : 0)
        : 0)
  return body - panelRows(deploy) - after - extra
}

/**
 * The rows a deploy that builds takes beyond those `outputRows` counts
 * (specs/016-build-from-source): once it ended, each build reused under the
 * stage row, with its gap; a failed build's line of what to do under its
 * panel, with its gap, and the panel's rows before the builder's lines.
 */
const buildExtra = (reused: number, failed: FailedRows | undefined): number =>
  (reused > 0 ? reused + 1 : 0) +
  (failed === undefined ? 0 : failed.next + 1 + failed.panel)

/**
 * Board "A deploy in progress": the summary panel, the stage row and one
 * live line, the latest of Docker's lines. `o` shows the lines kept so far
 * instead. When the app did not start, what Docker reported is shown and the
 * number is said to be used. Leaving does not cancel the deploy.
 *
 * A deploy that builds (specs/016-build-from-source, board `BuildAppDeploy`;
 * deploy-build.tsx) draws its summary's block above the panel, in what is
 * left (J4), which gives its rows to Docker's output while `o` shows it and
 * to the panel "Docker said" once a build failed; the builder's line or the
 * code sent as the live line (J3), and its failed build's lead, panel and
 * line of what to do (J6, J7).
 */
export function DeployScreen({
  state,
  screen,
  columns,
  rows,
  status,
}: {
  state: State
  screen: DeployScreenState
  columns: number
  rows: number
  status?: ReactNode
}) {
  const theme = useTheme()
  const deploy: AppDeploy | undefined = state.deploy
  if (!deploy) return null
  const failed = !deploy.running && deploy.outcome === "start_failed"
  const failure = deploy.running ? undefined : deploy.build?.failure
  // Once it ended, the result is drawn in full here; a line about it below would say it twice.
  const shownStatus = deploy.running || state.quitting ? status : undefined
  const showLines =
    failure === undefined &&
    (screen.output || failed) &&
    deploy.lines.length > 0
  // The window less the app's margins and this body's padding.
  const room = columns - 2 - 4
  // The app's margins, this body's padding, and the panel's border and padding.
  const inner = columns - 2 - 4 - 4
  const reused = reusedLines(deploy)
  const failedSize =
    failure === undefined ? undefined : failedRows(failure, room, inner)
  const built = buildExtra(reused.length, failedSize)
  const said = shownStatus !== undefined
  // Feature 015's rows take what Docker's output would have: all but one of its lines when it is shown, the rows free
  // when it is not (`FREE`). The new domains' end of the wait first, which says what to do; then the panel's `domains`
  // rows, one at least; then B1 (`Fit`). A deploy that builds draws its block in what is left after them (J4).
  const spare =
    Math.max(1, outputRows(rows, deploy, said, room, built, failedSize?.lead)) +
    (showLines || failure !== undefined
      ? -1
      : deploy.running
        ? FREE.running
        : FREE.ended)
  const named = deploy.domains?.length ?? 0
  const waits = fitted(
    { ...deploy, pointed: undefined },
    spare - Math.min(1, named),
    room
  )
  const domainsRoom = Math.min(PANEL_DOMAINS + 1, spare - waits.rows)
  const panelDomains = domainRowsIn(named, domainsRoom)
  const fit = fitted(deploy, spare - panelDomains, room)
  // Docker's lines: one at least. A failed build's panel gives its rows to its line of what to do first (J7).
  const left = outputRows(
    rows,
    deploy,
    said,
    room,
    panelDomains + fit.rows + built,
    failedSize?.lead
  )
  const count = Math.max(1, left)
  // The line above the hints, as app.tsx's Status draws it: the wait to quit, a notice, or nothing.
  const statusRows = !said
    ? undefined
    : state.quitting
      ? 1
      : state.notice === undefined
        ? 0
        : noticeRows(state.notice, columns - 2)
  // J4: in the rows left empty, less the gap under it; none while Docker's output or a failed build takes them.
  const block =
    deploy.summary === undefined || showLines || failure !== undefined
      ? []
      : fitUnits(
          blockUnits(deploy.summary, room, theme.warning),
          freeRows(
            rows,
            deploy,
            statusRows,
            room,
            panelDomains + fit.rows + built
          ) - 1
        )
  const hints: readonly KeyHint[] = [
    ["o", screen.output ? "hide Docker's output" : "show Docker's output"],
    ["esc", deploy.running ? "back, deploy keeps going" : "back"],
  ]
  const header = (
    <Header
      place={<Trail parts={[deploy.server, deploy.app, "deploy"]} />}
      right={<Elapsed deploy={deploy} />}
    />
  )
  return (
    <Frame
      header={header}
      hints={screen.output || !deploy.running ? hints : HINTS.deploy}
      status={shownStatus}
    >
      <Box flexDirection="column" flexGrow={1} rowGap={1} paddingX={2}>
        <BlockLines units={block} />
        <PointedLines deploy={deploy} columns={room} fit={fit} />
        <Summary
          deploy={deploy}
          width={Math.min(columns - 6, 64)}
          domainsRoom={domainsRoom}
        />
        <Stages stages={stagesOf(deploy)} />
        {deploy.running ? (
          <LiveLines
            deploy={deploy}
            output={screen.output}
            columns={room}
            fit={fit}
          />
        ) : (
          <>
            <ReusedLines lines={reused} />
            <Outcome
              deploy={deploy}
              columns={room}
              fit={fit}
              failure={failure}
            />
          </>
        )}
        {failure !== undefined ? (
          <>
            {/* Drawn when there is something in it: a step and its error, or the builder's lines. */}
            {failedSize!.panel > 0 || failure.lines.length > 0 ? (
              <FailedPanel
                failure={failure}
                rows={Math.max(0, left) + failedSize!.panel}
                inner={inner}
                last={lastLines}
              />
            ) : null}
            <FailedNext failure={failure} columns={room} />
          </>
        ) : null}
        {showLines ? (
          <Panel
            title={failed ? "Docker said" : "Docker's output"}
            tone={failed ? "danger" : "quiet"}
          >
            <DockerLines lines={deploy.lines} rows={count} width={inner} />
          </Panel>
        ) : null}
        {deploy.running ? (
          <>
            <Box flexGrow={1} />
            <Text dimColor>{LEAVING}</Text>
          </>
        ) : null}
      </Box>
    </Frame>
  )
}
