/**
 * Railpack and mise on this machine: checked, kept and checked again before
 * each use (specs/016-build-from-source, contracts/cli.md CL10, "The fetch"
 * and "The check"; data-model.md, "The kept copies"; FR-052 to FR-054; tasks
 * T236; research/step2-decisions.md, pick 1).
 *
 * Both programs are kept in `<profile>/tools/railpack/<version>/<system>/`,
 * each folder mode 700: `railpack`, and beside it `mise-<mise version>`, the
 * mise that Railpack version asks for. Each is read without following a
 * link, hashed, and used only when its SHA-256 (and for mise its size) is the
 * pin's; anything else there is a copy that changed (I17), removed and
 * fetched again. A fetched archive's SHA-256 is checked against the pin
 * before it is opened, a mismatch dropped and never run (I20); only then is
 * the one entry taken from it with `Bun.Archive` (`railpack`, or
 * `mise/bin/mise`), checked against the pin's program, and written mode 700
 * under a temporary name, then renamed into place. Railpack is fetched first,
 * then mise, each only when its kept copy is not the pin's (I5, then I6).
 * Never a Railpack or a mise the person installed, never the search path.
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
  readSync,
  renameSync,
  rmSync,
  writeSync,
} from "node:fs"
import { join } from "node:path"

import type { Deps } from "../cli/context"
import { CliError } from "../cli/errors"
import { privateFolder } from "../profile/run-folder"
import { sanitize } from "../server/sanitize"
import { fetchFile, MISE_FETCH_MS, RAILPACK_FETCH_MS } from "./fetch"
import { type Program, RailpackStop, type RailpackLineOf } from "./lines"
import {
  MISE_PROGRAM_LIMIT,
  miseArchiveUrl,
  miseProgramName,
  type RailpackRelease,
  type RailpackSystem,
} from "./release"

/** Where Railpack's release files are downloaded from: `<this>/v<version>/<name>`. */
export const RAILPACK_RELEASES =
  "https://github.com/railwayapp/railpack/releases/download"

/** The most of a kept program that is read: no program the pin names is larger. */
const KEPT_LIMIT = MISE_PROGRAM_LIMIT

/** What a kept copy is: the pin's, another file or anything else there, or nothing. */
export type KeptState = "verified" | "changed" | "missing"

/** The folder that keeps the programs of one Railpack version for one system. */
export const toolsFolder = (
  home: string,
  pin: RailpackRelease,
  system: RailpackSystem
): string => join(home, "tools", "railpack", pin.version, system)

/** The kept Railpack and the kept mise of the pin, for `system`. */
export function keptPaths(
  home: string,
  pin: RailpackRelease,
  system: RailpackSystem
): Record<Program, string> {
  const folder = toolsFolder(home, pin, system)
  return {
    railpack: join(folder, "railpack"),
    mise: join(folder, miseProgramName(pin.downloads.mise.version)),
  }
}

/** What the pin holds for one program on `system`: its archive, its entry, and the program's checksum and size. */
type Pinned = {
  readonly program: Program
  readonly version: string
  readonly url: string
  /** The pin's hosts: the address and every redirect must be on one of them. */
  readonly hosts: readonly string[]
  readonly size: number
  readonly sha256: string
  readonly entry: string
  readonly programSha256: string
  readonly programSize: number | undefined
  readonly limitMs: number
}

function pinned(
  pin: RailpackRelease,
  system: RailpackSystem,
  program: Program
): Pinned {
  if (program === "railpack") {
    const file = pin.files[system]
    return {
      program,
      version: pin.version,
      url: `${RAILPACK_RELEASES}/v${pin.version}/${file.name}`,
      hosts: pin.hosts,
      size: file.size,
      sha256: file.sha256,
      entry: "railpack",
      programSha256: file.program,
      programSize: undefined,
      limitMs: RAILPACK_FETCH_MS,
    }
  }
  const { version, files } = pin.downloads.mise
  const file = files[system]
  return {
    program,
    version,
    url: miseArchiveUrl(version, file.name),
    hosts: pin.hosts,
    size: file.size,
    sha256: file.sha256,
    entry: file.entry,
    programSha256: file.program,
    programSize: file.programSize,
    limitMs: MISE_FETCH_MS,
  }
}

