/**
 * Tars made header by header, for the tests of tar-entries.ts and of mise's
 * half of pin.ts (specs/016-build-from-source, T216): forms `Bun.Archive`
 * does not write, such as a name twice, a link, a PAX path or GNU's long
 * name, and headers spoilt on purpose.
 */

const encode = (text: string) => new TextEncoder().encode(text)

export type Block = {
  name: string
  type?: string
  data?: Uint8Array | string
  prefix?: string
  /** "posix" (ustar, the default), "gnu" (ustar with GNU's magic), or "old" (none). */
  form?: "posix" | "gnu" | "old"
  /** A size field written as given, in place of the data's length. */
  sizeField?: Uint8Array
  /** Spoils the checksum. */
  badSum?: boolean
}

/** One header block, then its data padded to 512 bytes. */
function blockOf(entry: Block): Uint8Array {
  const data =
    typeof entry.data === "string"
      ? encode(entry.data)
      : (entry.data ?? new Uint8Array())
  const header = new Uint8Array(512)
  header.set(encode(entry.name).subarray(0, 100), 0)
  header.set(encode("0000644\0"), 100)
  header.set(encode("0000000\0"), 108)
  header.set(encode("0000000\0"), 116)
  header.set(
    entry.sizeField ?? encode(`${data.length.toString(8).padStart(11, "0")}\0`),
    124
  )
  header.set(encode("00000000000\0"), 136)
  header[156] = (entry.type ?? "0").charCodeAt(0)
  const form = entry.form ?? "posix"
  if (form === "posix") header.set(encode("ustar\x0000"), 257)
  if (form === "gnu") header.set(encode("ustar  \0"), 257)
  if (entry.prefix !== undefined) header.set(encode(entry.prefix), 345)
  header.set(encode("        "), 148)
  let sum = header.reduce((total, byte) => total + byte, 0)
  if (entry.badSum) sum += 1
  header.set(encode(`${sum.toString(8).padStart(6, "0")}\0 `), 148)
  const padded = new Uint8Array(Math.ceil(data.length / 512) * 512)
  padded.set(data)
  return new Uint8Array([...header, ...padded])
}

/** A tar of `blocks`, ended by two empty blocks unless `end` is false. */
export function tarOf(blocks: Block[], end = true): Uint8Array {
  const parts = blocks.map(blockOf)
  if (end) parts.push(new Uint8Array(1024))
  return new Uint8Array(Buffer.concat(parts))
}

/** A PAX record, its length counting itself. */
export function paxRecord(key: string, value: string): string {
  const body = ` ${key}=${value}\n`
  let length = body.length + 1
  while (`${length}${body}`.length !== length) length++
  return `${length}${body}`
}
