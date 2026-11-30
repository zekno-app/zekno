/**
 * Reads the trace of check R16's Linux side (specs/016-build-from-source,
 * T218; plan item 26): `strace -f -o <file>` with the options of
 * `traced-linux.ts`, around `railpack prepare` in the stand-in. It gives
 * every program started (each `execve`), every file changed (a call of
 * `trace=file` that writes, makes, moves, links, removes or changes the
 * mode, owner or times of a name), every address reached (`connect`,
 * `sendto`, `sendmsg`, `sendmmsg`, `bind`) and every DNS question sent.
 *
 * The lines are read as strace's manual describes them with `-f` and `-o`,
 * from memory, not yet from a run (T218's first run is the check of it):
 * each starts with the process id; a call another process interrupted ends
 * ` <unfinished ...>` and its end comes as `<... name resumed>`; `+++` and
 * `---` lines are exits and signals. A line it cannot read is counted, never
 * guessed. A relative path is read against its descriptor's `-yy`
 * decoration, else the process's working folder as the trace tells it
 * (`chdir`, `fchdir`, inherited at `clone`, `fork` and `vfork`), else it is
 * kept as `?/<path>`.
 */
import { posix } from "node:path"

import {
  addressesIn,
  closingParen,
  DECORATION,
  decorated,
  dnsQuestion,
  quotedBytes,
  splitArgs,
  stringArg,
  stringList,
  transportOf,
} from "./strace-text"

export type Program = {
  readonly pid: number
  readonly path: string
  readonly argv: readonly string[]
  /** `0`, an error's name (`ENOENT`), or `?` when the trace holds no result. */
  readonly result: string
}

export type Change = {
  readonly pid: number
  readonly call: string
  readonly path: string
  /** A folder the call made. */
  readonly made: boolean
}

export type Contact = {
  readonly pid: number
  readonly call: string
  /** `TCP`, `UDP`, `UDPv6`, `UNIX`, or `socket` when strace did not say; `, bound` after it for `bind`. */
  readonly transport: string
  readonly address: string
  readonly result: string
}

export type Question = {
  readonly pid: number
  readonly name: string
  readonly type: string
}

export type Trace = {
  readonly lines: number
  /** Lines it could not read. */
  readonly unread: number
  readonly programs: readonly Program[]
  readonly changes: readonly Change[]
  readonly contacts: readonly Contact[]
  readonly questions: readonly Question[]
}

type Call = {
  readonly pid: number
  readonly name: string
  readonly args: readonly string[]
  /** Everything between the call's parentheses, or after `(` when it never ended. */
  readonly text: string
  /** The value, `?` when there is none. */
  readonly value: string
  readonly errno?: string
  /** What `-yy` says of the result, a descriptor's path or socket. */
  readonly returned?: string
}

const LINE = /^(\d+)\s+(.*)$/
const UNFINISHED = " <unfinished ...>"
const RESUMED = /^<\.\.\. ([a-z0-9_]+) resumed>(.*)$/
const HEAD = /^([a-z_][a-z0-9_]*)\(/
const RESULT = new RegExp(
  `^\\s*=\\s*(\\?|-?\\d+|0x[0-9a-f]+)(?:<(${DECORATION})>)?(?:\\s+([A-Z][A-Z0-9_]*)\\b)?`
)

/** One call from its text, ended or not. */
function callOf(pid: number, body: string, ended: boolean): Call | undefined {
  const head = HEAD.exec(body)
  if (!head) return undefined
  const from = head[0].length
  const end = closingParen(body, from)
  if (end < 0) {
    if (ended) return undefined
    const text = body.slice(from)
    return { pid, name: head[1]!, args: splitArgs(text), text, value: "?" }
  }
  const text = body.slice(from, end)
  const result = RESULT.exec(body.slice(end + 1))
  if (!result) return undefined
  const returned =
    result[2] === undefined
      ? undefined
      : decorated(`${result[1]}<${result[2]}>`)?.inside
  return {
    pid,
    name: head[1]!,
    args: splitArgs(text),
    text,
    value: result[1]!,
    ...(result[3] === undefined ? {} : { errno: result[3] }),
    ...(returned === undefined ? {} : { returned }),
  }
}

/** The calls of a trace in the order they ended, `unfinished` and `resumed` halves joined. */
export function callsOf(text: string): {
  calls: Call[]
  lines: number
  unread: number
} {
  const calls: Call[] = []
  const pending = new Map<number, string>()
  let lines = 0
  let unread = 0
  const add = (pid: number, body: string, ended: boolean) => {
    const call = callOf(pid, body, ended)
    if (call) calls.push(call)
    else unread++
  }
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue
    lines++
    const found = LINE.exec(line)
    if (!found) {
      unread++
      continue
    }
    const pid = Number(found[1])
    let body = found[2]!
    if (body.startsWith("+++ ") || body.startsWith("--- ")) continue
    const resumed = RESUMED.exec(body)
    if (resumed) {
      const before = pending.get(pid)
      if (before === undefined || !before.startsWith(`${resumed[1]}(`)) {
        // Its first half was another process's, or was left out of the trace read.
        unread++
        continue
      }
      pending.delete(pid)
      body = before + resumed[2]
    } else {
      const left = pending.get(pid)
      if (left !== undefined) {
        pending.delete(pid)
        add(pid, left, false)
      }
      if (body.endsWith(UNFINISHED)) {
        pending.set(pid, body.slice(0, -UNFINISHED.length))
        continue
      }
    }
    add(pid, body, true)
  }
  for (const [pid, body] of pending) add(pid, body, false)
  return { calls, lines, unread }
}

