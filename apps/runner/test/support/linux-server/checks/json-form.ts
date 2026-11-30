/**
 * Check L19's Dockerfiles, and what its record says of each build
 * (specs/016-build-from-source, the maintainer's decision D15 of 2026-11-28;
 * tasks.md, "Phase 3, the CLI's logic, first pass", "To confirm on Linux";
 * contracts/cli.md CL3; FR-042). zekno's reader (`jsonList` in
 * `apps/cli/src/dockerfile/lex.ts`) takes the first JSON array of strings
 * on a line as the JSON form and leaves the rest of the line unread.
 *
 * Each Dockerfile holds one line in the JSON form followed by more text,
 * after `FROM` and `ARG ZEKNO_CHECK_RUN` (the run's token, so no step of an
 * earlier run is taken from the cache). Read zekno's way, a step prints
 * MARK; read any other way, none does. For the heredoc, read zekno's way the
 * next line is a step of its own and prints BODY_MARK. The record says, for
 * each: the JSON form when MARK was printed; the shell form when the failed
 * step's process is `/bin/sh -c ...`; else the builder's error, as it gave
 * it; and how many steps the builder numbered. Pure.
 */
import type { Answer } from "../host/host-docker"
import {
  logText,
  type Progress,
  progressOfAnswer,
  stepsOf,
} from "../build-runs/build-progress"
import { firstError } from "../build-runs/builder-output"
import type { PackFile } from "../build-runs/pack-tar"

/** What a step prints when the builder took the JSON form as zekno reads it. */
export const MARK = "zekno-check-json-form"
/** What the line after the heredoc prints when it ran as a step of its own. */
export const BODY_MARK = "zekno-check-heredoc-body"
/** The build argument that holds the run's token. */
export const RUN_ARG = "ZEKNO_CHECK_RUN"

const IMAGE_BY_DIGEST =
  /^[a-z0-9]+(?:[._-][a-z0-9]+)*(?:\/[a-z0-9]+(?:[._-][a-z0-9]+)*)*@sha256:[0-9a-f]{64}$/

export type FormCase = {
  /** The build's key and its work folder's name. */
  readonly key: string
  /** The line under test, as the record names it. */
  readonly line: string
  readonly control: boolean
  /** The pack: the Dockerfile and the files it copies. */
  readonly files: readonly PackFile[]
}

/** The control, then each line in the JSON form followed by more text. */
export function formCases(base: string): FormCase[] {
  if (!IMAGE_BY_DIGEST.test(base))
    throw new Error(`the base ${JSON.stringify(base)} does not fit the check`)
  const echo = `RUN ["echo", "${MARK}"]`
  const copied: PackFile = { path: "a", data: `${MARK}\n` }
  const made = (
    key: string,
    lines: readonly string[],
    files: readonly PackFile[] = []
  ): FormCase => ({
    key,
    line: lines[0]!,
    control: key === "control",
    files: [
      {
        path: "Dockerfile",
        data: [`FROM ${base}`, `ARG ${RUN_ARG}`, ...lines, ""].join("\n"),
      },
      ...files,
    ],
  })
  return [
    made("control", [echo]),
    made("trailing", [`${echo} trailing`]),
    made("heredoc", [`${echo} <<#x`, `RUN ["echo", "${BODY_MARK}"]`, "#x"]),
    made("copy", ['COPY ["a", "/a"] #x', 'RUN ["cat", "/a"]'], [copied]),
    made("add", ['ADD ["a", "/x"] x', 'RUN ["cat", "/x"]'], [copied]),
  ]
}

const COUNT = /^\[(?:[^\]\s]+ )?\d+\/(\d+)\] /

/** How many steps the builder numbered its stage: `[2/3] RUN ...` is 3; 0 when it named no step. */
export function stepCount(progress: Progress): number {
  let most = 0
  for (const step of stepsOf(progress)) {
    const found = COUNT.exec(step.name)
    if (found) most = Math.max(most, Number(found[1]))
  }
  return most
}

/** The process a failed step ran, from BuildKit's `process "..." did not complete successfully`. */
export function processOf(error: string): string | undefined {
  const found =
    /process "((?:[^"\\]|\\.)*)" did not complete successfully/.exec(error)
  if (!found) return undefined
  try {
    return JSON.parse(`"${found[1]}"`) as string
  } catch {
    return found[1]
  }
}

/** What the record says of one case's build. */
export function formWords(
  form: FormCase,
  built: {
    readonly answer: Answer
    readonly built: boolean
    readonly error?: string
  }
): string {
  const head = `${form.line}${form.control ? " (the control)" : ""}`
  const progress = progressOfAnswer(built.answer)
  const printed = logText(progress)
    .split("\n")
    .map((line) => line.trim())
  const count = stepCount(progress)
  const steps = `${count} steps numbered`
  const error = built.error ?? firstError(built.answer)
  if (printed.includes(MARK)) {
    const next = printed.includes(BODY_MARK)
      ? ", its next line ran as a step"
      : ""
    const after = built.built ? "" : `, then not built: ${error}`
    return `${head}: the JSON form, as zekno reads it${next}${after}; ${steps}`
  }
  if (built.built)
    return `${head}: built, and no step printed the marker; ${steps}`
  if (count === 0)
    return `${head}: ${/parse/i.test(error) ? "not parsed" : "not built before any step"}: ${error}`
  const process = processOf(error)
  const reading =
    process === undefined
      ? "no step printed the marker"
      : process.startsWith("/bin/sh -c ")
        ? "the shell form"
        : "the JSON form, and its process failed"
  return `${head}: ${reading}, not built: ${error}; ${steps}`
}