const sha256 = (bytes: Uint8Array): string =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")

/** Whether a program's bytes are the pin's. */
const isPinned = (want: Pinned, bytes: Uint8Array): boolean =>
  (want.programSize === undefined || bytes.length === want.programSize) &&
  sha256(bytes) === want.programSha256

/**
 * The kept file at `path`: its bytes when it is a regular file of at most
 * `KEPT_LIMIT` bytes, read once with `O_NOFOLLOW`; `missing` when nothing is
 * there; `other` for anything else (a link, a folder, a file too large, one
 * that cannot be read).
 */
function readKept(path: string): Uint8Array | "missing" | "other" {
  try {
    lstatSync(path)
  } catch {
    return "missing"
  }
  let fd: number
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW)
  } catch {
    return "other"
  }
  try {
    const stats = fstatSync(fd)
    if (!stats.isFile() || stats.size > KEPT_LIMIT) return "other"
    const bytes = new Uint8Array(stats.size)
    let at = 0
    while (at < bytes.length) {
      const read = readSync(fd, bytes, at, bytes.length - at, null)
      if (read === 0) return "other"
      at += read
    }
    // One byte more is asked for, to find a file that grew while it was read.
    if (readSync(fd, new Uint8Array(1), 0, 1, null) !== 0) return "other"
    return bytes
  } catch {
    return "other"
  } finally {
    closeSync(fd)
  }
}

/** What the kept copies of Railpack and mise are, for `zekno doctor` (G40) and the first question (I1, I2). Fetches and writes nothing. */
export function keptState(
  home: string,
  pin: RailpackRelease,
  system: RailpackSystem
): Record<Program, KeptState> {
  const paths = keptPaths(home, pin, system)
  const state = (program: Program): KeptState => {
    const kept = readKept(paths[program])
    if (kept === "missing") return "missing"
    return kept !== "other" && isPinned(pinned(pin, system, program), kept)
      ? "verified"
      : "changed"
  }
  return { railpack: state("railpack"), mise: state("mise") }
}

/** The folders of the kept copies, each mode 700 and the user's own; the profile folder made first. */
function toolsFolders(
  home: string,
  pin: RailpackRelease,
  system: RailpackSystem
): string {
  try {
    mkdirSync(home, { recursive: true, mode: 0o700 })
  } catch {
    throw new CliError(`Could not write ${sanitize(home)}.`)
  }
  let folder = home
  for (const part of ["tools", "railpack", pin.version, system]) {
    folder = join(folder, part)
    privateFolder(folder)
  }
  return folder
}

/** Writes `bytes` as `name` in `folder`, mode 700: under a new temporary name first, then renamed into place. */
function keep(folder: string, name: string, bytes: Uint8Array): void {
  const temporary = join(
    folder,
    `.${name}.${randomBytes(8).toString("hex")}.new`
  )
  try {
    // `wx`: a new file, never one already there, never through a link.
    const fd = openSync(temporary, "wx", 0o700)
    try {
      let at = 0
      while (at < bytes.length)
        at += writeSync(fd, bytes, at, bytes.length - at)
      fchmodSync(fd, 0o700)
    } finally {
      closeSync(fd)
    }
    renameSync(temporary, join(folder, name))
  } catch {
    rmSync(temporary, { force: true })
    throw new CliError(`Could not write ${sanitize(join(folder, name))}.`)
  }
}

/** The program `entry` of a gzip tar whose checksum already matched, or undefined when it holds no such file. */
async function entryOf(
  archive: Uint8Array,
  entry: string
): Promise<Uint8Array | undefined> {
  try {
    const file = (await new Bun.Archive(archive).files(entry)).get(entry)
    return file === undefined
      ? undefined
      : new Uint8Array(await file.arrayBuffer())
  } catch {
    return undefined
  }
}

