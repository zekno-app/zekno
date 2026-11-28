/**
 * Checks L9 and L10 through the runner (specs/016-build-from-source, T162;
 * FR-031a, FR-031b; plan item 17, (c) with (a) beside it, as check L9
 * settled it on 2026-11-28; contracts/runner.md RB7 "The source policy",
 * RB11, RB12, RB16). Pure but for `reservedByRunner`, which writes a
 * build's metadata to a folder of this machine's for the runner's own
 * reader. `test/linux-checks/materials-and-records.test.ts` deploys the
 * packs in the stand-in.
 *
 * - L9: a pack FROM an image under `zekno.invalid/` (or FROM a base whose
 *   `ONBUILD` names one), with a step that would print a marker made in
 *   the run; the runner's source policy stops it before any step runs, so
 *   the marker is in none of the builder's lines. Item 17 (a) beside it:
 *   the metadata of a build the builder itself made from that image, with
 *   no policy, read by the runner's `readMeta` and `reasonOf`.
 * - L10: a pack whose step prints a marker, kept running; after the deploy,
 *   where the marker is found (`marker-search.ts`): the runner's folder
 *   and `/var/lib/containerd` hold it nowhere, and Docker's root at most
 *   in its content store's blobs, as phase 0 recorded on both stores.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { readMeta } from "../../../../src/builder/metadata"
import { reasonOf, type DeployReason } from "../../../../src/builder/reasons"
import { file, type PackFile } from "../../code-packs"
import {
  isUnder,
  printCommand,
  printingDockerfile,
  type Found,
} from "../build-runs/marker-search"
import { withKeepRunning } from "./reuse-runner"

/** A local image's name and tag, as a `FROM` takes it. */
const LOCAL =
  /^[a-z0-9]+(?:[._-][a-z0-9]+)*(?:\/[a-z0-9]+(?:[._-][a-z0-9]+)*)*:[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/

/** L9's pack: FROM `from`, a step that prints `marker` were it ever run, kept running. */
export function reservedFiles(from: string, marker: string): PackFile[] {
  if (!LOCAL.test(from))
    throw new Error(`${JSON.stringify(from)} is not a local image's name`)
  return [
    file(
      "Dockerfile",
      withKeepRunning(`FROM ${from}\nRUN ${printCommand(marker)}\n`)
    ),
  ]
}

/** L10's pack: the base by digest, a step that prints `marker`, kept running. */
export function printedFiles(base: string, marker: string): PackFile[] {
  return [file("Dockerfile", withKeepRunning(printingDockerfile(base, marker)))]
}

/**
 * What the runner makes of a build's metadata, item 17 (a): written to a
 * folder of this machine's as `meta.json`, read by the runner's own
 * `readMeta` (which deletes it), then RB16's reason for a build whose
 * materials name an image under `zekno.invalid/`, or `step_failed` when
 * they do not.
 */
export function reservedByRunner(
  metadata: Readonly<Record<string, unknown>> | undefined
): { readonly reserved: boolean; readonly reason: DeployReason } {
  const folder = mkdtempSync(join(tmpdir(), "zekno-check-meta-"))
  try {
    writeFileSync(join(folder, "meta.json"), JSON.stringify(metadata ?? {}))
    const meta = readMeta(folder)
    const reserved = meta.reserved === true
    return { reserved, reason: reasonOf({ reservedImage: reserved }) }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

/** A blob of a content store: `.../blobs/sha256/<64 hex>`, as phase 0 found the marker under Docker's root. */
const CONTENT_BLOB = /\/blobs\/sha256\/[0-9a-f]{64}$/

/** L10: the files found under `dockerRoot`, those that are content blobs and those that are not, and those found elsewhere. */
export function whereFound(
  found: Found,
  dockerRoot: string
): {
  readonly blobs: readonly string[]
  readonly otherInRoot: readonly string[]
  readonly elsewhere: readonly string[]
} {
  const inRoot = found.files.filter((each) => isUnder(each, dockerRoot))
  return {
    blobs: inRoot.filter((each) => CONTENT_BLOB.test(each)),
    otherInRoot: inRoot.filter((each) => !CONTENT_BLOB.test(each)),
    elsewhere: found.files.filter((each) => !isUnder(each, dockerRoot)),
  }
}

/** Whether a build line holds `marker`. */
export const anyHolds = (lines: readonly string[], marker: string): boolean =>
  lines.some((line) => line.includes(marker))

/** BuildKit's words when a source policy stops an image, as L9 recorded them on 2026-11-28. */
export const DENIED = /denied by policy/

/** Whether the builder's lines or its errors say the policy stopped a source. */
export function saysDenied(
  lines: readonly string[],
  errors: readonly Record<string, unknown>[]
): boolean {
  return (
    lines.some((line) => DENIED.test(line)) ||
    errors.some((error) => DENIED.test(String(error.error)))
  )
}
