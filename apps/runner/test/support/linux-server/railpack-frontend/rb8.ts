/**
 * RB8's build command in the Linux stand-in, for the Railpack checks
 * (specs/016-build-from-source, T219; contracts/runner.md, "RB8. The build
 * command, Railpack"). The runner does not build with Railpack yet, so the
 * checks drive the builder themselves, with RB8's list and environment as
 * the contract writes them, as the phase 0 checks did with RB7's before
 * `args.ts` existed:
 *
 *   rb8Args({ app, key, work, frontend, secretsHash, policyReset })
 *     // ["docker", "buildx", "build", "--builder", "default", "--file", "<work>/plan/plan.json", ...]
 *   rb8Env({ home, run, work })      // RB7's environment and the source policy's path
 *   rb8Command(list, env, { work, seconds, trace })
 *     // ["env", "-i", "--chdir=<work>", ..., "/usr/bin/timeout", "-k", "2", "<seconds>", "docker", ...]
 *   const built = await rb8Build(open.inStandIn, { options, home, files: workFiles(code, plan) })
 *
 * The work folder, under `/tmp/zekno-check-*`, is written from one tar in
 * core's one form (folders 0755, files 0644 or 0755, nothing else): RB8's
 * `code/` with the app's files, `plan/plan.json` with an empty
 * `plan/plan.json.dockerignore` beside it (FR-049), and RB7's source policy
 * beside them, never inside them; then it is made mode 700. What it holds is
 * listed before and after the build, so a record can say what the build
 * left there. A build with no plain variable passes no `--secret`. Every
 * command runs in the stand-in, through `gate.ts`.
 */
import { compareNames, createTarWriter, isImageRef } from "@workspace/core"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  KILL_AFTER_SECONDS,
  PROXY_NAMES,
  TIMEOUT_PROGRAM,
} from "../../../../src/builder/args"
import {
  SOURCE_POLICY,
  SOURCE_POLICY_FILE,
  SOURCE_POLICY_VARIABLE,
} from "../../../../src/builder/policy"
import { progressOfAnswer } from "../build-runs/build-progress"
import {
  builtName,
  checkFolder,
  type Built,
  firstError,
  type InStandIn,
  newRunToken,
  outcomeWords,
  rb7Env,
} from "../build-runs/rb7"
import type { Answer } from "../host/host-docker"
import { firstLine } from "../host/host-lists"

const MINUTE = 60_000
/** RB8's own limit for a check's build when none is given: 15 minutes, the first build pulls Railpack's images. */
export const BUILD_SECONDS = 900

const HEX64 = /^[0-9a-f]{64}$/

export type Rb8Options = {
  /** `--builder`: the current context's name, `default` in the stand-in. */
  readonly builder?: string
  /** `cache-key=zekno-<app>_` and the tag's name. */
  readonly app: string
  /** The check's word for the build: the tag is `zekno.invalid/<app>:<buildKeyOf(key)>`. */
  readonly key: string
  /** The build's work folder in the stand-in, under `/tmp/zekno-check-*`. */
  readonly work: string
  /** `BUILDKIT_SYNTAX`: the pinned frontend, `<tag>@sha256:<digest>`. */
  readonly frontend: string
  /** `secrets-hash`: core's `secretsHash` of the build (64 hex). */
  readonly secretsHash: string
  /** `--policy reset=true`, where the stand-in's buildx lists it. */
  readonly policyReset: boolean
}

/** RB8's list for a build with no plain variable, exactly and in its order. */
export function rb8Args(options: Rb8Options): string[] {
  const work = checkFolder(options.work, "the work folder")
  if (!isImageRef(options.frontend))
    throw new Error(
      `the frontend ${JSON.stringify(options.frontend)} is not a reference by digest (CO3)`
    )
  if (!HEX64.test(options.secretsHash))
    throw new Error("secrets-hash is 64 hex")
  return [
    ...["docker", "buildx", "build"],
    ...["--builder", options.builder ?? "default"],
    ...["--file", `${work}/plan/plan.json`],
    ...["--build-arg", `BUILDKIT_SYNTAX=${options.frontend}`],
    ...["--build-arg", `cache-key=zekno-${options.app}_`],
    ...["--build-arg", `secrets-hash=${options.secretsHash}`],
    ...PROXY_NAMES.flatMap((name) => ["--build-arg", `${name}=`]),
    ...["--network", "default"],
    ...(options.policyReset ? ["--policy", "reset=true"] : []),
    ...["--provenance=false", "--sbom=false"],
    ...["--tag", builtName(options)],
    ...["--metadata-file", `${work}/meta.json`],
    "--progress=rawjson",
    `${work}/code`,
  ]
}