/** How the run says what it fetches: I5 while it runs, I6 when done, I17 before a changed copy is fetched again. */
export type ToolsSay = {
  readonly step?: <T>(
    line: RailpackLineOf<"I5">,
    work: () => Promise<T>
  ) => Promise<T>
  readonly line?: (line: RailpackLineOf<"I6"> | RailpackLineOf<"I17">) => void
}

/** The kept mise, checked just now: zekno places these bytes in mise's folder (run.ts). */
export type CheckedMise = {
  readonly version: string
  readonly sha256: string
  readonly bytes: Uint8Array
}

/** Both programs, ready to use: Railpack's kept path and mise's bytes, each the pin's when this returned. */
export type ReadyTools = {
  readonly railpack: string
  readonly mise: CheckedMise
}

/** Fetches, checks and keeps one program (I5 to I6), or stops with I20 or I21. Its result is the program's bytes. */
async function fetchAndKeep(
  deps: Pick<Deps, "fetch">,
  folder: string,
  name: string,
  want: Pinned,
  say: ToolsSay,
  limitMs: number
): Promise<Uint8Array> {
  const named = { program: want.program, version: want.version }
  const work = async () => {
    const fetched = await fetchFile(deps, {
      url: want.url,
      hosts: want.hosts,
      size: want.size,
      limitMs,
    })
    if (!fetched.ok)
      throw new RailpackStop(
        fetched.why === "failed"
          ? { id: "I21", ...named }
          : { id: "I20", ...named }
      )
    // Checked before it is opened; a mismatch is dropped, never written and never run.
    if (sha256(fetched.bytes) !== want.sha256)
      throw new RailpackStop({ id: "I20", ...named })
    const program = await entryOf(fetched.bytes, want.entry)
    if (program === undefined || !isPinned(want, program))
      throw new RailpackStop({ id: "I20", ...named })
    keep(folder, name, program)
    return program
  }
  const program = await (say.step
    ? say.step({ id: "I5", ...named }, work)
    : work())
  say.line?.({ id: "I6", ...named, bytes: want.size })
  return program
}

/**
 * Railpack and mise for `system`, each kept and the pin's (CL10): a kept copy
 * is read and hashed; one that changed is said (I17), removed and fetched
 * again; one missing is fetched. Railpack first, then mise. Stops with I20
 * or I21; writes only in the tools folders. `fetchMs` shortens the time
 * limits, for tests.
 */
export async function readyTools(
  deps: Pick<Deps, "fetch" | "home">,
  input: {
    readonly pin: RailpackRelease
    readonly system: RailpackSystem
    readonly say?: ToolsSay
    readonly fetchMs?: Partial<Record<Program, number>>
  }
): Promise<ReadyTools> {
  const { pin, system } = input
  const say = input.say ?? {}
  const folder = toolsFolders(deps.home, pin, system)
  const paths = keptPaths(deps.home, pin, system)
  const ready = async (program: Program): Promise<Uint8Array> => {
    const want = pinned(pin, system, program)
    const kept = readKept(paths[program])
    if (kept !== "missing" && kept !== "other" && isPinned(want, kept))
      return kept
    if (kept !== "missing") {
      say.line?.({ id: "I17", program })
      try {
        rmSync(paths[program], { recursive: true, force: true })
      } catch {
        throw new CliError(`Could not write ${sanitize(paths[program])}.`)
      }
    }
    const name =
      program === "railpack" ? "railpack" : miseProgramName(want.version)
    return fetchAndKeep(
      deps,
      folder,
      name,
      want,
      say,
      input.fetchMs?.[program] ?? want.limitMs
    )
  }
  await ready("railpack")
  const mise = await ready("mise")
  return {
    railpack: paths.railpack,
    mise: {
      version: pin.downloads.mise.version,
      sha256: pin.downloads.mise.files[system].program,
      bytes: mise,
    },
  }
}
