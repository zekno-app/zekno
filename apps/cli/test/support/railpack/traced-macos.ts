/**
 * `railpack prepare` watched by fs_usage and nettop, for check R16's macOS
 * side (specs/016-build-from-source, T218; plan item 26): the run of
 * `prepare-run.ts`'s `prepareOnHost` (CL10's arguments and environment, on a
 * copy of the app in the run's own folder; given zekno's checked mise, with
 * it placed first, as zekno runs Railpack), with, around it:
 *
 * - `sudo -n /usr/bin/fs_usage -e -w -f filesys -f exec -f network -t 180
 *   <this process>`: every process but fs_usage itself and the one that
 *   reads what it prints, the calls that touch files, start programs or use
 *   the network. It needs root; `-n` never asks for a password, so it runs
 *   only where sudo needs none (GitHub's macOS machine) or where the
 *   maintainer has just given one (`sudo -v` in the same terminal). `-t`
 *   ends it whatever happens. On GitHub on 2026-12-27 (run 52150426778),
 *   with only itself left out, it printed 228 and 408 MB around a run of
 *   under a second, of which the first 64 MiB were kept: each read of its
 *   output by this process is a call it prints. Whether leaving this
 *   process out ends that is what the next run's record shows; its manual
 *   says a process named after `-e` is left out too.
 * - `nettop -L 6 -s 1 -n -x`: every process's sockets, six samples a second
 *   apart, as this user, which saw them on this Mac on 2026-12-01. It ends
 *   by itself after its samples. Until 2026-12-27 it printed without end
 *   (`-L 0`) and was stopped by SIGTERM, and on GitHub it had then printed 0
 *   bytes, twice, with nothing on standard error: what a program has not
 *   yet written to a pipe is lost when a signal ends it, which may be why.
 *
 * Both start before the run; the run starts once fs_usage has printed its
 * first line (at most 5 seconds); 1.5 seconds after it fs_usage is stopped
 * by SIGINT to sudo, which passes it on, then, if it has not ended within
 * 10 seconds, by `sudo -n pkill -INT -P <sudo> -x fs_usage`; nettop is
 * waited for, 10 seconds at most, then stopped by SIGTERM and SIGKILL. A
 * run that lasts longer than nettop's samples is said so (`nettopOver`).
 * Their output is kept to 64 MiB each. Nothing is installed.
 */
import {
  type AppFile,
  type PlacedMise,
  PREPARE_SECONDS,
  type Prepared,
  prepareOnHost,
} from "./prepare-run"
import { clipped } from "./traced-words"

export const SUDO = "/usr/bin/sudo"
export const FS_USAGE = "/usr/bin/fs_usage"
export const NETTOP = "/usr/bin/nettop"
export const PKILL = "/usr/bin/pkill"
/** fs_usage's own limit: the run's, and a minute. */
export const WATCH_SECONDS = PREPARE_SECONDS + 60
export const WATCH_LIMIT = 64 * 1024 * 1024
/** How many samples nettop prints, a second apart, before it ends by itself. */
export const NETTOP_SAMPLES = 6

/** How long nettop may still take after the run before it is stopped. */
const NETTOP_WAIT_MS = (NETTOP_SAMPLES + 4) * 1000

/** `reader` is the process that reads what fs_usage prints, left out of what it samples. */
export const fsUsageArgs = (reader: number): string[] => [
  SUDO,
  "-n",
  FS_USAGE,
  "-e",
  "-w",
  "-f",
  "filesys",
  "-f",
  "exec",
  "-f",
  "network",
  "-t",
  String(WATCH_SECONDS),
  String(reader),
]

export const nettopArgs = (): string[] => [
  NETTOP,
  "-L",
  String(NETTOP_SAMPLES),
  "-s",
  "1",
  "-n",
  "-x",
]

/** A program that watches, started by `WatchDeps.start`. */
export type Watch = {
  readonly pid: number
  /** Its standard output so far, at most WATCH_LIMIT bytes of it. */
  output(): string
  /** How many bytes it printed in all. */
  printed(): number
  errors(): string
  /** Its status once it ended and its output was read; -1 when a signal ended it. */
  readonly ended: Promise<number>
  /** Sends a signal; false when it could not be sent. */
  signal(name: "SIGINT" | "SIGTERM" | "SIGKILL"): boolean
}

export type WatchDeps = {
  /** This process, which reads what the watchers print. */
  readonly pid: number
  start(args: readonly string[]): Watch
  prepare(
    program: Uint8Array,
    app: readonly AppFile[],
    tmp: string,
    mise?: PlacedMise
  ): Promise<Prepared>
  sleep(ms: number): Promise<void>
  now(): number
}

export type Watched = {
  readonly text: string
  readonly printed: number
  /** Undefined when it had not ended when the check went on. */
  readonly status: number | undefined
  readonly errors: string
}

export type WatchedRun = {
  readonly prepared: Prepared
  readonly fsUsage: Watched
  readonly nettop: Watched
  /** Whether nettop's samples were over before the run ended: sockets after them were not listed. */
  readonly nettopOver: boolean
}

const firstLine = (text: string) => text.trim().split("\n")[0]?.trim() ?? ""

/**
 * How a watcher ended, for the record. One that printed nothing says what
 * it wrote on standard error: on GitHub's macOS nettop printed 0 bytes on
 * 2026-12-11, and the record did not say why.
 */
