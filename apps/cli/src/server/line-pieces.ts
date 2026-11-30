/**
 * A long request line sent in pieces (specs/016-build-from-source,
 * contracts/cli.md CL7 step 12; FR-029). A `pack` line holds a sealed piece
 * of up to 8 MiB as base64url, so it is written 64 KiB at a time, each piece
 * once the one before has left, as the runner's file is at an install
 * (install/install.ts, `sendFile`): a slow connection never holds the line
 * twice in this process. After each piece the bytes written so far are told,
 * so the deploy can say how much of the code is sent (D2, D3).
 */
import type { RunnerProcess } from "./transport"

/** The size of each piece of a long line. */
export const LINE_PIECE_BYTES = 64 * 1024

/**
 * Sends `line` in pieces of `LINE_PIECE_BYTES`, and after each tells
 * `written` the bytes written so far and the line's length. It stops once
 * `going` is false, when the session has ended. Never rejects, as `send`
 * never does: a runner that has gone shows as the end of its output.
 */
export async function sendInPieces(
  child: Pick<RunnerProcess, "send">,
  line: string,
  written: (bytes: number, total: number) => void,
  going: () => boolean
): Promise<void> {
  const bytes = new TextEncoder().encode(line)
  for (let at = 0; at < bytes.length && going(); at += LINE_PIECE_BYTES) {
    const end = Math.min(at + LINE_PIECE_BYTES, bytes.length)
    await child.send(bytes.subarray(at, end))
    if (!going()) return
    try {
      written(end, bytes.length)
    } catch {
      // What is told of the line never stops it.
    }
  }
}
