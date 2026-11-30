/**
 * The pieces of one strace line that check R16 reads
 * (specs/016-build-from-source, T218; `strace-read.ts` reads the lines):
 * a call's name, its arguments split at their own commas, its result, a
 * quoted string as the bytes it stands for, a file descriptor's `-yy`
 * decoration, a socket address, and the question of a DNS query.
 *
 * How strace prints these is taken from its manual and from what is
 * remembered of its source, not yet from a run (T218's first run is the
 * check of it): a string is `"..."`, followed by `...` when `-s` cut it, with
 * C's escapes (`\n`, `\t`, `\\`, `\"`, octal `\NNN`, and `\xNN`, which `-x`
 * uses for a string holding a byte outside printable ASCII); a descriptor
 * with `-yy` is `3</tmp/x>` or `5<UDP:[10.0.0.2:40000->10.0.0.1:53]>`, with
 * `<` and `>` inside escaped; a socket address is
 * `{sa_family=AF_INET, sin_port=htons(443), sin_addr=inet_addr("1.2.3.4")}`.
 * Anything else is read as not understood, never guessed.
 */

/** The bytes a C string's text stands for, its escapes read. */
export function unescaped(text: string): Uint8Array {
  const bytes: number[] = []
  const named: Record<string, number> = {
    n: 10,
    t: 9,
    r: 13,
    v: 11,
    f: 12,
    a: 7,
    b: 8,
  }
  for (let at = 0; at < text.length; at++) {
    const char = text[at]!
    if (char !== "\\") {
      bytes.push(...new TextEncoder().encode(char))
      continue
    }
    const next = text[at + 1] ?? ""
    const hex = /^x([0-9a-fA-F]{1,2})/.exec(text.slice(at + 1))
    const octal = /^[0-7]{1,3}/.exec(text.slice(at + 1))
    if (hex) {
      bytes.push(parseInt(hex[1]!, 16))
      at += hex[0].length
    } else if (octal) {
      bytes.push(parseInt(octal[0], 8) & 0xff)
      at += octal[0].length
    } else {
      bytes.push(named[next] ?? next.charCodeAt(0))
      at += 1
    }
  }
  return new Uint8Array(bytes)
}

/** `bytes` as text; strace's strings are bytes, read as UTF-8 here. */
export const textOf = (bytes: Uint8Array) => new TextDecoder().decode(bytes)

const STRING = /^"((?:[^"\\]|\\.)*)"(\.\.\.)?$/

/** A quoted argument's bytes, and whether `-s` cut it; undefined for anything else. */
export function stringArg(
  token: string | undefined
): { readonly text: string; readonly cut: boolean } | undefined {
  const found = STRING.exec(token?.trim() ?? "")
  if (!found) return undefined
  return { text: textOf(unescaped(found[1]!)), cut: found[2] !== undefined }
}

/** Every quoted string in `text`, as bytes, in order. */
export function quotedBytes(text: string): Uint8Array[] {
  return [...text.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((found) =>
    unescaped(found[1]!)
  )
}

/**
 * Where the arguments that start at `from` end: the index of the `)` that
 * closes the call, past strings and `-yy` decorations; -1 when the line
 * holds no such `)`.
 */
export function closingParen(text: string, from: number): number {
  let depth = 1
  for (let at = from; at < text.length; at++) {
    const char = text[at]!
    if (char === '"') {
      at = endOfString(text, at)
      if (at < 0) return -1
    } else if (char === "<" && /[0-9A-Za-z_]/.test(text[at - 1] ?? "")) {
      at = endOfDecoration(text, at)
      if (at < 0) return -1
    } else if (char === "(" || char === "[" || char === "{") depth++
    else if (char === ")" || char === "]" || char === "}") {
      depth--
      if (depth === 0) return char === ")" ? at : -1
    }
  }
  return -1
}

function endOfString(text: string, from: number): number {
  for (let at = from + 1; at < text.length; at++) {
    if (text[at] === "\\") at++
    else if (text[at] === '"') return at
  }
  return -1
}

/** The `>` that ends a decoration; the `->` of a socket's two ends is inside it. */
function endOfDecoration(text: string, from: number): number {
  for (let at = from + 1; at < text.length; at++) {
    if (text[at] === "\\") at++
    else if (text[at] === ">" && text[at - 1] !== "-") return at
  }
  return -1
}

/** A decoration's inside, as a regular expression's source: escapes, `->`, anything but `>`. */
export const DECORATION = String.raw`(?:->|\\.|[^>\\])*`

/** `text` split at its own commas, past strings, brackets and decorations, each part trimmed. */
export function splitArgs(text: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let at = 0; at < text.length; at++) {
    const char = text[at]!
    if (char === '"') {
      const end = endOfString(text, at)
      at = end < 0 ? text.length : end
    } else if (char === "<" && /[0-9A-Za-z_]/.test(text[at - 1] ?? "")) {
      const end = endOfDecoration(text, at)
      at = end < 0 ? text.length : end
    } else if (char === "(" || char === "[" || char === "{") depth++
    else if (char === ")" || char === "]" || char === "}") depth--
    else if (char === "," && depth === 0) {
      parts.push(text.slice(start, at).trim())
      start = at + 1
    }
  }
  const last = text.slice(start).trim()
  if (last !== "" || parts.length > 0) parts.push(last)
  return parts
}

