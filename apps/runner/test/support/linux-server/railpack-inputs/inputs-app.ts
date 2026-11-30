/**
 * The Node app the Railpack checks R4, R7 to R10 build
 * (specs/016-build-from-source, T220), written at run time: a
 * `package.json` with an exact Node version and a `build` script, its
 * lockfile with no dependency, a server that is never started, and
 * `build.js`, the build step, which reads what `zekno-check.json` names
 * and writes what it saw to `zekno-check-seen.json` beside it (so into the
 * image, under the app's folder) and on one line of its output, after
 * `zekno-check-seen `. No file holds a value: a value read is written as
 * the SHA-256 of the app's salt and the value, which the check compares
 * with the values it made. Pure.
 *
 *   appFiles({ token, salt, reads: ["API_URL"], probe: { host, port }, cache: "a1" })
 *   seenOf(text)         // what build.js wrote, or undefined
 *   saltedHash(salt, v)  // what build.js writes for the value v
 *
 * - `reads`: for each name, its value in the step's environment and in
 *   `/run/secrets/<name>` (R7, R8, R10);
 * - `cache`: the names in `node_modules/.cache/zekno-check`, a folder of
 *   the plan's cache `node-modules`, before the step leaves a file of that
 *   name there (R9), and `mount`: whether `node_modules/.cache` is a mount
 *   point in the step, from `/proc/self/mountinfo` (T246: T221's R9 saw no
 *   build find even its own earlier mark, so the record says whether the
 *   cache was mounted at all);
 * - `probe`: whether a TCP connection to the host and port opened (R4).
 *
 * `token` and `salt` make two apps' code differ, so a step whose input is
 * the code runs again; the same config gives the same files.
 */
import { createHash } from "node:crypto"

import type { PackFile } from "../build-runs/pack-tar"

/** The Node version the app pins, as the committed `node-railpack` does. */
export const NODE_VERSION = "22.12.0"
/** The file build.js writes, in the app's folder. */
export const SEEN_FILE = "zekno-check-seen.json"
/** The tag of the line build.js prints. */
export const SEEN_TAG = "zekno-check-seen "
/** Where in the image the app's folder is, as Railpack's plan builds it. */
export const APP_FOLDER = "/app"

export type AppConfig = {
  /** 32 hex made in the run. */
  readonly token: string
  /** Text the values read are hashed with. */
  readonly salt: string
  readonly reads?: readonly string[]
  readonly cache?: string
  readonly probe?: { readonly host: string; readonly port: number }
}

export type SeenRead = {
  /** The salted SHA-256 of the value in the step's environment, or null. */
  readonly env: string | null
  /** The salted SHA-256 of `/run/secrets/<name>`, or null. */
  readonly file: string | null
}

export type Seen = {
  readonly token: string
  readonly reads: Readonly<Record<string, SeenRead>>
  readonly cache?: readonly string[]
  /** `mounted at <path> (<type>)`, `not a mount point: <path>`, or `mounts not readable`. */
  readonly mount?: string
  readonly network?: string
}

const TOKEN = /^[0-9a-f]{32}$/
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
const MARK = /^[a-z0-9][a-z0-9-]{0,31}$/
const HOST = /^[a-z0-9][a-z0-9.-]{0,252}$/

const PACKAGE = {
  name: "zekno-check-inputs",
  version: "1.0.0",
  private: true,
  scripts: { build: "node build.js", start: "node server.js" },
  engines: { node: NODE_VERSION },
}

const LOCK = {
  name: PACKAGE.name,
  version: PACKAGE.version,
  lockfileVersion: 3,
  requires: true,
  packages: {
    "": {
      name: PACKAGE.name,
      version: PACKAGE.version,
      engines: { node: NODE_VERSION },
    },
  },
}

/** The build step: reads what zekno-check.json names, writes what it saw. CommonJS, run by Node 22 in the build. */
export const BUILD_JS = `// The build step of zekno's Railpack checks (T220): what it read, never a value.
const { createHash } = require("node:crypto")
const fs = require("node:fs")
const { connect } = require("node:net")

const config = JSON.parse(fs.readFileSync("zekno-check.json", "utf8"))
const hash = (text) => createHash("sha256").update(config.salt + text, "utf8").digest("hex")

function fromFile(name) {
  try {
    return fs.readFileSync("/run/secrets/" + name, "utf8")
  } catch {
    return undefined
  }
}

function mountOf(folder) {
  const here = require("node:path").resolve(folder)
  try {
    const found = fs
      .readFileSync("/proc/self/mountinfo", "utf8")
      .split("\\n")
      .map((line) => line.split(" "))
      .filter((fields) => fields[4] === here)
    if (found.length === 0) return "not a mount point: " + here
    const fields = found[found.length - 1]
    return "mounted at " + here + " (" + (fields[fields.indexOf("-") + 1] || "?") + ")"
  } catch {
    return "mounts not readable"
  }
}

function probe(target) {
  return new Promise((resolve) => {
    const socket = connect({ host: target.host, port: target.port })
    const done = (words) => {
      socket.destroy()
      resolve(words)
    }
    socket.setTimeout(8000, () => done("not reached (no answer in 8 s)"))
    socket.on("connect", () => done("reached"))
    socket.on("error", (error) => done("not reached (" + (error.code || error.name) + ")"))
  })
}

async function main() {
  const seen = { token: config.token, reads: {} }
  for (const name of config.reads || []) {
    const env = process.env[name]
    const file = fromFile(name)
    seen.reads[name] = {
      env: env === undefined ? null : hash(env),
      file: file === undefined ? null : hash(file),
    }
  }
  if (config.cache !== undefined) {
    const folder = "node_modules/.cache/zekno-check"
    seen.cache = fs.existsSync(folder) ? fs.readdirSync(folder).sort() : []
    seen.mount = mountOf("node_modules/.cache")
    fs.mkdirSync(folder, { recursive: true })
    fs.writeFileSync(folder + "/" + config.cache, config.token)
  }
  if (config.probe !== undefined) seen.network = await probe(config.probe)
  const text = JSON.stringify(seen)
  fs.writeFileSync("${SEEN_FILE}", text + "\\n")
  console.log("${SEEN_TAG}" + text)
}

main()
`

