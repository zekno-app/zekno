/**
 * Running `railpack prepare` (specs/016-build-from-source, contracts/cli.md
 * CL10, "mise's folder, around each run" and "The run"; FR-055, FR-056;
 * plan items 20 and 26; tasks T237; research/step2-decisions.md, picks 1
 * and 3), in this order, each stop before anything is signed:
 *
 * 1. a copy of exactly the packed files in this run's own folder,
 *    `<run>/railpack/code` (copy.ts), and a home of its own for this run,
 *    `<run>/railpack/home`, both deleted after it, whatever happens;
 * 2. the lock (lock.ts), with I34 while another zekno holds it;
 * 3. mise's folder held, cleared and given the checked mise (mise-folder.ts);
 * 4. the kept Railpack run as CL10 writes it, its plain variables as `--env
 *    NAME=value` in their sorted order (R7: the plan names a variable only
 *    when `prepare` is given it, and never its value), with an environment
 *    set whole and nothing of the person's, no proxy names, no standard
 *    input, the run's home as its working folder, output kept to 64 KiB, at
 *    most 120 seconds (I35), while the placed mise is watched every 250 ms;
 * 5. the placed mise hashed again (I33), mise's folder cleared again and the
 *    lock released, whatever the result, Ctrl-C included.
 *
 * Then the plan Railpack wrote, at most 1 MiB and one byte read, for
 * plan.ts to judge; a run that made none is I24 with Railpack's reason,
 * cleaned. How a run with no network (I22) is told from one with no plan is
 * not known yet: no check recorded such a run, so every run that made no
 * plan is I24.
 */
import {
  closeSync,
  constants,
  fstatSync,
  mkdirSync,
  openSync,
  readSync,
  rmSync,
} from "node:fs"
import { join } from "node:path"

import { isNeverGivenArg } from "@workspace/core"

import { CliError } from "../cli/errors"
import type { SentEntry } from "../pack/entries"
import { sanitize } from "../server/sanitize"
import { copyPacked } from "./copy"
import type { ReadyTools } from "./kept"
import { RailpackStop } from "./lines"
import { takeRailpackLock } from "./lock"
import {
  clearMiseFolder,
  holdFolders,
  miseFolders,
  placedAfter,
  placeMise,
  type PlacedState,
  watchPlaced,
} from "./mise-folder"
import { miseProgramName } from "./release"
import { PLAN_READ_LIMIT } from "./plan"

/** How long `railpack prepare` may run. */
export const RAILPACK_RUN_MS = 120_000
/** How much of its output is kept: the last half of it from each stream. */
export const OUTPUT_LIMIT = 64 * 1024
/** How long a stopped Railpack has between SIGTERM and SIGKILL. */
export const KILL_AFTER_MS = 2000

/** A plain variable the build is given, with its real value (CO1's `args`). */
export type PlainVariable = { readonly name: string; readonly value: string }

/** A variable's name as settings hold it: never an option of Railpack's. */
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

/** What one run is given. */
export type RunInput = {
  /** Railpack's kept path and mise's checked bytes (kept.ts). */
  readonly tools: ReadyTools
  /** The profile folder: the lock is there. */
  readonly home: string
  /** This run's own folder, `<profile>/tmp/<random>` (profile/run-folder.ts). */
  readonly run: string
  /** Pass 1's entries: what is packed, and so all Railpack sees. */
  readonly entries: readonly SentEntry[]
  /** The build's plain variables, never-given names already taken off (CO6, I37). */
  readonly variables: readonly PlainVariable[]
  /**
   * The settings' start command, given as `--start-cmd` when set. Left out,
   * Railpack plans its own; `railpack prepare --help` of 0.44.0 lists the
   * flag, as the record of M3's run of it shows.
   */
  readonly start?: string | null
  /** The service whose build is planned, null at a first deploy (I24's and I35's forms). */
  readonly service: string | null
  /** I34: called once when this zekno starts to wait for another. */
  readonly waiting?: () => void
  /** `/tmp/railpack`, or a test's folder. */
  readonly folder?: string
  /** For tests: the time limit, the watch, the lock's look, and the user who owns the folders. */
  readonly limitMs?: number
  readonly watchMs?: number
  readonly lookMs?: number
  readonly uid?: number
}

/** What Railpack wrote: the plan as written (at most 1 MiB and one byte), and its info file when it wrote one. */
export type Prepared = {
  readonly plan: Uint8Array
  readonly info: Uint8Array | undefined
}

