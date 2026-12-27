/**
 * The build command for a Dockerfile (specs/016-build-from-source,
 * contracts/runner.md RB7; FR-032 to FR-038, FR-033a, FR-036a, SC-008).
 *
 * One fixed argument list, passed as a list with no shell, so no signed
 * value can ever be read as more than the one argument it is. Nothing in it
 * is taken from a deploy but the app's name, the key, the Dockerfile's path,
 * the target, the network, the plain build arguments and the names of the
 * secrets the build reads, each checked again here though the deploy's
 * schema checked it already:
 *
 *   dockerfileArgs(input)   // ["buildx", "build", "--builder", ..., "-"]
 *   buildEnv(input)         // the client's whole environment
 *   secretValues(build, opened)
 *                           // the values buildEnv hands on, in the build's order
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
 * Step 1b (FR-037, FR-037d): each secret the build names is `--secret
 * id=<NAME>,env=ZEKNO_BUILD_SECRET_<i>`, in the signed order, and its value
 * reaches the client only in its environment under that variable, never
 * under its own name, never in the list, a file, the state, a record, an
 * event or a log. A build with secrets also gets `--add-host
 * zekno-<salt>:127.0.0.1`, the salt core's `buildSalt` of the app and the
 * listed fingerprints of its secrets, never a value: item 12 (a), as check
 * L15 settled it on 2026-11-28 (two salts never shared a step, at the floor
 * and the newest, on both stores), so a step built with a secret is reused
 * only by a build of the same app that reads the same secrets with the same
 * sealed values.
 *
 * Step 2 (RB8): `railpackArgs(input)` for a Railpack build, its plan named
 * by `--file` outside the code folder, the signed frontend by digest as
 * `BUILDKIT_SYNTAX`, the app's cache space as `cache-key`, and `secrets-hash`
 * always. Each plain variable is a build secret, `--secret
 * id=<NAME>,env=ZEKNO_BUILD_VAR_<i>`, its value only in the client's
 * environment (`buildEnv`'s `vars`, `varValues`): checks R7 and R8, pick 3
 * of 2026-12-01 (research/step2-decisions.md).
 */
import {
  buildSalt,
  builtImageName,
  isCredentialName,
  isImageRef,
  isNeverGivenArg,
  LIMITS,
  SECRET_NAME,
  secretsHash,
  type Build,
  type ListedSecret,
} from "@workspace/core"
import { accessSync, constants, statSync } from "node:fs"
import { isAbsolute, join } from "node:path"

import { dockerCommand, dockerEnv } from "../docker/compose"
import { buildxConfig } from "../home/home"
import { codeFolder, planFile } from "../pack/unpack"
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

/** The address a salt host names: the build's own loopback, which no step needs to reach by that name. */
const SALT_ADDRESS = "127.0.0.1"

/**
 * The variable the client gets the build's `index`th secret under (RB7
 * "Environment", the "Names" table; FR-037): the runner's name, never the
 * secret's own, so no secret can act as a setting of the client.
 */
export const secretVariable = (index: number): string =>
  `ZEKNO_BUILD_SECRET_${index}`

/**
 * The variable the client gets a Railpack build's `index`th plain variable
 * under (RB8 "Environment", the "Names" table; FR-036d): the runner's name,
 * so no variable can act as a setting of the client.
 */
export const varVariable = (index: number): string => `ZEKNO_BUILD_VAR_${index}`

