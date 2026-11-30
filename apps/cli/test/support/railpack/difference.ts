/**
 * The first key at which two JSON values differ (specs/016-build-from-source,
 * T216 and T217): R6's step compares the record pin.ts makes on GitHub's
 * network with the committed pin, and check R3 compares a plan Railpack made
 * with the committed one. A difference fails with this one key, written as a
 * path from the top (`images[0].digest`, `steps[1].commands[2].cmd`), and the
 * two values found there.
 *
 * Keys are compared whatever their order in the text, so two plans that say
 * the same in another order are equal here; the bytes are compared apart.
 */

export type Difference = {
  /** Where the two first differ; `(the top)` when the values themselves do. */
  readonly path: string
  readonly left: unknown
  readonly right: unknown
}

const kindOf = (value: unknown) =>
  value === null ? "null" : Array.isArray(value) ? "array" : typeof value

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

function keyPath(path: string, key: string): string {
  const part = IDENTIFIER.test(key) ? key : JSON.stringify(key)
  if (path === "") return part
  return IDENTIFIER.test(key) ? `${path}.${part}` : `${path}[${part}]`
}

function walk(
  left: unknown,
  right: unknown,
  path: string
): Difference | undefined {
  const kind = kindOf(left)
  if (kind !== kindOf(right)) return { path, left, right }
  if (kind === "array") {
    const a = left as unknown[]
    const b = right as unknown[]
    for (let at = 0; at < Math.min(a.length, b.length); at++) {
      const found = walk(a[at], b[at], `${path}[${at}]`)
      if (found) return found
    }
    const at = Math.min(a.length, b.length)
    return a.length === b.length
      ? undefined
      : { path: `${path}[${at}]`, left: a[at], right: b[at] }
  }
  if (kind === "object") {
    const a = left as Record<string, unknown>
    const b = right as Record<string, unknown>
    for (const key of Object.keys(a)) {
      if (!Object.hasOwn(b, key))
        return { path: keyPath(path, key), left: a[key], right: undefined }
      const found = walk(a[key], b[key], keyPath(path, key))
      if (found) return found
    }
    for (const key of Object.keys(b))
      if (!Object.hasOwn(a, key))
        return { path: keyPath(path, key), left: undefined, right: b[key] }
    return undefined
  }
  return Object.is(left, right) ? undefined : { path, left, right }
}

/** Where `left` and `right` first differ, or undefined when they say the same. */
export function firstDifference(
  left: unknown,
  right: unknown
): Difference | undefined {
  const found = walk(left, right, "")
  return (
    found && { ...found, path: found.path === "" ? "(the top)" : found.path }
  )
}

/** A value of a difference for one line: its JSON, `nothing` when absent, cut at `max` characters. */
export function shown(value: unknown, max = 120): string {
  if (value === undefined) return "nothing"
  const text = JSON.stringify(value).replace(/[^\x20-\x7e]/g, "?")
  return text.length > max ? `${text.slice(0, max)}...` : text
}

/** `<path> differs: <left name> has <left>, <right name> <right>`. */
export function differenceWords(
  found: Difference,
  leftName: string,
  rightName: string
): string {
  return `${found.path} differs: ${leftName} has ${shown(found.left)}, ${rightName} ${shown(found.right)}`
}
