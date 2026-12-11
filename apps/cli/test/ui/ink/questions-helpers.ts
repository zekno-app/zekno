/**
 * What the three questions tests share: the keys written to the stand-in
 * terminal, a moment for Ink to draw, and mock-up 1's question with its rows.
 */
import type { ListRow } from "../../../src/ui/types"

export const UP = "\x1b[A"
export const DOWN = "\x1b[B"
export const ENTER = "\r"
export const ESC = "\x1b"
export const CTRL_C = "\x03"
export const BACKSPACE = "\x7f"

/** A moment for Ink to draw, when a key is expected to change nothing. */
export const settle = () => Bun.sleep(60)

export const SERVERS: ListRow<string>[] = [
  { value: "prod", label: "prod", detail: "deploy@203.0.113.7" },
  { value: "staging", label: "staging", detail: "this machine" },
]
export const MOCK_UP_1 = [
  "? Which server?",
  "  ❯ prod       deploy@203.0.113.7",
  "    staging    this machine",
  "  ↑↓ move   enter choose   esc leave",
]
export const missing = new Error("the sentence the command has today")
export const whichServer = (rows: ListRow<string>[] = SERVERS) => ({
  question: "Which server?",
  rows,
  collapsed: "Server",
  missing,
})
