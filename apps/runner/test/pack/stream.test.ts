/**
 * The checked pack streamed again to the builder (specs/016-build-from-
 * source, T079, T080; contracts/runner.md RB7 "Standard input"; core.md CO5
 * `withTime`; item 14 (A), as check L4b settled it on 2026-11-28): each
 * piece's fingerprint checked on its sealed bytes before it is opened, no
 * byte of a piece that no longer matches given, and every header given the
 * build's start time with a checksum that verifies, the data unchanged.
 * Everything runs in this process (`support/client-packs.ts`); the client
 * that reads the bytes is `test/builder/run.test.ts`'s. Real Docker: L4b.
 */
import { describe, expect, test } from "bun:test"
import { LIMITS, sealPiece } from "@workspace/core"
import { readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { streamPack } from "../../src/pack/stream"
import {
  checksumHolds,
  headerOffsets,
  headerTime,
  placedBuild,
  timedTar,
  type PlacedBuild,
} from "../support/client-packs"
import { file, folder, project } from "../support/code-packs"

const TIME = 1_764_288_000 // 2025-11-28 00:00:00 UTC

/** Streams `w`'s build, keeping each write; `accept` says whether the reader is still there. */
async function streamed(
  w: PlacedBuild,
  accept: (index: number) => boolean = () => true
) {
  const writes: Uint8Array[] = []
  const result = await streamPack(
    {
      dir: w.home,
      app: "web",
      verified: w.verified,
      build: w.build,
      serverSecretKey: w.keys.secretKey,
      time: TIME,
    },
    async (bytes) => {
      if (!accept(writes.length)) return false
      writes.push(bytes.slice())
      return true
    }
  )
  const bytes: Uint8Array = new Uint8Array(Buffer.concat(writes))
  return { result, writes, bytes }
}

/** A project of two pieces: 8 MiB of zeros, then a little more. */
const twoPieces = () => [
  ...project(),
  file("zeros.bin", new Uint8Array(LIMITS.chunkBytes)),
  file("zz.txt", "after the first piece\n"),
]

describe("streamPack (the second pass)", () => {
  test("every header carries the build's start time and a checksum that verifies, and the data equals the pack's", async () => {
    const w = await placedBuild([
      ...project(),
      folder("empty/"),
      file("empty.txt", ""),
      file("exact.bin", new Uint8Array(512).fill(7)),
    ])
    const { result, bytes } = await streamed(w)
    expect(result).toBe("all")
    expect(bytes.length).toBe(w.pack.tar.length)
    const offsets = headerOffsets(bytes)
    expect(offsets).toEqual(headerOffsets(w.pack.tar))
    // The project's four entries, a folder, an empty file and a file of one whole block.
    expect(offsets.length).toBe(7)
    for (const at of offsets) {
      const header = bytes.subarray(at, at + 512)
      expect(headerTime(header)).toBe(TIME)
      expect(checksumHolds(header)).toBe(true)
    }
    // Every other byte is the pack's: the same as the pack with only the times and checksums made again.
    expect(bytes).toEqual(timedTar(w.pack.tar, TIME))
    const changed = [...bytes.keys()].filter((i) => bytes[i] !== w.pack.tar[i])
    expect(
      changed.every((i) => offsets.some((at) => i >= at + 136 && i < at + 156))
    ).toBe(true)
  })

  test("a pack of two pieces, a file's data across the cut: the same bytes, each piece given after it passed", async () => {
    const w = await placedBuild(twoPieces())
    expect(w.pieces).toHaveLength(2)
    const { result, writes, bytes } = await streamed(w)
    expect(result).toBe("all")
    // One write for each piece, then the end blocks.
    expect(writes).toHaveLength(3)
    expect(writes.at(-1)).toEqual(new Uint8Array(1024))
    expect(bytes).toEqual(timedTar(w.pack.tar, TIME))
  })

  test("a piece changed on disk after K14d: mismatch, and no byte of it given", async () => {
    const w = await placedBuild(twoPieces())
    const second = join(w.building, w.pieces[1]!.fingerprint)
    const sealed = new Uint8Array(readFileSync(second))
    sealed[sealed.length - 1]! ^= 1
    writeFileSync(second, sealed)
    const { result, writes, bytes } = await streamed(w)
    expect(result).toBe("mismatch")
    expect(writes).toHaveLength(1)
    expect(bytes.length).toBeLessThanOrEqual(LIMITS.chunkBytes)
    expect(bytes).toEqual(timedTar(w.pack.tar, TIME).subarray(0, bytes.length))
  })

  test("the fingerprint is checked on the sealed bytes first: the same code sealed again, which would open, is a mismatch", async () => {
    const w = await placedBuild()
    // A fresh seal of the very same piece: it opens to the same bytes, under another fingerprint.
    const again = sealPiece(w.pack.tar, w.keys.publicKey)
    expect(again.fingerprint).not.toBe(w.pieces[0]!.fingerprint)
    writeFileSync(join(w.building, w.pieces[0]!.fingerprint), again.sealed)
    const { result, writes } = await streamed(w)
    expect(result).toBe("mismatch")
    expect(writes).toHaveLength(0)
  })

  test("a piece missing, or a link in its place: mismatch before any byte", async () => {
    const gone = await placedBuild()
    rmSync(join(gone.building, gone.pieces[0]!.fingerprint))
    expect(await streamed(gone)).toMatchObject({
      result: "mismatch",
      writes: [],
    })

    const linked = await placedBuild()
    const path = join(linked.building, linked.pieces[0]!.fingerprint)
    const elsewhere = join(linked.home, "elsewhere")
    writeFileSync(elsewhere, readFileSync(path))
    rmSync(path)
    symlinkSync(elsewhere, path)
    expect(await streamed(linked)).toMatchObject({
      result: "mismatch",
      writes: [],
    })
  })

  test("the reader gone: gone, and no piece read after it", async () => {
    const w = await placedBuild(twoPieces())
    const { result, writes } = await streamed(w, (index) => index < 1)
    expect(result).toBe("gone")
    expect(writes).toHaveLength(1)
  })
})
