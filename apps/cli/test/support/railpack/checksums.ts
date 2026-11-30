/**
 * A release's checksums file, read in exactly its form, and the archive of
 * each system chosen from Railpack's (specs/016-build-from-source, T214;
 * check R6: the release has a file for each of the four systems). Railpack's
 * `checksums.txt` names each file bare; mise's `SHASUMS256.txt` names each
 * `./<name>` (seen on 2026.11.12's release, 2026-12-01; pick 1).
 */
import {
  archiveNames,
  RAILPACK_SYSTEMS,
  type RailpackSystem,
} from "../../../src/railpack/release"
import { cleaned, Stop } from "./fetching"

/** One line: 64 lowercase hex characters, two spaces, the form's prefix, a plain file name. */
const lineForm = (prefix: "" | "./") =>
  new RegExp(
    `^[0-9a-f]{64} {2}${prefix.replace(".", "\\.")}[A-Za-z0-9][A-Za-z0-9._+-]{0,199}$`
  )
const MAX_LINES = 512

/**
 * Each name of the checksums file `file` with its SHA-256, the name without
 * the form's prefix. Throws one line when the file is not in its form.
 */
export function readChecksums(
  bytes: Uint8Array,
  file = "checksums.txt",
  prefix: "" | "./" = ""
): Map<string, string> {
  let text: string
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    throw new Stop(`${file}: it is not UTF-8 text`)
  }
  if (text === "") throw new Stop(`${file}: it is empty`)
  const lines = text.split("\n")
  if (lines.at(-1) === "") lines.pop()
  if (lines.length > MAX_LINES)
    throw new Stop(`${file}: more than ${MAX_LINES} lines`)
  const form = lineForm(prefix)
  const sums = new Map<string, string>()
  for (const [index, line] of lines.entries()) {
    if (!form.test(line))
      throw new Stop(
        `${file}: line ${index + 1} is not "<sha256>  ${prefix}<name>"`
      )
    const name = line.slice(66 + prefix.length)
    if (sums.has(name))
      throw new Stop(`${file}: it lists ${cleaned(name)} twice`)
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