/**
 * RB8's environment: RB7's (dockerEnv's names, buildx's folder, its git
 * facts off, the run token) and the source policy's path in the work
 * folder. `without` takes names out, for a control a check runs beside it.
 */
export function rb8Env(input: {
  readonly home: string
  readonly run: string
  readonly work: string
  readonly without?: readonly string[]
}): Record<string, string> {
  const env: Record<string, string> = {
    ...rb7Env({ home: input.home, run: input.run }),
    [SOURCE_POLICY_VARIABLE]: `${checkFolder(input.work, "the work folder")}/${SOURCE_POLICY_FILE}`,
  }
  for (const name of input.without ?? []) {
    if (!(name in env)) throw new Error(`${name} is not in RB8's environment`)
    delete env[name]
  }
  return env
}

/** strace's arguments: every program started, in every process, written to `file`. */
export function traceArgs(file: string): string[] {
  return [
    "strace",
    "-f",
    "-qq",
    "-s",
    "512",
    "-e",
    "trace=execve,execveat",
    "-o",
    checkFolder(file, "the trace file"),
  ]
}

/**
 * `list` with exactly `env` (`env -i`), in the work folder, under
 * `/usr/bin/timeout -k 2 <seconds>` (item 27 (a), as RB8 starts it); under
 * strace when `trace` names a file.
 */
export function rb8Command(
  list: readonly string[],
  env: Readonly<Record<string, string>>,
  options: {
    readonly work: string
    readonly seconds: number
    readonly trace?: string
  }
): string[] {
  if (list[0] !== "docker") throw new Error("the list starts with docker")
  const { seconds } = options
  if (!Number.isSafeInteger(seconds) || seconds < 1)
    throw new Error("the time limit is a whole number of seconds")
  for (const [name, value] of Object.entries(env))
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || value.includes("\0"))
      throw new Error(`${name} is not a variable the client is given`)
  const command = [
    ...["env", "-i", `--chdir=${checkFolder(options.work, "the work folder")}`],
    ...Object.entries(env).map(([name, value]) => `${name}=${value}`),
    ...[TIMEOUT_PROGRAM, "-k", String(KILL_AFTER_SECONDS), String(seconds)],
    ...list,
  ]
  return options.trace === undefined
    ? command
    : [...traceArgs(options.trace), ...command]
}

/** A file of a tree a check writes; a path that ends with `/` is a folder. */
export type TreeFile = {
  readonly path: string
  readonly data: string | Uint8Array
  readonly mode?: 0o644 | 0o755
}

const bytesOf = (data: string | Uint8Array) =>
  typeof data === "string" ? new TextEncoder().encode(data) : data

/**
 * The tree as one tar of core's one form: every folder a path needs, then
 * the files, in the order of their names' UTF-8 bytes; folders 0755, files
 * 0644 unless given 0755. A name the form refuses, or one given twice, throws.
 */
export function treeTar(files: readonly TreeFile[]): Uint8Array {
  const folders = new Set<string>()
  const entries: {
    name: string
    kind: "file" | "folder"
    mode: 0o644 | 0o755
    data: Uint8Array
  }[] = []
  for (const file of files) {
    const parts = file.path.replace(/\/$/, "").split("/")
    for (let at = 1; at < parts.length; at++)
      folders.add(`${parts.slice(0, at).join("/")}/`)
    if (file.path.endsWith("/")) folders.add(file.path)
    else
      entries.push({
        name: file.path,
        kind: "file",
        mode: file.mode ?? 0o644,
        data: bytesOf(file.data),
      })
  }
  for (const name of folders)
    entries.push({ name, kind: "folder", mode: 0o755, data: new Uint8Array() })
  entries.sort((a, b) => compareNames(a.name, b.name))
  const writer = createTarWriter()
  const parts: Uint8Array[] = []
  for (const entry of entries) {
    parts.push(
      writer.begin({
        name: entry.name,
        kind: entry.kind,
        mode: entry.mode,
        size: entry.data.length,
      })
    )
    if (entry.data.length > 0) parts.push(writer.data(entry.data))
    parts.push(writer.finish())
  }
  parts.push(writer.end())
  const tar = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    tar.set(part, at)
    at += part.length
  }
  return tar
}

