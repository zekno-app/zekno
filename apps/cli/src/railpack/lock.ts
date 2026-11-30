/**
 * The lock on Railpack's folder (specs/016-build-from-source, contracts/cli.md
 * CL10, "mise's folder, around each run", step 1; data-model.md, "The
 * lock"; research/step2-decisions.md, pick 1): one zekno at a time uses
 * `/tmp/railpack/mise`, which every run of Railpack on the machine shares.
 *
 * `<profile>/railpack.lock` (the profile folder is `ZEKNO_HOME` when set)
 * holds `<pid>:<random token>`. It is taken as the runner takes its deploy
 * lock (apps/runner/src/home/locks.ts): the mark is written complete under a
 * temporary name and linked into place, so it is taken only when none is
 * there and is never seen half written; it is removed only by its holder,
 * once it finds its own mark still in it. A lock is taken over when the
 * process it names is gone, or when the file is more than 10 minutes old, so
 * a process number used again by another program cannot hold it for ever (a
 * holder's own span is bounded by the run's 120 seconds); it is moved aside
 * first, so two zeknos cannot both take it over. A second zekno waits,
 * looking every 250 milliseconds, with no bound of its own (I34).
 *
 * The same lock is taken a second time in `/tmp/railpack` itself, once that
 * folder is held as the user's own (run.ts, `MACHINE_LOCK`): the profile
 * folder's lock keeps out only zeknos of the same `ZEKNO_HOME`, and mise's
 * folder is the machine's (security review S3-2).
 */
import { randomBytes } from "node:crypto"
import {
  linkSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { CliError } from "../cli/errors"
import { sanitize } from "../server/sanitize"

/** The lock's file in the profile folder. */
export const RAILPACK_LOCK = "railpack.lock"
/** How often a waiting zekno looks again. */
export const LOCK_LOOK_MS = 250
/** A lock file older than this is taken over, whoever it names. */
export const LOCK_STALE_MS = 10 * 60 * 1000

const token = () => randomBytes(16).toString("hex")

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    // Another user's process is alive too: it only may not be signalled.
    return (error as NodeJS.ErrnoException).code === "EPERM"
  }
}

/** Whether the mark `holding`, read from a file last changed at `changedMs`, is a lock no one holds any more. */
function isStale(holding: string, changedMs: number, staleMs: number): boolean {
  if (Date.now() - changedMs > staleMs) return true
  const pid = Number(holding.split(":")[0])
  return Number.isSafeInteger(pid) && pid > 0 && !isAlive(pid)
}

/**
 * Takes the lock once, or gives undefined when another holds it. Its result
 * releases it, and may be called any number of times. `file` is the lock's
 * name in `home`: the profile's, or the machine's (run.ts, `MACHINE_LOCK`).
 */
export function tryRailpackLock(
  home: string,
  staleMs: number = LOCK_STALE_MS,
  file: string = RAILPACK_LOCK
): (() => void) | undefined {
  const path = join(home, file)
  const mark = `${process.pid}:${token()}`
  const tryCreate = (): boolean => {
    const temporary = `${path}.${token()}.new`
    try {
      writeFileSync(temporary, mark, { flag: "wx", mode: 0o600 })
    } catch {
      throw new CliError(`Could not write ${sanitize(path)}.`)
    }
    try {
      linkSync(temporary, path)
      return true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST")
        throw new CliError(`Could not write ${sanitize(path)}.`)
      return false
    } finally {
      try {
        unlinkSync(temporary)
      } catch {
        // Gone already.
      }
    }
  }
  let released = false
  const release = () => {
    if (released) return
    released = true
    try {
      if (readFileSync(path, "utf8") === mark) unlinkSync(path)
    } catch {
      // Already gone: nothing to release.
    }
  }

  try {
    mkdirSync(home, { recursive: true, mode: 0o700 })
  } catch {
    throw new CliError(`Could not write ${sanitize(home)}.`)
  }
  if (tryCreate()) return release

  let holding: string
  let changedMs: number
  try {
    changedMs = lstatSync(path).mtimeMs
    holding = readFileSync(path, "utf8")
  } catch {
    // Released in between.
    return tryCreate() ? release : undefined
  }
  if (!isStale(holding, changedMs, staleMs)) return undefined

  // Moved aside first: only one zekno can win this rename.
  const aside = `${path}.${token()}.stale`
  try {
    renameSync(path, aside)
  } catch {
    return undefined
  }
  let moved: string | undefined
  try {
    moved = readFileSync(aside, "utf8")
  } catch {
    moved = undefined
  }
  if (moved !== holding) {
    // A fresh lock was moved, not the stale one: it goes back, and this zekno steps away.
    try {
      linkSync(aside, path)
    } catch {
      // A newer lock is already in place.
    }
    unlinkSync(aside)
    return undefined
  }
  unlinkSync(aside)
  return tryCreate() ? release : undefined
}

/**
 * Takes the lock, waiting while another zekno holds it: `waiting` is called
 * once when the wait starts (I34), never when the lock is free at once.
 * There is no bound: the holder's run is held to its own 120 seconds, and a
 * lock no one holds is taken over (pick 1). `lookMs` and `staleMs` are for
 * tests.
 */
export async function takeRailpackLock(
  home: string,
  options: {
    readonly waiting?: () => void
    readonly lookMs?: number
    readonly staleMs?: number
    /** The lock's file in `home`: the profile's, or the machine's in `/tmp/railpack` (run.ts). */
    readonly file?: string
  } = {}
): Promise<() => void> {
  let said = false
  for (;;) {
    const release = tryRailpackLock(home, options.staleMs, options.file)
    if (release) return release
    if (!said) {
      said = true
      options.waiting?.()
    }
    await Bun.sleep(options.lookMs ?? LOCK_LOOK_MS)
  }
}
