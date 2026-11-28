/**
 * `withTime`, item 14 (A) as check L4b settled it on 2026-11-28
 * (specs/016-build-from-source, contracts/core.md CO5; runner.md RB7): the
 * runner gives each header the build's start time as it streams the checked
 * pack to the builder. Only the time and the checksum change, and the
 * checker refuses a header so changed, which is why it is used only after
 * the check.
 */
import { describe, expect, test } from "bun:test"

import { concat, toHex, utf8 } from "../../src/crypto/encoding"
import { hash } from "../../src/crypto/hash"
import { createPackChecker } from "../../src/pack/check"
import {
  createTarWriter,
  header,
  PACK_TIME,
  withTime,
  type TarEntry,
} from "../../src/pack/tar"
import { CoreError } from "../../src/protocol/result"
import { readUstar } from "./ustar-reader"

// The build's start, in whole seconds: 2026-11-28T09:30:00Z.
const START = 1795858200

function codeOf(run: () => unknown): string | undefined {
  try {
    run()
  } catch (error) {
    return error instanceof CoreError ? error.code : "not a CoreError"
  }
  return undefined
}

/** The ustar checksum, worked out here apart from the code under test. */
function checksumOf(block: Uint8Array): number {
  let sum = 0
  for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 0x20 : block[i]!
  return sum
}

/** The offsets at which two blocks differ. */
function differing(a: Uint8Array, b: Uint8Array): number[] {
  const out: number[] = []
  for (let i = 0; i < 512; i++) if (a[i] !== b[i]) out.push(i)
  return out
}

const ENTRIES: TarEntry[] = [
  { name: "hello.txt", kind: "file", mode: 0o644, size: 5 },
  { name: "src/", kind: "folder", mode: 0o755, size: 0 },
  {
    name: `${"d".repeat(60)}/${"e".repeat(60)}/${"f".repeat(30)}`,
    kind: "file",
    mode: 0o755,
    size: 1000,
  },
  {
    name: `${"p".repeat(150)}/${"q".repeat(98)}/`,
    kind: "folder",
    mode: 0o755,
    size: 0,
  },
]

describe("withTime: the same header with another time (CO5, item 14 (A))", () => {
  test("only the mtime and checksum bytes differ, and the checksum verifies", () => {
    for (const entry of ENTRIES) {
      const before = header(entry)
      const after = withTime(before, START)
      expect(after).toHaveLength(512)
      const changed = differing(before, after)
      expect([entry.name, changed.length > 0]).toEqual([entry.name, true])
      expect(changed.every((at) => at >= 136 && at < 156)).toBe(true)
      expect(after.subarray(136, 148)).toEqual(
        utf8(`${START.toString(8).padStart(11, "0")}\0`)
      )
      const written = parseInt(
        new TextDecoder().decode(after.subarray(148, 154)),
        8
      )
      expect(written).toBe(checksumOf(after))
      expect(after.subarray(154, 156)).toEqual(utf8("\0 "))
    }
  })

  test("the header given is left as it was", () => {
    const before = header(ENTRIES[0]!)
    const copy = before.slice()
    withTime(before, START)
    expect(before).toEqual(copy)
  })

  test("the pack's own time gives the same bytes back", () => {
    for (const entry of ENTRIES)
      expect(withTime(header(entry), PACK_TIME)).toEqual(header(entry))
  })

  test("0 and the largest time 11 octal digits hold are taken", () => {
    const largest = 8 ** 11 - 1
    expect(withTime(header(ENTRIES[0]!), 0).subarray(136, 148)).toEqual(
      utf8("00000000000\0")
    )
    expect(withTime(header(ENTRIES[0]!), largest).subarray(136, 148)).toEqual(
      utf8("77777777777\0")
    )
  })
})