/** The strings of an array argument, `["a", "b", ...]`; `...` where strace stopped listing. */
export function stringList(token: string | undefined): string[] | undefined {
  const inner = /^\[(.*)\]$/s.exec(token?.trim() ?? "")
  if (!inner) return undefined
  return splitArgs(inner[1]!).map((item) =>
    item === "..." ? "..." : (stringArg(item)?.text ?? item)
  )
}

/** A descriptor and what `-yy` says it is: `3</tmp/x>` gives `3` and `/tmp/x`. */
export function decorated(
  token: string | undefined
): { readonly base: string; readonly inside?: string } | undefined {
  const found = new RegExp(`^(-?\\d+|AT_FDCWD)(?:<(${DECORATION})>)?$`).exec(
    token?.trim() ?? ""
  )
  if (!found) return undefined
  return found[2] === undefined
    ? { base: found[1]! }
    : { base: found[1]!, inside: textOf(unescaped(found[2])) }
}

/** What a socket descriptor is, from its decoration: `TCP`, `UDPv6`, `UNIX`; `socket` when strace did not say. */
export function transportOf(token: string | undefined): string {
  const inside = decorated(token)?.inside
  if (inside === undefined) return "socket"
  return /^([A-Za-z0-9]+):/.exec(inside)?.[1] ?? "socket"
}

export type Address = {
  readonly family: string
  /** `1.2.3.4:443`, `[2001:db8::1]:443`, `unix:/run/x.sock`, or the family's name. */
  readonly address: string
  readonly port?: number
}

const INET =
  /sa_family=AF_INET, sin_port=htons\((\d+)\), sin_addr=inet_addr\("([^"]*)"\)/g
const INET6 =
  /sa_family=AF_INET6, sin6_port=htons\((\d+)\),[^}]*?inet_pton\(AF_INET6, "([^"]*)"/g
const UNIX = /sa_family=AF_UNIX, sun_path=(@?)"((?:[^"\\]|\\.)*)"/g
const OTHER = /sa_family=(AF_(?!INET\b|INET6\b|UNIX\b)[A-Z0-9_]+)/g

/** Every socket address in `text`, in the order of the families above. */
export function addressesIn(text: string): Address[] {
  const found: Address[] = []
  for (const match of text.matchAll(INET))
    found.push({
      family: "AF_INET",
      address: `${match[2]}:${match[1]}`,
      port: Number(match[1]),
    })
  for (const match of text.matchAll(INET6))
    found.push({
      family: "AF_INET6",
      address: `[${match[2]}]:${match[1]}`,
      port: Number(match[1]),
    })
  for (const match of text.matchAll(UNIX))
    found.push({
      family: "AF_UNIX",
      address: `unix:${match[1]}${textOf(unescaped(match[2]!))}`,
    })
  for (const match of text.matchAll(OTHER))
    found.push({ family: match[1]!, address: match[1]! })
  return found
}

const TYPES: Record<number, string> = {
  1: "A",
  5: "CNAME",
  12: "PTR",
  15: "MX",
  16: "TXT",
  28: "AAAA",
  33: "SRV",
  64: "SVCB",
  65: "HTTPS",
}

/** The first question of a DNS query: its name, lower case, and its type; undefined for anything else. */
export function dnsQuestion(
  bytes: Uint8Array
): { readonly name: string; readonly type: string } | undefined {
  // The header is 12 bytes: a query has the answer bit clear and at least one question.
  if (bytes.length < 17 || (bytes[2]! & 0x80) !== 0) return undefined
  if (((bytes[4]! << 8) | bytes[5]!) === 0) return undefined
  const labels: string[] = []
  let at = 12
  for (;;) {
    const length = bytes[at]
    if (length === undefined || length > 63) return undefined
    at += 1
    if (length === 0) break
    if (at + length > bytes.length) return undefined
    const label = textOf(bytes.subarray(at, at + length))
    if (!/^[A-Za-z0-9_-]+$/.test(label)) return undefined
    labels.push(label.toLowerCase())
    at += length
  }
  if (labels.length === 0 || at + 2 > bytes.length) return undefined
  const code = (bytes[at]! << 8) | bytes[at + 1]!
  return { name: labels.join("."), type: TYPES[code] ?? `type ${code}` }
}
