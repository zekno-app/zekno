/**
 * What check R16 saw a run of `railpack prepare` do, as the words of its
 * record lines (specs/016-build-from-source, T218): the programs it
 * started, the names it changed outside the run's own folders, the
 * addresses it reached and the names it asked for. The Linux side fills
 * `Seen` from strace (`strace-read.ts`), the macOS side from fs_usage and
 * nettop (`macos-read.ts`). A record line is the check's, not a sentence
 * of design/lines.md: plain, one line, the run's folder written `<run>`.
 */

export type Seen = {
  readonly programs: readonly {
    readonly path: string
    readonly argv: readonly string[]
    /** `0`, an error's name, or `?`. */
    readonly result: string
  }[]
  readonly changes: readonly {
    readonly call: string
    readonly path: string
    readonly made: boolean
  }[]
  readonly contacts: readonly {
    readonly transport: string
    readonly address: string
    readonly result: string
  }[]
  readonly questions: readonly {
    readonly name: string
    readonly type: string
  }[]
}

/** Shortens a text by replacing each `[from, to]`, longest first. */
export type Shorten = (text: string) => string

export function shortener(
  pairs: readonly (readonly [string, string])[]
): Shorten {
  const sorted = [...pairs]
    .filter(([from]) => from !== "")
    .sort((a, b) => b[0].length - a[0].length)
  return (text) =>
    sorted.reduce((done, [from, to]) => done.split(from).join(to), text)
}

/** At most `max` characters, with `...` where it was cut. */
export function clipped(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}...` : text
}

/** Each distinct item once, in the order first seen, with `×n` when it came more than once. */
export function counted(items: readonly string[]): string[] {
  const counts = new Map<string, number>()
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1)
  return [...counts].map(([item, n]) => (n > 1 ? `${item} ×${n}` : item))
}

/** `items` joined with `, `, at most `max`, then how many more. */
export function listed(items: readonly string[], max: number): string {
  if (items.length === 0) return "none"
  const shown = items.slice(0, max).join(", ")
  return items.length > max ? `${shown} and ${items.length - max} more` : shown
}

const MAX_PROGRAMS = 40
const MAX_TOPS = 30
const MAX_UNDER = 12
const MAX_COMMAND = 300

/** The programs started, then those tried that did not start. */
export function programWords(seen: Seen, shorten: Shorten): string {
  const command = (program: Seen["programs"][number]) =>
    clipped(
      shorten([program.path, ...program.argv.slice(1)].join(" ")),
      MAX_COMMAND
    )
  const started = seen.programs.filter((one) => one.result === "0")
  const unseen = seen.programs.filter((one) => one.result === "?")
  const failed = seen.programs.filter(
    (one) => one.result !== "0" && one.result !== "?"
  )
  const parts = [
    `programs started: ${listed(counted(started.map(command)), MAX_PROGRAMS)}`,
  ]
  if (unseen.length > 0)
    parts.push(
      `started, its result not in the trace: ${listed(counted(unseen.map(command)), MAX_PROGRAMS)}`
    )
  if (failed.length > 0)
    parts.push(
      `tried, not started: ${listed(
        counted(
          failed.map(
            (one) =>
              `${clipped(shorten(one.path), MAX_COMMAND)} (${one.result})`
          )
        ),
        MAX_PROGRAMS
      )}`
    )
  return parts.join("; ")
}

const under = (path: string, folder: string) =>
  path === folder ||
  path.startsWith(folder.endsWith("/") ? folder : `${folder}/`)

/**
 * The names changed outside `own` (the run's folders, each as it is and as
 * its real path): each name at the top, with its calls; a folder the run
 * made is followed by how many names under it changed, and the first few.
 */
export function changeWords(
  seen: Seen,
  own: readonly string[],
  shorten: Shorten
): string {
  const outside = seen.changes.filter(
    (change) => !own.some((folder) => under(change.path, folder))
  )
  const calls = new Map<string, Set<string>>()
  for (const change of outside) {
    const set = calls.get(change.path) ?? new Set<string>()
    set.add(change.call)
    calls.set(change.path, set)
  }
  const made = new Set(
    outside.filter((change) => change.made).map((change) => change.path)
  )
  const paths = [...calls.keys()]
  const inMade = (path: string) =>
    [...made].some((folder) => folder !== path && under(path, folder))
  const tops = paths.filter((path) => !inMade(path)).sort()
  const named = (path: string, base?: string) =>
    `${shorten(base === undefined ? path : path.slice(base.length + 1))} [${[...calls.get(path)!].sort().join(", ")}]`
  const words = tops.map((top) => {
    if (!made.has(top)) return named(top)
    const inside = paths
      .filter((path) => path !== top && under(path, top))
      .sort()
    return inside.length === 0
      ? named(top)
      : `${named(top)} with ${inside.length} under it: ${listed(
          inside.map((path) => named(path, top)),
          MAX_UNDER
        )}`
  })
  return `names changed outside the run's folders: ${listed(words, MAX_TOPS)}`
}

/**
 * The names asked of DNS, then the addresses reached, by transport, with
 * any failure; `asked` false where the tool cannot see the names (nettop).
 */
export function contactWords(
  seen: Seen,
  shorten: Shorten,
  asked = true
): string {
  const types = new Map<string, Set<string>>()
  const times = new Map<string, number>()
  for (const question of seen.questions) {
    const set = types.get(question.name) ?? new Set<string>()
    set.add(question.type)
    types.set(question.name, set)
    times.set(question.name, (times.get(question.name) ?? 0) + 1)
  }
  const names = [...types].map(([name, set]) => {
    const n = times.get(name)!
    return `${name} (${[...set].join(", ")})${n > 1 ? ` ×${n}` : ""}`
  })
  const reached = counted(
    seen.contacts.map(
      (contact) =>
        `${shorten(contact.address)} (${contact.transport}${contact.result === "0" ? "" : `, ${contact.result}`})`
    )
  )
  const first = asked
    ? `names asked: ${listed(names, MAX_TOPS)}`
    : "names asked: not seen by this tool"
  return `${first}; addresses: ${listed(reached, MAX_TOPS)}`
}
