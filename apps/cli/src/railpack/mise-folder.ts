/**
 * mise's folder, around each run of Railpack (specs/016-build-from-source,
 * contracts/cli.md CL10, "mise's folder, around each run", steps 2 to 7;
 * data-model.md, "mise's folder"; tasks T237; research/step2-decisions.md,
 * pick 1). Railpack 0.44.0 runs mise from the fixed folder
 * `/tmp/railpack/mise`, whatever `HOME` and `TMPDIR` it is given; it uses a
 * file already at `mise-<version>` there with no check, and else downloads
 * one with no checksum and runs it (R16; its `core/mise/install.go`); mise
 * leaves a cache, state and lock files there that the next run reads. So
 * zekno, holding the lock (lock.ts):
 *
 * - holds both folders to real folders of the user's own, closed to others
 *   (`holdFolders`): made with a plain `mkdir` when missing, set to mode 700;
 *   a link, a file or another user's folder stops before anything runs
 *   (I32). Only the last part of each path is held to be no link, since
 *   `/tmp` itself leads to `/private/tmp` on macOS;
 * - clears every entry of mise's folder but `mise-<version>`, before the run
 *   and after it, never following a link (`clearMiseFolder`);
 * - places its checked mise there (`placeMise`), keeping a file already
 *   there only when it is the user's own regular file with the pin's hash;
 * - watches the placed file while Railpack runs (`watchPlaced`) and hashes it
 *   again once the run ended (`placedAfter`): gone or changed is I33.
 *
 * The folder `/tmp/railpack` is a parameter, its default the real path, so
 * every test gives a temporary folder. Other entries of it are left alone:
 * Railpack reads none of them.
 */
import { randomBytes } from "node:crypto"
import {
  closeSync,
  constants,
  fchmodSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  renameSync,
  rmSync,
  type Stats,
  writeSync,
} from "node:fs"
import { join } from "node:path"

import { CliError } from "../cli/errors"
import { sanitize } from "../server/sanitize"
import type { CheckedMise } from "./kept"
import { type FolderFault, RailpackStop } from "./lines"
import { MISE_FOLDER, miseProgramName } from "./release"

/** Railpack's own folder, as Railpack 0.44.0 fixes it, mise's folder's parent. */
export const RAILPACK_FOLDER = MISE_FOLDER.slice(
  0,
  MISE_FOLDER.lastIndexOf("/")
)

/** How often the placed mise is looked at while Railpack runs. */
export const WATCH_MS = 250

/** The two folders zekno holds: `/tmp/railpack` and `/tmp/railpack/mise`, or a test's. */
export type MiseFolders = { readonly railpack: string; readonly mise: string }

export const miseFolders = (
  railpack: string = RAILPACK_FOLDER
): MiseFolders => ({
  railpack,
  mise: join(railpack, "mise"),
})

/** The user running zekno; a test gives another to stand for a folder of another user's. */
const me = (): number | undefined => process.getuid?.()

function look(path: string): Stats | undefined {
  try {
    return lstatSync(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined
    throw new CliError(`Could not write ${sanitize(path)}.`)
  }
}

/** What is wrong with an entry for one of the two folders, the form for another user's first when two fit. */
function faultOf(
  found: Stats,
  uid: number | undefined
): FolderFault | undefined {
  if (uid !== undefined && found.uid !== uid) return "another_user"
  if (found.isSymbolicLink()) return "link"
  if (!found.isDirectory()) return "not_a_folder"
  return undefined
}

/** One of the two folders: made when missing, else held to a folder of the user's own, then closed to others. */
function holdFolder(path: string, uid: number | undefined): void {
  let found = look(path)
  if (found === undefined) {
    try {
      // Never recursive: the parent was held first, or is `/tmp` itself.
      mkdirSync(path, { mode: 0o700 })
    } catch (error) {
      // Made meanwhile: it is read again below, as one found there.
      if ((error as NodeJS.ErrnoException).code !== "EEXIST")
        throw new CliError(`Could not write ${sanitize(path)}.`)
    }
    found = look(path)
    if (found === undefined)
      throw new CliError(`Could not write ${sanitize(path)}.`)
  }
  const fault = faultOf(found, uid)
  if (fault !== undefined) throw new RailpackStop({ id: "I32", path, fault })
  let fd: number
  try {
    fd = openSync(
      path,
      constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW
    )
  } catch {
    // Replaced by something else since it was read: said as what is there now.
    const now = look(path)
    throw new RailpackStop({
      id: "I32",
      path,
      fault: now === undefined ? "not_a_folder" : (faultOf(now, uid) ?? "link"),
    })
  }
  try {
    const opened = fstatSync(fd)
    if (opened.ino !== found.ino || opened.dev !== found.dev)
      throw new RailpackStop({ id: "I32", path, fault: "link" })
    if ((opened.mode & 0o777) !== 0o700) fchmodSync(fd, 0o700)
  } catch (error) {
    if (error instanceof RailpackStop) throw error
    throw new CliError(`Could not write ${sanitize(path)}.`)
  } finally {
    closeSync(fd)
  }
}

/**
 * Step 2: `/tmp/railpack`, then `/tmp/railpack/mise`, each a real folder of
 * the user's own and mode 700, or I32 naming the first at fault; nothing
 * under a folder at fault is touched.
 */
export function holdFolders(folders: MiseFolders, uid = me()): void {
  holdFolder(folders.railpack, uid)
  holdFolder(folders.mise, uid)
}

/**
 * Steps 3 and 7: every entry of mise's folder but `keep` removed, as itself,
 * never followed; with no `keep`, every entry, the placed mise among them,
 * as after I33 (security review S3-6). `cleared` when all are gone; `left`
 * when one could not be removed (I40 before a run); `unreadable` when the
 * folder could not be read (CS14); the caller judges.
 */
export function clearMiseFolder(
  folder: string,
  keep?: string
): "cleared" | "left" | "unreadable" {
  let names: string[]
  try {
    names = readdirSync(folder)
  } catch {
    return "unreadable"
  }
  let cleared: "cleared" | "left" = "cleared"
  for (const name of names) {
    if (name === keep) continue
    try {
      rmSync(join(folder, name), { recursive: true, force: true })
    } catch {
      cleared = "left"
    }
  }
  return cleared
}

/**
 * The placed mise as zekno left it, which the watch compares: which file
 * (device and inode), its size and its time, as CL10 names them. Its change
 * time is not compared: the system may set one of its own attributes on a
 * program it runs, which is no change to what runs.
 */
export type Placed = {
  readonly path: string
  readonly dev: number
  readonly ino: number
  readonly size: number
  readonly mtimeMs: number
}

const placedOf = (path: string, found: Stats): Placed => ({
  path,
  dev: found.dev,
  ino: found.ino,
  size: found.size,
  mtimeMs: found.mtimeMs,
})

/** The SHA-256 of the regular file at `path`, read once with `O_NOFOLLOW`, at most `limit` bytes; undefined for anything else. */
function hashFile(
  path: string,
  limit: number
): { sha256: string; stats: Stats } | undefined {
  let fd: number
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW)
  } catch {
    return undefined
  }
  try {
    const stats = fstatSync(fd)
    if (!stats.isFile() || stats.size > limit) return undefined
    const hasher = new Bun.CryptoHasher("sha256")
    const buffer = new Uint8Array(1024 * 1024)
    let total = 0
    for (;;) {
      const read = readSync(fd, buffer, 0, buffer.length, null)
      if (read === 0) break
      total += read
      if (total > limit) return undefined
      hasher.update(buffer.subarray(0, read))
    }
    return { sha256: hasher.digest("hex"), stats }
  } catch {
    return undefined
  } finally {
    closeSync(fd)
  }
}

