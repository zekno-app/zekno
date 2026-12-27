/**
 * RB8's argument list and environment for the Railpack checks R4, R7 to
 * R10 (specs/016-build-from-source, T220; contracts/runner.md, "RB8. The
 * build command, Railpack"). The runner does not build with Railpack yet
 * (step 2's runner tasks), so, as phase 0's checks did for RB7 before
 * `src/builder/args.ts` existed, the list is written here from the
 * contract, in its order. A check adds only what it records beside it:
 * `--network none` and `--no-cache --pull` (R4, at RB7's places), and plain
 * `--build-arg NAME=value` after the proxy names (R7's other form). Pure;
 * `rb8.ts` runs it in the stand-in.
 *
 *   rb8Args({ app, key, work, frontend, secretsHash, reads })   // ["docker", "buildx", "build", ..., "<work>/code"]
 *   rb8Env({ home, run, work })                                 // RB7's environment and the source policy's path
 *   rb8Command(list, env, { work, timeoutSeconds, values })     // ["sh", "-c", <reads the values>, "sh", ...files]
 *
 * A value a build reads is never in an argument: the i-th of `values`, a
 * file of the stand-in, is read and removed by `sh` before buildx starts,
 * and handed on as `ZEKNO_BUILD_VAR_<i>` (a plain variable) or
 * `ZEKNO_BUILD_SECRET_<i>` (R10's secret).
 */
import {
  isCredentialName,
  isImageRef,
  isNeverGivenArg,
  SECRET_NAME,
} from "@workspace/core"

import {
  KILL_AFTER_SECONDS,
  PROXY_NAMES,
  TIMEOUT_PROGRAM,
} from "../../../../src/builder/args"
import {
  SOURCE_POLICY_FILE,
  SOURCE_POLICY_VARIABLE,
} from "../../../../src/builder/policy"
import { builtName, checkFolder, rb7Env } from "../build-runs/rb7-args"
import { q } from "../stand-in/shell"

/** What a build reads as a build secret: a plain variable (`var`), or R10's secret. */
export type Read = { readonly name: string; readonly kind: "var" | "secret" }

export type Rb8Options = {
  /** `--builder`: the current context's name, `default` in the stand-in. */
  readonly builder?: string
  /** `cache-key=zekno-<app>_` and the tag's name. */
  readonly app: string
  /** The check's word for the build: the tag is `zekno.invalid/<app>:<buildKeyOf(key)>`. */
  readonly key: string
  /** The build's work folder in the stand-in: `code/`, `plan/`, the source policy, `meta.json`. */
  readonly work: string
  /** `BUILDKIT_SYNTAX`: the pinned frontend, with its digest. */
  readonly frontend: string
  /** `secrets-hash`: 64 hex, made from signed fields only (core's `secretsHash`). */
  readonly secretsHash: string
  /** Each read, in order: `--secret id=<NAME>,env=<its variable>`. */
  readonly reads?: readonly Read[]
  /** R7's other form: `--build-arg NAME=value`, after the proxy names. */
  readonly buildArgs?: readonly (readonly [name: string, value: string])[]
  /** RB8 passes `default`; R4 records `none`. */
  readonly network?: "default" | "none"
  /** R4: `--no-cache --pull`, a fresh build (FR-021a). */
  readonly fresh?: boolean
  /** `--policy reset=true`, where the stand-in's buildx lists it. */
  readonly policyReset?: boolean
}

const HEX64 = /^[0-9a-f]{64}$/
const CONTEXT = /^[a-zA-Z0-9][a-zA-Z0-9_.+-]{0,127}$/
/** The variables a value reaches the client under; never an argument. */
const VALUE_VARIABLE = /^ZEKNO_BUILD_(?:VAR|SECRET)_[0-9]+$/

function refuse(what: string): never {
  throw new Error(`${what} does not fit RB8's list`)
}

/** The plan's path in the work folder. */
export const planPath = (work: string): string => `${work}/plan/plan.json`
/** The code folder, the build's context. */
export const codePath = (work: string): string => `${work}/code`
/** Where the i-th value waits in the stand-in until the build's `sh` reads and removes it. */
export const valueFileOf = (work: string, at: number): string =>
  `${work}/zekno-value-${at}`

