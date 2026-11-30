/**
 * The `railpack` program inside a release archive whose checksum already
 * matched (specs/016-build-from-source, T214; contracts/cli.md CL10, "The
 * check"): unpacked in memory to a bound, opened with `Bun.Archive`, and only
 * the entry named exactly `railpack` taken. Nothing is written to disk and
 * nothing is run; the caller hashes the bytes.
 */
import { sizeWords, Stop } from "./fetching"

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
