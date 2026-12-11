#!/usr/bin/env bun
/**
 * The tool that establishes Railpack's pin (specs/016-build-from-source,
 * T214; plan item 1; data-model.md, "The Railpack plan and pins";
 * contracts/cli.md CL10, "The fetch"; check R6):
 *
 *   bun --no-env-file apps/cli/test/support/railpack/pin.ts <version>|latest [--keep <folder>]
 *   bun --no-env-file apps/cli/test/support/railpack/pin.ts --against <pin file> [--keep <folder>]
 *
 * Run by the maintainer at M3 on the Mac's own network, and by a step of the
 * `checks` job of `linux checks` on GitHub's. It fetches the release's
 * `checksums.txt` from github.com over HTTPS with no token, following each
 * redirect by hand to the listed hosts only; chooses the archive of each of
 * the four systems from it (R6: a system with no file stops it); downloads
 * each, checks its SHA-256 against `checksums.txt` before opening it, and
 * hashes the `railpack` program inside; resolves the frontend of that version
 * and each image the fixtures' plans name to its multi-processor index
 * digest with the registry's anonymous token; and prints one record, in the
 * form `railpack-release.json` takes, on standard output. `latest` reads the
 * version from GitHub's redirect for the newest release.
 *
 * The record's `downloads` holds the mise that version of Railpack asks for
 * (mise.ts; research/step2-decisions.md, pick 1): from mise's release, each
 * of the four archives checked against its `SHASUMS256.txt` and the
 * `mise/bin/mise` inside hashed, as Railpack's archives are.
 *
 * With `--keep`, the four checked archives of Railpack and the four of mise
 * are kept in that folder, under their release names and not executable,
 * for the Railpack checks (ZEKNO_RAILPACK_ARCHIVES), so no check fetches
 * them again. Nothing it downloads is run, and nothing of an archive is
 * written but the archive itself.
 *
 * The two records of the same version, the maintainer's and GitHub's, are
 * compared field for field before T216 writes the pin from them. Once the
 * pin is committed, R6 runs `--against` it (T216): the version is the pin's,
 * the record is printed as ever, and the first field in which it differs
 * from the committed pin stops it with one line, so a release that changed
 * on GitHub's network fails the step.
 *
 * One difference does not stop it. Railpack builds the images of its plans
 * again under the same tag (both `mise-2026.11.12` tags named other indexes
 * on 2026-12-11 than on 2026-12-01), and zekno builds from the pin's
 * digests, never from a tag. So where an image's tag names another index
 * than the pin's, the registry is asked for the pinned index by its digest:
 * while it still serves it, the step passes with a note that names both
 * digests; once it no longer does, the difference stops the step, since a
 * zekno holding that pin can no longer build. The frontend's tag is a
 * version's own and is held exactly.
 *
 * Exit status: 0 the record printed, 1 a check stopped it (one line on
 * standard error), 2 wrong usage, 3 it could not finish (the network, a
 * folder it could not write).
 */
