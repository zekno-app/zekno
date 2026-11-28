/**
 * The build command for a Dockerfile (specs/016-build-from-source,
 * contracts/runner.md RB7; FR-032 to FR-038, FR-033a, FR-036a, SC-008).
 *
 * One fixed argument list, passed as a list with no shell, so no signed
 * value can ever be read as more than the one argument it is. Nothing in it
 * is taken from a deploy but the app's name, the key, the Dockerfile's path,
 * the target, the network and the plain build arguments, each checked again
 * here though the deploy's schema checked it already:
 *
 *   dockerfileArgs(input)   // ["buildx", "build", "--builder", ..., "-"]
 *   buildEnv(input)         // the client's whole environment
 *   clientCommand(list, { timeout, seconds })
 *                           // ["/usr/bin/timeout", "-k", "2", "<seconds>", "docker", ...list]
 *
 * Item 11 (a), as check L2 settled it on 2026-11-28: `BUILDKIT_SYNTAX` is
 * never passed. Every `# syntax=` line is refused before the number
 * (`pack/open.ts`), so the reader is always the one built into BuildKit.
 * Item 13 (a): the ten proxy names, both cases, passed empty, so the
 * daemon's own proxy settings never reach a build. Item 17 (c): the source
 * policy reaches the client through `buildEnv`, never the list. Item 27
 * (a): the client runs under `/usr/bin/timeout -k 2` on a server that has
 * it, and without it on one that does not.
 *
 * The slots of step 1b, a build's secrets and its salt host, are inputs
 * left empty here: a runner of step 1 refuses a build with secrets before
 * the number (RB18).
 */
import {
  builtImageName,
  isNeverGivenArg,
  SECRET_NAME,
  type Build,
} from "@workspace/core"
import { accessSync, constants, statSync } from "node:fs"
import { isAbsolute, join } from "node:path"

import { dockerCommand, dockerEnv } from "../docker/compose"
import { buildxConfig } from "../home/home"
import { SOURCE_POLICY_VARIABLE } from "./policy"

/** Item 13 (a): both cases of each name, in RB7's order, each passed empty. */
export const PROXY_NAMES = [
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "FTP_PROXY",
  "NO_PROXY",
  "ALL_PROXY",
  "http_proxy",
  "https_proxy",
  "ftp_proxy",
  "no_proxy",
  "all_proxy",
] as const

/** The program that holds a build's time limit without the runner (item 27 (a)). */
export const TIMEOUT_PROGRAM = "/usr/bin/timeout"

/** Seconds between `timeout`'s stop and its kill (`-k 2`), as `stopChild` waits (RB10). */
export const KILL_AFTER_SECONDS = 2

/** A context's name, as `facts.ts` reads one. */
const CONTEXT = /^[a-zA-Z0-9][a-zA-Z0-9_.+-]{0,127}$/
/** A stage's name, as core signs a target (CO1). */
const TARGET = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/
/** A run token, as the state holds it (CO13). */
const RUN_TOKEN = /^[0-9a-f]{32}$/

/** What the list is made of: the signed build, and what the runner knows of this deploy and this server. */
export type ArgsInput = {
  /** The app's name, checked by core when the tag is made. */
  readonly app: string
  /** The signed build: a Dockerfile build. */
  readonly build: Pick<Build, "key" | "builder" | "args" | "network" | "fresh">
  /** The deploy's number: the build is fresh when its `fresh` equals it (FR-021a). */
  readonly sequence: number
  /** The current context's name, which is also its builder's (RB5). */
  readonly context: string | null
  /** `docker buildx build --help` lists `--policy` (RB5, E09). */
  readonly policyReset: boolean
  /** The build's own work folder, an absolute path: it receives `meta.json`. */
  readonly work: string
  /** Step 1b's secrets (`--secret id=<NAME>,env=ZEKNO_BUILD_SECRET_<i>`): left empty in step 1. */
  readonly secrets?: readonly []
  /** Step 1b's salt host (`--add-host zekno-<salt>:127.0.0.1`): left empty in step 1. */
  readonly salt?: null
}

function refuse(message: string): never {
  throw new Error(
    `${message} The build command is made of checked values only.`
  )
}

/**
 * A Dockerfile's path inside the pack, as core signs one: not empty, not
 * absolute, no backslash, no `.` or `..` part and no NUL (RB7's "a
 * `--file` outside the pack" is never passed).
 */
function insidePack(path: string): string {
  if (
    typeof path !== "string" ||
    path === "" ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.includes("\0") ||
    path.split("/").some((part) => part === "." || part === "..")
  )
    refuse("The Dockerfile's path is not one inside the pack.")
  return path
}

/** The signed build arguments, in their order (FR-036a), each `NAME=value`. */
function signedArgs(args: ArgsInput["build"]["args"]): string[] {
  return args.flatMap(({ name, value }) => {
    if (!SECRET_NAME.test(name) || isNeverGivenArg(name, "dockerfile"))
      refuse(`${JSON.stringify(name)} is not a build argument a deploy signs.`)
    if (typeof value !== "string" || value.includes("\0"))
      refuse(`The value of ${name} holds a NUL.`)
    return ["--build-arg", `${name}=${value}`]
  })
}

