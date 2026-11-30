/**
 * The release's `checksums.txt`, read in exactly its form, and the archive
 * of each system chosen from it (specs/016-build-from-source, T214; check R6:
 * the release has a file for each of the four systems).
 */
import {
  archiveNames,
  RAILPACK_SYSTEMS,
  type RailpackSystem,
} from "../../../src/railpack/release"
import { cleaned, Stop } from "./fetching"

/** One line: 64 lowercase hex characters, two spaces, a plain file name. */
const LINE = /^[0-9a-f]{64} {2}[A-Za-z0-9][A-Za-z0-9._+-]{0,199}$/
const MAX_LINES = 512

/** Each name of `checksums.txt` with its SHA-256. Throws one line when the file is not in its form. */
export function readChecksums(bytes: Uint8Array): Map<string, string> {
  let text: string
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    throw new Stop("checksums.txt: it is not UTF-8 text")
  }
  if (text === "") throw new Stop("checksums.txt: it is empty")
  const lines = text.split("\n")
  if (lines.at(-1) === "") lines.pop()
  if (lines.length > MAX_LINES)
    throw new Stop(`checksums.txt: more than ${MAX_LINES} lines`)
  const sums = new Map<string, string>()
  for (const [index, line] of lines.entries()) {
    if (!LINE.test(line))
      throw new Stop(
        `checksums.txt: line ${index + 1} is not "<sha256>  <name>"`
      )
    const name = line.slice(66)
    if (sums.has(name))
      throw new Stop(`checksums.txt: it lists ${cleaned(name)} twice`)
    sums.set(name, line.slice(0, 64))
  }
  return sums
}

/**
 * The archive of each system in `sums`: the first of the names the pin
 * accepts for it (`archiveNames`) that the release lists. A system with none
 * stops it (R6).
 */
export function chooseArchives(
  sums: ReadonlyMap<string, string>,
  version: string
): Record<RailpackSystem, { name: string; sha256: string }> {
  const chosen = {} as Record<RailpackSystem, { name: string; sha256: string }>
  for (const system of RAILPACK_SYSTEMS) {
    const names = archiveNames(system, version)
    const name = names.find((each) => sums.has(each))
    if (name === undefined)
      throw new Stop(
        `checksums.txt: the release has no file for ${system} (${names.join(", ")})`
      )
    chosen[system] = { name, sha256: sums.get(name)! }
  }
  return chosen
}
