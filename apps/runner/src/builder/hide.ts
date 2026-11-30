/**
 * A build's secrets kept out of what the runner passes on of the builder's
 * output (specs/016-build-from-source, security review S2-2 part (a),
 * decided by the maintainer on 2026-11-30; lines.md K38 (b);
 * contracts/runner.md RB9). A step may print a secret it reads through
 * `RUN --mount=type=secret`, and the builder passes the line on as the step
 * printed it (remembered, not shown on Linux: check L12 asserts what this
 * file does with real Docker). So every text the runner hands on or keeps
 * of the output, each `build_line`, the failing step and its error
 * (`build_error`) and the last error kept for the reason, is given with
 * each value replaced by its mark, `[hidden <NAME>]`, before it is cut to
 * its bound (`progress.ts`, `step-lines.ts`).
 *
 * What it catches: a value printed whole within one line. A value of
 * several lines is caught by each of its lines of 8 characters or more
 * where that line stands whole in a line of output, and whole where the
 * text keeps its line feeds (a step's name or its error). Never a value
 * changed or encoded, and never one shorter than 8 characters, which would
 * blank common text. When two values overlap or one holds another, the
 * longer is replaced first: one held whole in a longer one is not named,
 * and text two values share is replaced once, by both marks. The same text
 * under two names takes the first name in the build's signed order.
 *
 * The values stay in this process's memory, where the runner holds every
 * secret it opened: nothing here logs one, writes one or puts one in an
 * error.
 *
 * A line whose end has not come is said only up to where its end may start
 * a value (`safeEnd`): the rest waits for the text that follows it.
 *
 *   const hider = newHider([["NPM_TOKEN", value]])  // the build's signed order
 *   hider.hide(`token ${value}`)                    // "token [hidden NPM_TOKEN]"
 *   hider.safeEnd(start)                            // how much of a line cut short can be said
 */

/**
 * The fewest characters a value, or a line of one, has to have to be
 * replaced: shorter text is common, and replacing it would blank ordinary
 * output. The maintainer set 8 on 2026-11-30 (lines.md K38 (b)).
 * Characters are counted as the line's bound counts them (UTF-16 code
 * units): one outside the Basic Multilingual Plane counts as two, so such a
 * value is replaced sooner, never later.
 */
export const SHORTEST_HIDDEN = 8

/** The text that stands in a line for the value of the secret `name` (lines.md K38 (b)). */
export const markOf = (name: string): string => `[hidden ${name}]`

/** What replaces the values of one build's secrets. */
export type Hider = {
  /** The characters of the longest text replaced; 0 when nothing can be, and then every text is given as it came. */
  readonly longest: number
  /** `text` with every value, and every line of one, replaced by its mark. */
  hide(text: string): string
  /**
   * For `text`, the start of a line whose rest has not come or was cut
   * off: how many of its characters can be hidden and said now. No value
   * that may go on past its end starts before that point, and no value
   * whole in `text` crosses it. `text.length` when nothing can be replaced.
   */
  safeEnd(text: string): number
}

/** A build with no secret, or none of 8 characters: every text as it came, byte for byte. */
export const NO_SECRETS: Hider = {
  longest: 0,
  hide: (text) => text,
  safeEnd: (text) => text.length,
}

/** One text that is replaced, and its mark. */
type Piece = { readonly text: string; readonly mark: string }

/** Where a piece stands in a text; occurrences of one piece that overlap are one. */
type Found = { readonly start: number; end: number; readonly mark: string }

/**
 * What is replaced for `secrets`, given in the build's signed order: each
 * value and each of its lines, of 8 characters or more; each text once,
 * under the first name that has it; the longest first, the order kept
 * between texts of one length.
 */
function piecesOf(secrets: readonly (readonly [string, string])[]): Piece[] {
  const marks = new Map<string, string>()
  for (const [name, value] of secrets)
    for (const text of [value, ...value.split(/\r?\n/)])
      if (text.length >= SHORTEST_HIDDEN && !marks.has(text))
        marks.set(text, markOf(name))
  return [...marks]
    .map(([text, mark]) => ({ text, mark }))
    .sort((a, b) => b.text.length - a.text.length)
}

/** Every place a piece stands in `text`, the longest pieces first, each piece's from the left. */
function findAll(pieces: readonly Piece[], text: string): Found[] {
  const found: Found[] = []
  for (const piece of pieces) {
    let last: Found | undefined
    for (
      let at = text.indexOf(piece.text);
      at !== -1;
      at = text.indexOf(piece.text, at + 1)
    ) {
      const end = at + piece.text.length
      if (last !== undefined && at < last.end) last.end = end
      else {
        last = { start: at, end, mark: piece.mark }
        found.push(last)
      }
    }
  }
  return found
}

/** `piece` starts with the rest of `text` from `at`. */
function startsWithRest(piece: string, text: string, at: number): boolean {
  for (let each = at; each < text.length; each += 1)
    if (text.charCodeAt(each) !== piece.charCodeAt(each - at)) return false
  return true
}

/**
 * The first place in `text` from which the rest of it is how a piece
 * starts, so that piece may go on past the end of `text`; `text.length`
 * when its end starts no piece. Such a start is among its last characters,
 * fewer than the piece has.
 */
function firstOpen(pieces: readonly Piece[], text: string): number {
  let first = text.length
  for (const { text: piece } of pieces) {
    const lead = piece[0]!
    for (
      let at = text.indexOf(lead, Math.max(0, text.length - piece.length + 1));
      at !== -1 && at < first;
      at = text.indexOf(lead, at + 1)
    )
      if (startsWithRest(piece, text, at)) {
        first = at
        break
      }
  }
  return first
}

/**
 * `text` with what `found` covers replaced: the longest first, a place held
 * whole in what is already replaced left out; places that overlap are
 * replaced together by each of their marks once, in the order they start.
 */
function replaced(text: string, found: readonly Found[]): string {
  const covered = new Uint8Array(text.length)
  const chosen: Found[] = []
  for (const each of found) {
    if (covered.subarray(each.start, each.end).every((one) => one === 1))
      continue
    covered.fill(1, each.start, each.end)
    chosen.push(each)
  }
  chosen.sort((a, b) => a.start - b.start)
  let out = ""
  let at = 0
  let marks = new Set<string>()
  for (const each of chosen) {
    if (each.start >= at) {
      out += text.slice(at, each.start)
      marks = new Set()
    }
    if (!marks.has(each.mark)) {
      out += each.mark
      marks.add(each.mark)
    }
    at = Math.max(at, each.end)
  }
  return out + text.slice(at)
}

/**
 * What replaces the values of `secrets`, each `[name, value]`, given in the
 * build's signed order. With no value of 8 characters or more it is
 * `NO_SECRETS`.
 */
export function newHider(
  secrets: readonly (readonly [string, string])[]
): Hider {
  const pieces = piecesOf(secrets)
  if (pieces.length === 0) return NO_SECRETS
  const longest = pieces[0]!.text.length
  return {
    longest,
    hide(text) {
      const found = findAll(pieces, text)
      return found.length === 0 ? text : replaced(text, found)
    },
    safeEnd(text) {
      // From here on a value may start that the text does not hold whole.
      let end = firstOpen(pieces, text)
      const found = findAll(pieces, text)
      for (let moved = true; moved;) {
        moved = false
        for (const each of found)
          if (each.start < end && end < each.end) {
            end = each.start
            moved = true
          }
      }
      return end
    },
  }
}
