/**
 * The tar lister of tar-entries.ts (specs/016-build-from-source, T216;
 * research/step2-decisions.md, pick 1): every entry of an unpacked tar, by
 * its name as the headers give it, with its kind, size and place, read in
 * memory and never written. Tars are made here, by Bun.Archive and header by
 * header; nothing is fetched or run.
 */
import { describe, expect, test } from "bun:test"

import { Stop } from "./fetching"
import { paxRecord, tarOf } from "./tar-blocks"
import { tarEntries } from "./tar-entries"

const encode = (text: string) => new TextEncoder().encode(text)

/** The text of an entry's data in `tar`. */
const dataOf = (tar: Uint8Array, entry: { offset: number; size: number }) =>
  new TextDecoder().decode(
    tar.subarray(entry.offset, entry.offset + entry.size)
  )

/** The one line `tarEntries` stops with for `tar`. */
function stopLine(tar: Uint8Array): string {
  try {
    tarEntries("x.tar.gz", tar)
  } catch (error) {
    expect(error).toBeInstanceOf(Stop)
    return (error as Stop).message
  }
  throw new Error("tarEntries did not stop")
}

describe("tarEntries lists every entry (pick 1, T216)", () => {
  test("a tar Bun.Archive makes: each file by name, size and place", async () => {
    const tar = new Uint8Array(
      await new Bun.Archive({
        "mise/bin/mise": "the program\n",
        "mise/README.md": "read me\n".repeat(100),
        "mise/share/fish/vendor_conf.d/mise-activate.fish": "",
      }).bytes()
    )
    const entries = tarEntries("x.tar.gz", tar)
    const files = entries.filter((entry) => entry.kind === "file")
    expect(files.map((entry) => entry.name).sort()).toEqual([
      "mise/README.md",
      "mise/bin/mise",
      "mise/share/fish/vendor_conf.d/mise-activate.fish",
    ])
    const program = files.find((entry) => entry.name === "mise/bin/mise")!
    expect(program.size).toBe(12)
    expect(dataOf(tar, program)).toBe("the program\n")
  })

  test("each kind, by its type flag, and a folder's name as written", () => {
    const tar = tarOf([
      { name: "mise/", type: "5" },
      { name: "mise/bin/mise", data: "program" },
      { name: "mise/bin/old", type: "\0", data: "old form" },
      { name: "mise/bin/link", type: "2" },
      { name: "mise/bin/hard", type: "1" },
      { name: "mise/fifo", type: "6" },
      { name: "mise/contiguous", type: "7", data: "c" },
    ])
    expect(
      tarEntries("x.tar.gz", tar).map(({ name, kind, size }) => [
        name,
        kind,
        size,
      ])
    ).toEqual([
      ["mise/", "folder", 0],
      ["mise/bin/mise", "file", 7],
      ["mise/bin/old", "file", 8],
      ["mise/bin/link", "link", 0],
      ["mise/bin/hard", "hard link", 0],
      ["mise/fifo", "other", 0],
      ["mise/contiguous", "file", 1],
    ])
  })

  test("a name made long by ustar's prefix, by a PAX path, and by GNU's long name", () => {
    const long = `mise/${"d".repeat(120)}/mise`
    const tar = tarOf([
      { name: "bin/mise", prefix: "mise", data: "prefixed" },
      {
        name: "PaxHeaders/x",
        type: "x",
        data: paxRecord("path", long) + paxRecord("mtime", "1"),
      },
      { name: "short-name", data: "pax" },
      { name: "././@LongLink", type: "L", form: "gnu", data: `${long}2\0` },
      { name: "short-gnu", form: "gnu", data: "gnu" },
      { name: "PaxHeaders/g", type: "g", data: paxRecord("comment", "x") },
      { name: "after", data: "plain" },
    ])
    const entries = tarEntries("x.tar.gz", tar)
    expect(entries.map((entry) => [entry.name, dataOf(tar, entry)])).toEqual([
      ["mise/bin/mise", "prefixed"],
      [long, "pax"],
      [`${long}2`, "gnu"],
      ["after", "plain"],
    ])
  })

  test("GNU's magic: the prefix field is not a prefix", () => {
    const tar = tarOf([
      { name: "bin/mise", prefix: "mise", form: "gnu", data: "g" },
    ])
    expect(tarEntries("x.tar.gz", tar).map((entry) => entry.name)).toEqual([
      "bin/mise",
    ])
  })

  test("a PAX size is the data's size", () => {
    const tar = tarOf([
      { name: "PaxHeaders/x", type: "x", data: paxRecord("size", "5") },
      {
        name: "mise/bin/mise",
        data: "12345",
        sizeField: encode("00000000000\0"),
      },
      { name: "next", data: "n" },
    ])
    expect(
      tarEntries("x.tar.gz", tar).map((entry) => [
        entry.name,
        dataOf(tar, entry),
      ])
    ).toEqual([
      ["mise/bin/mise", "12345"],
      ["next", "n"],
    ])
  })

  test("a name twice is listed twice, in the order of the tar", () => {
    const tar = tarOf([
      { name: "mise/bin/mise", data: "first" },
      { name: "mise/bin/mise", data: "second" },
    ])
    expect(
      tarEntries("x.tar.gz", tar).map((entry) => dataOf(tar, entry))
    ).toEqual(["first", "second"])
  })

  test("a tar with no end blocks ends where its data ends", () => {
    const tar = tarOf([{ name: "mise/bin/mise", data: "p" }], false)
    expect(tarEntries("x.tar.gz", tar).map((entry) => entry.name)).toEqual([
      "mise/bin/mise",
    ])
  })
})

