/**
 * One Railpack build with RB8's list in the Linux stand-in, and what the
 * checks R4, R7 to R10 read afterwards (specs/016-build-from-source, T220;
 * contracts/runner.md RB8). As `build-runs/rb7.ts` does for RB7, before the
 * runner builds with Railpack:
 *
 *   const built = await rb8Build(open.inStandIn, {
 *     options: { app, key, work, frontend, secretsHash, reads },
 *     home, code: appFiles(...), plan: pinnedPlan(...).text, values: [value],
 *   })
 *   built.built, built.error, built.seconds, built.progress, built.metadata
 *   await imageFile(run, builtName(options), "/app/zekno-check-seen.json")
 *   await foundInImage(run, image, [value, ...], folder)   // [true, false, ...]
 *
 * The work folder gets `code/` (the app), `plan/plan.json` with an empty
 * `plan/plan.json.dockerignore` beside it (FR-049), and the runner's source
 * policy (RB7, item 17 (c)), all in one tar on standard input; each value
 * goes to a file of mode 0600 there on standard input, which the build's
 * `sh` reads and removes before buildx starts. A value is never in an
 * argument of a host call, a record line or an error. Every command runs
 * in the stand-in, through `gate.ts`. Folders are under
 * `/tmp/zekno-check-*`; the check removes its images, records and cache.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  SOURCE_POLICY,
  SOURCE_POLICY_FILE,
} from "../../../../src/builder/policy"
import { firstError } from "../build-runs/builder-output"
import { progressOfAnswer, type Progress } from "../build-runs/build-progress"
import { packOf, type PackFile } from "../build-runs/pack-tar"
import { checkFolder, newRunToken } from "../build-runs/rb7-args"
import type { Built, InStandIn } from "../build-runs/rb7"
import { writeInStandIn } from "../build-runs/stand-in-files"
import type { Answer } from "../host/host-docker"
import { firstLine } from "../host/host-lists"
import {
  rb8Args,
  rb8Command,
  rb8Env,
  type Rb8Options,
  valueFileOf,
  variableOf,
} from "./rb8-args"

const MINUTE = 60_000
/** A Railpack build's time limit in the checks: the first pulls the builder's images. */
export const BUILD_SECONDS = 900

export type Rb8Build = {
  readonly options: Rb8Options
  /** The runner's home in the stand-in; `BUILDX_CONFIG` is `<home>/buildx`. */
  readonly home: string
  /** The app's files, written to `<work>/code`. */
  readonly code: readonly PackFile[]
  /** The plan as built, written to `<work>/plan/plan.json`. */
  readonly plan: string
  /** A value for each read, in the order of `options.reads`. */
  readonly values?: readonly string[]
  /** The run token; a new one when absent. */
  readonly run?: string
  readonly timeoutSeconds?: number
}

export type Rb8Built = Built & {
  readonly seconds: number
  readonly progress: Progress
}

/** The work folder's files: the code, the plan with its empty ignore file, the source policy. */
export function workFiles(code: readonly PackFile[], plan: string): PackFile[] {
  return [
    ...code.map((file) => ({ ...file, path: `code/${file.path}` })),
    { path: "plan/plan.json", data: plan },
    { path: "plan/plan.json.dockerignore", data: "" },
    { path: SOURCE_POLICY_FILE, data: SOURCE_POLICY, mode: 0o600 },
  ]
}

/** Empties the work folder `$1`, unpacks the tar on standard input there, and makes buildx's folder `$2`. */
export const WORK_SCRIPT = [
  "set -eu",
  'rm -rf -- "$1"',
  'mkdir -p -m 700 -- "$1" "$2"',
  'tar -x -f - -C "$1" --no-same-owner',
].join("\n")

function metadataOf(text: string): Record<string, unknown> | undefined {
  try {
    const parsed: unknown = JSON.parse(text)
    return typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : undefined
  } catch {
    return undefined
  }
}

/**
 * One build with RB8's list in the stand-in: the work folder written whole,
 * each value in its file, exactly RB8's environment, its time limit kept in
 * the stand-in. Gives whether it built, the builder's first error, the
 * seconds, buildx's progress read, and `meta.json` when buildx wrote it.
 * The values' files are gone after.
 */
export async function rb8Build(
  run: InStandIn,
  build: Rb8Build
): Promise<Rb8Built> {
  const { options } = build
  const list = rb8Args(options)
  const reads = options.reads ?? []
  const values = build.values ?? []
  if (values.length !== reads.length)
    throw new Error("a value is given for each read the list names")
  if (values.some((value) => value.includes("\0")))
    throw new Error("a value holds a NUL")
  const work = checkFolder(options.work, "the work folder")
  const env = rb8Env({
    home: build.home,
    run: build.run ?? newRunToken(),
    work,
  })
  const files = values.map((_, at) => valueFileOf(work, at))
  const seconds = build.timeoutSeconds ?? BUILD_SECONDS
  const local = mkdtempSync(join(tmpdir(), "zekno-check-rb8-"))
  let answer: Answer
  let took: number
  try {
    const tar = join(local, "work.tar")
    writeFileSync(tar, packOf(workFiles(build.code, build.plan)), {
      mode: 0o600,
    })
    const written = await run(
      ["sh", "-c", WORK_SCRIPT, "sh", work, env.BUILDX_CONFIG!],
      { stdin: { file: tar } }
    )
    if (written.code !== 0)
      throw new Error(
        `writing the work folder ${work} failed (exit ${written.code}): ${firstLine(written)}`
      )
    for (const [at, value] of values.entries())
      await writeInStandIn(run, files[at]!, value)
    const started = performance.now()
    answer = await run(
      rb8Command(list, env, {
        work,
        timeoutSeconds: seconds,
        values: files.map((file, at) => ({
          file,
          variable: variableOf(reads, at),
        })),
      }),
      { timeoutMs: seconds * 1000 + MINUTE }
    )
    took = (performance.now() - started) / 1000
  } finally {
    rmSync(local, { recursive: true, force: true })
    if (files.length > 0) await run(["rm", "-f", "--", ...files])
  }
  const meta = await run(["cat", `${work}/meta.json`])
  const metadata = meta.code === 0 ? metadataOf(meta.stdout) : undefined
  const progress = progressOfAnswer(answer)
  if (answer.code === 0)
    return { answer, built: true, metadata, seconds: took, progress }
  const error =
    answer.code === 124
      ? `stopped at its time limit of ${seconds} s`
      : answer.code === -1
        ? `the call was stopped on the host after ${seconds + 60} s`
        : firstError(answer)
  return { answer, built: false, error, metadata, seconds: took, progress }
}

