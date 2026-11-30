/**
 * The program inside a release archive whose checksum already matched
 * (specs/016-build-from-source, T214, T216; contracts/cli.md CL10, "The
 * check"; research/step2-decisions.md, pick 1): unpacked in memory to a
 * bound and only one entry taken, by its exact name: `railpack` from
 * Railpack's archive, opened with `Bun.Archive`, and `mise/bin/mise` from
 * mise's, the entry Railpack's own extraction takes (`core/mise/install.go`
 * at v0.44.0), once the tar's headers show it is there once and is a file.
 * Nothing is written to disk and nothing is run; the caller hashes the bytes.
 */
import { MISE_ENTRY } from "../../../src/railpack/release"
import { sizeWords, Stop } from "./fetching"
import { tarEntries, type TarEntry } from "./tar-entries"

/** gzip unpacked in memory, stopping as soon as it passes `limit`: a small file can stand for a huge one. */
async function gunzip(
  name: string,
  packed: Uint8Array,
  limit: number
): Promise<Uint8Array> {
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    const stream = new Blob([packed])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"))
    for await (const chunk of stream) {
      size += chunk.length
      if (size > limit)
        throw new Stop(`${name}: it unpacks to more than ${sizeWords(limit)}`)
      chunks.push(chunk)
    }
  } catch (error) {
    if (error instanceof Stop) throw error
    throw new Stop(`${name}: it is not a gzip file`)
  }
  if (size === 0) throw new Stop(`${name}: it is not a gzip file`)
  return new Uint8Array(Buffer.concat(chunks))
}

/** The bytes of the archive's `railpack` entry. Throws one line when the archive holds none. */
export async function railpackProgram(
  name: string,
  archive: Uint8Array,
  unpackedLimit: number
): Promise<Uint8Array> {
  const tar = await gunzip(name, archive, unpackedLimit)
  let files: Map<string, File>
  try {
    // Regular files only: a link named railpack is not one, nor is ./railpack or bin/railpack.
    files = await new Bun.Archive(tar).files("railpack")
  } catch {
    throw new Stop(`${name}: it is not a tar archive`)
  }
  const program = files.get("railpack")
  if (program === undefined) throw new Stop(`${name}: it has no railpack entry`)
  const bytes = new Uint8Array(await program.arrayBuffer())
  if (bytes.length === 0) throw new Stop(`${name}: its railpack entry is empty`)
  return bytes
}

const sha256 = (bytes: Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")

/** mise's program from its archive, and every entry the archive holds. */
export type MiseProgram = {
  readonly bytes: Uint8Array
  readonly entries: readonly TarEntry[]
}

/**
 * The bytes of the archive's `mise/bin/mise` entry: there exactly once, a
 * file, not empty, and the same bytes `Bun.Archive` gives for it, as zekno
 * takes a program from an archive (CL10). Throws one line otherwise.
 */
export async function miseProgram(
  name: string,
  archive: Uint8Array,
  unpackedLimit: number
): Promise<MiseProgram> {
  const tar = await gunzip(name, archive, unpackedLimit)
  const entries = tarEntries(name, tar)
  const found = entries.filter((entry) => entry.name === MISE_ENTRY)
  if (found.length === 0)
    throw new Stop(`${name}: it has no ${MISE_ENTRY} entry`)
  if (found.length > 1)
    throw new Stop(`${name}: it has ${found.length} ${MISE_ENTRY} entries`)
  const entry = found[0]!
  if (entry.kind !== "file")
    throw new Stop(`${name}: its ${MISE_ENTRY} entry is a ${entry.kind}`)
  if (entry.size === 0)
    throw new Stop(`${name}: its ${MISE_ENTRY} entry is empty`)
  const bytes = tar.slice(entry.offset, entry.offset + entry.size)
  let read: File | undefined
  try {
    read = (await new Bun.Archive(tar).files(MISE_ENTRY)).get(MISE_ENTRY)
  } catch {
    read = undefined
  }
  if (
    read === undefined ||
    sha256(new Uint8Array(await read.arrayBuffer())) !== sha256(bytes)
  )
    throw new Stop(
      `${name}: Bun.Archive does not give the ${MISE_ENTRY} its headers name`
    )
  return { bytes, entries }
}
