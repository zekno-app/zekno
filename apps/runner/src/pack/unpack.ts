/**
 * Writing a Railpack build's code and plan out, after the number (specs/
 * 016-build-from-source, step 2, T229; contracts/runner.md RB8 first
 * paragraph; data-model.md, "Staging and work folders"; FR-046 to FR-050).
 *
 * A Railpack build's context is a folder, not a tar on standard input, so
 * after K17 only the pieces K14d checked are read again from
 * `building/<app>/`, in order. Each is read whole, its fingerprint checked
 * against the signed `pack.chunks[i]` before it is opened (as the second
 * pass of a Dockerfile build checks it, `stream.ts`), then opened with
 * core's `openPiece` to exactly its length and fed to core's checker, which
 * holds the pack to the one form, the signed size, the signed fingerprint
 * and `LIMITS.packEntries`, and yields each entry in its one order. Each
 * entry is written under `<work>/code/` as it comes: a folder made with
 * mode 0755; a file opened exclusive (never replacing, never following a
 * link), given 0644 or 0755 by `fchmod` whatever the umask (never a
 * set-user or set-group bit), then its bytes. No link is ever made, and a
 * name already there, a link among them, fails the build.
 *
 * The plan piece is opened first, in memory, to exactly its signed size and
 * fingerprint (`openPlanPiece`), and written after the code to
 * `<work>/plan/plan.json`, beside the code, never in it, with an empty
 * `plan.json.dockerignore` beside it (FR-049; check R1 showed the frontend
 * applies neither a `.dockerignore` nor a `.rego` of the code folder, pick
 * 6). Nothing goes under `<home>`. The work folder is the build's own
 * (`workFolder()`, outside `<home>`, mode 700) and is deleted when the build
 * ends whatever the result (`run.ts`, B2).
 *
 *   const { code, plan } = unpackBuild(work, dir, app, verified, build, serverSecretKey)
 */
import {
  createPackChecker,
  openPiece,
  openPlanPiece,
  pieceFingerprint,
  pieceLength,
  type Build,
  type PackItem,
  type ServerSecretKey,
  type VerifiedDeployV2,
} from "@workspace/core"
import {
  chmodSync,
  closeSync,
  constants,
  fchmodSync,
  lstatSync,
  mkdirSync,
  openSync,
  writeSync,
} from "node:fs"
import { join } from "node:path"

import { paths } from "../home/home"
import { readPiece } from "./open"

/** The code folder of a work folder: the build's context (RB8). */
export const codeFolder = (work: string): string => join(work, "code")

/** The plan of a work folder, outside the code folder: what `--file` names (RB8). */
export const planFile = (work: string): string =>
  join(work, "plan", "plan.json")

/** Seams for tests; each is left out in the runner. */
export type UnpackSeams = {
  /** Called with each path just before it is made: a test plants a link there. */
  readonly beforeEntry?: (path: string) => void
}

/** Where the code and the plan were written. */
export type Unpacked = { readonly code: string; readonly plan: string }

/** A file opened exclusive, never following a link: created here, or the call throws. */
const EXCLUSIVE =
  constants.O_WRONLY |
  constants.O_CREAT |
  constants.O_EXCL |
  constants.O_NOFOLLOW

function fail(message: string): never {
  throw new Error(`${message} The build is not unpacked.`)
}

/** Makes the folder `path`, mode 0755 whatever the umask; a name already there, a link among them, throws. */
function makeFolder(path: string, seams: UnpackSeams): void {
  seams.beforeEntry?.(path)
  mkdirSync(path, { mode: 0o755 })
  // Made just now, in a work folder only the runner's user can write: it is this folder.
  chmodSync(path, 0o755)
  const info = lstatSync(path)
  if (!info.isDirectory() || info.isSymbolicLink())
    fail("A folder of the code is not the one made.")
}

/** Creates the file `path` exclusive and gives it `mode` by its handle; a name already there, a link among them, throws. */
function makeFile(
  path: string,
  mode: 0o644 | 0o755,
  seams: UnpackSeams
): number {
  seams.beforeEntry?.(path)
  const handle = openSync(path, EXCLUSIVE, 0o600)
  try {
    fchmodSync(handle, mode)
  } catch (error) {
    closeSync(handle)
    throw error
  }
  return handle
}

/** Writes all of `bytes` to `handle`. */
function writeAll(handle: number, bytes: Uint8Array): void {
  for (let at = 0; at < bytes.length;)
    at += writeSync(handle, bytes, at, bytes.length - at)
}