/**
 * Prints the file `$2` of the image `$1` from a container made and never
 * started, which is removed after; status 125 when none could be made.
 */
export const IMAGE_FILE_SCRIPT = [
  "set -u",
  'c=$(docker create --network none "$1" /zekno-check-never-run) || exit 125',
  'docker cp "$c:$2" - | tar -x -O -f -',
  "s=$?",
  'docker rm -f "$c" > /dev/null 2>&1',
  'exit "$s"',
].join("\n")

/** The text of `path` in `image`, or undefined when the image has no such file. */
export async function imageFile(
  run: InStandIn,
  image: string,
  path: string
): Promise<string | undefined> {
  if (!/^\/[A-Za-z0-9._/-]+$/.test(path) || path.split("/").includes(".."))
    throw new Error(`${JSON.stringify(path)} is not a plain absolute path`)
  const answer = await run(["sh", "-c", IMAGE_FILE_SCRIPT, "sh", image, path], {
    timeoutMs: 5 * MINUTE,
  })
  if (answer.code === 125)
    throw new Error(
      `no container could be made of ${image}: ${firstLine(answer)}`
    )
  return answer.code === 0 ? answer.stdout : undefined
}

/**
 * Saves the image `$1` into a new folder under `$2` (`docker image save`:
 * its layers, its config and so its history), then, for each line on
 * standard input, prints `found` or `none`: whether that text is anywhere
 * in it. Each value is written to a file of the folder and read by `grep
 * -f`, never an argument; the folder is removed after.
 */
export const SAVED_SEARCH_SCRIPT = [
  "set -u",
  'd=$(mktemp -d "$2/search.XXXXXXXX") || exit 125',
  "trap 'rm -rf -- \"$d\"' EXIT",
  'docker image save -o "$d/image.tar" "$1" || exit 125',
  "while IFS= read -r v; do",
  '  printf "%s" "$v" > "$d/value"',
  '  if grep -a -F -q -f "$d/value" "$d/image.tar"; then echo found; else echo none; fi',
  "done",
].join("\n")

/** Whether each of `values` is anywhere in the saved image `image`; the values go on standard input. */
export async function foundInImage(
  run: InStandIn,
  image: string,
  values: readonly string[],
  folder: string
): Promise<boolean[]> {
  checkFolder(folder, "the search's folder")
  for (const value of values)
    if (value.length < 16 || /[\0\r\n]/.test(value))
      throw new Error("a value searched is one line of at least 16 characters")
  const answer = await run(
    ["sh", "-c", SAVED_SEARCH_SCRIPT, "sh", image, folder],
    { stdin: { text: `${values.join("\n")}\n` }, timeoutMs: 10 * MINUTE }
  )
  const lines = answer.stdout.split("\n").filter((line) => line !== "")
  if (answer.code !== 0 || lines.length !== values.length)
    throw new Error(
      `the search of ${image} failed (exit ${answer.code}, ${lines.length} answers for ${values.length} values): ${answer.stderr.trim().split("\n")[0] ?? ""}`
    )
  return lines.map((line) => line === "found")
}

/** The repositories of Railpack's frontend and images. */
export const RAILPACK_REPOSITORIES = /^ghcr\.io\/railwayapp\//

/** `docker image ls`'s lines, one image a line: repository, tag, digest, id. */
export const IMAGE_LIST = [
  "docker",
  "image",
  "ls",
  "--all",
  "--no-trunc",
  "--format",
  "{{.Repository}}\t{{.Tag}}\t{{.Digest}}\t{{.ID}}",
]

/** Of `docker image ls`'s lines, the references of Railpack's images: `repo:tag`, else `repo@digest`, else the id. */
export function railpackImagesOf(text: string): string[] {
  const found: string[] = []
  for (const line of text.split("\n")) {
    const [repository, tag, digest, id] = line.trim().split("\t")
    if (!repository || !RAILPACK_REPOSITORIES.test(repository)) continue
    const ref =
      tag && tag !== "<none>"
        ? `${repository}:${tag}`
        : digest && digest !== "<none>"
          ? `${repository}@${digest}`
          : id
    if (ref && !found.includes(ref)) found.push(ref)
  }
  return found
}

/** Railpack's images in the stand-in's Docker now. */
export async function railpackImages(run: InStandIn): Promise<string[]> {
  const answer = await run(IMAGE_LIST)
  if (answer.code !== 0)
    throw new Error(`docker image ls failed: ${firstLine(answer)}`)
  return railpackImagesOf(answer.stdout)
}
