/**
 * The questions the app asks before a deploy, each in the panel of
 * "Remember this folder?" (board "Two questions the app asks"): whether to
 * remember a folder, whether to deploy a linked folder to another app,
 * whether to use a zekno.json signed by the team, and a deploy that builds'
 * first-time yes (specs/016-build-from-source, J12; tasks T149, and H4's
 * T203). Split from deploy.tsx, which draws the deploy itself.
 */
import { Box, Text } from "ink"
import type { ReactNode } from "react"

import { lineText } from "../../shared/build-lines"
import { secretBlock } from "../../shared/build-words"
import { Wrapped, wrapPieces } from "../../ui/ink/wrap"
import type { UnderLine } from "../../ui/types"
import { Confirm } from "../../ui/parts/confirm"
import type { KeyHint } from "../../ui/parts/key-hints"
import { useTheme } from "../../ui/terminal/theme"
import { Frame, Header, Trail } from "../frame"
import {
  CHOICES,
  elsewhereChoices,
  elsewhereWords,
  useLinkWords,
} from "../state/questions"
import type { Question } from "../state/types"
import { BlockLines, blockUnits, fitUnits, unitRows } from "./deploy-build"

/** The answers to "remember this folder?", the reducer's own (state/questions.ts `CHOICES`). */
const REMEMBER_HINTS: readonly KeyHint[] = CHOICES["remember-folder"].map(
  (choice) => [choice.key, choice.does] as const
)

/**
 * `d` in a linked folder with another app selected than the folder's own:
 * whether to deploy the folder there all the same, in the panel of "Remember
 * this folder?". The title names the link, the lines the app that would be
 * replaced, and its server when that is not the link's. Only `y` deploys.
 */
export function DeployElsewhereScreen({
  question,
  columns,
  status,
}: {
  question: Extract<Question, { kind: "deploy-elsewhere" }>
  columns: number
  status?: ReactNode
}) {
  const choices = elsewhereChoices(question)
  const said = elsewhereWords(question)
  return (
    <Frame
      header={
        <Header
          place={<Trail parts={[question.server, question.app, "deploy"]} />}
        />
      }
      hints={choices.map((choice) => [choice.key, choice.does] as const)}
      status={status}
    >
      <Box width={Math.min(columns - 2, 76)}>
        <Confirm title={said.title} tone="focus" choices={choices}>
          <Box flexDirection="column">
            <Text>{said.asked}</Text>
            <Text>{said.replaces}</Text>
          </Box>
        </Confirm>
      </Box>
    </Frame>
  )
}

/** The answers to "use it here?", the reducer's own (state/questions.ts `CHOICES`). */
const USE_LINK_HINTS: readonly KeyHint[] = CHOICES["use-link"].map(
  (choice) => [choice.key, choice.does] as const
)

/**
 * When the app opens in a folder whose zekno.json is signed by the team and
 * was not used in this folder on this machine: who linked it, to what, and
 * whether to use it here, in the panel of "Remember this folder?". Only `y`
 * uses it. A title too long for the panel's top line is cut there, so it is
 * then said in full above the question: the names are what is being asked
 * about.
 */
export function UseLinkScreen({
  question,
  columns,
  status,
}: {
  question: Extract<Question, { kind: "use-link" }>
  columns: number
  status?: ReactNode
}) {
  const said = useLinkWords(question)
  const width = Math.min(columns - 2, 76)
  // The panel's top line: "╭─ ", the title, a space and at least "─╮".
  const cut = [...said.title].length > width - 6
  return (
    <Frame
      header={
        <Header place={<Trail parts={[question.server, question.app]} />} />
      }
      hints={USE_LINK_HINTS}
      status={status}
    >
      <Box width={width}>
        <Confirm title={said.title} tone="focus" choices={CHOICES["use-link"]}>
          <Box flexDirection="column">
            {cut ? <Text>{said.title}.</Text> : null}
            <Text>{said.body}</Text>
          </Box>
        </Confirm>
      </Box>
    </Frame>
  )
}

/**
 * Board "Two questions the app asks", left half: before the first deploy of
 * a folder that is not linked, whether to write zekno.json here. It shows
 * exactly what would be written: three names, no secret.
 */
export function RememberFolderScreen({
  question,
  columns,
  status,
}: {
  question: Extract<Question, { kind: "remember-folder" }>
  columns: number
  status?: ReactNode
}) {
  // The same three names, in the same order, as project/write.ts writes them.
  const json = JSON.stringify(
    { app: question.app, server: question.server, compose: question.compose },
    null,
    2
  ).split("\n")
  return (
    <Frame
      header={
        <Header
          place={<Trail parts={[question.server, question.app, "deploy"]} />}
        />
      }
      hints={REMEMBER_HINTS}
      status={status}
    >
      <Box width={Math.min(columns - 2, 76)}>
        <Confirm
          title="Remember this folder?"
          tone="focus"
          choices={CHOICES["remember-folder"]}
        >
          <Text>
            Write zekno.json here, so this folder always deploys {question.app}{" "}
            to {question.server}.
          </Text>
          <Box
            flexDirection="column"
            borderStyle="round"
            borderDimColor
            paddingX={1}
          >
            {json.map((line, index) => (
              <Text key={index} dimColor>
                {line}
              </Text>
            ))}
          </Box>
          <Text dimColor>It holds no secret and is safe to commit.</Text>
        </Confirm>
      </Box>
    </Frame>
  )
}

