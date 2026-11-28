/**
 * What check L20 reads of `docker buildx history inspect --format json
 * <ref>` (specs/016-build-from-source, the maintainer's decision D15 of
 * 2026-11-28; tasks.md T085, the reader's version in the build record):
 * every key the answer holds, as a path (`Config.Network`,
 * `Materials[].URI`), and the values that name the Dockerfile frontend or a
 * version. A list entry of a `Name` and a `Value` is read as one pair,
 * `Config.RestRaw[frontend]=...`. No other value is kept, none under an
 * error or a log, and a shown value is one word of at most 120 characters,
 * so no line the builder printed reaches a record. Pure.
 */

export type HistoryKeys = {
  readonly keys: readonly string[]
  readonly values: readonly string[]
}

/** A key that names the frontend or a version. */
const NAMING_KEY = /frontend|version|syntax/i
/** A value that names the Dockerfile frontend. */
const NAMING_VALUE = /dockerfile\.v\d|docker\/dockerfile|frontend/i
/** A value shown as it is. */
const SHOWN = /^[A-Za-z0-9._:/@+=-]{1,120}$/
/** A pair's name used as a key. */
const PAIR_NAME = /^[A-Za-z0-9._:/-]{1,64}$/
/** Parts whose values are never read: what an error or a log holds. */
const NEVER_READ = new Set(["Error", "Errors", "Logs", "Sources", "Stack"])

type Raw = Record<string, unknown>
const isObject = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const shown = (text: string) =>
  SHOWN.test(text) ? text : `(${text.length} characters, not shown)`

function walk(
  value: unknown,
  path: string,
  found: { keys: string[]; values: string[] }
) {
  const parts = path.split(".").map((part) => part.replace(/\[\]$/, ""))
  const add = (list: string[], item: string) => {
    if (!list.includes(item)) list.push(item)
  }
  if (Array.isArray(value)) {
    for (const item of value) walk(item, `${path}[]`, found)
    return
  }
  if (isObject(value)) {
    const keys = Object.keys(value)
    const pair =
      keys.length === 2 &&
      typeof value.Name === "string" &&
      typeof value.Value === "string" &&
      PAIR_NAME.test(value.Name)
    for (const key of keys) {
      const at = path === "" ? key : `${path}.${key}`
      add(found.keys, at)
      if (!pair) walk(value[key], at, found)
    }
    if (pair) {
      const name = value.Name as string
      const text = value.Value as string
      if (
        !parts.some((part) => NEVER_READ.has(part)) &&
        (NAMING_KEY.test(name) || NAMING_VALUE.test(text))
      )
        add(
          found.values,
          `${path.replace(/\[\]$/, "")}[${name}]=${shown(text)}`
        )
    }
    return
  }
  if (path === "" || parts.some((part) => NEVER_READ.has(part))) return
  if (typeof value !== "string" && typeof value !== "number") return
  const text = String(value)
  if (
    NAMING_KEY.test(parts.at(-1)!) ||
    (typeof value === "string" && NAMING_VALUE.test(value))
  )
    add(found.values, `${path}=${shown(text)}`)
}

/** The keys and the naming values of an answer, or why it was not read; never its text. */
export function historyKeys(text: string): HistoryKeys | { unread: string } {
  if (text.trim() === "") return { unread: "empty" }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { unread: "not JSON" }
  }
  if (!isObject(parsed)) return { unread: "not an object" }
  const found = { keys: [] as string[], values: [] as string[] }
  walk(parsed, "", found)
  return found
}

/** What the record says of them. */
export function historyWords(read: HistoryKeys | { unread: string }): string {
  if ("unread" in read) return `its answer was not read (${read.unread})`
  const values = read.values.length === 0 ? "none" : read.values.join(", ")
  return `keys ${read.keys.join(", ")}; the values that name the frontend or a version: ${values}`
}