/**
 * The calls that change a name, and where each name is: `[folder, path]`,
 * the positions of the descriptor the path is read against (-1 for the
 * working folder) and of the path.
 */
const CHANGES: Readonly<
  Record<string, readonly (readonly [number, number])[]>
> = {
  open: [[-1, 0]],
  creat: [[-1, 0]],
  openat: [[0, 1]],
  openat2: [[0, 1]],
  mkdir: [[-1, 0]],
  mkdirat: [[0, 1]],
  mknod: [[-1, 0]],
  mknodat: [[0, 1]],
  rename: [
    [-1, 0],
    [-1, 1],
  ],
  renameat: [
    [0, 1],
    [2, 3],
  ],
  renameat2: [
    [0, 1],
    [2, 3],
  ],
  link: [[-1, 1]],
  linkat: [[2, 3]],
  symlink: [[-1, 1]],
  symlinkat: [[1, 2]],
  unlink: [[-1, 0]],
  unlinkat: [[0, 1]],
  rmdir: [[-1, 0]],
  chmod: [[-1, 0]],
  fchmodat: [[0, 1]],
  fchmodat2: [[0, 1]],
  chown: [[-1, 0]],
  lchown: [[-1, 0]],
  fchownat: [[0, 1]],
  truncate: [[-1, 0]],
  utime: [[-1, 0]],
  utimes: [[-1, 0]],
  futimesat: [[0, 1]],
  utimensat: [[0, 1]],
  setxattr: [[-1, 0]],
  lsetxattr: [[-1, 0]],
  removexattr: [[-1, 0]],
  lremovexattr: [[-1, 0]],
}

/** Where an `open` call's flags are; it changes a file only with one of WRITING. */
const OPEN_FLAGS: Readonly<Record<string, number>> = {
  open: 1,
  openat: 2,
  openat2: 2,
}
const WRITING = /\bO_(?:WRONLY|RDWR|CREAT|TRUNC|APPEND)\b/
const MADE = new Set(["mkdir", "mkdirat"])
const STARTS = new Set(["clone", "clone3", "fork", "vfork"])
const CONTACTS = new Set(["connect", "sendto", "sendmsg", "sendmmsg", "bind"])
const SENDS = new Set(["write", "writev", "sendto", "sendmsg", "sendmmsg"])

const resultOf = (call: Call) =>
  call.value === "?" ? "?" : Number(call.value) < 0 ? (call.errno ?? "?") : "0"

function resolved(base: string | undefined, path: string): string {
  if (path.startsWith("/")) return posix.normalize(path)
  if (base === undefined) return `?/${path}`
  return posix.normalize(`${base}/${path}`)
}

