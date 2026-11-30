/**
 * A Compose file written by hand that asks Docker to build, or names the
 * space reserved for the images zekno builds (specs/016-build-from-source,
 * contracts/cli.md CL6, last item; FR-074's stated exception, FR-075,
 * FR-077; tasks T113): C8 or C9, said before anything is signed, exit status
 * 1, where the Compose file is read for a deploy (compose-read.ts). zekno
 * builds from a settings file only, and no image of a deploy may stand in
 * for one a runner built.
 *
 * The file is untrusted text, read as compose-file.ts reads one: bounded,
 * its aliases counted before it is parsed, every exception caught. C8 looks
 * at each service of what Compose would read, merge keys and escapes
 * resolved: a `build` key in any form. C9 looks at each service's image as
 * Compose would read it, then at the whole text as core's rule of the
 * Compose text does (CO2: any `zekno.invalid/`, in any case, wherever it
 * stands, which a runner refuses), with any port. Both are also read as
 * Compose's interpolation could make them from what the file writes (a
 * default, a split name; security review S1-2). A text that cannot be
 * parsed is left to the deploy, as today. A name from the file is cleaned
 * and bounded before it is put in a line.
 */
import { namesReservedRegistry } from "@workspace/core"

import { sanitize } from "../server/sanitize"
import { BuildStop } from "../shared/build-lines"
import { COMPOSE_READ_BYTES, tooManyAliases } from "./compose-file"

/** The most characters of a name from the file put into a line. */
const SHOWN = 255

/** `zekno.invalid/`, in any case, with a port or none, as text. */
const RESERVED = /zekno\.invalid(?::[0-9]*)?\//i

/** A character that goes on an image reference, to show the whole name a match stands in. */
const REFERENCE = /[A-Za-z0-9_.\-:@/]/

/** The same, with the characters of Compose's interpolation, to show a name it would make. */
const INTERPOLATED = /[A-Za-z0-9_.\-:@/${}+?]/

/** `zekno.invalid`, as the matcher of names that interpolation makes reads it. */
const NAME = "zekno.invalid"

/** The matcher's state once `zekno.invalid:` and any digits are read; state n < 14 is n characters of `NAME` read. */
const IN_PORT = NAME.length + 1

/** A variable's name, as Compose reads one after `$` or `${`. */
const VARIABLE = /[A-Za-z_][A-Za-z0-9_]*/y

/** What may follow a braced variable's name before its word. */
const OPERATOR = /:?[-+?]/y

const isMap = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** A name from the file as a line may hold it: cleaned and bounded. */
const shown = (text: string): string => sanitize(text).slice(0, SHOWN)

/** Whether an image, as Compose reads it, names the reserved space: its registry, or `zekno.invalid/` anywhere in it. */
function reserved(image: string): boolean {
  const slash = image.indexOf("/")
  return (
    (slash !== -1 && namesReservedRegistry(image.slice(0, slash))) ||
    RESERVED.test(image)
  )
}

/** The services of the file as Compose would read them, or undefined when it cannot be parsed within the bounds. */
function servicesOf(text: string): Record<string, unknown> | undefined {
  if (text.length > COMPOSE_READ_BYTES || tooManyAliases(text)) return undefined
  try {
    const parsed: unknown = Bun.YAML.parse(text)
    return isMap(parsed) && isMap(parsed.services) ? parsed.services : undefined
  } catch {
    return undefined
  }
}

/** The reference a `zekno.invalid/` found in the text stands in, from the characters around it. */
function referenceAt(text: string, at: number, goesOn = REFERENCE): string {
  let start = at
  while (start > 0 && goesOn.test(text[start - 1]!) && at - start < SHOWN)
    start--
  let end = at
  while (end < text.length && goesOn.test(text[end]!) && end - start < SHOWN)
    end++
  return text.slice(start, end)
}

/**
 * One character fed to the matcher of `zekno.invalid`, any case, with any
 * port, then `/`. `states` is a set of bits, state 0 always in it: a name may
 * start at any character. Gives the states after it, and whether a name
 * ended at it.
 */