/** The variable the read at `at` reaches the client under: plain variables and secrets are counted apart. */
export function variableOf(reads: readonly Read[], at: number): string {
  const read = reads[at]
  if (read === undefined) throw new Error(`there is no read ${at}`)
  const index = reads.slice(0, at).filter((r) => r.kind === read.kind).length
  return read.kind === "var"
    ? `ZEKNO_BUILD_VAR_${index}`
    : `ZEKNO_BUILD_SECRET_${index}`
}

const NEVER_FLAGS = [
  "--allow",
  "--ssh",
  "--build-context",
  "--output",
  "-o",
  "--load",
  "--push",
  "--attest",
  "--cgroup-parent",
  "--security-opt",
]

/** What RB8 never passes, as found in `args`; empty when none. */
export function neverPassedInRb8(
  args: readonly string[],
  work: string
): string[] {
  const found: string[] = []
  for (let at = 0; at < args.length; at++) {
    const arg = args[at]!
    const value = args[at + 1]
    if (NEVER_FLAGS.includes(arg.split("=")[0]!) || /^-o./.test(arg))
      found.push(arg)
    else if (arg === "--network" && value === "host")
      found.push("--network host")
    else if (
      arg === "--secret" &&
      value?.split(",").some((part) => part.startsWith("src="))
    )
      found.push(`--secret ${value}`)
    else if (arg === "--file" && value !== planPath(work))
      found.push(`--file ${value ?? ""}`)
  }
  if (args.at(-1) !== codePath(work))
    found.push("a context other than the code folder")
  return found
}

function checkedReads(reads: readonly Read[]): readonly Read[] {
  const names = reads.map((read) => read.name)
  if (new Set(names).size !== names.length) refuse("a name read twice")
  for (const read of reads) {
    if (!SECRET_NAME.test(read.name) || isNeverGivenArg(read.name, "railpack"))
      refuse(`the read ${JSON.stringify(read.name)}`)
    if (read.kind === "secret" && isCredentialName(read.name))
      refuse(`the secret ${JSON.stringify(read.name)}`)
  }
  return reads
}

function checkedBuildArgs(
  args: readonly (readonly [string, string])[]
): string[] {
  return args.flatMap(([name, value]) => {
    if (!SECRET_NAME.test(name) || isNeverGivenArg(name, "railpack"))
      refuse(`the build argument ${JSON.stringify(name)}`)
    if (value.includes("\0")) refuse(`the value of ${name}, which holds a NUL,`)
    return ["--build-arg", `${name}=${value}`]
  })
}

/**
 * RB8's list: `--builder`, `--file` the plan in the work folder,
 * `BUILDKIT_SYNTAX` the pinned frontend by digest, `cache-key=zekno-<app>_`,
 * `secrets-hash`, each read's `--secret`, the ten proxy names empty, the
 * network, `--policy reset=true` where buildx has it, no attestations, the
 * tag, the metadata file, the raw progress, and the code folder as the
 * context. Anything RB8 never passes, or a value core would not sign,
 * throws.
 */
