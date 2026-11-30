/**
 * A build client that reads named secrets (specs/016-build-from-source,
 * T194, T197; contracts/runner.md RB7 the `--secret` and `--add-host` slots,
 * "Environment"; FR-033a, FR-037, FR-037d). The client is the stand-in for
 * Docker (`support/docker`), which records the list and the environment it
 * was started with; the deploy is verified by core in this process and its
 * secrets opened as K16 opens them (`openSecrets`). The value reaches the
 * client under `ZEKNO_BUILD_SECRET_<i>` only, never under its own name and
 * never in the list, and is written nowhere under `<home>` or in the work
 * folder. A secret the build does not name never reaches it, though the
 * deploy lists it. The values are markers made for the test. Real Docker:
 * L12, L14, L15.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { buildSalt, openSecrets } from "@workspace/core"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import { dockerfileArgs } from "../../src/builder/args"
import { startClient, type Client } from "../../src/builder/run"
import { dockerEnv } from "../../src/docker/compose"
import { placedBuild } from "../support/client-packs"
import { project } from "../support/code-packs"
import { fakeDocker } from "../support/docker/fake"
import { tempDir } from "../support/helpers"

const TOKEN = "0123456789abcdef0123456789abcdef"

const marker = (label: string) =>
  `${label}-${Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("hex")}`

const saved = { ...process.env }
const started: Client[] = []
afterEach(() => {
  for (const client of started.splice(0))
    if (client.child.exitCode === null) client.child.kill("SIGKILL")
  for (const name of Object.keys(process.env))
    if (!(name in saved)) delete process.env[name]
  Object.assign(process.env, saved)
})

/** A build of `web` that names `secrets`, its deploy listing `values`, placed and ready to start, with the secrets K16 would open. */
async function world(secrets: string[], values: Record<string, string>) {
  const w = await placedBuild(project(), { secrets }, values)
  const docker = fakeDocker()
  process.env.ZEKNO_DOCKER = docker.path
  process.env.ZEKNO_RUNNER_UNPACKED = tempDir("unpacked")
  const opened = openSecrets(w.verified, w.keys.secretKey)
  if (!opened.ok) throw new Error("the deploy's secrets did not open")
  const lines: string[] = []
  const input = {
    dir: w.home,
    app: "web",
    verified: w.verified,
    serverSecretKey: w.keys.secretKey,
    build: w.build,
    building: {
      sequence: w.verified.deploy.sequence,
      since: new Date().toISOString(),
      limit: w.build.timeout,
      run: TOKEN,
    },
    facts: { context: "default", policy: true },
    secrets: opened.value,
    onLine: (line: string) => {
      lines.push(line)
    },
  }
  return { ...w, docker, lines, input }
}

const start = (...args: Parameters<typeof startClient>) => {
  const client = startClient(...args)
  started.push(client)
  return client
}

/** The names of a client's environment without secrets (RB7): dockerEnv's here, and the five a build adds. */
const ENV_NAMES = () => [
  ...Object.keys(dockerEnv()),
  "BUILDX_CONFIG",
  "BUILDX_GIT_INFO",
  "BUILDX_GIT_LABELS",
  "ZEKNO_BUILD_RUN",
  "EXPERIMENTAL_BUILDKIT_SOURCE_POLICY",
]

/** Every file under `dir` whose bytes hold `text`. */
function holding(dir: string, text: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .map((name) => join(dir, name))
    .filter((path) => statSync(path).isFile())
    .filter((path) => readFileSync(path).includes(Buffer.from(text)))
}