/**
 * H4's block in the panel (J12, board `BuildAppScreens`): its H4a lines
 * together, then H5 dim, each a part of the panel's body with the gap the
 * panel puts between its parts.
 */
function SecretLines({
  under,
  inner,
}: {
  under: readonly UnderLine[]
  inner: number
}) {
  const images = under.filter((line) => line.dim !== true)
  const dim = under.filter((line) => line.dim === true)
  return (
    <>
      {images.length === 0 ? null : (
        <Box flexDirection="column">
          {images.map((line, at) => (
            <Wrapped key={at} pieces={[{ text: line.text }]} columns={inner} />
          ))}
        </Box>
      )}
      {dim.map((line, at) => (
        <Wrapped
          key={`dim-${at}`}
          pieces={[{ text: line.text, dim: true }]}
          columns={inner}
        />
      ))}
    </>
  )
}

/** The answers to a first-time yes, the reducer's own (state/questions.ts `CHOICES`): `y deploy  n do not deploy`. */
const BUILD_YES_HINTS: readonly KeyHint[] = CHOICES["build-yes"].map(
  (choice) => [choice.key, choice.does] as const
)

/**
 * B24 or B26 as one text, as the question and what it means: the question
 * ends at its last `? `, since the server's name holds none and what follows
 * holds no question mark (pack/words.ts).
 */
export function questionParts(text: string): { title: string; rest: string } {
  const end = text.lastIndexOf("? ")
  return end === -1
    ? { title: text, rest: "" }
    : { title: text.slice(0, end + 1), rest: text.slice(end + 2) }
}

/**
 * J12 (choice J-a (a); board `BuildAppScreens`): a deploy that builds needs a
 * first-time yes, B24, B26 or H4, asked in the panel of "Remember this
 * folder?". Its title is the question; for B24 and B26 its body the
 * summary's blocks and their warnings, as much as fits in `rows` (J4's rule:
 * the block's rows give way from its end, the warnings last), then what the
 * question means, then the keys. For H4 (step 1b) its body is H4's own
 * block: what the question means, H4a for each base image named without a
 * digest and H4a (a) for each image a step copies from or mounts by tag
 * (S2-1), then H5 dim (`secretBlock`). A title too long for the panel's top
 * line is cut there, so it is then said in full first. Only `y` deploys.
 */
export function BuildYesScreen({
  question,
  columns,
  rows,
  status,
}: {
  question: Extract<Question, { kind: "build-yes" }>
  columns: number
  rows: number
  status?: ReactNode
}) {
  const theme = useTheme()
  const { title, rest } = questionParts(lineText(question.line))
  const under =
    question.line.id === "H4" ? secretBlock(question.line).under : undefined
  const width = Math.min(columns - 2, 76)
  // Inside the panel: its border and a column of padding each side.
  const inner = width - 4
  // The panel's top line: "╭─ ", the title, a space and at least "─╮".
  const cut = [...title].length > width - 6
  const rowsOf = (text: string) => wrapPieces([{ text }], inner).length
  // The window less the header, its gap, the hints and their gap, and the status line when there is one.
  const body = rows - 3 - 1 - 1 - 1 - (status === undefined ? 0 : 2)
  // The panel's top line and bottom border, its keys, and each part before them with the gap under it.
  const kept =
    2 + 1 + (cut ? rowsOf(title) + 1 : 0) + (rest === "" ? 0 : rowsOf(rest) + 1)
  const units = fitUnits(
    blockUnits(
      under === undefined
        ? { ...(question.summary ?? { blocks: [], warnings: [] }), notes: [] }
        : { blocks: [], warnings: [], notes: [] },
      inner,
      theme.warning
    ),
    body - kept - 1
  )
  return (
    <Frame
      header={
        <Header
          place={<Trail parts={[question.server, question.app, "deploy"]} />}
        />
      }
      hints={BUILD_YES_HINTS}
      status={status}
    >
      {/* A column, so the panel is as wide as the board draws it and a long title is cut on its top line. */}
      <Box width={width} flexDirection="column">
        <Confirm title={title} tone="focus" choices={CHOICES["build-yes"]}>
          {cut ? <Wrapped pieces={[{ text: title }]} columns={inner} /> : null}
          {unitRows(units) > 0 ? <BlockLines units={units} /> : null}
          {rest === "" ? null : (
            <Wrapped pieces={[{ text: rest }]} columns={inner} />
          )}
          {under === undefined ? null : (
            <SecretLines under={under} inner={inner} />
          )}
        </Confirm>
      </Box>
    </Frame>
  )
}
