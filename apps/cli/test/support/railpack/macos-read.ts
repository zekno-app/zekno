/**
 * Reads what fs_usage and nettop printed around `railpack prepare`, for
 * check R16's macOS side (specs/016-build-from-source, T218; plan item 26).
 * Both are macOS's own; nothing is installed.
 *
 * - nettop `-L <samples> -n -x` prints CSV: a row per process, `<name>.<pid>` in its
 *   second column, then a row per socket of it, `tcp4 <local><-><remote>`,
 *   its interface and its state. This form was seen on this Mac on
 *   2026-12-01 (nettop of macOS 27.0.1). A socket that opens and closes
 *   between two samples is not listed, though its process's bytes are.
 * - fs_usage `-w` prints a line per call: the time, the call, `F=`, `B=`,
 *   `[errno]`, the open flags in parentheses, a path, the time it took, and
 *   `<process name>.<thread id>`; with `-f exec` a program started, with
 *   its path. This is from its manual and from memory, not yet from a run:
 *   it needs root, which nobody gave on the Mac (T218's first run on
 *   GitHub's macOS is the check of it). A line not of that form is counted.
 *
 * Neither gives a process's parent: the processes are told apart by name,
 * starting from `railpack` and adding the name of each program a process
 * of those names started. Another process of the same name is counted with
 * them, and the record says the names were matched so.
 */
import { basename } from "node:path"

import type { Seen } from "./traced-words"

export type FsLine = {
  readonly call: string
  readonly path: string
  /** The open flags, `_WC_T__`; empty when none. */
  readonly flags: string
  readonly errno?: string
  readonly process: string
}

const FS_LINE =
  /^(\d\d:\d\d:\d\d(?:\.\d+)?)\s+(\S+)(.*?)\s+(\d+\.\d+)(?:\s+W)?\s+(\S.*)\.(\d+)\s*$/
const FS_SHORT = /^(\d\d:\d\d:\d\d(?:\.\d+)?)\s+(\S+)(.*?)\s+(\S+)\.(\d+)\s*$/

/** One fs_usage line, or undefined. */
export function fsLine(line: string): FsLine | undefined {
  const long = FS_LINE.exec(line)
  const found = long ?? FS_SHORT.exec(line)
  if (!found) return undefined
  const middle = found[3]!
  const process = (long ? long[5] : found[4])!
  const errno = /\[\s*(\d+)\]/.exec(middle)?.[1]
  const flags = /\(([A-Za-z_]+)\)/.exec(middle)?.[1] ?? ""
  const path = middle
    .replace(/\b[FBOADS]=\S+/g, "")
    .replace(/\[\s*\d+\]/g, "")
    .replace(/\([A-Za-z_]+\)/g, "")
    .trim()
  return {
    call: found[2]!,
    path,
    flags,
    ...(errno === undefined ? {} : { errno }),
    process: process.trim(),
  }
}

export function readFsUsage(text: string): {
  readonly lines: FsLine[]
  readonly unread: number
} {
  const lines: FsLine[] = []
  let unread = 0
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue
    const read = fsLine(line)
    if (read) lines.push(read)
    else unread++
  }
  return { lines, unread }
}

export type NetRow = {
  readonly process: string
  readonly pid: number
  readonly socket: string
  readonly local: string
  readonly remote: string
  /** The state of the last sample that listed it. */
  readonly state: string
}

/** The sockets of nettop's CSV, each once with the process row above it, in the order first listed. */
export function readNettop(text: string): NetRow[] {
  const rows = new Map<string, NetRow>()
  let current: { process: string; pid: number } | undefined
  for (const line of text.split("\n")) {
    const cells = line.split(",")
    const second = cells[1] ?? ""
    const socket = /^((?:tcp|udp)[46]?) (.*)<->(.*)$/.exec(second)
    if (socket) {
      if (current) {
        const row = {
          ...current,
          socket: socket[1]!,
          local: socket[2]!,
          remote: socket[3]!,
          state: cells[3] ?? "",
        }
        rows.set(`${row.pid} ${row.socket} ${row.local} ${row.remote}`, row)
      }
      continue
    }
    const process = /^(.+)\.(\d+)$/.exec(second)
    current = process
      ? { process: process[1]!, pid: Number(process[2]) }
      : undefined
  }
  return [...rows.values()]
}

