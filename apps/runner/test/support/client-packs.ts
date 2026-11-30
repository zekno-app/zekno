/**
 * A Dockerfile build ready to stream to its client, for the runner's tests
 * of the second pass and of starting the client (specs/016-build-from-
 * source, T079, T080; contracts/runner.md RB7 "Standard input"): a server
 * and a deploy verified by core in this process, the pack's pieces sealed
 * for that server and placed in `building/<app>/` as K14d leaves them, and
 * the bytes a builder should get, each header's time set, made here
 * without core's `withTime`. No runner program runs, and no Docker.
 */
import { createHash } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  dockerfileBuild,
  packOf,
  project,
  sealAll,
  type PackFile,
} from "./code-packs"
import { deployOf, server } from "./verified"

const BLOCK = 512

/** The text of a header's field up to its first NUL. */
const field = (header: Uint8Array, from: number, length: number) => {
  const bytes = header.subarray(from, from + length)
  const end = bytes.indexOf(0)
  return new TextDecoder().decode(end === -1 ? bytes : bytes.subarray(0, end))
}

/** Whether a header's checksum field holds the sum of its bytes, the field read as spaces. */
export function checksumHolds(header: Uint8Array): boolean {
  let sum = 0
  for (const [at, byte] of header.entries())
    sum += at >= 148 && at < 156 ? 0x20 : byte
  return Number.parseInt(field(header, 148, 8).trim(), 8) === sum
}

/** A header's time, in seconds. */
export const headerTime = (header: Uint8Array) =>
  Number.parseInt(field(header, 136, 12), 8)

/** The offset of each header of a tar in the one form, up to its end blocks. */
export function headerOffsets(tar: Uint8Array): number[] {
  const found: number[] = []
  for (let at = 0; at + BLOCK <= tar.length;) {
    const header = tar.subarray(at, at + BLOCK)
    if (header.every((byte) => byte === 0)) break
    found.push(at)
    const size = Number.parseInt(field(header, 124, 12), 8)
    at += BLOCK + Math.ceil(size / BLOCK) * BLOCK
  }
  return found
}

/**
 * `tar` with each header's time set to `seconds` (11 octal digits and a
 * NUL) and its checksum made again (6 octal digits, a NUL and a space), as
 * the ustar format writes them; every other byte as it was.
 */
export function timedTar(tar: Uint8Array, seconds: number): Uint8Array {
  const out = new Uint8Array(tar)
  const encoder = new TextEncoder()
  for (const at of headerOffsets(tar)) {
    const header = out.subarray(at, at + BLOCK)
    header.set(
      encoder.encode(`${seconds.toString(8).padStart(11, "0")}\0`),
      136
    )
    header.set(encoder.encode("        "), 148)
    const sum = header.reduce((total, byte) => total + byte, 0)
    header.set(encoder.encode(`${sum.toString(8).padStart(6, "0")}\0 `), 148)
  }
  return out
}

export const sha256 = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex")

/**
 * A server, a deploy of `web` with one Dockerfile build of `files`, its
 * pieces sealed for that server and placed in `<home>/building/web/` under
 * their fingerprints. `values` are the secrets the deploy lists, none when
 * left out.
 */
export async function placedBuild(
  files: readonly PackFile[] = project(),
  change: Parameters<typeof dockerfileBuild>[2] = {},
  values: Record<string, string> = {}
) {
  const s = await server()
  const pack = packOf(files)
  const pieces = sealAll(pack.tar, s.keys.publicKey)
  const { verified } = await deployOf(
    s,
    [
      dockerfileBuild(
        { hash: pack.hash, size: pack.tar.length },
        pieces,
        change
      ),
    ],
    values
  )
  const building = join(s.home, "building", "web")
  mkdirSync(building, { recursive: true, mode: 0o700 })
  for (const piece of pieces)
    writeFileSync(join(building, piece.fingerprint), piece.sealed)
  return {
    ...s,
    pack,
    pieces,
    verified,
    build: verified.deploy.builds[0]!,
    building,
  }
}

export type PlacedBuild = Awaited<ReturnType<typeof placedBuild>>