describe("startClient with named secrets", () => {
  test("NPM_TOKEN: --secret and the salt host in the client's list, the value under ZEKNO_BUILD_SECRET_0 only and never NPM_TOKEN, though the runner's environment holds it", async () => {
    const value = marker("npm")
    const w = await world(["NPM_TOKEN"], { NPM_TOKEN: value })
    const own = marker("runner-own")
    process.env.NPM_TOKEN = own
    const client = start(w.input, { timeoutProgram: null })
    delete process.env.NPM_TOKEN
    expect((await client.ended).code).toBe(0)

    const [run] = w.docker.model().builds
    const listed = w.verified.deploy.secrets
    expect(run!.args).toEqual(
      dockerfileArgs({
        app: "web",
        build: w.build,
        sequence: w.input.building.sequence,
        context: "default",
        policyReset: true,
        work: client.work,
        listed,
      })
    )
    const at = run!.args.indexOf("--secret")
    expect(run!.args.slice(at, at + 4)).toEqual([
      ...["--secret", "id=NPM_TOKEN,env=ZEKNO_BUILD_SECRET_0"],
      ...["--add-host", `zekno-${buildSalt("web", w.build, listed)}:127.0.0.1`],
    ])
    expect(Object.keys(run!.env).sort()).toEqual(
      [...ENV_NAMES(), "ZEKNO_BUILD_SECRET_0"].sort()
    )
    expect(run!.env.ZEKNO_BUILD_SECRET_0).toBe(value)
    expect(Object.values(run!.env)).not.toContain(own)
    // Never in the list, the lines, a file under <home> or the work folder.
    expect(run!.args.some((word) => word.includes(value))).toBe(false)
    expect(w.lines.some((line) => line.includes(value))).toBe(false)
    expect(holding(w.home, value)).toEqual([])
    expect(holding(client.work, value)).toEqual([])
  }, 60_000)

  test("two secrets: each under its place, in the signed order", async () => {
    const values = { API_KEY: marker("api"), NPM_TOKEN: marker("npm") }
    const w = await world(["API_KEY", "NPM_TOKEN"], values)
    const client = start(w.input, { timeoutProgram: null })
    expect((await client.ended).code).toBe(0)
    const [run] = w.docker.model().builds
    expect(run!.args.filter((_, i) => run!.args[i - 1] === "--secret")).toEqual(
      [
        "id=API_KEY,env=ZEKNO_BUILD_SECRET_0",
        "id=NPM_TOKEN,env=ZEKNO_BUILD_SECRET_1",
      ]
    )
    expect(run!.env.ZEKNO_BUILD_SECRET_0).toBe(values.API_KEY)
    expect(run!.env.ZEKNO_BUILD_SECRET_1).toBe(values.NPM_TOKEN)
    expect(run!.env).not.toHaveProperty("API_KEY")
    expect(run!.env).not.toHaveProperty("NPM_TOKEN")
  }, 60_000)

  test("a step that prints the values it reads: each line holds [hidden <NAME>] in their place, never a value (S2-2 (a))", async () => {
    const values = { API_KEY: marker("api"), NPM_TOKEN: marker("npm") }
    const w = await world(["API_KEY", "NPM_TOKEN"], values)
    w.docker.script({ build: { printsSecrets: true } })
    const client = start(w.input, { timeoutProgram: null })
    expect((await client.ended).code).toBe(0)
    const said = w.lines.map((line) => line.replace(/^#\d+ \d+\.\d+ /, ""))
    expect(said).toContain("API_KEY: [hidden API_KEY]")
    expect(said).toContain("NPM_TOKEN: [hidden NPM_TOKEN]")
    for (const value of Object.values(values))
      expect(w.lines.some((line) => line.includes(value))).toBe(false)
  }, 60_000)

  test("a build that names no secret gets none, no --secret and no salt, though the deploy lists one", async () => {
    const value = marker("listed")
    const w = await world([], { GREETING: value })
    const client = start(w.input, { timeoutProgram: null })
    expect((await client.ended).code).toBe(0)
    const [run] = w.docker.model().builds
    expect(run!.args).not.toContain("--secret")
    expect(run!.args).not.toContain("--add-host")
    expect(Object.keys(run!.env).sort()).toEqual(ENV_NAMES().sort())
    expect(Object.values(run!.env)).not.toContain(value)
  }, 60_000)

  test("a build secret K16 did not open: nothing starts, and the error names no value", async () => {
    const value = marker("npm")
    const w = await world(["NPM_TOKEN"], { NPM_TOKEN: value, GREETING: "x" })
    let error: unknown
    try {
      start(
        { ...w.input, secrets: { GREETING: value } },
        { timeoutProgram: null }
      )
    } catch (thrown) {
      error = thrown
    }
    expect(error).toBeInstanceOf(Error)
    expect(String(error)).not.toContain(value)
    expect(w.docker.model().builds).toEqual([])
  }, 60_000)
})
