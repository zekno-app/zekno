/**
 * The yes-or-no question single commands ask at a terminal (`Ui.confirm`):
 * answered with one key, no by default. How it opens, with raw mode on and
 * what was typed before it thrown away: raw-mode.tsx. A question may have
 * lines under it, set in by two, which stay once it is answered or left
 * (specs/016-build-from-source, board `BuildSecrets`: H4a and H5 under H4).
 */
import { Box, useInput, useWindowSize } from "ink"

import type { UnderLine } from "../types"
import { isCtrlC, QuestionLine, questionPieces } from "./questions"
import { Wrapped, type Piece } from "./wrap"

/** A yes-or-no question. With `leave`, Esc and Ctrl-C leave instead of answering no. */
export type Question = {
  question: string
  leave: boolean
  under?: readonly UnderLine[]
  settle(answer: boolean | "left"): void
}

/** The dim `(y/N)` after a yes-or-no question, a space before it. */
export const yesOrNoPieces: Piece[] = [
  { text: " " },
  { text: "(y/N)", dim: true },
]

/** What a key answers to a yes-or-no question: `y` is yes; `n`, Enter, Esc and Ctrl-C are no; anything else, nothing yet. */
export function yesOrNo(
  input: string,
  key: { return?: boolean; escape?: boolean; ctrl?: boolean }
): boolean | undefined {
  if (key.ctrl) return input === "c" ? false : undefined
  if (key.return || key.escape) return false
  if (input === "y" || input === "Y") return true
  if (input === "n" || input === "N") return false
  return undefined
}

/** Columns a question's lines under it are set in by: in line with the question's words. */
const UNDER_INDENT = 2

/**
 * A question's line, `pieces` after its `?`, and the lines under it, each
 * set in by two, in the text colour or dim, going on under itself when the
 * window is narrower. `columns` is the window's width.
 */
export function QuestionBlock({
  pieces,
  under,
  columns,
}: {
  pieces: readonly Piece[]
  under: readonly UnderLine[] | undefined
  columns: number | undefined
}) {
  if (under === undefined || under.length === 0)
    return <QuestionLine pieces={pieces} columns={columns} />
  return (
    <Box flexDirection="column">
      <QuestionLine pieces={pieces} columns={columns} />
      {under.map((line, at) => (
        <Box key={at} paddingLeft={UNDER_INDENT}>
          <Wrapped
            pieces={[
              line.dim === true
                ? { text: line.text, dim: true }
                : { text: line.text },
            ]}
            columns={
              columns === undefined
                ? undefined
                : Math.max(1, columns - UNDER_INDENT)
            }
          />
        </Box>
      ))}
    </Box>
  )
}

/** A yes-or-no question, answered with one key. Asked with `leave`, Esc and Ctrl-C leave it. */
export function QuestionPrompt({ question }: { question: Question }) {
  const { columns } = useWindowSize()
  useInput((input, key) => {
    if (question.leave && (key.escape || isCtrlC(input, key)))
      return question.settle("left")
    const answer = yesOrNo(input, key)
    if (answer !== undefined) question.settle(answer)
  })
  return (
    <QuestionBlock
      pieces={[...questionPieces(question.question), ...yesOrNoPieces]}
      under={question.under}
      columns={columns}
    />
  )
}
