#!/usr/bin/env bun
/**
 * The tool that establishes Railpack's pin (specs/016-build-from-source,
 * T214; plan item 1; data-model.md, "The Railpack plan and pins";
 * contracts/cli.md CL10, "The fetch"; check R6):
 *
 *   bun --no-env-file apps/cli/test/support/railpack/pin.ts <version>|latest [--keep <folder>]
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
 * With `--keep`, the four checked archives are kept in that folder, under
 * their names in `checksums.txt` and not executable, for T217 and T218, so
 * no task fetches Railpack again on the Mac's network. Nothing it downloads
 * is run, and nothing of an archive is written but the archive itself.
 *
 * The two records of the same version, the maintainer's and GitHub's, are
 * compared field for field before T216 writes the pin from them.
 *
 * Exit status: 0 the record printed, 1 a check stopped it (one line on
 * standard error), 2 wrong usage, 3 it could not finish (the network, a
 * folder it could not write).
 */
import {
  mkdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { randomBytes } from "node:crypto"
import { basename, join, resolve } from "node:path"

import {
  frontendTag,
  RAILPACK_ARCHIVE_LIMIT,
  RAILPACK_SYSTEMS,
  RAILPACK_VERSION,
  type RailpackFile,
  type RailpackSystem,
} from "../../../src/railpack/release"
import { railpackProgram } from "./archive"
import { chooseArchives, readChecksums } from "./checksums"
import { cleaned, get, Stop, type Fetch } from "./fetching"
import { fixturePlans, planImages, type PlanFile } from "./plans"
import { indexDigest } from "./registry"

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
}

export type PinDeps = {
  fetch: Fetch
  /** The fixtures' plans, whose images the record pins. */
  plans: () => PlanFile[]
  /** Standard output: the record. */
  out: (text: string) => void
  /** Standard error: the one line it stopped with. */
  err: (text: string) => void
  /** Smaller bounds, for a test. */
  limits?: Partial<typeof LIMITS>
}

const USAGE =
  "Use: bun --no-env-file apps/cli/test/support/railpack/pin.ts <version>|latest [--keep <folder>]"

/** `<version>|latest [--keep <folder>]`, or undefined. */
function readArgs(
  argv: readonly string[]
): { version: string; keep?: string } | undefined {
  const [version, ...rest] = argv
  if (
    version === undefined ||
    (version !== "latest" && !RAILPACK_VERSION.test(version))
  )
    return undefined
  if (rest.length === 0) return { version }
  if (rest.length === 2 && rest[0] === "--keep" && rest[1] !== "")
    return { version, keep: rest[1] }
  return undefined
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

async function run(
  version: string,
  keep: string | undefined,
  deps: PinDeps
): Promise<string> {
  const limits = { ...LIMITS, ...deps.limits }
  const fetcher = deps.fetch
  // The plans first: a plan it cannot read stops it before anything is fetched.
  const imageTags = planImages(deps.plans(), limits.plan)
  const seen = new Set<string>()
  if (version === "latest") version = await latestVersion(fetcher, seen)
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
  if (keep !== undefined) keepArchives(keep, archives)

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
    downloads: [],
  }
  return `${JSON.stringify(record, null, 2)}\n`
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
    deps.out(await run(args.version, args.keep, deps))
    return 0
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
  })
}
