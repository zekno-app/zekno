/**
 * RB7's argument list and environment for the Linux checks
 * (specs/016-build-from-source, T011, T158; contracts/runner.md, "RB7. The
 * build command, a Dockerfile"). Since T158 the list is the one the runner
 * itself builds: `rb7Args` gives `docker` and what `src/builder/args.ts`
 * (`dockerfileArgs`) gives for the same network, fresh build, plain
 * variables, target, builder and `--policy reset=true`. Step 1b's slots,
 * which args.ts leaves empty in step 1, and check L9's source policy
 * arguments, are put in at RB7's places. Pure: `rb7.ts` re-exports all of it
 * and runs the build in the stand-in; a check imports from `rb7.ts`.
 *
 *   rb7Args({ app, key, dockerfile, network, work, ...})   // ["docker", "buildx", "build", ..., "-"]
 *   rb7Env({ home, run })                                  // the whole environment but the secrets
 *   rb7Command(list, env, { work, timeoutSeconds })        // ["timeout", ..., "env", "-i", ..., ...list]
 *   rb7Command(list, env, { ..., secretFiles })            // ["sh", "-c", <reads the files, then the same>, "sh", ...files]
 *
 * A check names its builds with short words (`k1`, `control`); core names
 * a built image only by a 64-hex key, so the tag holds `buildKeyOf(key)`,
 * the same for the same word, and `builtName` gives that tag.
 *
 * Item 11 (a), as check L2 settled it on 2026-11-28: `BUILDKIT_SYNTAX` is
 * never passed, with any value. Every list is held to RB7's "Never passed"
 * (`neverPassedIn`); a flag a check adds goes before the final `-` with
 * `withExtra`. A secret's value is never in an argument:
 * `ZEKNO_BUILD_SECRET_<i>` is read in the stand-in from the i-th of
 * `secretFiles`, which is removed before buildx starts.
 */
import { createHash } from "node:crypto"

import { builtImageName } from "@workspace/core"

import { dockerfileArgs, PROXY_NAMES } from "../../../../src/builder/args"
import { PACK_PATH } from "./pack-tar"
import { q } from "../stand-in/shell"

export { PROXY_NAMES }

export type Network = "default" | "none"

export type Rb7Options = {
  /** `--builder`: the current context's name, `default` in the stand-in. */
  readonly builder?: string
  /** `--file`: the Dockerfile's path inside the pack. */
  readonly dockerfile: string
  readonly target?: string
  /** `--network`, as signed: `default` or `none`, never `host` (FR-038). */
  readonly network: Network
  /** `BUILDKIT_CACHE_MOUNT_NS=zekno-<app>` and the tag's name. */
  readonly app: string
  /** The signed plain variables, in their order (FR-036a). */
  readonly args?: readonly (readonly [name: string, value: string])[]
  /** Step 1b's secret names; the i-th is read from `ZEKNO_BUILD_SECRET_<i>`. */
  readonly secrets?: readonly string[]
  /** 32 hex: `--add-host zekno-<salt>:127.0.0.1` (step 1b, item 12 (a)). */
  readonly salt?: string
  /** `--no-cache --pull`, a fresh build (FR-021a). */
  readonly fresh?: boolean
  /** `--policy reset=true`, where the stand-in's buildx lists it (`policyListed`). */
  readonly policyReset?: boolean
  /** Check L9's source policy arguments, in record mode until T162 turns it. */
  readonly sourcePolicy?: readonly string[]
  /** The check's word for the build: the tag is `zekno.invalid/<app>:<buildKeyOf(key)>`. */
  readonly key: string
  /** The build's own work folder in the stand-in; it receives `meta.json`. */
  readonly work: string
}

/** The runner's app names (core's `APP_NAME`). */
const APP_NAME = /^[a-z0-9][a-z0-9-]{0,62}$/
/** An environment variable's name (core's `SECRET_NAME`). */
const VARIABLE = /^[A-Za-z_][A-Za-z0-9_]*$/
const TAG = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/
const HEX32 = /^[0-9a-f]{32}$/
const HEX64 = /^[0-9a-f]{64}$/
/** What follows the last signed argument in args.ts's list: `--provenance=false` to `-`. */
const TAIL_LENGTH = 8
/** A folder of the stand-in that a check may make and remove. */
const CHECK_FOLDER =
  /^\/tmp\/zekno-check-[a-z0-9-]+(?:\/[A-Za-z0-9_][A-Za-z0-9._-]*)*$/

function checked(value: string, pattern: RegExp, what: string): string {
  if (!pattern.test(value))
    throw new Error(`${what} ${JSON.stringify(value)} does not fit RB7's list`)
  return value
}