export function rb8Args(options: Rb8Options): string[] {
  const work = checkFolder(options.work, "the work folder")
  const builder = options.builder ?? "default"
  if (!CONTEXT.test(builder)) refuse(`the builder ${JSON.stringify(builder)}`)
  if (!isImageRef(options.frontend))
    refuse(`the frontend ${JSON.stringify(options.frontend)}`)
  if (!HEX64.test(options.secretsHash)) refuse("the secrets-hash")
  const network = options.network ?? "default"
  if (network !== "default" && network !== "none")
    refuse(`the network ${JSON.stringify(network)}`)
  const reads = checkedReads(options.reads ?? [])
  const list = [
    ...["docker", "buildx", "build"],
    ...["--builder", builder],
    ...["--file", planPath(work)],
    ...["--build-arg", `BUILDKIT_SYNTAX=${options.frontend}`],
    ...["--build-arg", `cache-key=zekno-${options.app}_`],
    ...["--build-arg", `secrets-hash=${options.secretsHash}`],
    ...reads.flatMap((read, at) => [
      "--secret",
      `id=${read.name},env=${variableOf(reads, at)}`,
    ]),
    ...PROXY_NAMES.flatMap((name) => ["--build-arg", `${name}=`]),
    ...checkedBuildArgs(options.buildArgs ?? []),
    ...["--network", network],
    ...(options.fresh ? ["--no-cache", "--pull"] : []),
    ...(options.policyReset ? ["--policy", "reset=true"] : []),
    ...["--provenance=false", "--sbom=false"],
    ...["--tag", builtName(options)],
    ...["--metadata-file", `${work}/meta.json`],
    "--progress=rawjson",
    codePath(work),
  ]
  const never = neverPassedInRb8(list, work)
  if (never.length > 0) throw new Error(`RB8 never passes ${never.join(", ")}`)
  return list
}

/**
 * RB8's environment but the values: RB7's (`dockerEnv()`'s names, buildx's
 * own folder, its git facts off, the run token) and the source policy in
 * the work folder, beside `code/` and `plan/`.
 */
export function rb8Env(input: {
  readonly home: string
  readonly run: string
  readonly work: string
}): Record<string, string> {
  const work = checkFolder(input.work, "the work folder")
  return {
    ...rb7Env({ home: input.home, run: input.run }),
    [SOURCE_POLICY_VARIABLE]: `${work}/${SOURCE_POLICY_FILE}`,
  }
}

/** A value's file and the variable `sh` hands it on under. */
export type ValueFile = { readonly file: string; readonly variable: string }

/**
 * `list` under `/usr/bin/timeout -k 2 <seconds>` (item 27 (a)), with
 * exactly `env` (`env -i`), in the work folder. With `values`, each file's
 * text is read and removed by `sh` before the client starts, and handed on
 * under its variable, so no value is in an argument of the call.
 */
export function rb8Command(
  list: readonly string[],
  env: Readonly<Record<string, string>>,
  options: {
    readonly work: string
    readonly timeoutSeconds: number
    readonly values?: readonly ValueFile[]
  }
): string[] {
  if (list.length === 0) throw new Error("rb8Command needs a command")
  const seconds = options.timeoutSeconds
  if (!Number.isInteger(seconds) || seconds <= 0)
    throw new Error("the time limit is a whole number of seconds")
  for (const [name, value] of Object.entries(env)) {
    if (!SECRET_NAME.test(name)) refuse(`the variable ${JSON.stringify(name)}`)
    if (VALUE_VARIABLE.test(name))
      throw new Error(
        `${name} holds a value a build reads: it travels in a file of the stand-in, never in an argument`
      )
    if (value.includes("\0")) refuse(`${name}'s value, which holds a NUL,`)
  }
  const head = [
    ...[TIMEOUT_PROGRAM, "-k", String(KILL_AFTER_SECONDS), String(seconds)],
    ...["env", "-i", `--chdir=${checkFolder(options.work, "the work folder")}`],
    ...Object.entries(env).map(([name, value]) => `${name}=${value}`),
  ]
  const values = options.values ?? []
  if (values.length === 0) return [...head, ...list]
  for (const value of values) {
    checkFolder(value.file, "a value's file")
    if (!VALUE_VARIABLE.test(value.variable))
      refuse(`the variable ${JSON.stringify(value.variable)}`)
  }
  const script = [
    "set -eu",
    ...values.map(
      (_, i) =>
        `v${i}=$(cat -- "\${${i + 1}}" && printf x); v${i}=\${v${i}%x}; rm -f -- "\${${i + 1}}"`
    ),
    `exec ${[
      ...head.map(q),
      ...values.map((value, i) => `"${value.variable}=$v${i}"`),
      ...list.map(q),
    ].join(" ")}`,
  ].join("\n")
  return ["sh", "-c", script, "sh", ...values.map((value) => value.file)]
}
