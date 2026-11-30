/**
 * What a step printed, line by line (specs/016-build-from-source,
 * contracts/runner.md RB9; security review S2-2 part (a), decided on
 * 2026-11-30), for `progress.ts`. The builder gives a step's output in
 * pieces, each `logs` entry part of a line or several, and the lines of two
 * steps may come between each other. A line is held until its line feed,
 * then said after its number and time (`#9 0.215 `), each value of the
 * build's secrets replaced (`hide.ts`), and cut to its bound by the reader.
 *
 * A line held when another line is said, a step's DONE or ERROR among
 * them, is cut short: its start is said at once, and the rest of that
 * step's line goes on as a line of its own. A line past its bound keeps its
 * first characters only. With a build's secrets, so that no value is said
 * in part:
 *
 * - a line is kept to its bound and the longest value more, so a value the
 *   bound cuts is still whole when it is replaced;
 * - the start of a line cut short, or past its bound, is said only up to
 *   where its end may start a value (`safeEnd`); the rest of a line cut
 *   short is held for its step, and goes on at the start of the step's next
 *   line, also one that comes after the step ended, or is said once the
 *   output ends (whether the builder sends a step's output after its end is
 *   not known: no check under results/ shows it);
 * - the rest of a line past its bound is dropped up to its line feed, also
 *   across another step's lines.
 *
 * A build with no secret says its lines exactly as before.
 *
 *   const steps = newStepLines(hider, say)
 *   await steps.printed(vertex, "#9 0.215 ", text)   // what a step printed
 *   await steps.cutShort()                           // before any other line
 *   await steps.end()                                // the output ended
 */
import { LIMITS } from "@workspace/core"

import type { Hider } from "./hide"

const isHighHalf = (code: number) => code >= 0xd800 && code <= 0xdbff

/** `text` cut to at most `limit` characters from its start, never between the two halves of one character. */
export function cut(text: string, limit: number): string {
  if (text.length <= limit) return text
  return text.slice(
    0,
    isHighHalf(text.charCodeAt(limit - 1)) ? limit - 1 : limit
  )
}

/** A step's line whose end has not come yet: its number and time, `prefix` characters, then what the step printed. */
type Held = {
  readonly step: object
  readonly prefix: number
  line: string
  /** Past its bound: what comes of it is dropped. */
  full: boolean
}

/** What is left of a step's line cut short: the text to go on with, after the number and time it came with; or `true` while the rest of a line past its bound is dropped. */
type Rest = { readonly prefix: string; readonly text: string } | true

export type StepLines = {
  /** What `step` printed (decoded) after `prefix`, its number and time: each line said as it ends. `step` is what holds one line: a step, or one stream of a step. */
  printed(step: object, prefix: string, text: string): Promise<void>
  /** Another line is about to be said, a step's DONE or ERROR among them: the step's line held is cut short. */
  cutShort(): Promise<void>
  /** The output ended: every line held, and what is left of each line cut short, is said whole. */
  end(): Promise<void>
}

/** A step's lines, each said with `say` (which cuts it to `LIMITS.buildLineCharacters`), its values replaced by `hider`. */
export function newStepLines(
  hider: Hider,
  say: (line: string) => Promise<void>
): StepLines {
  /** Characters of a line kept: its bound, and the longest value more. */
  const bound = LIMITS.buildLineCharacters + hider.longest
  let current: Held | undefined
  const rests = new Map<object, Rest>()

  /** Says `text` after `prefix`, hidden, unless it is blank; a carriage return at its end is dropped. */
  const sayText = async (prefix: string, text: string) => {
    if (text.trim() === "") return
    const shown = hider.hide(text)
    await say(prefix + (shown.endsWith("\r") ? shown.slice(0, -1) : shown))
  }

  /**
   * Says the line held: whole when its line ended; else, and for a line past
   * its bound, only to where no value can reach across. With secrets, what
   * is left of a line cut short is kept for its step.
   */
  const flush = async (whole: boolean) => {
    const held = current
    current = undefined
    if (held === undefined) return
    const { step, prefix, line, full } = held
    const text = line.slice(prefix)
    const end = whole && !full ? text.length : hider.safeEnd(text)
    await sayText(line.slice(0, prefix), text.slice(0, end))
    if (whole || hider.longest === 0) return
    if (full) rests.set(step, true)
    else if (end < text.length)
      rests.set(step, { prefix: line.slice(0, prefix), text: text.slice(end) })
  }

  /** A new line of `step`: what is left of its line cut short first, or nothing kept while the rest of a line past its bound comes. */
  const start = (step: object, prefix: string): Held => {
    const rest = rests.get(step)
    rests.delete(step)
    return rest === true
      ? { step, prefix: prefix.length, line: prefix, full: true }
      : {
          step,
          prefix: prefix.length,
          line: prefix + (rest?.text ?? ""),
          full: false,
        }
  }

  /** Says what is left of `step`'s line cut short, as the line it came from. */
  const release = async (step: object) => {
    const rest = rests.get(step)
    rests.delete(step)
    if (rest !== undefined && rest !== true)
      await sayText(rest.prefix, rest.text)
  }

  return {
    async printed(step, prefix, text) {
      if (current !== undefined && current.step !== step) await flush(false)
      let from = 0
      while (from < text.length) {
        const end = text.indexOf("\n", from)
        const piece = text.slice(from, end === -1 ? text.length : end)
        current ??= start(step, prefix)
        if (!current.full) {
          const joined = current.line + piece
          current.full = joined.length > bound
          current.line = cut(joined, bound)
        }
        if (end === -1) break
        await flush(true)
        from = end + 1
      }
    },
    cutShort: () => flush(false),
    async end() {
      await flush(true)
      for (const step of [...rests.keys()]) await release(step)
    },
  }
}