/**
 * RB8's work folder as a tree: the app's files under `code/`, the plan at
 * `plan/plan.json` with an empty `plan/plan.json.dockerignore`, and RB7's
 * source policy beside them. `prefix` puts it in a folder of a larger tree.
 */
export function workFiles(
  code: readonly TreeFile[],
  plan: string | Uint8Array,
  prefix = ""
): TreeFile[] {
  return [
    ...code.map((file) => ({ ...file, path: `${prefix}code/${file.path}` })),
    { path: `${prefix}plan/plan.json`, data: plan },
    { path: `${prefix}plan/plan.json.dockerignore`, data: "" },
    { path: `${prefix}${SOURCE_POLICY_FILE}`, data: SOURCE_POLICY },
  ]
}

/** Empties `folder` in the stand-in and writes the tree there from one tar on standard input. */
export const PUT_SCRIPT = [
  "set -eu",
  'rm -rf -- "$1"',
  'mkdir -p -- "$1"',
  'tar -x -f - -C "$1"',
].join("\n")

/** Writes `files` as a tree at `folder` in the stand-in, replacing what was there. */
export async function putTree(
  run: InStandIn,
  folder: string,
  files: readonly TreeFile[]
): Promise<void> {
  checkFolder(folder)
  const local = mkdtempSync(join(tmpdir(), "zekno-check-tree-"))
  try {
    const file = join(local, "tree.tar")
    writeFileSync(file, treeTar(files))
    const answer = await run(["sh", "-c", PUT_SCRIPT, "sh", folder], {
      stdin: { file },
    })
    if (answer.code !== 0)
      throw new Error(
        `writing ${folder} in the stand-in failed (exit ${answer.code}): ${firstLine(answer)}`
      )
  } finally {
    rmSync(local, { recursive: true, force: true })
  }
}

/** Every path under the folder, relative and sorted; ends with status 3 when there is no folder. */
export const LIST_SCRIPT =
  'if [ -d "$1" ]; then find "$1" -mindepth 1 -printf \'%P\\n\' | LC_ALL=C sort; else exit 3; fi'

async function listed(run: InStandIn, folder: string): Promise<string[]> {
  const answer = await run(["sh", "-c", LIST_SCRIPT, "sh", folder])
  if (answer.code === 3) return []
  if (answer.code !== 0)
    throw new Error(`listing ${folder} failed: ${firstLine(answer)}`)
  return answer.stdout.split("\n").filter((line) => line !== "")
}

async function must(run: InStandIn, args: readonly string[]): Promise<Answer> {
  const answer = await run(args)
  if (answer.code !== 0)
    throw new Error(
      `${args.join(" ")} failed in the stand-in (exit ${answer.code}): ${firstLine(answer)}`
    )
  return answer
}

export type Rb8Build = {
  readonly options: Rb8Options
  /** The runner's home in the stand-in; `BUILDX_CONFIG` is `<home>/buildx`. */
  readonly home: string
  /** The tree written at `top`; `workFiles` makes a work folder's. */
  readonly files: readonly TreeFile[]
  /** Where the tree is written: the work folder, unless the tree holds more around it. */
  readonly top?: string
  readonly run?: string
  /** BUILD_SECONDS when absent. */
  readonly seconds?: number
  /** A file of the stand-in for strace's record of every program the client started. */
  readonly trace?: string
  /** Names taken out of RB8's environment, for a control. */
  readonly without?: readonly string[]
}

