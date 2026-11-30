/**
 * mise's half of the pin (specs/016-build-from-source, T216;
 * research/step2-decisions.md, pick 1): `railpack prepare` downloads mise
 * with no checksum and runs it, so zekno fetches and checks it instead, and
 * the pin holds it as it holds Railpack's archives. pin.ts fetches mise's
 * release as Railpack forms the address (`core/mise/install.go` at v0.44.0),
 * through the same client and redirect rule as Railpack's, to github.com and
 * release-assets.githubusercontent.com only; checks each archive against the
 * release's `SHASUMS256.txt` before opening it; hashes the entry Railpack
 * takes, `mise/bin/mise`, in memory; and holds that hash to the one the same
 * file lists for the program bare (`mise-v<version>-<platform>`), which the
 * release carries beside each archive. Nothing is run or unpacked to disk.
 */
import {
  MISE_ENTRY,
  MISE_PLATFORMS,
  miseArchiveName,
  miseArchiveUrl,
  RAILPACK_SYSTEMS,
  type MiseRelease,
  type RailpackSystem,
} from "../../../src/railpack/release"
import { miseProgram } from "./archive"
import { readChecksums } from "./checksums"
import { get, Stop, type Fetch } from "./fetching"

/**
 * The mise each Railpack version asks for: `core/mise/version.txt` in
 * Railpack's source at that version's tag, which the program embeds.
 * 0.44.0's is the mise `railpack prepare` downloaded on 2026-12-01 (R16;
 * fixtures/node-railpack/plan.macos.md), and its plans name the images
 * `railpack-builder:mise-2026.11.12` and `railpack-runtime:mise-2026.11.12`.
 */
export const MISE_VERSIONS: Readonly<Record<string, string>> = {
  "0.44.0": "2026.11.12",
}

/** The only hosts a download of mise may be sent to. */
export const MISE_HOSTS = [
  "github.com",
  "release-assets.githubusercontent.com",
] as const

/** The release's checksums file, which names each file `./<name>`. */
const SUMS = "SHASUMS256.txt"

/** The program of `system` as the release also holds it, bare: `mise-v<version>-<platform>`. */
const bareName = (system: RailpackSystem, version: string) =>
  `mise-v${version}-${MISE_PLATFORMS[system]}`

/** The version of mise Railpack `railpack` asks for, from `versions`. Throws one line when it is not there. */
export function miseVersionOf(
  railpack: string,
  versions: Readonly<Record<string, string>>
): string {
  const version = Object.hasOwn(versions, railpack)
    ? versions[railpack]
    : undefined
  if (version === undefined)
    throw new Stop(
      `Railpack ${railpack}: pin.ts does not know which mise it asks for; read core/mise/version.txt at v${railpack} in Railpack's source and add it to MISE_VERSIONS in mise.ts`
    )
  return version
}

export type MiseFetch = {
  fetch: Fetch
  /** Collects each host it was sent to. */
  seen: Set<string>
  limits: { checksums: number; archive: number; unpacked: number }
}

const sha256 = (bytes: Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")

/** `downloads.mise` for mise `version`, and the four checked archives for `--keep`. */
export async function fetchMise(
  version: string,
  options: MiseFetch
): Promise<{
  record: MiseRelease
  archives: { name: string; bytes: Uint8Array }[]
}> {
  const download = async (name: string, limit: number) => {
    const got = await get(name, new URL(miseArchiveUrl(version, name)), {
      fetch: options.fetch,
      hosts: MISE_HOSTS,
      limit,
      seen: options.seen,
    })
    if (got.status !== 200)
      throw new Stop(`${name}: the server answered ${got.status}`)
    return got.bytes
  }
  const sums = readChecksums(
    await download(SUMS, options.limits.checksums),
    SUMS,
    "./"
  )
  // Every system's archive, and its program bare, listed before any archive is asked for.
  for (const system of RAILPACK_SYSTEMS)
    for (const name of [
      miseArchiveName(system, version),
      bareName(system, version),
    ])
      if (!sums.has(name))
        throw new Stop(
          `${SUMS}: mise's release has no file for ${system} (${name})`
        )
  const files = {} as MiseRelease["files"]
  const archives: { name: string; bytes: Uint8Array }[] = []
  for (const system of RAILPACK_SYSTEMS) {
    const name = miseArchiveName(system, version)
    const listed = sums.get(name)!
    const bytes = await download(name, options.limits.archive)
    const actual = sha256(bytes)
    if (actual !== listed)
      throw new Stop(
        `${name}: its SHA-256 is ${actual}, and ${SUMS} says ${listed}`
      )
    const program = await miseProgram(name, bytes, options.limits.unpacked)
    const hash = sha256(program.bytes)
    // The release also lists each program bare; the one in the archive must be that one.
    const bare = bareName(system, version)
    if (hash !== sums.get(bare))
      throw new Stop(
        `${name}: its ${MISE_ENTRY} has SHA-256 ${hash}, and ${SUMS} says ${sums.get(bare)} for ${bare}`
      )
    files[system] = {
      name,
      size: bytes.length,
      sha256: actual,
      entry: MISE_ENTRY,
      program: hash,
      programSize: program.bytes.length,
    }
    archives.push({ name, bytes })
  }
  return { record: { version, files }, archives }
}