export function watchedWords(name: string, run: Watched): string {
  const kept =
    run.printed > WATCH_LIMIT ? `, the first ${WATCH_LIMIT} kept,` : ""
  const end =
    run.status === undefined ? "had not ended" : `ended with ${run.status}`
  const words = `${name} printed ${run.printed} bytes${kept} and ${end}`
  if (run.printed > 0) return words
  const said = firstLine(run.errors)
  return said === ""
    ? `${words}; it wrote nothing on standard error either`
    : `${words}; on standard error it said: ${clipped(said, 200)}`
}

/** Its status, or undefined when it did not end within `ms`. */
async function endedWithin(
  watch: Watch,
  ms: number,
  deps: WatchDeps
): Promise<number | undefined> {
  return Promise.race([watch.ended, deps.sleep(ms).then(() => undefined)])
}

const watched = (watch: Watch, status: number | undefined): Watched => ({
  text: watch.output(),
  printed: watch.printed(),
  status,
  errors: watch.errors(),
})

/** Runs `program` (a `railpack` for this Mac) as CL10 does on a copy of `app`, its run's folder under `tmp`, watched; with `mise`, as zekno runs it, its checked mise placed first. */
export async function prepareWatched(
  program: Uint8Array,
  app: readonly AppFile[],
  tmp: string,
  deps: WatchDeps = hostWatchDeps(),
  mise?: PlacedMise
): Promise<WatchedRun> {
  const nettop = deps.start(nettopArgs())
  const fsUsage = deps.start(fsUsageArgs(deps.pid))
  let fsEnded: number | undefined
  void fsUsage.ended.then((status) => (fsEnded = status))
  let netEnded = false
  void nettop.ended.then(() => (netEnded = true))
  let nettopOver = false
  let prepared: Prepared | undefined
  let failure: { error: unknown } | undefined
  try {
    // ktrace takes a moment to start: the run waits for fs_usage's first line.
    const until = deps.now() + 5000
    while (fsUsage.printed() === 0 && fsEnded === undefined) {
      if (deps.now() >= until) break
      await deps.sleep(100)
    }
    if (fsEnded !== undefined)
      throw new Error(
        `fs_usage under sudo -n ended before the run (exit ${fsEnded}): ${firstLine(fsUsage.errors()) || "it printed nothing"}`
      )
    prepared = await deps.prepare(program, app, tmp, mise)
    nettopOver = netEnded
    // One more sample of nettop, and fs_usage's last lines.
    await deps.sleep(1500)
  } catch (error) {
    failure = { error }
  }
  fsUsage.signal("SIGINT")
  // Nothing of nettop is read after a failure; else it ends by itself, its output whole.
  if (failure !== undefined) nettop.signal("SIGTERM")
  let fsStatus = await endedWithin(fsUsage, 10_000, deps)
  if (fsStatus === undefined) {
    const pkill = deps.start([
      SUDO,
      "-n",
      PKILL,
      "-INT",
      "-P",
      String(fsUsage.pid),
      "-x",
      "fs_usage",
    ])
    await endedWithin(pkill, 10_000, deps)
    fsStatus = await endedWithin(fsUsage, 10_000, deps)
  }
  let netStatus = await endedWithin(nettop, NETTOP_WAIT_MS, deps)
  for (const signal of ["SIGTERM", "SIGKILL"] as const) {
    if (netStatus !== undefined) break
    nettop.signal(signal)
    netStatus = await endedWithin(nettop, 5000, deps)
  }
  if (failure !== undefined) throw failure.error
  return {
    prepared: prepared!,
    fsUsage: watched(fsUsage, fsStatus),
    nettop: watched(nettop, netStatus),
    nettopOver,
  }
}

/** Reads a stream to its end, keeping at most `limit` bytes. */
function collect(stream: ReadableStream<Uint8Array>, limit: number) {
  const chunks: Uint8Array[] = []
  let kept = 0
  let total = 0
  const done = (async () => {
    for await (const chunk of stream) {
      total += chunk.length
      if (kept < limit) {
        const part = chunk.subarray(0, limit - kept)
        chunks.push(part)
        kept += part.length
      }
    }
  })()
  return {
    text: () => Buffer.concat(chunks).toString("utf8"),
    total: () => total,
    done,
  }
}

/** This Mac: each watcher with nothing of this machine's environment but a plain PATH and LANG. */
export function hostWatchDeps(): WatchDeps {
  return {
    pid: process.pid,
    start(args) {
      const child = Bun.spawn([...args], {
        env: { PATH: "/usr/bin:/bin:/usr/sbin:/sbin", LANG: "C" },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
      })
      const out = collect(child.stdout, WATCH_LIMIT)
      const err = collect(child.stderr, 64 * 1024)
      return {
        pid: child.pid,
        output: out.text,
        printed: out.total,
        errors: err.text,
        ended: Promise.all([child.exited, out.done, err.done]).then(
          ([status]) => (child.signalCode === null ? status : -1)
        ),
        signal(name) {
          try {
            child.kill(name)
            return true
          } catch {
            return false
          }
        },
      }
    },
    prepare: (program, app, tmp, mise) =>
      prepareOnHost(program, app, { tmp, mise }),
    sleep: (ms) => Bun.sleep(ms),
    now: () => performance.now(),
  }
}