/** What the list is made of: the signed build, and what the runner knows of this deploy and this server. */
export type ArgsInput = {
  /** The app's name, checked by core when the tag is made. */
  readonly app: string
  /** The signed build: a Dockerfile build. Its `secrets` left out reads as none, as the Linux checks build their lists. */
  readonly build: Pick<
    Build,
    "key" | "builder" | "args" | "network" | "fresh"
  > &
    Partial<Pick<Build, "secrets">>
  /** The deploy's number: the build is fresh when its `fresh` equals it (FR-021a). */
  readonly sequence: number
  /** The current context's name, which is also its builder's (RB5). */
  readonly context: string | null
  /** `docker buildx build --help` lists `--policy` (RB5, E09). */
  readonly policyReset: boolean
  /** The build's own work folder, an absolute path: it receives `meta.json`. */
  readonly work: string
  /**
   * The deploy's listing of its secrets, each name and the fingerprint of
   * its sealed value, never a value: a build with secrets takes its salt
   * from it (item 12 (a)). Not needed for a build without.
   */
  readonly listed?: readonly ListedSecret[]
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
 * The build's named secrets (FR-037, FR-037a, FR-037b): `--secret
 * id=<NAME>,env=ZEKNO_BUILD_SECRET_<i>` for each, in the signed order, `i`
 * from 0. The builder mounts each under its own name and the client reads
 * its value from the runner's variable; never `src=`, so no file holds a
 * value. A name core would not sign (not a secret's name, a credential name
 * the builder would send to a host, named twice, more than 32) throws.
 */
function secretArgs(secrets: readonly string[]): string[] {
  if (
    !Array.isArray(secrets) ||
    secrets.length > LIMITS.buildSecretsPerBuild ||
    new Set(secrets).size !== secrets.length
  )
    refuse("A build names at most 32 secrets, each once.")
  return secrets.flatMap((name, index) => {
    if (
      typeof name !== "string" ||
      !SECRET_NAME.test(name) ||
      isCredentialName(name)
    )
      refuse(`${JSON.stringify(name)} is not a secret a build is given.`)
    return ["--secret", `id=${name},env=${secretVariable(index)}`]
  })
}

/**
 * Item 12 (a): `--add-host zekno-<salt>:127.0.0.1` for a build with
 * secrets, the salt core's `buildSalt` of the app and the listed
 * fingerprints; nothing for a build without. Throws, as core does, for a
 * build secret the listing does not name.
 */
function saltArgs(
  app: string,
  build: Pick<Build, "secrets">,
  listed: readonly ListedSecret[]
): string[] {
  if (build.secrets.length === 0) return []
  const salt = buildSalt(app, build, listed)
  return ["--add-host", `zekno-${salt}:${SALT_ADDRESS}`]
}

/**
 * RB7's list for a Dockerfile build, exactly and in its order, without the
 * leading `docker`: `--builder` the current context's name, `--file` the
 * signed path inside the pack, `--target` when signed, `--network` as
 * signed, the app's cache space, the ten proxy names empty, the signed
 * arguments in their order, each named secret's `--secret` in its order and
 * the salt host when there is one (step 1b), `--no-cache --pull` for a
 * fresh build, `--policy reset=true` when buildx has it, no attestations,
 * the tag `zekno.invalid/<app>:<key>`, the metadata file in the work folder,
 * the raw progress, and `-`: the checked pack on standard input. Throws for
 * any value core would not have signed and for a Railpack build, whose
 * list is `railpackArgs` (step 2).
 */
export function dockerfileArgs(input: ArgsInput): string[] {
  const { app, build, sequence, context, policyReset, work } = input
  if (build.builder.name !== "dockerfile")
    refuse("Only a Dockerfile build has this list; Railpack's is railpackArgs.")
  const secrets = build.secrets ?? []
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
    ...secretArgs(secrets),
    ...saltArgs(app, { secrets }, input.listed ?? []),
    ...(fresh ? ["--no-cache", "--pull"] : []),
    ...(policyReset ? ["--policy", "reset=true"] : []),
    ...["--provenance=false", "--sbom=false"],
    ...["--tag", builtImageName(app, build.key)],
    ...["--metadata-file", join(work, "meta.json")],
    "--progress=rawjson",
    "-",
  ]
}

/**
 * A Railpack build's plain variables (RB8; R7, pick 3): `--secret
 * id=<NAME>,env=ZEKNO_BUILD_VAR_<i>` for each, in the signed order, `i`
 * from 0. Never `--build-arg`, and never a value. A name core would not
 * sign for a Railpack build (not a variable's name, never given to it, a
 * `RAILPACK_` or `MISE_` name among them), named twice, more than 32, or a
 * value with a NUL throws.
 */
function variableArgs(args: ArgsInput["build"]["args"]): string[] {
  if (
    !Array.isArray(args) ||
    args.length > LIMITS.argsPerBuild ||
    new Set(args.map((arg) => arg.name)).size !== args.length
  )
    refuse("A build has at most 32 plain variables, each once.")
  return args.flatMap(({ name, value }, index) => {
    if (!SECRET_NAME.test(name) || isNeverGivenArg(name, "railpack"))
      refuse(
        `${JSON.stringify(name)} is not a variable a Railpack build is given.`
      )
    if (typeof value !== "string" || value.includes("\0"))
      refuse(`The value of ${name} holds a NUL.`)
    return ["--secret", `id=${name},env=${varVariable(index)}`]
  })
}

/**
 * An app's cache space for a Railpack build, `cache-key`: `zekno-<app>_`.
 * The frontend names a cache folder `<cache-key>-<the cache's name>`, and a
 * plan's cache names are the project's to choose, so the key ends with `_`,
 * which no app's name holds: with `zekno-<app>` alone, app `a`'s cache `b-x`
 * and app `a-b`'s cache `x` were one folder (security-review.md S3-4; check
 * R9 on GitHub's machines, 2026-12-27).
 */
export const railpackCacheKey = (app: string): string => `zekno-${app}_`

/**
 * RB8's list for a Railpack build, exactly and in its order, without the
 * leading `docker`: `--builder` the current context's name, `--file` the
 * plan in the work folder, outside the code folder, `BUILDKIT_SYNTAX` the
 * signed frontend by digest, the app's cache space (`railpackCacheKey`),
 * `secrets-hash` (core's
 * `secretsHash` of the signed values, the listing empty: a Railpack build
 * has no secrets), each plain variable as a build secret, the ten proxy
 * names empty, the default network, `--policy reset=true` when buildx has
 * it, no attestations, the tag, the metadata file, the raw progress, and the
 * code folder as the context. Throws for anything core would not sign, or
 * CO7 refuses at protocol 7: a Dockerfile build, a build with secrets, no
 * network, a fresh build, a frontend that is not a reference by digest.
 */
export function railpackArgs(input: ArgsInput): string[] {
  const { app, build, sequence, context, policyReset, work } = input
  if (build.builder.name !== "railpack")
    refuse("Only a Railpack build has this list.")
  const secrets = build.secrets ?? []
  if (!Array.isArray(secrets) || secrets.length > 0)
    refuse("A Railpack build reads no named secret (FR-037h).")
  if (build.network !== "default")
    refuse("A Railpack build has the default network (point 18).")
  if (build.fresh !== null && build.fresh === sequence)
    refuse("A Railpack build is never fresh at protocol 7 (CO7).")
  if (context === null || !CONTEXT.test(context))
    refuse("The builder is the current context's, by a name Docker allows.")
  if (!isAbsolute(work)) refuse("The work folder is an absolute path.")
  const { frontend } = build.builder
  if (typeof frontend !== "string" || !isImageRef(frontend))
    refuse("The frontend is a reference by digest.")
  const reads = secretsHash({ args: build.args, secrets: [] }, [])
  return [
    ...["buildx", "build"],
    ...["--builder", context],
    ...["--file", planFile(work)],
    ...["--build-arg", `BUILDKIT_SYNTAX=${frontend}`],
    ...["--build-arg", `cache-key=${railpackCacheKey(app)}`],
    ...["--build-arg", `secrets-hash=${reads}`],
    ...variableArgs(build.args),
    ...PROXY_NAMES.flatMap((name) => ["--build-arg", `${name}=`]),
    ...["--network", "default"],
    ...(policyReset ? ["--policy", "reset=true"] : []),
    ...["--provenance=false", "--sbom=false"],
    ...["--tag", builtImageName(app, build.key)],
    ...["--metadata-file", join(work, "meta.json")],
    "--progress=rawjson",
    codeFolder(work),
  ]
}

/** A Railpack build's plain variables' values, in the signed order: what `buildEnv` hands on as `vars`. */
export const varValues = (build: Pick<Build, "args">): string[] =>
  build.args.map((arg) => arg.value)

/** What the client's environment is made of. */
export type EnvInput = {
  /** The runner's folder: `BUILDX_CONFIG` is `<home>/buildx`, made mode 700 on first use. */
  readonly dir: string
  /** The deploy's run token, `building.run`: a restarted runner finds the client by it (RB15). */
  readonly run: string
  /** The source policy's path in the work folder (`policy.ts`, item 17 (c)). */
  readonly policy: string
  /**
   * The values of the build's named secrets, in its order of `secrets`, as
   * K16 opened them (`secretValues`): the `i`th goes under
   * `ZEKNO_BUILD_SECRET_<i>`. Empty, or left out, for a build without
   * secrets; `run.ts` always passes them.
   */
  readonly secrets?: readonly string[]
  /**
   * A Railpack build's plain variables' values, in the signed order
   * (`varValues`): the `i`th goes under `ZEKNO_BUILD_VAR_<i>` (RB8). Empty,
   * or left out, for a Dockerfile build; never given with `secrets`.
   */
  readonly vars?: readonly string[]
}

/** Each value under `name(index)`; more than `most`, or a value with a NUL, throws, naming no value. */
function valuesUnder(
  given: readonly string[],
  most: number,
  name: (index: number) => string
): Record<string, string> {
  if (!Array.isArray(given) || given.length > most)
    refuse(`A build is given at most ${most} values.`)
  const values: Record<string, string> = {}
  for (const [index, value] of given.entries()) {
    if (typeof value !== "string" || value.includes("\0"))
      refuse("A value a build is given is text without a NUL.")
    values[name(index)] = value
  }
  return values
}

/**
 * The client's whole environment (FR-033a): what Docker needs of the
 * runner's (`dockerEnv`), buildx's own folder, buildx's git facts off, the
 * run token, the source policy's path, and each named secret's value under
 * the runner's name for it (FR-037), or for a Railpack build each plain
 * variable's (RB8). Nothing else of the runner's environment; never a
 * secret or a variable under its own name, never `BUILDKIT_SYNTAX`. A value
 * with a NUL, which no environment can hold, more than 32 values, or
 * secrets and variables together throw, naming no value.
 */
export function buildEnv(input: EnvInput): Record<string, string> {
  if (!RUN_TOKEN.test(input.run)) refuse("A run token is 32 hex.")
  if (!isAbsolute(input.policy)) refuse("The source policy's path is absolute.")
  const { secrets = [], vars = [] } = input
  if (secrets.length > 0 && vars.length > 0)
    refuse(
      "A Railpack build has variables and no secret; a Dockerfile build no variable."
    )
  const values = {
    ...valuesUnder(secrets, LIMITS.buildSecretsPerBuild, secretVariable),
    ...valuesUnder(vars, LIMITS.argsPerBuild, varVariable),
  }
  return {
    ...dockerEnv(),
    BUILDX_CONFIG: buildxConfig(input.dir),
    BUILDX_GIT_INFO: "0",
    BUILDX_GIT_LABELS: "0",
    ZEKNO_BUILD_RUN: input.run,
    [SOURCE_POLICY_VARIABLE]: input.policy,
    ...values,
  }
}

/**
 * The values of `build`'s named secrets, in its order, from the secrets K16
 * opened, by name (`opened`): what `buildEnv` hands the client. A build
 * secret K16 did not open throws, naming no value; an inherited name such
 * as `constructor` is never one.
 */
export function secretValues(
  build: Pick<Build, "secrets">,
  opened: Readonly<Record<string, string>>
): string[] {
  return build.secrets.map((name) => {
    const value = Object.hasOwn(opened, name) ? opened[name] : undefined
    if (typeof value !== "string")
      refuse(`The secret ${JSON.stringify(name)} was not opened for the build.`)
    return value
  })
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
