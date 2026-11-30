/**
 * Starting a Railpack build's client (specs/016-build-from-source, step 2,
 * T232, T233; contracts/runner.md RB8; FR-046 to FR-050). Beside
 * run.test.ts. After K17 only, the code and the plan are written into the
 * work folder (`pack/unpack.ts`), beside the source policy; the client gets
 * RB8's list, the context the code folder, each plain variable's value
 * only in its environment under `ZEKNO_BUILD_VAR_<i>` (checks R7 and R8,
 * pick 3 of 2026-12-01), and nothing on its standard input. The client is
 * the stand-in for Docker, which records what it received, the files of the
 * code folder and the plan it was given; the deploy is verified by core in
 * this process. Real Docker: R1, R7, R8 (T246).
 */
import { afterEach, describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { railpackArgs } from "../../src/builder/args"
import {
  startClient,
  type Client,
  type ClientInput,
} from "../../src/builder/run"
import { dockerEnv } from "../../src/docker/compose"
import {
  file,
  folder,
  packOf,
  sealAll,
  type PackFile,
} from "../support/code-packs"
import { fakeDocker } from "../support/docker/fake"
import { tempDir } from "../support/helpers"
import { planBytes, railpackBuild, sealPlan } from "../support/railpack-packs"
import { deployOf, server } from "../support/verified"

const TOKEN = "0123456789abcdef0123456789abcdef"
const saved = {
  docker: process.env.ZEKNO_DOCKER,
  unpacked: process.env.ZEKNO_RUNNER_UNPACKED,
}
const started: Client[] = []
afterEach(() => {
  for (const client of started.splice(0))
    if (client.child.exitCode === null) client.child.kill("SIGKILL")
  for (const [name, value] of [
    ["ZEKNO_DOCKER", saved.docker],
    ["ZEKNO_RUNNER_UNPACKED", saved.unpacked],
  ] as const)
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
})

const nodeApp = (): PackFile[] => [
  file("package.json", '{"name":"web"}\n'),
  folder("public/"),
  file("public/index.html", "<h1>hello</h1>\n"),
  file("run.sh", "#!/bin/sh\nexec node server.js\n", 0o755),
  file("server.js", 'require("http").createServer().listen(8080)\n'),
]
const VARS = [
  { name: "API_URL", value: "https://api.example.com/zekno-railpack-marker" },
  { name: "NODE_ENV", value: "production" },
]

/** A Railpack build placed in `building/web/` with its plan piece, the stand-in for Docker, a private folder for work folders, and the client's input. */
async function world(args = VARS) {
  const s = await server()
  const pack = packOf(nodeApp())
  const pieces = sealAll(pack.tar, s.keys.publicKey)
  const plan = sealPlan(planBytes(), s.keys.publicKey)
  const { verified } = await deployOf(s, [
    railpackBuild({ hash: pack.hash, size: pack.tar.length }, pieces, plan, {
      args,
    }),
  ])
  const building = join(s.home, "building", "web")
  mkdirSync(building, { recursive: true, mode: 0o700 })
  for (const piece of [...pieces, plan.piece])
    writeFileSync(join(building, piece.fingerprint), piece.sealed)
  const docker = fakeDocker()
  process.env.ZEKNO_DOCKER = docker.path
  const unpacked = tempDir("unpacked")
  process.env.ZEKNO_RUNNER_UNPACKED = unpacked
  const build = verified.deploy.builds[0]!
  const input: ClientInput = {
    dir: s.home,
    app: "web",
    verified,
    serverSecretKey: s.keys.secretKey,
    build,
    building: {
      sequence: verified.deploy.sequence,
      since: new Date().toISOString(),
      limit: build.timeout,
      run: TOKEN,
    },
    facts: { context: "default", policy: true },
    secrets: {},
    onLine: () => {},
  }
  return { ...s, pieces, plan, building, docker, unpacked, input, build }
}

const start = (...args: Parameters<typeof startClient>) => {
  const client = startClient(...args)
  started.push(client)
  return client
}

describe("startClient for a Railpack build", () => {
  test("RB8's list, the code folder written out as the context, the plan beside it, the variables only in the environment, nothing on standard input", async () => {
    const w = await world()
    process.env.API_URL = "the runner's own, never passed"
    const client = start(w.input, { timeoutProgram: null })
    delete process.env.API_URL
    const ended = await client.ended
    expect(ended).toMatchObject({ code: 0, input: "all", timedOut: false })

    const [run] = w.docker.model().builds
    expect(run!.cwd).toBe(realpathSync(client.work))
    expect(run!.args).toEqual(
      railpackArgs({
        app: "web",
        build: w.build,
        sequence: w.input.building.sequence,
        context: "default",
        policyReset: true,
        work: client.work,
      })
    )
    expect(run!.context).toBe(join(client.work, "code"))
    expect(run!.input).toMatchObject({ bytes: 0 })
    expect(
      run!.entries.map(({ name, kind, mode }) => ({ name, kind, mode }))
    ).toEqual(nodeApp().map(({ name, kind, mode }) => ({ name, kind, mode })))
    const sha256 = new Bun.CryptoHasher("sha256")
      .update(w.plan.bytes)
      .digest("hex")
    expect(run!.file).toEqual({ sha256, ignore: "" })

    // The environment: RB7's names and the variables under the runner's names, in the signed order, nothing else.
    expect(Object.keys(run!.env).sort()).toEqual(
      [
        ...Object.keys(dockerEnv()),
        "BUILDX_CONFIG",
        "BUILDX_GIT_INFO",
        "BUILDX_GIT_LABELS",
        "ZEKNO_BUILD_RUN",
        "EXPERIMENTAL_BUILDKIT_SOURCE_POLICY",
        "ZEKNO_BUILD_VAR_0",
        "ZEKNO_BUILD_VAR_1",
      ].sort()
    )
    expect(run!.env.ZEKNO_BUILD_VAR_0).toBe(VARS[0]!.value)
    expect(run!.env.ZEKNO_BUILD_VAR_1).toBe(VARS[1]!.value)
    expect(run!.env.API_URL).toBeUndefined()
    expect(run!.env).toMatchObject({
      BUILDX_GIT_INFO: "0",
      BUILDX_GIT_LABELS: "0",
    })
    expect(run!.args.some((word) => word.includes(VARS[0]!.value))).toBe(false)

    // The source policy beside code/ and plan/, never inside them.
    expect(run!.env.EXPERIMENTAL_BUILDKIT_SOURCE_POLICY).toBe(
      join(client.work, "source-policy.json")
    )
    expect(readdirSync(client.work).sort()).toEqual([
      "code",
      "meta.json",
      "plan",
      "source-policy.json",
    ])
    expect(
      run!.entries.some((entry) => entry.name.includes("source-policy"))
    ).toBe(false)
    // Nothing of the code under <home>; the pieces left as they were for B2.
    expect(
      existsSync(join(w.home, "building", "web", w.plan.piece.fingerprint))
    ).toBe(true)
    expect(
      readFileSync(join(client.work, "code", "server.js"), "utf8")
    ).toContain("8080")
  }, 60_000)

  test("a piece changed on disk after K14d: it throws before any client starts, the work folder left for B2", async () => {
    const w = await world()
    const path = join(w.building, w.pieces[0]!.fingerprint)
    const sealed = new Uint8Array(readFileSync(path))
    sealed[0]! ^= 1
    writeFileSync(path, sealed)
    expect(() => startClient(w.input, { timeoutProgram: null })).toThrow()
    expect(w.docker.model().builds).toEqual([])
    expect(readdirSync(w.unpacked)).toHaveLength(1)
  })
})