/** A folder of the stand-in under `/tmp/zekno-check-*`, with no `.` or `..` part. */
export function checkFolder(path: string, what = "the folder"): string {
  if (!CHECK_FOLDER.test(path))
    throw new Error(
      `${what} ${JSON.stringify(path)} is not a folder under /tmp/zekno-check-* in the stand-in`
    )
  return path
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

/** What RB7's "Never passed" names, as found in `args`; empty when none. */
export function neverPassedIn(args: readonly string[]): string[] {
  const found: string[] = []
  for (let at = 0; at < args.length; at++) {
    const arg = args[at]!
    const equals = arg.startsWith("--") ? arg.indexOf("=") : -1
    const flag = equals > 0 ? arg.slice(0, equals) : arg
    const value = equals > 0 ? arg.slice(equals + 1) : args[at + 1]
    if (NEVER_FLAGS.includes(flag) || /^-o./.test(arg)) found.push(arg)
    else if (flag === "--network" && value === "host")
      found.push("--network host")
    else if (
      flag === "--secret" &&
      value?.split(",").some((part) => part.startsWith("src="))
    )
      found.push(`--secret ${value}`)
    else if (
      flag === "--file" &&
      (value === undefined ||
        value.startsWith("/") ||
        value.split("/").includes(".."))
    )
      found.push(`--file ${value ?? ""}`)
    else if (flag === "--build-arg" && value?.startsWith("BUILDKIT_SYNTAX="))
      found.push(`--build-arg ${value}`)
  }
  if (args.at(-1) !== "-") found.push("a context other than -")
  return found
}

/**
 * The 64-hex build key a check's word stands for in a tag: the word itself
 * when it is one, else the hex of its SHA-256, so the same word always
 * names the same image. Core names a built image by no other key.
 */
export function buildKeyOf(key: string): string {
  checked(key, TAG, "the key")
  if (HEX64.test(key)) return key
  return createHash("sha256").update(`zekno-check/${key}`).digest("hex")
}

/** The name RB7 tags a build with, as core makes it: `zekno.invalid/<app>:<buildKeyOf(key)>`. */
export function builtName(options: Pick<Rb7Options, "app" | "key">): string {
  checked(options.app, APP_NAME, "the app")
  return builtImageName(options.app, buildKeyOf(options.key))
}

function held(list: string[]): string[] {
  const never = neverPassedIn(list)
  if (never.length > 0) throw new Error(`RB7 never passes ${never.join(", ")}`)
  return list
}

/**
 * RB7's argument list: `docker` and what args.ts builds for these options,
 * which refuses any value core would not have signed. The secrets and the
 * salt host follow the signed arguments, and L9's source policy arguments
 * come just before `--provenance=false`, as RB7 orders them. The work folder
 * is a check's, under `/tmp/zekno-check-*`. Anything RB7 never passes throws.
 */
export function rb7Args(options: Rb7Options): string[] {
  checked(options.dockerfile, PACK_PATH, "the Dockerfile's path")
  checkFolder(options.work, "the work folder")
  const secrets = options.secrets ?? []
  for (const name of secrets) checked(name, VARIABLE, "the secret")
  if (new Set(secrets).size !== secrets.length)
    throw new Error("a secret is named twice")
  if (options.salt !== undefined) checked(options.salt, HEX32, "the salt")
  const args = options.args ?? []
  const list = [
    "docker",
    ...dockerfileArgs({
      app: checked(options.app, APP_NAME, "the app"),
      build: {
        key: buildKeyOf(options.key),
        builder: {
          name: "dockerfile",
          dockerfile: options.dockerfile,
          target: options.target ?? null,
        },
        args: args.map(([name, value]) => ({ name, value })),
        network: options.network,
        // A fresh build is one whose `fresh` names the deploy's own number.
        fresh: options.fresh ? 1 : null,
      },
      sequence: 1,
      context: options.builder ?? "default",
      policyReset: options.policyReset ?? false,
      work: options.work,
    }),
  ]
  const afterArgs =
    list.indexOf(`BUILDKIT_CACHE_MOUNT_NS=zekno-${options.app}`) +
    1 +
    2 * (PROXY_NAMES.length + args.length)
  list.splice(
    afterArgs,
    0,
    ...secrets.flatMap((name, at) => [
      "--secret",
      `id=${name},env=ZEKNO_BUILD_SECRET_${at}`,
    ]),
    ...(options.salt === undefined
      ? []
      : ["--add-host", `zekno-${options.salt}:127.0.0.1`])
  )
  list.splice(list.length - TAIL_LENGTH, 0, ...(options.sourcePolicy ?? []))
  return held(list)
}

/** `list` with `extra` before its final `-`, held to RB7's "Never passed". */
export function withExtra(
  list: readonly string[],
  extra: readonly string[]
): string[] {
  if (list.at(-1) !== "-") throw new Error("the list does not end with -")
  return held([...list.slice(0, -1), ...extra, "-"])
}

/** `dockerEnv()`'s names (src/docker/compose.ts): what Docker needs of the runner's environment. */
export const DOCKER_ENV_NAMES = [
  "PATH",
  "HOME",
  "DOCKER_HOST",
  "DOCKER_CONFIG",
  "DOCKER_CONTEXT",
  "XDG_RUNTIME_DIR",
] as const

/** Those the stand-in's root has under `docker exec`. */
export const STAND_IN_DOCKER_ENV: Readonly<Record<string, string>> = {
  PATH: "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
  HOME: "/root",
}

/** A run token: 32 random hex, as `building.run` holds one. */
export function newRunToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

/** The variable the i-th secret's value is read from (`--secret id=<NAME>,env=...`). */
const SECRET_VARIABLE = /^ZEKNO_BUILD_SECRET_[0-9]+$/

/**
 * RB7's whole environment (FR-033a) but the secrets: dockerEnv's names,
 * buildx's own folder and switches, the run token. The secrets are added by
 * `rb7Command`'s `secretFiles`, in the stand-in.
 */
export function rb7Env(input: {
  /** The runner's home: `BUILDX_CONFIG` is `<home>/buildx`. */
  readonly home: string
  /** The run token, 32 hex. */
  readonly run: string
  readonly docker?: Readonly<Record<string, string>>
}): Record<string, string> {
  checkFolder(input.home, "the home folder")
  checked(input.run, HEX32, "the run token")
  const docker = input.docker ?? STAND_IN_DOCKER_ENV
  for (const name of Object.keys(docker))
    if (!(DOCKER_ENV_NAMES as readonly string[]).includes(name))
      throw new Error(`${name} is not one of dockerEnv()'s names`)
  return {
    ...docker,
    BUILDX_CONFIG: `${input.home}/buildx`,
    BUILDX_GIT_INFO: "0",
    BUILDX_GIT_LABELS: "0",
    ZEKNO_BUILD_RUN: input.run,
  }
}

/**
 * The `sh` script that reads each secret's file (`"${1}"` ...) whole,
 * removes it, and runs `head`, the secrets as `ZEKNO_BUILD_SECRET_<i>`, and
 * `command`: every fixed word quoted, the values only ever in variables.
 */
function secretScript(
  head: readonly string[],
  command: readonly string[],
  count: number
): string {
  const at = Array.from({ length: count }, (_, index) => index)
  return [
    "set -eu",
    ...at.map(
      (i) =>
        `s${i}=$(cat -- "\${${i + 1}}" && printf x); s${i}=\${s${i}%x}; rm -f -- "\${${i + 1}}"`
    ),
    `exec ${[
      ...head.map(q),
      ...at.map((i) => `"ZEKNO_BUILD_SECRET_${i}=$s${i}"`),
      ...command.map(q),
    ].join(" ")}`,
  ].join("\n")
}

/**
 * `command` with exactly `env` (`env -i`), in `work` when given, stopped in
 * the stand-in after `timeoutSeconds` when given (status 124). With
 * `secretFiles`, files of the stand-in under `/tmp/zekno-check-*`, the i-th
 * file's text is `ZEKNO_BUILD_SECRET_<i>`: read and removed there by `sh`
 * before the command starts, so no value is in an argument of the call.
 */
export function rb7Command(
  command: readonly string[],
  env: Readonly<Record<string, string>>,
  options: {
    readonly work?: string
    readonly timeoutSeconds?: number
    readonly secretFiles?: readonly string[]
  } = {}
): string[] {
  if (command.length === 0) throw new Error("rb7Command needs a command")
  for (const [name, value] of Object.entries(env)) {
    checked(name, VARIABLE, "the variable")
    if (SECRET_VARIABLE.test(name))
      throw new Error(
        `${name} is a secret's value: it travels in a file of the stand-in (secretFiles), never in an argument`
      )
    if (value.includes("\0")) throw new Error(`${name}'s value holds a NUL`)
  }
  const seconds = options.timeoutSeconds
  if (seconds !== undefined && !(Number.isInteger(seconds) && seconds > 0))
    throw new Error("the time limit is a whole number of seconds")
  const head = [
    ...(seconds === undefined ? [] : ["timeout", "-k", "5", String(seconds)]),
    ...["env", "-i"],
    ...(options.work === undefined
      ? []
      : [`--chdir=${checkFolder(options.work, "the work folder")}`]),
    ...Object.entries(env).map(([name, value]) => `${name}=${value}`),
  ]
  const files = options.secretFiles ?? []
  if (files.length === 0) return [...head, ...command]
  for (const file of files) checkFolder(file, "a secret's file")
  return ["sh", "-c", secretScript(head, command, files.length), "sh", ...files]
}