/** The arguments after the program, as CL10 writes them. */
export function prepareArgs(
  paths: {
    readonly plan: string
    readonly info: string
    readonly code: string
  },
  variables: readonly PlainVariable[],
  start?: string | null
): string[] {
  for (const { name } of variables)
    if (!NAME.test(name) || isNeverGivenArg(name, "railpack"))
      throw new Error(`${name} is never given to railpack prepare.`)
  const sorted = [...variables].sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  )
  return [
    "prepare",
    "--plan-out",
    paths.plan,
    "--info-out",
    paths.info,
    ...(start === undefined || start === null ? [] : ["--start-cmd", start]),
    ...sorted.flatMap(({ name, value }) => ["--env", `${name}=${value}`]),
    paths.code,
  ]
}

/** CL10's environment, set whole: a home of the run's own, and nothing of the person's. */
export function prepareEnv(home: string): Record<string, string> {
  return {
    HOME: home,
    XDG_CONFIG_HOME: join(home, ".config"),
    XDG_CACHE_HOME: join(home, ".cache"),
    XDG_DATA_HOME: join(home, ".local/share"),
    XDG_STATE_HOME: join(home, ".local/state"),
    TMPDIR: join(home, "tmp"),
    PATH: "/usr/bin:/bin",
    LANG: "C",
  }
}

/** How long the output may still come once Railpack ended: a program it started may hold its streams open. */
const OUTPUT_GRACE_MS = 1000

/**
 * Reads a stream to its end, keeping its last `limit` bytes: a reason comes
 * last, after whatever came before it. `cancel` stops reading it.
 */
function kept(
  stream: ReadableStream<Uint8Array>,
  limit: number
): { text: Promise<string>; cancel(): void } {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let held = 0
  const text = (async () => {
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        held += value.length
        while (held - chunks[0]!.length >= limit) held -= chunks.shift()!.length
      }
    } catch {
      // Cancelled: what was read is kept.
    }
    const all = Buffer.concat(chunks)
    return new TextDecoder().decode(
      all.subarray(Math.max(0, all.length - limit))
    )
  })()
  return { text, cancel: () => void reader.cancel().catch(() => {}) }
}

/** Railpack's reason for making no plan: its last line with words, cleaned, without a last full stop. */
export function reasonOf(stderr: string, stdout: string): string {
  const last = (text: string) =>
    text
      .split(/\r?\n/)
      .map((line) => sanitize(line).replace(/\s+/g, " ").trim())
      .filter((line) => line !== "")
      .at(-1)
  const reason = last(stderr) ?? last(stdout) ?? ""
  return reason.replace(/\.+$/, "").slice(0, 200).trim()
}

/** What became of the run itself. */
type Ended =
  | { readonly how: "exited"; readonly code: number; readonly reason: string }
  | { readonly how: "cut" }
  | { readonly how: "mise"; readonly state: Exclude<PlacedState, "same"> }

/** The regular file Railpack wrote at `path`, never through a link: at most `limit` and one byte of it; undefined when there is none. */
function readUpTo(path: string, limit: number): Uint8Array | undefined {
  let fd: number
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW)
  } catch {
    return undefined
  }
  try {
    if (!fstatSync(fd).isFile()) return undefined
    const bytes = new Uint8Array(limit + 1)
    let at = 0
    for (;;) {
      const read = readSync(fd, bytes, at, bytes.length - at, null)
      if (read === 0) break
      at += read
      if (at === bytes.length) break
    }
    return bytes.subarray(0, at)
  } catch {
    return undefined
  } finally {
    closeSync(fd)
  }
}

/**
 * Runs Railpack on a copy of the packed files, around it mise's folder as
 * pick 1 says, and gives the plan it wrote. Stops with I24, I32, I33 or I35;
 * anything that cannot be written is today's sentence for it.
 */
export async function runRailpack(input: RunInput): Promise<Prepared> {
  const folders = miseFolders(input.folder)
  const own = join(input.run, "railpack")
  const paths = {
    code: join(own, "code"),
    home: join(own, "home"),
    plan: join(own, "plan.json"),
    info: join(own, "info.json"),
  }
  const args = prepareArgs(paths, input.variables, input.start)
  const env = prepareEnv(paths.home)
  try {
    try {
      // Not recursive: this run's folder exists, and a name already here is refused rather than used.
      mkdirSync(own, { mode: 0o700 })
      mkdirSync(paths.home, { mode: 0o700 })
      mkdirSync(env.TMPDIR!, { mode: 0o700 })
    } catch {
      throw new CliError(`Could not write ${sanitize(own)}.`)
    }
    copyPacked(input.entries, paths.code)
    const ended = await underLock(input, folders, async (placed, started) => {
      let child: Bun.Subprocess<"ignore", "pipe", "pipe">
      try {
        child = Bun.spawn([input.tools.railpack, ...args], {
          cwd: paths.home,
          env,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
        })
      } catch {
        // The kept program could not be started: no plan, and no reason of Railpack's to say.
        return { how: "exited", code: -1, reason: "" }
      }
      started(child)
      return await watched(child, placed, input)
    })
    if (ended.how === "mise")
      throw new RailpackStop({ id: "I33", gone: ended.state === "gone" })
    if (ended.how === "cut")
      throw new RailpackStop({
        id: "I35",
        service: input.service,
        seconds: Math.round((input.limitMs ?? RAILPACK_RUN_MS) / 1000),
      })
    const plan =
      ended.code === 0 ? readUpTo(paths.plan, PLAN_READ_LIMIT) : undefined
    if (plan === undefined)
      throw new RailpackStop({
        id: "I24",
        service: input.service,
        reason: ended.reason,
      })
    return { plan, info: readUpTo(paths.info, PLAN_READ_LIMIT) }
  } finally {
    rmSync(own, { recursive: true, force: true })
  }
}