/** The 15 characters macOS keeps of a process's name, which both tools may print. */
const short = (name: string) => name.slice(0, 15)

/**
 * A path as fs_usage printed it, under the slash: GitHub's macOS printed the
 * mise Railpack started as `private/tmp/railpack/mise/mise-2026.11.12`
 * (2026-12-11), from the system's root with no slash before it. A name with
 * no folder of the root before it is left as it is: it is under the
 * process's own folder, which fs_usage does not give.
 */
export const rooted = (path: string) =>
  /^(?:private|Users|usr|bin|sbin|etc|var|tmp|dev|opt|Library|System|Applications|Volumes|cores)\//.test(
    path
  )
    ? `/${path}`
    : path

/** Whether fs_usage's call starts a program: `execve`, `posix_spawn` and the like. */
export const startsProgram = (call: string) => /exec|spawn/i.test(call)

/**
 * The names of `first` and, over and over, of each program a process of
 * those names started, by fs_usage's lines.
 */
export function namesFrom(
  lines: readonly FsLine[],
  first: readonly string[]
): Set<string> {
  const names = new Set(first.map(short))
  for (let grew = true; grew;) {
    grew = false
    for (const line of lines)
      if (
        startsProgram(line.call) &&
        names.has(short(line.process)) &&
        rooted(line.path).startsWith("/")
      ) {
        const name = short(basename(line.path))
        if (!names.has(name)) {
          names.add(name)
          grew = true
        }
      }
  }
  return names
}

/** The calls of fs_usage that change a name, and an open with one of `W`, `C`, `T` or `A` in its flags. */
const CHANGES =
  /^(?:creat|mkdir|mkdirat|mknod|mkfifo|rename|renameat|renamex_np|renameatx_np|link|linkat|symlink|symlinkat|unlink|unlinkat|rmdir|chmod|fchmodat|chmod_extended|chown|fchownat|lchown|truncate|utimes|lutimes|setattrlist|setattrlistat|setxattr|removexattr|clonefile|clonefileat|fclonefileat|exchangedata|copyfile)$/
const OPENS =
  /^(?:open|openat|open_nocancel|openat_nocancel|open_dprotected_np|guarded_open_np|open_extended)$/

/** What the processes of `names` did, as `Seen`, with how many lines were theirs. */
export function macSeen(
  lines: readonly FsLine[],
  rows: readonly NetRow[],
  names: ReadonlySet<string>
): { readonly seen: Seen; readonly theirs: number; readonly network: number } {
  const theirs = lines
    .filter((line) => names.has(short(line.process)))
    .map((line) => ({ ...line, path: rooted(line.path) }))
  const programs = theirs
    .filter((line) => startsProgram(line.call) && line.path !== "")
    .map((line) => ({
      path: line.path,
      argv: [],
      result: line.errno === undefined ? "0" : `errno ${line.errno}`,
    }))
  const changes = theirs
    .filter(
      (line) =>
        line.errno === undefined &&
        line.path.startsWith("/") &&
        (CHANGES.test(line.call) ||
          (OPENS.test(line.call) && /[WCTA]/.test(line.flags)))
    )
    .map((line) => ({
      call: line.call,
      path: line.path,
      made: /^mkdir/.test(line.call),
    }))
  const network = theirs.filter((line) =>
    /^(?:connect|connectx|sendto|sendmsg|sendmsg_x|bind)$/.test(line.call)
  ).length
  const contacts = rows
    .filter((row) => names.has(short(row.process)))
    .map((row) => ({
      transport: row.socket,
      address: row.remote,
      result: row.state === "" ? "?" : row.state,
    }))
  return {
    seen: { programs, changes, contacts, questions: [] },
    theirs: theirs.length,
    network,
  }
}