/** The process each started process came from, by the results of `clone`, `fork` and `vfork`. */
function parents(calls: readonly Call[]): Map<number, number> {
  const found = new Map<number, number>()
  for (const call of calls)
    if (STARTS.has(call.name) && Number(call.value) > 0)
      found.set(Number(call.value), call.pid)
  return found
}

/** Reads a trace whose first process started in `home`. */
export function readTrace(text: string, home: string): Trace {
  const { calls, lines, unread } = callsOf(text)
  const parentOf = parents(calls)
  const cwd = new Map<number, string | undefined>()
  const folderOf = (pid: number): string | undefined => {
    if (!cwd.has(pid)) {
      const parent = parentOf.get(pid)
      cwd.set(
        pid,
        parent === undefined
          ? cwd.size === 0
            ? home
            : undefined
          : folderOf(parent)
      )
    }
    return cwd.get(pid)
  }
  const programs: Program[] = []
  const changes: Change[] = []
  const contacts: Contact[] = []
  const questions: Question[] = []
  for (const call of calls) {
    const here = folderOf(call.pid)
    const result = resultOf(call)
    if (call.name === "execve" || call.name === "execveat") {
      const at = call.name === "execve" ? 0 : 1
      const path = stringArg(call.args[at])?.text
      if (path !== undefined)
        programs.push({
          pid: call.pid,
          path: resolved(at === 0 ? here : folderIn(call.args[0], here), path),
          argv: stringList(call.args[at + 1]) ?? [],
          result,
        })
    } else if (call.name === "chdir" && result === "0") {
      const path = stringArg(call.args[0])?.text
      if (path !== undefined) cwd.set(call.pid, resolved(here, path))
    } else if (call.name === "fchdir" && result === "0") {
      cwd.set(call.pid, decorated(call.args[0])?.inside)
    }
    if (result === "0") changes.push(...changesOf(call, here))
    if (CONTACTS.has(call.name))
      for (const address of addressesIn(call.text))
        contacts.push({
          pid: call.pid,
          call: call.name,
          // A bound address is the process's own end, not one it reached.
          transport:
            call.name === "bind"
              ? `${transportOf(call.args[0])}, bound`
              : transportOf(call.args[0]),
          address: address.address,
          result:
            call.errno === "EINPROGRESS" ? "0" : result === "?" ? "?" : result,
        })
    if (SENDS.has(call.name) && toDns(call))
      for (const bytes of quotedBytes(call.text)) {
        const question = dnsQuestion(bytes)
        if (question) questions.push({ pid: call.pid, ...question })
      }
  }
  return { lines, unread, programs, changes, contacts, questions }
}

/** The folder a descriptor argument names, or the working folder for `AT_FDCWD` as strace printed it. */
function folderIn(
  token: string | undefined,
  here: string | undefined
): string | undefined {
  const found = decorated(token)
  if (found?.inside?.startsWith("/")) return found.inside
  return found?.base === "AT_FDCWD" ? here : undefined
}

/** The names a successful call changed. */
function changesOf(call: Call, here: string | undefined): Change[] {
  const places = CHANGES[call.name]
  if (places === undefined) return []
  const flagsAt = OPEN_FLAGS[call.name]
  if (flagsAt !== undefined && !WRITING.test(call.args[flagsAt] ?? ""))
    return []
  const opens = flagsAt !== undefined || call.name === "creat"
  const found: Change[] = []
  for (const [folderAt, pathAt] of places) {
    const folder = folderAt < 0 ? here : folderIn(call.args[folderAt], here)
    const path = stringArg(call.args[pathAt])?.text
    let full: string | undefined
    // An open's result is the file, its full path decorated by -yy.
    if (opens && call.returned?.startsWith("/"))
      full = posix.normalize(call.returned)
    else if (path !== undefined) full = resolved(folder, path)
    else if (call.args[pathAt] === "NULL") full = folder
    if (full !== undefined)
      found.push({
        pid: call.pid,
        call: call.name,
        path: full,
        made: MADE.has(call.name),
      })
  }
  return found
}

/** Whether a send goes to port 53, by its descriptor's decoration or its address. */
function toDns(call: Call): boolean {
  const inside = decorated(call.args[0])?.inside ?? ""
  if (/^UDP(?:v6)?:\[.*:53\]$/.test(inside)) return true
  return addressesIn(call.text).some((address) => address.port === 53)
}
