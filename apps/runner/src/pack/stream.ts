/**
 * The checked pack, streamed again to the builder (specs/016-build-from-
 * source, contracts/runner.md RB7 "Standard input", RB4 last bullet; core.md
 * CO5 `withTime`; data-model.md, "The pack", Time; FR-029, FR-031).
 *
 * For a Dockerfile the code is never written out: after the number, the
 * pieces K14d checked are read again from `building/<app>/`, in order. Each
 * is read whole into memory and its fingerprint, `hash("zekno/v1/pack-chunk",
 * sealed)`, checked against the signed `pack.chunks[i]` before it is opened,
 * so a piece changed on disk since K14d never reaches the builder; then it
 * is opened and fed to core's checker again, which hands back the pack's
 * entries in its one form.
 *
 * What the builder gets is made from those entries: each header rebuilt
 * with core's `header` and given the build's start time with `withTime`,
 * the data unchanged, the zero padding, and the end. Item 14 (A), as check
 * L4b settled it on 2026-11-28: the same content timed a day later kept its
 * cached `COPY`, so file times are not in BuildKit's cache checksums, and a
 * web server in the image does not keep serving a file as stale. Every
 * other byte is the pack's.
 *
 * Nothing opened is written to a file: the bytes go to `write`, a piece at
 * a time, and no byte of a piece is given before that piece has passed.
 *
 *   await streamPack({ dir, app, verified, build, serverSecretKey, time }, write)
 *   // "all", "mismatch" (stop the client: step_failed), or "gone"
 */
import {
  createPackChecker,
  header,
  openPiece,
  paddingFor,
  pieceFingerprint,
  pieceLength,
  TAR_END,
  withTime,
  type Build,
  type PackItem,
  type ServerSecretKey,
  type VerifiedDeployV2,
} from "@workspace/core"
import { join } from "node:path"

import { paths } from "../home/home"
import { readPiece } from "./open"

/** Takes the next bytes for the builder; false once its reader is gone. */
export type PackSink = (bytes: Uint8Array) => Promise<boolean>

/**
 * How the stream ended: every byte given and the pack accepted again;
 * a piece that no longer matches (missing, changed, or not opening to the
 * pack signed), after which nothing more is given; or the reader gone.
 */
export type Streamed = "all" | "mismatch" | "gone"

/** What the second pass needs: the deploy, its build, the server's key and the time each file gets. */
export type StreamInput = {
  /** The runner's folder: the pieces are in `building/<app>/`. */
  readonly dir: string
  readonly app: string
  /** The deploy as `verifyDeployV2` gave it: its pieces open only for it. */
  readonly verified: VerifiedDeployV2
  readonly build: Pick<Build, "pack">
  readonly serverSecretKey: ServerSecretKey
  /** The build's start, in whole seconds since 1970: every header's time. */
  readonly time: number
}

/** One header of the one form, its time set to `time`. */
function timedHeader(item: Exclude<PackItem, { kind: "data" }>, time: number) {
  const entry =
    item.kind === "folder"
      ? {
          name: item.name,
          kind: "folder" as const,
          mode: 0o755 as const,
          size: 0,
        }
      : {
          name: item.name,
          kind: "file" as const,
          mode: item.mode,
          size: item.size,
        }
  return withTime(header(entry), time)
}

/**
 * Turns the checker's items into the bytes the builder gets: each header
 * timed, each file's data as it came, its zero padding once its data is
 * whole. It keeps, across pieces, how much of the current file is left.
 */
function retimer(time: number): (items: readonly PackItem[]) => Uint8Array {
  let left = 0
  let padding = 0
  return (items) => {
    const parts: Uint8Array[] = []
    for (const item of items) {
      if (item.kind !== "data") {
        parts.push(timedHeader(item, time))
        left = item.kind === "file" ? item.size : 0
        padding = paddingFor(left).length
        continue
      }
      parts.push(item.bytes)
      left -= item.bytes.length
      if (left === 0 && padding > 0) {
        parts.push(new Uint8Array(padding))
        padding = 0
      }
    }
    return new Uint8Array(Buffer.concat(parts))
  }
}

/**
 * Streams the pack of `input.build` to `write`, a piece at a time (above).
 * Gives "mismatch" before writing any byte of a piece that is missing, over
 * its bound, whose fingerprint is not the signed one, that does not open to
 * its length, or that the checker refuses; and when the checker does not
 * accept the whole pack at its end, before the end blocks are written, so
 * the builder never has the whole of such a pack. Gives "gone" when `write`
 * says the reader went away. Throws only for a deploy core did not verify.
 */
export async function streamPack(
  input: StreamInput,
  write: PackSink
): Promise<Streamed> {
  const { size, hash, chunks } = input.build.pack
  const folder = paths(input.dir).building(input.app)
  const checker = createPackChecker({ size, hash })
  const retime = retimer(input.time)
  for (const [index, fingerprint] of chunks.entries()) {
    const sealed = readPiece(join(folder, fingerprint))
    if (sealed === undefined || pieceFingerprint(sealed) !== fingerprint)
      return "mismatch"
    const opened = openPiece(
      input.verified,
      sealed,
      pieceLength(size, index),
      input.serverSecretKey
    )
    if (!opened.ok) {
      if (opened.error.code === "not_verified")
        throw new Error("A piece is opened only for a verified deploy.")
      return "mismatch"
    }
    const items = checker.write(opened.value)
    if (!items.ok) return "mismatch"
    const bytes = retime(items.value)
    if (bytes.length > 0 && !(await write(bytes))) return "gone"
  }
  if (!checker.end().ok) return "mismatch"
  return (await write(TAR_END)) ? "all" : "gone"
}
