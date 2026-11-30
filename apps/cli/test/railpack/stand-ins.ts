/**
 * Stand-ins for the tests of Railpack on this machine
 * (specs/016-build-from-source, tasks T236 to T238): a release of Railpack
 * and of mise made in the test, a pin of its real checksums, and a fetch
 * that answers for GitHub and its download host from a table, as the real
 * release redirects, so nothing reaches the network. The test pin's shape is
 * test-pin.ts's; only its sizes and checksums are made here.
 */
import {
  miseArchiveName,
  miseArchiveUrl,
  RAILPACK_SYSTEMS,
  readRailpackRelease,
  type RailpackRelease,
  type RailpackSystem,
} from "../../src/railpack/release"
import { RAILPACK_RELEASES } from "../../src/railpack/kept"
import type { Fetch } from "../../src/version/newest"
import { testPin, type Pin } from "./test-pin"

const text = (value: string) => new TextEncoder().encode(value)
export const sha256 = (bytes: Uint8Array): string =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")

/** A gzip tar of `entries`, as both releases hold them. */
export async function archiveOf(
  entries: Record<string, string | Uint8Array>
): Promise<Uint8Array> {
  return new Uint8Array(
    await new Bun.Archive(entries, { compress: "gzip" }).bytes()
  )
}

/** A release of the stand-in: the pin, each program and each archive by its address. */
export type Release = {
  readonly pin: RailpackRelease
  readonly railpack: Readonly<Record<RailpackSystem, Uint8Array>>
  readonly mise: Readonly<Record<RailpackSystem, Uint8Array>>
  /** Each archive by the address the pin makes for it. */
  readonly files: Map<string, Uint8Array>
}

/** The address of Railpack's archive for `system` in `pin`. */
export const railpackUrl = (pin: RailpackRelease, system: RailpackSystem) =>
  `${RAILPACK_RELEASES}/v${pin.version}/${pin.files[system].name}`
/** The address of mise's archive for `system` in `pin`. */
export const miseUrl = (pin: RailpackRelease, system: RailpackSystem) =>
  miseArchiveUrl(
    pin.downloads.mise.version,
    pin.downloads.mise.files[system].name
  )

/**
 * A release with an archive of each program for each system, and the pin of
 * their real checksums. `railpack`, when given, is the stand-in program of
 * every system (a shell script a test runs); else a script that does nothing.
 */
export async function standInRelease(
  railpackProgram?: string
): Promise<Release> {
  const raw = structuredClone(testPin()) as Pin
  const railpack = {} as Record<RailpackSystem, Uint8Array>
  const mise = {} as Record<RailpackSystem, Uint8Array>
  const archives = new Map<RailpackSystem, [Uint8Array, Uint8Array]>()
  for (const system of RAILPACK_SYSTEMS) {
    railpack[system] = text(
      railpackProgram ?? `#!/bin/sh\n# railpack for ${system}\n`.repeat(40)
    )
    mise[system] = text(`the mise program for ${system}\n`.repeat(300))
    const railpackArchive = await archiveOf({
      railpack: railpack[system],
      LICENSE: "MIT\n",
    })
    const miseArchive = await archiveOf({
      "mise/bin/mise": mise[system],
      "mise/README.md": "mise\n",
    })
    archives.set(system, [railpackArchive, miseArchive])
    Object.assign(raw.files[system]!, {
      size: railpackArchive.length,
      sha256: sha256(railpackArchive),
      program: sha256(railpack[system]),
    })
    Object.assign(raw.downloads.mise.files[system]!, {
      name: miseArchiveName(system, "2026.11.12"),
      size: miseArchive.length,
      sha256: sha256(miseArchive),
      program: sha256(mise[system]),
      programSize: mise[system].length,
    })
  }
  const pin = readRailpackRelease(raw)
  if (pin === undefined) throw new Error("the stand-in pin does not read")
  const files = new Map<string, Uint8Array>()
  for (const system of RAILPACK_SYSTEMS) {
    const [railpackArchive, miseArchive] = archives.get(system)!
    files.set(railpackUrl(pin, system), railpackArchive)
    files.set(miseUrl(pin, system), miseArchive)
  }
  return { pin, railpack, mise, files }
}

/** Where the stand-in's GitHub sends a download: the download host, as R16 saw it. */
const ASSETS = "https://release-assets.githubusercontent.com/asset/"

/** A fetch that serves `files` as GitHub does, redirecting each to its download host; `asked` lists every address asked. */
export function releaseFetch(files: ReadonlyMap<string, Uint8Array>): {
  fetch: Fetch
  asked: string[]
} {
  const asked: string[] = []
  const byAsset = new Map<string, Uint8Array>()
  let n = 0
  const assetOf = new Map<string, string>()
  for (const [url, bytes] of files) {
    const asset = `${ASSETS}${n++}`
    assetOf.set(url, asset)
    byAsset.set(asset, bytes)
  }
  return {
    asked,
    fetch: async (url) => {
      asked.push(url)
      const asset = assetOf.get(url)
      if (asset !== undefined)
        return new Response(null, { status: 302, headers: { location: asset } })
      const bytes = byAsset.get(url)
      return bytes === undefined
        ? new Response("not found", { status: 404 })
        : new Response(bytes)
    },
  }
}
