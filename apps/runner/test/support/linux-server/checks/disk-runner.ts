/**
 * Check L7 through the runner (specs/016-build-from-source, T161; FR-040;
 * contracts/core.md CO16, `diskFloorBytes`; contracts/runner.md RB6): the
 * pack of a 512 MiB build, and the one script that samples the disk of
 * RB6's places each second while the runner's session deploys it. Pure;
 * `test/linux-checks/memory-and-disk.test.ts` runs it in the stand-in, and
 * `disk-use.ts` reads the samples into each place's peak.
 *
 * The pack holds eight files of random bytes, each 8 KiB short of 64 MiB,
 * so the whole pack, headers and all, stays within `LIMITS.packBytes` and
 * its 64 pieces within `chunksPerDeploy`. Random bytes do not compress, so
 * neither the pieces nor the image's layer is smaller than the files.
 *
 * The pieces are staged first, on a session of their own, so what the
 * script measures is the deploy alone, from K14d's move to the answer:
 *
 *   ["sh", "-c", SESSION_DISK_SCRIPT, "sh", <samples>, <input>, <output>,
 *    <errors>, <place>..., "--", <the runner's session command>...]
 *
 * It samples `df -B1` of each place once before the session, each second
 * during it and once after, runs the session with `<input>` on standard
 * input, its frames to `<output>` and its errors to `<errors>`, and prints
 * `<the session's status> <start> <end>`.
 */
import { LIMITS } from "@workspace/core"
import { randomBytes } from "node:crypto"

import { file, type PackFile } from "../../code-packs"
import { checkFolder } from "../build-runs/rb7-args"
import { withKeepRunning } from "./reuse-runner"
import { END_LINES, SAMPLE_LINES, SAMPLER_LINES, type Place } from "./disk-use"

const MIB = 1024 ** 2
const BLOCK = 512

/** The random files of the pack: eight, each 8 KiB short of 64 MiB. */
export const DISK_FILES = 8
export const DISK_FILE_BYTES = 64 * MIB - 8 * 1024

/** The Dockerfile: the base, the whole pack copied in, kept running once the runner starts it. */
export function diskDockerfile(base: string): string {
  return withKeepRunning(`FROM ${base}\nCOPY . /data\n`)
}

/** The pack's files: the Dockerfile and `blob-1` to `blob-8`, each of `random`'s bytes. */
export function diskFiles(
  base: string,
  random: (bytes: number) => Uint8Array = randomBytes
): PackFile[] {
  return [
    file("Dockerfile", diskDockerfile(base)),
    ...Array.from({ length: DISK_FILES }, (_, at) =>
      file(`blob-${at + 1}`, random(DISK_FILE_BYTES))
    ),
  ]
}

/** The bytes of a pack of files of `sizes`, as core's writer makes it: a header and padded data each, and the two end blocks. */
export function packBytesOf(sizes: readonly number[]): number {
  return (
    sizes.reduce(
      (sum, size) => sum + BLOCK + Math.ceil(size / BLOCK) * BLOCK,
      0
    ) +
    2 * BLOCK
  )
}

/** The pack of `diskFiles` in bytes, and its pieces. */
export function diskPackSize(base: string): { bytes: number; pieces: number } {
  const dockerfile = new TextEncoder().encode(diskDockerfile(base)).length
  const bytes = packBytesOf([
    dockerfile,
    ...Array.from({ length: DISK_FILES }, () => DISK_FILE_BYTES),
  ])
  return { bytes, pieces: Math.ceil(bytes / LIMITS.chunkBytes) }
}

export const SESSION_DISK_SCRIPT = [
  "samples=$1 input=$2 output=$3 errors=$4",
  "shift 4",
  ...SAMPLE_LINES,
  ...SAMPLER_LINES,
  "start=$(date +%s.%N)",
  '"$@" < "$input" > "$output" 2> "$errors"',
  ...END_LINES,
].join("\n")

/** A path the script can take as a word: absolute, no space, no `--`. */
const PATH = /^\/[A-Za-z0-9._/-]*$/

export function sessionDiskArgs(input: {
  readonly samples: string
  readonly input: string
  readonly output: string
  readonly errors: string
  readonly places: readonly Place[]
  readonly command: readonly string[]
}): string[] {
  for (const place of input.places)
    if (!PATH.test(place.path))
      throw new Error(`${JSON.stringify(place.path)} is not a place to sample`)
  if (input.places.length === 0) throw new Error("the script samples a place")
  if (input.command.length === 0)
    throw new Error("the script runs the runner's session")
  return [
    ...["sh", "-c", SESSION_DISK_SCRIPT, "sh"],
    checkFolder(input.samples, "the samples"),
    checkFolder(input.input, "the session's input"),
    checkFolder(input.output, "the session's output"),
    checkFolder(input.errors, "the session's errors"),
    ...input.places.map((place) => place.path),
    "--",
    ...input.command,
  ]
}

/** What one place grew by during the deploy, from its peak: undefined when it was never sampled. */
export function grownOf(peak: {
  readonly start?: number
  readonly most?: number
}): number | undefined {
  return peak.start === undefined || peak.most === undefined
    ? undefined
    : peak.most - peak.start
}