export type Rb8Built = Built & {
  /** How long the client ran, in seconds. */
  readonly seconds: number
  /** The work folder's paths after the tree was written, and after the build. */
  readonly before: readonly string[]
  readonly after: readonly string[]
  /** strace's record, when asked for. */
  readonly trace?: string
}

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
 * One build with RB8's list in the stand-in: the tree written, the work
 * folder made mode 700, its paths listed, the client run with exactly RB8's
 * environment under its time limit, then the paths listed again. Gives
 * whether it built, the builder's first error, `meta.json` when buildx
 * wrote one, and how long it ran. The work folder stays for the caller.
 */
export async function rb8Build(
  run: InStandIn,
  build: Rb8Build
): Promise<Rb8Built> {
  const { options } = build
  const work = checkFolder(options.work, "the work folder")
  const seconds = build.seconds ?? BUILD_SECONDS
  const env = rb8Env({
    home: build.home,
    run: build.run ?? newRunToken(),
    work,
    without: build.without,
  })
  const list = rb8Args(options)
  await putTree(run, build.top ?? work, build.files)
  await must(run, ["chmod", "700", work])
  await must(run, ["mkdir", "-p", `${checkFolder(build.home)}/buildx`])
  if (build.trace !== undefined) await must(run, ["rm", "-f", build.trace])
  const before = await listed(run, work)
  const started = performance.now()
  const answer = await run(
    rb8Command(list, env, { work, seconds, trace: build.trace }),
    { timeoutMs: seconds * 1000 + MINUTE }
  )
  const took = (performance.now() - started) / 1000
  const after = await listed(run, work)
  const meta = await run(["cat", `${work}/meta.json`])
  const metadata = meta.code === 0 ? metadataOf(meta.stdout) : undefined
  const trace =
    build.trace === undefined
      ? undefined
      : (await run(["cat", build.trace])).stdout
  const common = { answer, metadata, seconds: took, before, after, trace }
  if (answer.code === 0) return { ...common, built: true }
  const error =
    answer.code === 124
      ? `stopped at its time limit of ${seconds} s`
      : answer.code === -1
        ? `the call was stopped on the host after ${seconds + 60} s`
        : firstError(answer)
  return { ...common, built: false, error }
}

/** Removes the folder, as RB8 removes a work folder when its build ends, and says whether it is gone. */
export const GONE_SCRIPT =
  'rm -rf -- "$1"; if [ -e "$1" ]; then echo left; else echo gone; fi'

/** `gone`, or `left` with why: the folder after `rm -rf`. */
export async function removeFolder(
  run: InStandIn,
  folder: string
): Promise<string> {
  const answer = await run(["sh", "-c", GONE_SCRIPT, "sh", checkFolder(folder)])
  const said = answer.stdout.trim()
  if (said === "gone") return "gone"
  return `left (${said || firstLine(answer) || `exit ${answer.code}`})`
}

/** `built in 42 s, 9 of 12 steps cached`, or `not built: <the builder's first error> after 3 s`: the steps are the builder's vertices but `[internal]` ones. */
export function builtWords(built: Rb8Built): string {
  const steps = progressOfAnswer(built.answer).vertexes.filter(
    (vertex) => !vertex.name.startsWith("[internal]")
  )
  const cached = steps.filter((vertex) => vertex.cached).length
  const time = `${Math.round(built.seconds)} s`
  if (!built.built) return `${outcomeWords(built)} after ${time}`
  return `built in ${time}, ${cached} of ${steps.length} steps cached`
}

/** What the build added to the work folder and took from it, for a record. */
export function workWords(built: Pick<Rb8Built, "before" | "after">): string {
  const added = built.after.filter((path) => !built.before.includes(path))
  const taken = built.before.filter((path) => !built.after.includes(path))
  const shown = (paths: readonly string[]) =>
    paths.length > 6
      ? `${paths.slice(0, 6).join(", ")} and ${paths.length - 6} more`
      : paths.join(", ")
  const parts = [
    added.length === 0 ? "nothing added" : `added ${shown(added)}`,
    ...(taken.length === 0 ? [] : [`gone from it ${shown(taken)}`]),
  ]
  return parts.join(", ")
}
