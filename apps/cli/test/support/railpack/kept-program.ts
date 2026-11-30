/**
 * The pinned `railpack` program for the Railpack checks
 * (specs/016-build-from-source, T217; T218 to T220 take it the same way),
 * from the archives the pin tool kept, never fetched here: the folder
 * ZEKNO_RAILPACK_ARCHIVES names, which is pin.ts's `--keep` folder. On the
 * Mac that is the folder the maintainer's M3 run kept, so no check fetches
 * Railpack on the Mac's network; on GitHub it is the one the step
 * "Railpack's release (R6)" kept in the same job.
 *
 * The archive is read to the pin's size, its SHA-256 checked against the
 * committed pin (`src/railpack/railpack-release.json`, read by the strict
 * reader of `src/railpack/release.ts`) before it is opened, and the program's
 * own SHA-256 after: a downloaded file is data until both match. Nothing in
 * the folder is run; the caller writes the bytes where it runs them. The
 * folder also holds mise's four archives, which keptMise takes the same way
 * (research/step2-decisions.md, pick 1).
 */
import { closeSync, fstatSync, openSync, readSync } from "node:fs"
import { join } from "node:path"

import {
  readRailpackRelease,
  type RailpackRelease,
  type RailpackSystem,
} from "../../../src/railpack/release"
import { miseProgram, railpackProgram } from "./archive"

/** The variable that names the folder of kept archives. */
export const ARCHIVES_VARIABLE = "ZEKNO_RAILPACK_ARCHIVES"

/** The committed pin. */
export const PIN_FILE = join(
  import.meta.dir,
  "../../../src/railpack/railpack-release.json"
)

/** The most a `railpack` program may unpack to, as pin.ts bounds it. */
const UNPACKED_LIMIT = 512 * 1024 * 1024

const sha256 = (bytes: Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")

/** The committed pin, as the strict reader reads it; a pin it refuses throws one line. */
export function committedPin(file: string = PIN_FILE): RailpackRelease {
  const text = new TextDecoder().decode(readBounded(file, 64 * 1024))
  let pin: RailpackRelease | undefined
  try {
    pin = readRailpackRelease(JSON.parse(text))
  } catch {
    pin = undefined
  }
  if (pin === undefined)
    throw new Error(
      `${file}: the strict reader of railpack/release.ts refuses it`
    )
  return pin
}

/** The folder of kept archives the environment names, or undefined. */
export function archivesFolder(
  env: Readonly<Record<string, string | undefined>> = process.env
): string | undefined {
  const folder = env[ARCHIVES_VARIABLE]
  return folder === undefined || folder === "" ? undefined : folder
}

/** The system of a Linux machine from what `uname -m` printed there. */
export function linuxSystem(uname: string): RailpackSystem {
  const machine = uname.trim()
  if (machine === "x86_64" || machine === "amd64") return "linux-x64"
  if (machine === "aarch64" || machine === "arm64") return "linux-arm64"
  throw new Error(
    `the processor ${JSON.stringify(machine)} has no Railpack archive in the pin`
  )
}

/** At most `limit` bytes of `path`; a longer file throws. */
function readBounded(path: string, limit: number): Uint8Array {
  const fd = openSync(path, "r")
  try {
    const size = fstatSync(fd).size
    if (size > limit)
      throw new Error(`${path}: ${size} bytes, more than ${limit}`)
    const bytes = new Uint8Array(size)
    let read = 0
    while (read < size) {
      const got = readSync(fd, bytes, read, size - read, read)
      if (got === 0) break
      read += got
    }
    return bytes.subarray(0, read)
  } finally {
    closeSync(fd)
  }
}

export type KeptProgram = {
  readonly system: RailpackSystem
  readonly archive: string
  readonly bytes: Uint8Array
  /** The program's SHA-256, the pin's. */
  readonly sha256: string
}

/**
 * The `railpack` program of `system` from the kept archive in `folder`,
 * checked against `pin`: the archive's size and SHA-256 before it is
 * opened, then the program's SHA-256. Any mismatch throws one line.
 */
export async function keptProgram(
  folder: string,
  system: RailpackSystem,
  pin: RailpackRelease = committedPin()
): Promise<KeptProgram> {
  const file = pin.files[system]
  const archive = keptArchive(folder, file)
  const bytes = await railpackProgram(file.name, archive, UNPACKED_LIMIT)
  const hash = sha256(bytes)
  if (hash !== file.program)
    throw new Error(
      `the railpack program in ${file.name} has SHA-256 ${hash}; the pin says ${file.program}`
    )
  return { system, archive: file.name, bytes, sha256: hash }
}

/** The archive `file` names in `folder`, read to the pin's size and checked against its SHA-256 before anything opens it. */
function keptArchive(
  folder: string,
  file: { name: string; size: number; sha256: string }
): Uint8Array {
  let archive: Uint8Array
  try {
    archive = readBounded(join(folder, file.name), file.size)
  } catch (error) {
    throw new Error(
      `the kept archive ${file.name} cannot be read in ${folder} (${ARCHIVES_VARIABLE}): ${(error as Error).message}`,
      { cause: error }
    )
  }
  if (archive.length !== file.size || sha256(archive) !== file.sha256)
    throw new Error(
      `the kept archive ${file.name} is not the pinned one: ${archive.length} bytes, SHA-256 ${sha256(archive)}; the pin says ${file.size} bytes, ${file.sha256}`
    )
  return archive
}

export type KeptMise = KeptProgram & {
  /** mise's version, the `<version>` of the name Railpack looks for, `mise-<version>`. */
  readonly version: string
}

/**
 * The mise program of `system` from the kept mise archive in `folder`
 * (research/step2-decisions.md, pick 1), checked against `pin` as
 * keptProgram checks Railpack's: the archive before it is opened, then
 * `mise/bin/mise`, there once and a file, by its SHA-256 and size. A check
 * that places it where Railpack looks writes the bytes itself; nothing here
 * is run.
 */
export async function keptMise(
  folder: string,
  system: RailpackSystem,
  pin: RailpackRelease = committedPin()
): Promise<KeptMise> {
  const { version, files } = pin.downloads.mise
  const file = files[system]
  const archive = keptArchive(folder, file)
  const { bytes } = await miseProgram(file.name, archive, UNPACKED_LIMIT)
  const hash = sha256(bytes)
  if (hash !== file.program || bytes.length !== file.programSize)
    throw new Error(
      `the mise program in ${file.name} has SHA-256 ${hash} and ${bytes.length} bytes; the pin says ${file.program} and ${file.programSize} bytes`
    )
  return { system, archive: file.name, version, bytes, sha256: hash }
}