/**
 * RB7's list for a Dockerfile build, exactly and in its order, without the
 * leading `docker`: `--builder` the current context's name, `--file` the
 * signed path inside the pack, `--target` when signed, `--network` as
 * signed, the app's cache space, the ten proxy names empty, the signed
 * arguments in their order, `--no-cache --pull` for a fresh build,
 * `--policy reset=true` when buildx has it, no attestations, the tag
 * `zekno.invalid/<app>:<key>`, the metadata file in the work folder, the
 * raw progress, and `-`: the checked pack on standard input. Throws for any
 * value core would not have signed, a Railpack build (step 2) and a build
 * with secrets or a salt (step 1b).
 */
export function dockerfileArgs(input: ArgsInput): string[] {
  const { app, build, sequence, context, policyReset, work } = input
  if (build.builder.name !== "dockerfile")
    refuse("Only a Dockerfile build has this list; Railpack is step 2's.")
  if ((input.secrets?.length ?? 0) > 0 || (input.salt ?? null) !== null)
    refuse("A build's secrets and salt are step 1b's.")
  if (context === null || !CONTEXT.test(context))
    refuse("The builder is the current context's, by a name Docker allows.")
  const { dockerfile, target } = build.builder
  if (target !== null && !TARGET.test(target))
    refuse("The target is a stage's name.")
  if (build.network !== "default" && build.network !== "none")
    refuse("The network is default or none, never host.")
  if (!isAbsolute(work)) refuse("The work folder is an absolute path.")
  const fresh = build.fresh !== null && build.fresh === sequence
  return [
    ...["buildx", "build"],
    ...["--builder", context],
    ...["--file", insidePack(dockerfile)],
    ...(target === null ? [] : ["--target", target]),
    ...["--network", build.network],
    ...["--build-arg", `BUILDKIT_CACHE_MOUNT_NS=zekno-${app}`],
    ...PROXY_NAMES.flatMap((name) => ["--build-arg", `${name}=`]),
    ...signedArgs(build.args),
    ...(fresh ? ["--no-cache", "--pull"] : []),
    ...(policyReset ? ["--policy", "reset=true"] : []),
    ...["--provenance=false", "--sbom=false"],
    ...["--tag", builtImageName(app, build.key)],
    ...["--metadata-file", join(work, "meta.json")],
    "--progress=rawjson",
    "-",
  ]
}

/** What the client's environment is made of. */
export type EnvInput = {
  /** The runner's folder: `BUILDX_CONFIG` is `<home>/buildx`, made mode 700 on first use. */
  readonly dir: string
  /** The deploy's run token, `building.run`: a restarted runner finds the client by it (RB15). */
  readonly run: string
  /** The source policy's path in the work folder (`policy.ts`, item 17 (c)). */
  readonly policy: string
}

/**
 * The client's whole environment (FR-033a): what Docker needs of the
 * runner's (`dockerEnv`), buildx's own folder, buildx's git facts off, the
 * run token, and the source policy's path. Nothing else of the runner's
 * environment; never a secret, never `BUILDKIT_SYNTAX`.
 */
export function buildEnv(input: EnvInput): Record<string, string> {
  if (!RUN_TOKEN.test(input.run)) refuse("A run token is 32 hex.")
  if (!isAbsolute(input.policy)) refuse("The source policy's path is absolute.")
  return {
    ...dockerEnv(),
    BUILDX_CONFIG: buildxConfig(input.dir),
    BUILDX_GIT_INFO: "0",
    BUILDX_GIT_LABELS: "0",
    ZEKNO_BUILD_RUN: input.run,
    [SOURCE_POLICY_VARIABLE]: input.policy,
  }
}

/**
 * `path` when it is a file this process may run, else null: the server has
 * no `/usr/bin/timeout`, and the client starts without it (item 27, the
 * maintainer's answer of 2026-11-28). `path` is a seam for tests.
 */
export function timeoutProgram(path: string = TIMEOUT_PROGRAM): string | null {
  try {
    if (!statSync(path).isFile()) return null
    accessSync(path, constants.X_OK)
    return path
  } catch {
    return null
  }
}

/**
 * The whole command for the list `args` (`dockerfileArgs`): with `timeout`,
 * `<timeout> -k 2 <seconds> <docker> ...args`, so the limit holds without
 * the runner (item 27 (a)); with null, `<docker> ...args`. `seconds` is
 * what is left of the signed limit, whole and at least 1. The list after
 * `docker` is the same either way.
 */
export function clientCommand(
  args: readonly string[],
  options: { readonly timeout: string | null; readonly seconds: number }
): string[] {
  const { timeout, seconds } = options
  if (timeout === null) return [dockerCommand(), ...args]
  if (!isAbsolute(timeout))
    refuse("The time limit's program is at a fixed path.")
  if (!Number.isSafeInteger(seconds) || seconds < 1)
    refuse("The seconds left are a whole number, at least 1.")
  return [
    timeout,
    "-k",
    String(KILL_AFTER_SECONDS),
    String(seconds),
    dockerCommand(),
    ...args,
  ]
}
