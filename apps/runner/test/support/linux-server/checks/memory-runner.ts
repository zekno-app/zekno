/**
 * Check L6 through the runner (specs/016-build-from-source, T161; FR-043a,
 * FR-089b; contracts/runner.md RB9 and RB16, `out_of_memory`): the pack
 * whose one step prints a marker made in the run, then asks for 1.6 GB,
 * and the reading of what the builder printed into L6's record. Pure;
 * `test/linux-checks/memory-and-disk.test.ts` deploys it beside the
 * ticking app (`../through-runner/ticking.ts`) in the stand-in held to
 * 1 GB. The stand-in's cgroup is read with `memory-use.ts`.
 *
 * The marker is in what the step printed, never in the Dockerfile
 * (`printCommand`), so a search of the runner's folder for it finds only
 * what the runner would have kept of the builder's output (FR-031a).
 */
import { file, type PackFile } from "../../code-packs"
import { printCommand } from "../build-runs/marker-search"
import { hide } from "../build-runs/rawjson-logs"
import { ASKED_BYTES } from "./memory-use"

const IMAGE_BY_DIGEST =
  /^[a-z0-9]+(?:[._-][a-z0-9]+)*(?:\/[a-z0-9]+(?:[._-][a-z0-9]+)*)*@sha256:[0-9a-f]{64}$/

/** The step: the marker printed, then one buffer of 1.6 GB read full from `/dev/zero`. */
export function hogFiles(base: string, marker: string): PackFile[] {
  if (!IMAGE_BY_DIGEST.test(base))
    throw new Error(`${JSON.stringify(base)} is not an image by digest`)
  return [
    file(
      "Dockerfile",
      `FROM ${base}\nRUN ${printCommand(marker)} && dd if=/dev/zero of=/dev/null bs=${ASKED_BYTES} count=1\n`
    ),
  ]
}

/** How many of the builder's last lines L6's record shows. */
export const SHOWN_LINES = 4

/**
 * What the builder printed, for L6's record: its last lines and the failing
 * step's error, each value of `hidden` replaced, so the record never holds
 * the marker.
 */
export function printedWords(
  lines: readonly string[],
  errors: readonly Record<string, unknown>[],
  hidden: readonly string[]
): string {
  const last = lines.slice(-SHOWN_LINES)
  const error = errors.at(-1)
  return hide(
    [
      `the builder printed ${lines.length} lines, the last: ${last.join(" / ") || "none"}`,
      error === undefined
        ? "no build_error"
        : `build_error ${String(error.step)}: ${String(error.error)}`,
    ].join("; "),
    hidden
  )
}

/** Whether any of the deploy's build lines holds `marker`: the step printed it, and it reached the client. */
export const printedIn = (lines: readonly string[], marker: string): boolean =>
  lines.some((line) => line.includes(marker))