import {
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { randomBytes } from "node:crypto"
import { basename, join, resolve } from "node:path"

import {
  frontendTag,
  RAILPACK_ARCHIVE_LIMIT,
  RAILPACK_SYSTEMS,
  RAILPACK_VERSION,
  readRailpackRelease,
  type RailpackFile,
  type RailpackSystem,
} from "../../../src/railpack/release"
import { railpackProgram } from "./archive"
import { chooseArchives, readChecksums } from "./checksums"
import { differenceWords, firstDifference } from "./difference"
import { cleaned, get, sizeWords, Stop, type Fetch } from "./fetching"
import { fetchMise, MISE_VERSIONS, miseVersionOf } from "./mise"
import { fixturePlans, planImages, type PlanFile } from "./plans"
import { indexDigest, indexStillServed } from "./registry"

/** Where a release's files are downloaded from, and the only hosts a download may be sent to. */
const RELEASES = "https://github.com/railwayapp/railpack/releases"
export const RELEASE_HOSTS = [
  "github.com",
  "objects.githubusercontent.com",
  "release-assets.githubusercontent.com",
] as const

/** The most it reads of each kind of file. */
export const LIMITS = {
  checksums: 64 * 1024,
  archive: RAILPACK_ARCHIVE_LIMIT,
  unpacked: 512 * 1024 * 1024,
  manifest: 1024 * 1024,
  token: 64 * 1024,
  plan: 1024 * 1024,
  pin: 64 * 1024,
}

export type PinDeps = {
  fetch: Fetch
  /** The fixtures' plans, whose images the record pins. */
  plans: () => PlanFile[]
  /** The mise each Railpack version asks for; mise.ts's MISE_VERSIONS unless a test gives its own. */
  miseVersions?: Readonly<Record<string, string>>
  /** Standard output: the record. */
  out: (text: string) => void
  /** Standard error: the one line it stopped with. */
  err: (text: string) => void
  /** A note of a run that passes: an image tag that moved off a pinned index still served. `err` without it. */
  note?: (text: string) => void
  /** Smaller bounds, for a test. */
  limits?: Partial<typeof LIMITS>
}

const USAGE =
  "Use: bun --no-env-file apps/cli/test/support/railpack/pin.ts <version>|latest|--against <pin file> [--keep <folder>]"

type Args = ({ version: string } | { against: string }) & { keep?: string }

/** `<version>|latest|--against <pin file> [--keep <folder>]`, or undefined. */
function readArgs(argv: readonly string[]): Args | undefined {
  let head: { version: string } | { against: string }
  let rest: readonly string[]
  if (argv[0] === "--against") {
    if (argv[1] === undefined || argv[1] === "") return undefined
    head = { against: argv[1] }
    rest = argv.slice(2)
  } else {
    const version = argv[0]
    if (
      version === undefined ||
      (version !== "latest" && !RAILPACK_VERSION.test(version))
    )
      return undefined
    head = { version }
    rest = argv.slice(1)
  }
  if (rest.length === 0) return head
  if (rest.length === 2 && rest[0] === "--keep" && rest[1] !== "")
    return { ...head, keep: rest[1] }
  return undefined
}

/** The committed pin in `file`, as its JSON, once railpack/release.ts's strict reader reads it. */
function readPinFile(file: string, limit: number): unknown {
  let text: string
  try {
    if (statSync(file).size > limit)
      throw new Stop(`${cleaned(file)}: larger than ${sizeWords(limit)}`)
    text = readFileSync(file, "utf8")
  } catch (error) {
    if (error instanceof Stop) throw error
    throw new Stop(
      `${cleaned(file)}: ${cleaned(String((error as Error).message))}`,
      3
    )
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Stop(`${cleaned(file)}: it is not JSON`)
  }
  if (readRailpackRelease(value) === undefined)
    throw new Stop(
      `${cleaned(file)}: the strict reader of railpack/release.ts refuses it`
    )
  return value
}

/** The version of the newest release, from the redirect GitHub answers for its `checksums.txt`. */
async function latestVersion(
  fetcher: Fetch,
  seen: Set<string>
): Promise<string> {
  const got = await get(
    "latest",
    new URL(`${RELEASES}/latest/download/checksums.txt`),
    {
      fetch: fetcher,
      hosts: ["github.com"],
      limit: LIMITS.checksums,
      seen,
      follow: false,
    }
  )
  const prefix = "/railwayapp/railpack/releases/download/v"
  const path = got.url.pathname
  const version = path.startsWith(prefix)
    ? path.slice(prefix.length, -"/checksums.txt".length)
    : ""
  if (
    got.status < 300 ||
    got.status >= 400 ||
    got.url.origin !== "https://github.com" ||
    path !== `${prefix}${version}/checksums.txt` ||
    !RAILPACK_VERSION.test(version)
  )
    throw new Stop(
      "latest: GitHub's redirect names no release of the form v<x.y.z>"
    )
  return version
}

/** Writes each archive into `folder`, through a temporary name, readable by its owner only. */
function keepArchives(
  folder: string,
  archives: readonly { name: string; bytes: Uint8Array }[]
) {
  try {
    mkdirSync(folder, { recursive: true, mode: 0o700 })
    const real = realpathSync(folder)
    for (const { name, bytes } of archives) {
      // checksums.txt's form allows no `/`; this holds it again, so nothing lands outside the folder.
      if (basename(name) !== name || resolve(real, name) !== join(real, name))
        throw new Error(`${cleaned(name)} is not a plain file name`)
      const part = join(real, `.${name}.${randomBytes(6).toString("hex")}.part`)
      try {
        writeFileSync(part, bytes, { flag: "wx", mode: 0o600 })
        renameSync(part, join(real, name))
      } finally {
        rmSync(part, { force: true })
      }
    }
  } catch (error) {
    throw new Stop(
      `--keep ${cleaned(folder)}: ${cleaned(String((error as Error).message))}`,
      3
    )
  }
}

const sha256 = (bytes: Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")

/** The record as printed and, with `--against`, the line of its first difference from the committed pin and the notes of the tags that moved. */
type Made = { text: string; differs?: string; notes?: string[] }

type Image = { tag: string; digest: string }

/**
 * The record as `--against` compares it: where an image's tag is the pin's
 * and its digest is not, and the registry still serves the pin's index, the
 * pin's digest stands, with a note. The other differences are left to stop
 * the run; `gone` holds the fields whose pinned index is no longer served.
 */
async function withPinnedImages(
  committed: { images: readonly Image[] },
  record: { images: readonly Image[] },
  served: (tag: string, digest: string) => Promise<boolean>
) {
  const notes: string[] = []
  const gone = new Set<string>()
  const images: Image[] = []
  for (const [at, image] of record.images.entries()) {
    const pinned = committed.images[at]
    if (
      pinned === undefined ||
      pinned.tag !== image.tag ||
      pinned.digest === image.digest
    )
      images.push(image)
    else if (await served(image.tag, pinned.digest)) {
      images.push(pinned)
      notes.push(
        `images[${at}].digest: ${image.tag} names ${JSON.stringify(image.digest)} now; the registry still serves the committed pin's ${JSON.stringify(pinned.digest)}, which is what zekno builds from`
      )
    } else {
      images.push(image)
      gone.add(`images[${at}].digest`)
    }
  }
  return { compared: { ...record, images }, notes, gone }
}

async function run(args: Args, deps: PinDeps): Promise<Made> {
  const limits = { ...LIMITS, ...deps.limits }
  const fetcher = deps.fetch
  // The pin and the plans first: one it cannot read stops it before anything is fetched.
  const committed =
    "against" in args ? readPinFile(args.against, limits.pin) : undefined
  const imageTags = planImages(deps.plans(), limits.plan)
  const seen = new Set<string>()
  let version =
    "against" in args
      ? (committed as { version: string }).version
      : args.version
  if (version === "latest") version = await latestVersion(fetcher, seen)
  const miseVersion = miseVersionOf(version, deps.miseVersions ?? MISE_VERSIONS)
  const base = `${RELEASES}/download/v${version}/`
  const download = async (name: string, limit: number) => {
    const got = await get(name, new URL(name, base), {
      fetch: fetcher,
      hosts: RELEASE_HOSTS,
      limit,
      seen,
    })
    if (got.status !== 200)
      throw new Stop(`${name}: the server answered ${got.status}`)
    return got.bytes
  }

  const sums = readChecksums(await download("checksums.txt", limits.checksums))
  const chosen = chooseArchives(sums, version)
  const files = {} as Record<RailpackSystem, RailpackFile>
  const archives: { name: string; bytes: Uint8Array }[] = []
  for (const system of RAILPACK_SYSTEMS) {
    const { name, sha256: listed } = chosen[system]
    const bytes = await download(name, limits.archive)
    const actual = sha256(bytes)
    if (actual !== listed)
      throw new Stop(
        `${name}: its SHA-256 is ${actual}, and checksums.txt says ${listed}`
      )
    const program = await railpackProgram(name, bytes, limits.unpacked)
    files[system] = {
      name,
      size: bytes.length,
      sha256: actual,
      program: sha256(program),
    }
    archives.push({ name, bytes })
  }
  const mise = await fetchMise(miseVersion, { fetch: fetcher, seen, limits })
  if (args.keep !== undefined)
    keepArchives(args.keep, [...archives, ...mise.archives])

  const byDigest = async (tag: string) => ({
    tag,
    digest: await indexDigest(tag, fetcher, limits),
  })
  const frontend = await byDigest(frontendTag(version))
  const images: { tag: string; digest: string }[] = []
  for (const tag of imageTags) images.push(await byDigest(tag))
  const record = {
    version,
    files,
    hosts: [...seen].sort(),
    frontend,
    images,
    downloads: { mise: mise.record },
  }
  const text = `${JSON.stringify(record, null, 2)}\n`
  if (!("against" in args)) return { text }
  const file = cleaned(args.against)
  const { compared, notes, gone } = await withPinnedImages(
    committed as { images: Image[] },
    record,
    (tag, digest) => indexStillServed(tag, digest, fetcher, limits)
  )
  const found = firstDifference(committed, compared)
  return {
    text,
    notes: notes.map((note) => `${file}: ${note}`),
    differs:
      found &&
      `${file}: ${differenceWords(found, "the committed pin", "this network's record")}${gone.has(found.path) ? "; the registry no longer serves the committed one" : ""}`,
  }
}

/** Runs the tool with `argv`, and gives its exit status. */
export async function pin(
  argv: readonly string[],
  deps: PinDeps
): Promise<number> {
  const args = readArgs(argv)
  if (args === undefined) {
    deps.err(`${USAGE}\n`)
    return 2
  }
  try {
    const made = await run(args, deps)
    deps.out(made.text)
    for (const note of made.notes ?? []) (deps.note ?? deps.err)(`${note}\n`)
    if (made.differs === undefined) return 0
    deps.err(`${made.differs}\n`)
    return 1
  } catch (error) {
    if (error instanceof Stop) {
      deps.err(`${error.message}\n`)
      return error.status
    }
    deps.err(
      `pin.ts could not finish: ${cleaned(String((error as Error).message))}\n`
    )
    return 3
  }
}

if (import.meta.main) {
  const root = resolve(import.meta.dir, "../../../../..")
  process.exitCode = await pin(process.argv.slice(2), {
    fetch: (url, init) => fetch(url, init),
    plans: () => fixturePlans(root),
    out: (text) => process.stdout.write(text),
    err: (text) => process.stderr.write(text),
    // On GitHub the note is a warning of the run, so a run that passes still shows it.
    note: (text) =>
      process.stderr.write(
        process.env.GITHUB_ACTIONS === "true" ? `::warning::${text}` : text
      ),
  })
}