/**
 * Step 4: the checked mise at `mise-<version>` in mise's folder. A regular
 * file of the user's own there with the pin's hash is kept (mode 700);
 * anything else is removed, I40 when it cannot be, and the bytes zekno
 * checked are written to a new file, opened exclusive and mode 700, then
 * renamed into place (CS14 when that fails).
 */
export function placeMise(
  folder: string,
  mise: CheckedMise,
  uid = me()
): Placed {
  const path = join(folder, miseProgramName(mise.version))
  const found = look(path)
  if (found?.isFile() === true && (uid === undefined || found.uid === uid)) {
    const there = hashFile(path, mise.bytes.length)
    if (
      there !== undefined &&
      there.sha256 === mise.sha256 &&
      there.stats.ino === found.ino
    ) {
      if ((there.stats.mode & 0o777) !== 0o700) {
        const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW)
        try {
          fchmodSync(fd, 0o700)
        } finally {
          closeSync(fd)
        }
      }
      return placedOf(path, lstatSync(path))
    }
  }
  const temporary = join(
    folder,
    `.${miseProgramName(mise.version)}.${randomBytes(8).toString("hex")}.new`
  )
  if (found !== undefined)
    try {
      rmSync(path, { recursive: true, force: true })
    } catch {
      throw new RailpackStop({ id: "I40" })
    }
  try {
    // `wx`: a new file, never one already there, never through a link.
    const fd = openSync(temporary, "wx", 0o700)
    try {
      let at = 0
      while (at < mise.bytes.length)
        at += writeSync(fd, mise.bytes, at, mise.bytes.length - at)
      fchmodSync(fd, 0o700)
    } finally {
      closeSync(fd)
    }
    renameSync(temporary, path)
    return placedOf(path, lstatSync(path))
  } catch {
    rmSync(temporary, { force: true })
    throw new CliError(`Could not write ${sanitize(path)}.`)
  }
}

/** What happened to the placed mise: still it, `changed`, or `gone`. */
export type PlacedState = "same" | "changed" | "gone"

/** Step 5's look: the placed file by `lstat`, against what zekno left. */
export function lookAtPlaced(placed: Placed): PlacedState {
  let found: Stats
  try {
    found = lstatSync(placed.path)
  } catch {
    return "gone"
  }
  return found.isFile() &&
    found.dev === placed.dev &&
    found.ino === placed.ino &&
    found.size === placed.size &&
    found.mtimeMs === placed.mtimeMs
    ? "same"
    : "changed"
}

/**
 * Step 5: looks at the placed file every `everyMs` (250) while Railpack
 * runs, and calls `changed` once, the first time it is gone or not as zekno
 * left it. The result stops the watch.
 */
export function watchPlaced(
  placed: Placed,
  changed: (state: Exclude<PlacedState, "same">) => void,
  everyMs: number = WATCH_MS
): () => void {
  const timer = setInterval(() => {
    const state = lookAtPlaced(placed)
    if (state === "same") return
    clearInterval(timer)
    changed(state)
  }, everyMs)
  return () => clearInterval(timer)
}

/** Step 6: the placed file hashed again once the run ended: `gone`, `changed` (another hash, or no regular file), or `same`. */
export function placedAfter(placed: Placed, mise: CheckedMise): PlacedState {
  if (lookAtPlaced(placed) === "gone") return "gone"
  return hashFile(placed.path, mise.bytes.length)?.sha256 === mise.sha256
    ? "same"
    : "changed"
}