/** The path of a pack entry under `code`: core's checker gives only relative names of the one form; anything else throws. */
function pathOf(code: string, name: string): string {
  const path = name.endsWith("/") ? name.slice(0, -1) : name
  const parts = path.split("/")
  if (
    path.includes("\0") ||
    parts.some((part) => part === "" || part === "." || part === "..")
  )
    fail("An entry's name is not one the pack holds.")
  return join(code, ...parts)
}

/**
 * Writes the entries `items` complete under `code`, keeping across calls
 * the file being written (`open`): each header closes the file before it.
 */
function writer(code: string, seams: UnpackSeams) {
  let open: number | undefined
  const close = () => {
    if (open !== undefined) closeSync(open)
    open = undefined
  }
  return {
    write(items: readonly PackItem[]): void {
      for (const item of items) {
        if (item.kind === "data") {
          if (open === undefined) fail("Data came with no file.")
          writeAll(open, item.bytes)
          continue
        }
        close()
        const path = pathOf(code, item.name)
        if (item.kind === "folder") makeFolder(path, seams)
        else open = makeFile(path, item.mode, seams)
      }
    },
    close,
  }
}

/** The plan piece, read and opened in memory to its signed size and fingerprint; throws for anything else. */
function openedPlan(
  folder: string,
  verified: VerifiedDeployV2,
  plan: {
    readonly hash: string
    readonly size: number
    readonly piece: string
  },
  serverSecretKey: ServerSecretKey
): Uint8Array {
  const sealed = readPiece(join(folder, plan.piece))
  if (sealed === undefined || pieceFingerprint(sealed) !== plan.piece)
    fail("The plan piece is not the one signed.")
  const opened = openPlanPiece(verified, sealed, plan, serverSecretKey)
  if (!opened.ok) fail("The plan does not open to the one signed.")
  return opened.value
}

/**
 * Writes `build`'s code under `<work>/code/` and its plan to
 * `<work>/plan/plan.json` (above), from the pieces in `<dir>/building/<app>/`,
 * opened for `verified` (the deploy `verifyDeployV2` gave) with the
 * server's secret key. Throws, with what was written left for the work
 * folder's deletion, for a build that is not Railpack's, a deploy core did
 * not verify, a piece missing, changed since K14d or that does not open to
 * its length, a pack the checker refuses (out of the one form, past its
 * signed size or past `LIMITS.packEntries` entries), a plan that is not the
 * one signed, and a name already there. RB8 writes `unpackBuild(work, dir,
 * app, verified, build)`; the server's secret key is an argument of its
 * own, as `openPiece` takes it (CO5).
 */
export function unpackBuild(
  work: string,
  dir: string,
  app: string,
  verified: VerifiedDeployV2,
  build: Build,
  serverSecretKey: ServerSecretKey,
  seams: UnpackSeams = {}
): Unpacked {
  if (build.builder.name !== "railpack")
    fail("Only a Railpack build is unpacked.")
  const folder = paths(dir).building(app)
  const plan = openedPlan(folder, verified, build.builder.plan, serverSecretKey)

  const code = codeFolder(work)
  makeFolder(code, seams)
  const { size, hash, chunks } = build.pack
  const checker = createPackChecker({ size, hash })
  const out = writer(code, seams)
  try {
    for (const [index, fingerprint] of chunks.entries()) {
      const sealed = readPiece(join(folder, fingerprint))
      if (sealed === undefined || pieceFingerprint(sealed) !== fingerprint)
        fail("A piece is not the one signed.")
      const opened = openPiece(
        verified,
        sealed,
        pieceLength(size, index),
        serverSecretKey
      )
      if (!opened.ok) fail("A piece does not open to the pack signed.")
      const items = checker.write(opened.value)
      if (!items.ok) fail("The pack is not the one signed.")
      out.write(items.value)
    }
    if (!checker.end().ok) fail("The pack is not the one signed.")
  } finally {
    out.close()
  }

  const planPath = planFile(work)
  makeFolder(join(work, "plan"), seams)
  for (const [path, bytes] of [
    [planPath, plan],
    [`${planPath}.dockerignore`, new Uint8Array()],
  ] as const) {
    const handle = makeFile(path, 0o644, seams)
    try {
      writeAll(handle, bytes)
    } finally {
      closeSync(handle)
    }
  }
  return { code, plan: planPath }
}