describe("tarEntries stops with one line (pick 1, T216)", () => {
  const notTar = "x.tar.gz: it is not a tar archive"

  test("a header whose checksum does not match", () => {
    expect(stopLine(tarOf([{ name: "a", data: "a", badSum: true }]))).toBe(
      notTar
    )
  })

  test("data that runs past the end, or a header cut short", () => {
    const tar = tarOf([{ name: "a", data: "a".repeat(1000) }], false)
    expect(stopLine(tar.subarray(0, 1024))).toBe(notTar)
    expect(stopLine(tar.subarray(0, 300))).toBe(notTar)
  })

  test("a size field that is not octal, or in base 256", () => {
    expect(
      stopLine(tarOf([{ name: "a", sizeField: encode("0000000009x\0") }]))
    ).toBe(notTar)
    const base256 = new Uint8Array(12)
    base256[0] = 0x80
    base256[11] = 1
    expect(stopLine(tarOf([{ name: "a", sizeField: base256 }]))).toBe(notTar)
  })

  test("a PAX header that is not in its form, or names a size that is not a number", () => {
    for (const data of [
      "garbage",
      "99 path=x\n",
      paxRecord("size", "-1"),
      paxRecord("size", "1e3"),
    ])
      expect({
        data,
        line: stopLine(
          tarOf([
            { name: "PaxHeaders/x", type: "x", data },
            { name: "a", data: "a" },
          ])
        ),
      }).toEqual({ data, line: notTar })
  })

  test("an extended header with no entry after it", () => {
    expect(
      stopLine(
        tarOf([
          { name: "PaxHeaders/x", type: "x", data: paxRecord("path", "a") },
        ])
      )
    ).toBe(notTar)
  })

  test("no entry at all", () => {
    expect(stopLine(new Uint8Array(1024))).toBe(notTar)
    expect(stopLine(new Uint8Array())).toBe(notTar)
  })

  test("more entries than its bound", () => {
    const tar = tarOf(
      Array.from({ length: 5 }, (_, i) => ({ name: `f${i}`, data: "x" }))
    )
    expect(() => tarEntries("x.tar.gz", tar, 4)).toThrow(
      "x.tar.gz: it holds more than 4 entries"
    )
    expect(tarEntries("x.tar.gz", tar, 5)).toHaveLength(5)
  })
})
