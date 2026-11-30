/**
 * Every entry of an unpacked tar, read from its headers in memory
 * (specs/016-build-from-source, T216; research/step2-decisions.md, pick 1):
 * the name as the headers give it (ustar's prefix, a PAX `path` or GNU's long
 * name applied), its kind, its size and where its data starts. Nothing is
 * written and nothing is run. pin.ts lists each mise archive with it, so an
 * archive whose program entry is there twice, or is a link, stops it: Bun's
 * own reader keeps one file of a name and drops links, so it cannot say.
 *
 * Only what a release archive needs is read: the ustar, GNU and older
 * headers, PAX's `path` and `size`, and GNU's long name. A header whose
 * checksum does not match, a field that is not in its form, or data past the
 * end is not a tar archive.
 */
import { Stop } from "./fetching"

export type TarEntry = {
  readonly name: string
  readonly kind: "file" | "folder" | "link" | "hard link" | "other"
  readonly size: number
  /** Where its data starts in the tar. */
  readonly offset: number
}

const BLOCK = 512
const ascii = new TextDecoder("latin1")
const utf8 = new TextDecoder("utf-8", { fatal: true })

/** The text of a header field, to its first NUL. */
function text(header: Uint8Array, from: number, length: number): string {
  const field = header.subarray(from, from + length)
  const end = field.indexOf(0)
  return utf8.decode(end < 0 ? field : field.subarray(0, end))
}

/** An octal field, spaces and NULs around it allowed; undefined when it is not one. */
function octal(header: Uint8Array, from: number, length: number) {
  const field = ascii.decode(header.subarray(from, from + length))
  const digits = field.replace(/^[ \0]+|[ \0]+$/g, "")
  if (!/^[0-7]{1,12}$/.test(digits)) return undefined
  return parseInt(digits, 8)
}

/** PAX's `path` and `size` from an extended header's data; the others are left. */
function paxFields(data: Uint8Array): { path?: string; size?: number } {
  const found: { path?: string; size?: number } = {}
  let at = 0
  while (at < data.length) {
    const space = data.indexOf(0x20, at)
    const digits = space < 0 ? "" : ascii.decode(data.subarray(at, space))
    const length = /^[1-9][0-9]{0,8}$/.test(digits) ? Number(digits) : 0
    if (length <= space - at + 1)
      throw new Error("a PAX record that is not in its form")
    const record = data.subarray(space + 1, at + length)
    if (at + length > data.length || record.at(-1) !== 0x0a)
      throw new Error("a PAX record that is not in its form")
    const body = utf8.decode(record.subarray(0, -1))
    const equals = body.indexOf("=")
    if (equals < 1) throw new Error("a PAX record that is not in its form")
    const [key, value] = [body.slice(0, equals), body.slice(equals + 1)]
    if (key === "path") found.path = value
    if (key === "size") {
      if (!/^(?:0|[1-9][0-9]{0,15})$/.test(value))
        throw new Error("a PAX size that is not a number")
      found.size = Number(value)
    }
    at += length
  }
  return found
}

const KINDS: Record<string, TarEntry["kind"]> = {
  "0": "file",
  "\0": "file",
  "7": "file",
  "5": "folder",
  "2": "link",
  "1": "hard link",
}

function list(tar: Uint8Array, maxEntries: number, what: string): TarEntry[] {
  const entries: TarEntry[] = []
  let next: { path?: string; size?: number; longName?: string } = {}
  let at = 0
  while (at + BLOCK <= tar.length) {
    const header = tar.subarray(at, at + BLOCK)
    if (header.every((byte) => byte === 0)) break
    let sum = 0
    for (let i = 0; i < BLOCK; i++)
      sum += i >= 148 && i < 156 ? 0x20 : header[i]!
    if (octal(header, 148, 8) !== sum) throw new Error("a checksum")
    const type = String.fromCharCode(header[156]!)
    const posix = ascii.decode(header.subarray(257, 265)) === "ustar\x0000"
    const headerSize = octal(header, 124, 12)
    if (headerSize === undefined) throw new Error("a size")
    // An extended header's own data is its header's size; the entry after it takes PAX's.
    const extended = "xgLK".includes(type)
    const size = extended ? headerSize : (next.size ?? headerSize)
    const offset = at + BLOCK
    if (offset + size > tar.length) throw new Error("data past the end")
    const data = tar.subarray(offset, offset + size)
    at = offset + Math.ceil(size / BLOCK) * BLOCK
    if (type === "x") next = { ...next, ...paxFields(data) }
    else if (type === "L") next.longName = text(data, 0, data.length)
    else if (type !== "g" && type !== "K") {
      const prefix = posix ? text(header, 345, 155) : ""
      const name =
        next.path ??
        next.longName ??
        (prefix === "" ? "" : `${prefix}/`) + text(header, 0, 100)
      if (entries.length === maxEntries)
        throw new Stop(`${what}: it holds more than ${maxEntries} entries`)
      entries.push({ name, kind: KINDS[type] ?? "other", size, offset })
      next = {}
    }
  }
  if (Object.keys(next).length > 0) throw new Error("a header with no entry")
  if (entries.length === 0) throw new Error("no entry")
  return entries
}

/** Each entry of `tar`, in its order; `what` names the archive in the one line it stops with. */
export function tarEntries(
  what: string,
  tar: Uint8Array,
  maxEntries = 4096
): TarEntry[] {
  try {
    return list(tar, maxEntries, what)
  } catch (error) {
    if (error instanceof Stop) throw error
    throw new Stop(`${what}: it is not a tar archive`)
  }
}
