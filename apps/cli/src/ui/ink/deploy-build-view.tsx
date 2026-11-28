/**
 * The parts of the deploy block (deploy-view.tsx) that a deploy that builds
 * adds (specs/016-build-from-source, parts D and E; boards `BuildDeploy`,
 * `BuildFailed`, `BuildFailedWhy` and `BuildNewLines`; tasks T144, T145,
 * T153, T154), and the lead and faint lines the block's results share:
 *
 * - the live line under the stage row: what is sent (D2, D3), the builder's
 *   latest line (D4, or D5 with its service), a build reused (D6) and the
 *   wait for another app's build (D19); Docker's latest line otherwise;
 * - once the deploy ended, each build reused, dim under the stage row (D6,
 *   choice D-b (a));
 * - a failed build: the lead after `✖`, its first sentence alone bold and
 *   which deploy runs after it in the text colour (E1, E2, E7 to E13, E20);
 *   the number used (E5); the panel "Docker said" with E4 first and dim, the
 *   failing step and its error on two labelled rows (E3, choice E-a (a)) and
 *   the builder's last lines; then, dim at the left edge, the row's own line
 *   of what to do, or E6 after E1 and E2.
 *
 * Every text from the server, the step, its error and the builder's lines,
 * was cleaned before it got here (server/session-events.ts).
 */
import { Box, Text } from "ink"
import type { ReactNode } from "react"

import {
  E4,
  E6,
  ERROR_LABEL,
  failedWords,
  PANEL_LABEL_WIDTH,
  STEP_LABEL,
} from "../../shared/build-failed-words"
import { D19Live, D2, D3, D5, D6 } from "../../shared/build-words"
import type { DeployProgress } from "../../shared/deploy"
import type {
  BuildFailure,
  DeployBuildProgress,
} from "../../shared/deploy-build"
import { numberUsed } from "../parts/deploy-summary"
import { Panel } from "../parts/panel"
import { useTheme } from "../terminal/theme"
import { inside, withoutBackticks } from "./marks"
import { Wrapped } from "./wrap"

/** A sentence that leads a result: its mark, and the sentence, whose parts say how they are drawn. */
export function Lead({
  mark,
  color,
  children,
}: {
  mark: string
  color: string
  children: ReactNode
}) {
  return (
    <Box>
      <Box flexShrink={0} marginRight={1}>
        <Text color={color}>{mark}</Text>
      </Box>
      <Text>{children}</Text>
    </Box>
  )
}

/** A faint line under a result, in line with its sentence. */
export function After({ children }: { children: ReactNode }) {
  return (
    <Box paddingLeft={2}>
      <Text dimColor>{children}</Text>
    </Box>
  )
}

/** A faint note under a result, set in by two and going on under itself, its commands without their backticks (D9). */
export function Note({ text, columns }: { text: string; columns: number }) {
  return (
    <Box paddingLeft={2}>
      <Wrapped
        pieces={[{ text: withoutBackticks(text), dim: true }]}
        columns={inside(columns, 2)}
      />
    </Box>
  )
}

/** E5, today's line under the lead of a deploy whose number was used, kept. */
export function NumberUsed({ deploy }: { deploy: DeployProgress }) {
  if (!numberUsed(deploy)) return null
  return (
    <After>
      Number {deploy.sequence} is used, so the next deploy will be{" "}
      {deploy.sequence! + 1}.
    </After>
  )
}

/** The builder's latest line, D4, or D5 with its service when the deploy has more than one build. */
function builderLine(build: DeployBuildProgress): string | undefined {
  const building = build.building
  if (building?.line === undefined) return undefined
  return building.named
    ? D5({ id: "D5", service: building.service, line: building.line })
    : building.line
}

/** D2 or D3, the bytes sent of the round's total, while code is sent. */
function sentLine(
  server: string,
  build: DeployBuildProgress
): string | undefined {
  const sent = build.sent
  if (sent === undefined) return undefined
  return sent.again
    ? D3({ id: "D3", server, sent: sent.bytes, total: sent.total })
    : D2({ id: "D2", sent: sent.bytes, total: sent.total })
}

/** D6 for each build reused whose deploy this machine's history names. */
export const reusedLines = (build: DeployBuildProgress | undefined): string[] =>
  (build?.reused ?? []).flatMap(({ service, deploy }) =>
    deploy === null ? [] : [D6({ id: "D6", service, deploy })]
  )

/**
 * The live line of a running deploy that builds, by its stage: while the
 * code is sent, D2 or D3; while it builds, D19 while zekno waits for another
 * app's build, else the builder's latest line; once built, that line still;
 * once every build was reused, D6. Undefined where Docker's latest line is
 * drawn, as today.
 */
export function buildLive(deploy: DeployProgress): string | undefined {
  const build = deploy.build
  if (build === undefined) return undefined
  switch (deploy.stage) {
    case "sent":
      return sentLine(deploy.server, build)
    case "building": {
      const waiting = build.waiting
      // A round sent while zekno waits says what it sends (D3), until the wait is said again.
      if (waiting === undefined)
        return builderLine(build) ?? sentLine(deploy.server, build)
      return D19Live({
        id: "D19",
        server: deploy.server,
        app: waiting.app,
        seconds: waiting.seconds,
        limit: waiting.limit,
      })
    }
    case "built":
      return builderLine(build)
    case "reused":
      return reusedLines(build).at(-1)
    default:
      return undefined
  }
}

/** A labelled row of the panel "Docker said" (E3): the label dim, the value going on under itself. */
function PanelRow({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Box width={PANEL_LABEL_WIDTH} flexShrink={0}>
        <Text dimColor>{label}</Text>
      </Box>
      <Text>{value}</Text>
    </Box>
  )
}

/**
 * A failed build once the deploy ended, in the order today's failed start
 * draws it (ui/ink/deploy-view.tsx): the lead and the number, the panel
 * "Docker said" when the builder said anything, then the line of what to do.
 * Each part is a child of the block, a line apart.
 */
export function FailedBuild({
  deploy,
  failure,
  width,
  columns,
}: {
  deploy: DeployProgress
  failure: BuildFailure
  /** The panel's width, as the block's other panels. */
  width: number
  /** The window's width, which the last line goes on under itself within. */
  columns: number
}) {
  const theme = useTheme()
  const words = failedWords(failure.lead)
  const said =
    failure.lines.length > 0 || failure.step !== null || failure.error !== null
  return (
    <>
      <Box flexDirection="column">
        <Lead mark="✖" color={theme.danger}>
          <Text bold>{words.first}</Text>
          {words.runs === undefined ? null : ` ${words.runs}`}
        </Lead>
        <NumberUsed deploy={deploy} />
      </Box>
      {said ? (
        <Panel title="Docker said" tone="danger" width={width}>
          {failure.total > failure.lines.length ? (
            <Text dimColor>
              {E4({
                id: "E4",
                shown: failure.lines.length,
                total: failure.total,
              })}
            </Text>
          ) : null}
          {failure.step === null ? null : (
            <PanelRow label={STEP_LABEL} value={failure.step} />
          )}
          {failure.error === null ? null : (
            <PanelRow label={ERROR_LABEL} value={failure.error} />
          )}
          {failure.lines.map((line, index) => (
            <Text key={index}>{line}</Text>
          ))}
        </Panel>
      ) : null}
      <Wrapped
        pieces={[{ text: withoutBackticks(words.next ?? E6), dim: true }]}
        columns={columns}
      />
    </>
  )
}