function feed(
  states: number,
  char: string
): { states: number; found: boolean } {
  const lower = char.toLowerCase()
  let next = 1
  let found = false
  for (let state = 0; state <= IN_PORT; state++) {
    if ((states & (1 << state)) === 0) continue
    if (state < NAME.length) {
      if (NAME[state] === lower) next |= 1 << (state + 1)
    } else if (char === "/") found = true
    else if (char === ":" && state === NAME.length) next |= 1 << IN_PORT
    else if (state === IN_PORT && char >= "0" && char <= "9")
      next |= 1 << IN_PORT
  }
  return { states: next, found }
}

/** A braced variable whose word is being read: the states before it, and what it may give. */
type Frame = {
  readonly before: number
  /** It may give nothing: every form but `:-`. */
  readonly empty: boolean
  /** It may give its word: not with `?`, whose word is only an error. */
  readonly word: boolean
}

/**
 * Where a name under `zekno.invalid/` could end once Compose interpolates
 * `text` (security review S1-2): the index of its `/`, or undefined. Only
 * what the file decides is followed, every way it may go: a variable not
 * set gives nothing, `:-` its word, `-`, `+` and `:+` their word or nothing,
 * `?` and `:?` nothing; `$$` is a `$`. A variable's value is not the file's
 * and is never guessed. Read in one pass with a stack, so any depth of
 * defaults inside defaults is read without a fault.
 */
function interpolatedReserved(text: string): number | undefined {
  let states = 1
  let silent = 0
  const frames: Frame[] = []
  let at = 0
  while (at < text.length) {
    const char = text[at]!
    const next = text[at + 1]
    if (char === "}" && frames.length > 0) {
      const frame = frames.pop()!
      if (!frame.word) silent--
      states = (frame.word ? states : 0) | (frame.empty ? frame.before : 0) | 1
      at++
      continue
    }
    if (char === "$" && next === "{") {
      VARIABLE.lastIndex = at + 2
      const name = VARIABLE.exec(text)
      const after = at + 2 + (name?.[0].length ?? 0)
      OPERATOR.lastIndex = after
      const operator = name === null ? null : OPERATOR.exec(text)
      if (name !== null && text[after] === "}") {
        at = after + 1
        continue
      }
      if (operator !== null) {
        const word = !operator[0].endsWith("?")
        frames.push({ before: states, empty: operator[0] !== ":-", word })
        if (!word) silent++
        at = after + operator[0].length
        continue
      }
    } else if (char === "$" && next !== undefined && /[A-Za-z_]/.test(next)) {
      VARIABLE.lastIndex = at + 1
      at += 1 + VARIABLE.exec(text)![0].length
      continue
    }
    const fed = feed(states, char)
    if (fed.found && silent === 0) return at
    states = fed.states
    // `$$` is one `$`.
    at += char === "$" && next === "$" ? 2 : 1
  }
  return undefined
}

/**
 * C8 or C9 for a Compose file written by hand, `file` as zekno shows it, or
 * undefined when neither applies: the first service, in the file's order,
 * that asks Docker to build (C8) or runs an image under `zekno.invalid`,
 * as written or as interpolation could make it (C9), then a
 * `zekno.invalid/` anywhere in the text, the same two ways (C9).
 */
export function handComposeStop(
  text: string,
  file: string
): BuildStop | undefined {
  for (const [name, service] of Object.entries(servicesOf(text) ?? {})) {
    if (!isMap(service)) continue
    if (Object.hasOwn(service, "build"))
      return new BuildStop({ id: "C8", file, service: shown(name) })
    const { image } = service
    if (
      typeof image === "string" &&
      (reserved(image) || interpolatedReserved(image) !== undefined)
    )
      return new BuildStop({ id: "C9", file, image: shown(image) })
  }
  const found = RESERVED.exec(text)
  if (found !== null)
    return new BuildStop({
      id: "C9",
      file,
      image: shown(referenceAt(text, found.index)),
    })
  const made = interpolatedReserved(text)
  return made === undefined
    ? undefined
    : new BuildStop({
        id: "C9",
        file,
        image: shown(referenceAt(text, made, INTERPOLATED)),
      })
}