/** A small pack, written by the writer, with every header given `seconds`. */
function packAt(seconds?: number): { plain: Uint8Array; timed: Uint8Array } {
  const writer = createTarWriter()
  const plain: Uint8Array[] = []
  const timed: Uint8Array[] = []
  const both = (bytes: Uint8Array, stamp = false) => {
    plain.push(bytes)
    timed.push(
      stamp && seconds !== undefined ? withTime(bytes, seconds) : bytes
    )
  }
  both(
    writer.begin({ name: "Dockerfile", kind: "file", mode: 0o644, size: 13 }),
    true
  )
  both(writer.data(utf8("FROM scratch\n")))
  both(writer.finish())
  both(
    writer.begin({ name: "src/", kind: "folder", mode: 0o755, size: 0 }),
    true
  )
  both(writer.finish())
  both(
    writer.begin({ name: "src/run.sh", kind: "file", mode: 0o755, size: 600 }),
    true
  )
  both(writer.data(new Uint8Array(600).fill(0x61)))
  both(writer.finish())
  both(writer.end())
  return { plain: concat(...plain), timed: concat(...timed) }
}

describe("a pack whose headers carry the build's start", () => {
  test("the test's second reader reads the new time, and every other field and the data as before", () => {
    const { plain, timed } = packAt(START)
    const before = readUstar(plain)
    const after = readUstar(timed)
    expect(after.endBlocks).toBe(2)
    expect(after.after).toBe(0)
    expect(after.entries.map(({ mtime }) => mtime)).toEqual([
      START,
      START,
      START,
    ])
    expect(before.entries.map(({ mtime }) => mtime)).toEqual([
      PACK_TIME,
      PACK_TIME,
      PACK_TIME,
    ])
    expect(after.entries).toEqual(
      before.entries.map((entry) => ({ ...entry, mtime: START }))
    )
    expect(timed).toHaveLength(plain.length)
  })

  test("createPackChecker refuses a header so changed, so it is used only after the check", () => {
    const { plain, timed } = packAt(START)
    const signedPlain = createPackChecker({
      size: plain.length,
      hash: toHex(hash("zekno/v1/pack", plain)),
    })
    expect(signedPlain.write(plain).ok).toBe(true)
    expect(signedPlain.end().ok).toBe(true)
    // Even signed as it is, the timed pack is not the one form.
    const signedTimed = createPackChecker({
      size: timed.length,
      hash: toHex(hash("zekno/v1/pack", timed)),
    })
    const written = signedTimed.write(timed)
    expect(written.ok).toBe(false)
    if (written.ok) return
    expect(written.error.code).toBe("pack_mismatch")
    expect(written.error.message).toContain(
      "a header differs from the one form"
    )
  })
})

describe("withTime refuses what is not a header of the one form", () => {
  const good = () => header(ENTRIES[0]!)

  test("a block that is not 512 bytes", () => {
    for (const block of [
      new Uint8Array(0),
      good().subarray(0, 511),
      concat(good(), new Uint8Array(1)),
    ])
      expect(codeOf(() => withTime(block, START))).toBe("invalid_argument")
  })

  test("a zero block, and a block of other bytes", () => {
    expect(codeOf(() => withTime(new Uint8Array(512), START))).toBe(
      "invalid_argument"
    )
    expect(codeOf(() => withTime(new Uint8Array(512).fill(0x30), START))).toBe(
      "invalid_argument"
    )
  })

  test("a header with any field changed, its checksum made again or not", () => {
    const changes: Array<[offset: number, text: string]> = [
      [108, "0001750\0"], // uid 1000
      [136, "14000000000\0"], // another time
      [156, "2"], // a link
      [257, "ustar "], // the GNU magic
      [100, "0000600\0"], // mode 0600
      [148, "000000\0 "], // a wrong checksum
    ]
    for (const [offset, text] of changes) {
      const block = good()
      block.set(utf8(text), offset)
      expect([offset, codeOf(() => withTime(block, START))]).toEqual([
        offset,
        "invalid_argument",
      ])
      if (offset === 148) continue
      block.fill(0x20, 148, 156)
      block.set(
        utf8(`${checksumOf(block).toString(8).padStart(6, "0")}\0 `),
        148
      )
      expect([offset, codeOf(() => withTime(block, START))]).toEqual([
        offset,
        "invalid_argument",
      ])
    }
  })

  test("a header already given another time", () => {
    const timed = withTime(good(), START)
    expect(codeOf(() => withTime(timed, START + 1))).toBe("invalid_argument")
  })

  test("a time that is not a whole number of seconds 11 octal digits hold", () => {
    for (const seconds of [
      -1,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      8 ** 11,
      "1795858200" as unknown as number,
    ])
      expect([seconds, codeOf(() => withTime(good(), seconds))]).toEqual([
        seconds,
        "invalid_argument",
      ])
  })
})