const SERVER_JS = `// Never started by the checks; the plan's start command names it.
require("node:http")
  .createServer((request, response) => response.end("zekno-check-inputs\\n"))
  .listen(8080)
`

function checkedConfig(config: AppConfig): AppConfig {
  if (!TOKEN.test(config.token)) throw new Error("the token is 32 hex")
  if (config.salt === "" || /[\0\n]/.test(config.salt))
    throw new Error("the salt is one line of text")
  for (const name of config.reads ?? [])
    if (!NAME.test(name))
      throw new Error(`${JSON.stringify(name)} is not a variable's name`)
  if (config.cache !== undefined && !MARK.test(config.cache))
    throw new Error(`${JSON.stringify(config.cache)} is not a cache mark`)
  const probe = config.probe
  if (
    probe !== undefined &&
    (!HOST.test(probe.host) ||
      !Number.isInteger(probe.port) ||
      probe.port < 1 ||
      probe.port > 65535)
  )
    throw new Error("the probe is a host and a port")
  return config
}

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

/** The app's files, by path, sorted. */
export function appFiles(config: AppConfig): PackFile[] {
  const checked = checkedConfig(config)
  return [
    { path: "build.js", data: BUILD_JS },
    {
      path: "package-lock.json",
      data: json(LOCK),
    },
    { path: "package.json", data: json(PACKAGE) },
    { path: "server.js", data: SERVER_JS },
    {
      path: "zekno-check.json",
      data: json({
        token: checked.token,
        salt: checked.salt,
        ...(checked.reads ? { reads: checked.reads } : {}),
        ...(checked.cache ? { cache: checked.cache } : {}),
        ...(checked.probe ? { probe: checked.probe } : {}),
      }),
    },
  ]
}

/** What build.js writes for the value `value`: the SHA-256 of the salt and the value, in hex. */
export function saltedHash(salt: string, value: string): string {
  return createHash("sha256")
    .update(salt + value, "utf8")
    .digest("hex")
}

const isText = (value: unknown): value is string => typeof value === "string"
const isHash = (value: unknown) =>
  value === null || (isText(value) && /^[0-9a-f]{64}$/.test(value))

/** What build.js wrote, read strictly; anything else is undefined. */
export function seenOf(text: string | undefined): Seen | undefined {
  if (text === undefined) return undefined
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return undefined
  }
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return undefined
  const seen = value as Record<string, unknown>
  if (!isText(seen.token) || typeof seen.reads !== "object" || !seen.reads)
    return undefined
  const reads: Record<string, SeenRead> = {}
  for (const [name, read] of Object.entries(seen.reads)) {
    const entry = read as Record<string, unknown> | null
    if (!entry || !isHash(entry.env) || !isHash(entry.file)) return undefined
    reads[name] = {
      env: entry.env as string | null,
      file: entry.file as string | null,
    }
  }
  if (
    seen.cache !== undefined &&
    !(Array.isArray(seen.cache) && seen.cache.every(isText))
  )
    return undefined
  if (seen.network !== undefined && !isText(seen.network)) return undefined
  if (seen.mount !== undefined && !isText(seen.mount)) return undefined
  return {
    token: seen.token,
    reads,
    ...(seen.cache === undefined ? {} : { cache: seen.cache as string[] }),
    ...(seen.mount === undefined ? {} : { mount: seen.mount }),
    ...(seen.network === undefined ? {} : { network: seen.network }),
  }
}

/** A value the check made, and what a record calls it. */
export type Known = { readonly value: string; readonly words: string }

/** What a record says of one salted hash: which known value it is, `nothing`, or `another value`. */
export function hashWords(
  salt: string,
  hash: string | null,
  known: readonly Known[]
): string {
  if (hash === null) return "nothing"
  return (
    known.find((item) => saltedHash(salt, item.value) === hash)?.words ??
    "another value"
  )
}

/** `from its environment: <...>; from /run/secrets/<name>: <...>`, or that the step did not say. */
export function readWords(
  seen: Seen | undefined,
  name: string,
  salt: string,
  known: readonly Known[]
): string {
  const read = seen?.reads[name]
  if (read === undefined) return `the build step said nothing of ${name}`
  return `${name} from its environment: ${hashWords(salt, read.env, known)}; from /run/secrets/${name}: ${hashWords(salt, read.file, known)}`
}