/** A running Railpack, stopped at its time limit or once the placed mise changes: SIGTERM, then SIGKILL. */
async function watched(
  child: Bun.Subprocess<"ignore", "pipe", "pipe">,
  placed: Parameters<typeof watchPlaced>[0],
  input: RunInput
): Promise<Ended> {
  let stopped: Ended | undefined
  let killer: ReturnType<typeof setTimeout> | undefined
  const stop = (why: Ended) => {
    if (stopped !== undefined) return
    stopped = why
    child.kill("SIGTERM")
    killer = setTimeout(() => child.kill("SIGKILL"), KILL_AFTER_MS)
  }
  const unwatch = watchPlaced(
    placed,
    (state) => stop({ how: "mise", state }),
    input.watchMs
  )
  const limit = setTimeout(
    () => stop({ how: "cut" }),
    input.limitMs ?? RAILPACK_RUN_MS
  )
  // Half of the 64 KiB kept for each stream.
  const out = kept(child.stdout, OUTPUT_LIMIT / 2)
  const err = kept(child.stderr, OUTPUT_LIMIT / 2)
  try {
    const code = await child.exited
    const grace = setTimeout(() => {
      out.cancel()
      err.cancel()
    }, OUTPUT_GRACE_MS)
    const [stdout, stderr] = await Promise.all([out.text, err.text])
    clearTimeout(grace)
    return stopped ?? { how: "exited", code, reason: reasonOf(stderr, stdout) }
  } finally {
    unwatch()
    clearTimeout(limit)
    clearTimeout(killer)
  }
}

/** The signals that end a run from outside: Ctrl-C, and a polite kill. */
const SIGNALS = ["SIGINT", "SIGTERM"] as const

/**
 * Steps 2 to 7 of CL10 around `work`: the lock taken, the folders held,
 * mise's folder cleared and mise placed; after `work`, whatever happened,
 * the placed mise hashed again, the folder cleared again and the lock
 * released, once. On Ctrl-C or SIGTERM a Railpack still running is killed,
 * the folder cleared and the lock released before the signal ends the
 * process, as profile/run-folder.ts does with its folder.
 */
async function underLock(
  input: RunInput,
  folders: ReturnType<typeof miseFolders>,
  work: (
    placed: ReturnType<typeof placeMise>,
    started: (child: Bun.Subprocess) => void
  ) => Promise<Ended>
): Promise<Ended> {
  const keep = miseProgramName(input.tools.mise.version)
  const release = await takeRailpackLock(input.home, {
    ...(input.waiting === undefined ? {} : { waiting: input.waiting }),
    ...(input.lookMs === undefined ? {} : { lookMs: input.lookMs }),
  })
  let held = false
  let running: Bun.Subprocess | undefined
  let over = false
  const end = () => {
    if (over) return
    over = true
    process.off("exit", end)
    for (const signal of SIGNALS) process.off(signal, onSignal)
    if (running !== undefined && running.exitCode === null)
      running.kill("SIGKILL")
    // Only folders held as the user's own are touched.
    if (held) clearMiseFolder(folders.mise, keep)
    release()
  }
  function onSignal(signal: NodeJS.Signals) {
    end()
    if (process.listenerCount(signal) === 0) process.kill(process.pid, signal)
  }
  process.on("exit", end)
  for (const signal of SIGNALS) process.on(signal, onSignal)
  try {
    holdFolders(folders, input.uid)
    held = true
    if (!clearMiseFolder(folders.mise, keep))
      throw new CliError(`Could not write ${sanitize(folders.mise)}.`)
    const placed = placeMise(folders.mise, input.tools.mise, input.uid)
    const ended = await work(placed, (child) => {
      running = child
    })
    if (ended.how === "mise") return ended
    const after = placedAfter(placed, input.tools.mise)
    return after === "same" ? ended : { how: "mise", state: after }
  } finally {
    end()
  }
}
