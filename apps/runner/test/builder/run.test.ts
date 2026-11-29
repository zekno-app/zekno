/**
 * Starting a build's client (specs/016-build-from-source, T079, T080, T081,
 * T082; contracts/runner.md RB7 "Working folder", "Standard input",
 * "Environment", "The client's time limit"; FR-031, FR-033a, FR-039,
 * FR-050). The client is the stand-in for Docker (`support/docker`), which
 * records what it received: the list, the environment, its folder, the
 * bytes on its standard input and each tar entry's time and checksum. The
 * deploy is verified by core in this process (`support/client-packs.ts`).
 * Real Docker: L18 runs the list, L4b the times, L5 a client under
 * `/usr/bin/timeout`, L9 the source policy.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { LIMITS } from "@workspace/core"
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { basename, join } from "node:path"

import { dockerfileArgs } from "../../src/builder/args"
import { SOURCE_POLICY } from "../../src/builder/policy"
import {
  deadlineOf,
  secondsLeft,
  startClient,
  type Client,
  type ClientInput,
} from "../../src/builder/run"
import { dockerEnv } from "../../src/docker/compose"
import { placedBuild, sha256, timedTar } from "../support/client-packs"
import { file, project, type PackFile } from "../support/code-packs"
import { fakeDocker } from "../support/docker/fake"
import { isAlive, tempDir, waitFor } from "../support/helpers"

const TOKEN = "0123456789abcdef0123456789abcdef"

const saved = {
  docker: process.env.ZEKNO_DOCKER,
  unpacked: process.env.ZEKNO_RUNNER_UNPACKED,
}
const started: Client[] = []
const leftPids: number[] = []
afterEach(() => {
  for (const client of started.splice(0))
    if (client.child.exitCode === null) client.child.kill("SIGKILL")
  for (const pid of leftPids.splice(0))
    if (isAlive(pid)) process.kill(pid, "SIGKILL")
  for (const [name, value] of [
    ["ZEKNO_DOCKER", saved.docker],
    ["ZEKNO_RUNNER_UNPACKED", saved.unpacked],
  ] as const)
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
})

/** A build placed in `building/web/`, the stand-in for Docker, a private folder for work folders, and the client's input. */
async function world(
  files: readonly PackFile[] = project(),
  change: Parameters<typeof placedBuild>[1] = {}
) {
  const w = await placedBuild(files, change)
  const docker = fakeDocker()
  process.env.ZEKNO_DOCKER = docker.path
  const unpacked = tempDir("unpacked")
  process.env.ZEKNO_RUNNER_UNPACKED = unpacked
  const lines: string[] = []
  const input: ClientInput = {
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
    secrets: {},
    onLine: (line) => {
      lines.push(line)
    },
  }
  return { ...w, docker, unpacked, lines, input }
}

const start = (...args: Parameters<typeof startClient>) => {
  const client = startClient(...args)
  started.push(client)
  return client
}

/** A stand-in for `/usr/bin/timeout`: it writes its arguments, one a line, then runs the rest as `timeout` would. */
function fakeTimeout() {
  const dir = tempDir("timeout")
  const path = join(dir, "timeout")
  const log = join(dir, "args")
  writeFileSync(
    path,
    `#!/bin/sh\nprintf '%s\\n' "$@" > "${log}"\nshift 3\nexec "$@"\n`
  )
  chmodSync(path, 0o755)
  return {
    path,
    args: (): string[] | undefined =>
      existsSync(log)
        ? readFileSync(log, "utf8").split("\n").slice(0, -1)
        : undefined,
  }
}

/** The names of the client's environment (RB7): dockerEnv's here, and the five a build adds. */
const ENV_NAMES = () =>
  [
    ...Object.keys(dockerEnv()),
    "BUILDX_CONFIG",
    "BUILDX_GIT_INFO",
    "BUILDX_GIT_LABELS",
    "ZEKNO_BUILD_RUN",
    "EXPERIMENTAL_BUILDKIT_SOURCE_POLICY",
  ].sort()

describe("startClient", () => {
  test("the client gets RB7's list, exactly the environment's names, the work folder, and the pack's bytes, each header timed at its start with a checksum that verifies (T079, T080)", async () => {
    const w = await world()
    process.env.SOME_TOKEN = "never passed"
    const client = start(w.input, { timeoutProgram: null })
    delete process.env.SOME_TOKEN
    const ended = await client.ended
    expect(ended).toMatchObject({ code: 0, input: "all", timedOut: false })
    expect(client.timeoutSeconds).toBeNull()

    const [run] = w.docker.model().builds
    expect(run!.pid).toBe(client.child.pid)
    expect(run!.cwd).toBe(realpathSync(client.work))
    expect(run!.args).toEqual(
      dockerfileArgs({
        app: "web",
        build: w.build,
        sequence: w.input.building.sequence,
        context: "default",
        policyReset: true,
        work: client.work,
      })
    )
    expect(Object.keys(run!.env).sort()).toEqual(ENV_NAMES())
    expect(run!.env.ZEKNO_BUILD_RUN).toBe(TOKEN)
    expect(run!.env.BUILDX_CONFIG).toBe(join(w.home, "buildx"))

    // The pack's bytes, each header given the client's start, in whole seconds.
    const time = Math.floor(client.startedAt / 1000)
    const expected = timedTar(w.pack.tar, time)
    expect(run!.input).toEqual({
      bytes: w.pack.tar.length,
      sha256: sha256(expected),
    })
    expect(run!.entries.map((e) => e.name)).toEqual([
      "Dockerfile",
      "src/",
      "src/index.ts",
      "start.sh",
    ])
    for (const entry of run!.entries) {
      expect(entry.mtime).toBe(time)
      expect(entry.checksum).toBe(true)
    }
    expect(Math.abs(time - Date.now() / 1000)).toBeLessThan(120)
    // Its output, in the plain form, to the line sink (RB9).
    expect(w.lines.some((line) => line.includes("RUN npm ci"))).toBe(true)
    expect(ended.seen.failed).toBeUndefined()
  }, 60_000)

  test("a leftover in the work folders' parent is gone before the client starts; the work folder is outside <home>, private, with the source policy (T079, T082)", async () => {
    const w = await world()
    mkdirSync(join(w.unpacked, "0123456789abcdef01234567", "src"), {
      recursive: true,
    })
    writeFileSync(
      join(w.unpacked, "0123456789abcdef01234567", "src", "app.js"),
      "left by a runner that died"
    )
    writeFileSync(join(w.unpacked, "stray"), "left")
    const client = start(w.input, { timeoutProgram: null })
    expect(readdirSync(w.unpacked)).toEqual([basename(client.work)])
    expect(realpathSync(client.work).startsWith(realpathSync(w.unpacked))).toBe(
      true
    )
    expect(realpathSync(client.work).startsWith(realpathSync(w.home))).toBe(
      false
    )
    expect(statSync(client.work).mode & 0o777).toBe(0o700)
    const policy = join(client.work, "source-policy.json")
    expect(readFileSync(policy, "utf8")).toBe(SOURCE_POLICY)

    expect((await client.ended).code).toBe(0)
    const [run] = w.docker.model().builds
    // The policy is named by the environment, never by an argument, and is not in the pack.
    expect(run!.env.EXPERIMENTAL_BUILDKIT_SOURCE_POLICY).toBe(policy)
    expect(run!.args.some((word) => word.includes("source-policy"))).toBe(false)
    expect(run!.entries.some((e) => e.name.includes("source-policy"))).toBe(
      false
    )
    // buildx wrote its metadata file into the work folder.
    expect(existsSync(join(client.work, "meta.json"))).toBe(true)
  }, 60_000)

  test("a piece changed on disk after K14d stops the client, which received only the earlier pieces (T079)", async () => {
    const w = await world([
      ...project(),
      file("zeros.bin", new Uint8Array(LIMITS.chunkBytes)),
      file("zz.txt", "after the first piece\n"),
    ])
    expect(w.pieces).toHaveLength(2)
    const second = join(w.building, w.pieces[1]!.fingerprint)
    const sealed = new Uint8Array(readFileSync(second))
    sealed[0]! ^= 1
    writeFileSync(second, sealed)
    const client = start(w.input, { timeoutProgram: null })
    const ended = await client.ended
    expect(ended.input).toBe("mismatch")
    expect(ended.code).not.toBe(0)
    const [run] = w.docker.model().builds
    expect(run!.ended).toBe("stopped")
    // Only bytes of the first piece, as the runner gave them.
    const expected = timedTar(w.pack.tar, Math.floor(client.startedAt / 1000))
    expect(run!.input.bytes).toBeGreaterThan(0)
    expect(run!.input.bytes).toBeLessThanOrEqual(LIMITS.chunkBytes)
    expect(run!.input.sha256).toBe(
      sha256(expected.subarray(0, run!.input.bytes))
    )
  }, 60_000)

  test("stop: asked, the client ends; the standard input was whole", async () => {
    const w = await world()
    w.docker.script({ build: { hang: true } })
    const client = start(w.input, { timeoutProgram: null })
    await waitFor(
      () => w.lines.some((line) => line.includes("still building")),
      "the hanging step",
      30_000
    )
    await client.stop()
    const ended = await client.ended
    expect(ended).toMatchObject({ code: 130, input: "all", timedOut: false })
    expect(w.docker.model().builds[0]!.ended).toBe("stopped")
  }, 60_000)

  test("its error output is read no longer than a moment once it exited, though a process it left holds it open", async () => {
    const w = await world()
    const dir = tempDir("left-open")
    const pidFile = join(dir, "child.pid")
    const vertex = JSON.stringify({
      vertexes: [
        {
          digest: "sha256:1",
          name: "[build 2/2] RUN false",
          started: "2026-11-28T00:00:00Z",
          completed: "2026-11-28T00:00:01Z",
          error:
            'process "/bin/sh -c false" did not complete successfully: exit code: 1',
        },
      ],
    })
    const docker = join(dir, "docker")
    writeFileSync(
      docker,
      `#!/bin/sh\nsleep 60 &\necho $! > "${pidFile}"\nprintf '%s\\n' '${vertex}' >&2\nexit 1\n`
    )
    chmodSync(docker, 0o755)
    process.env.ZEKNO_DOCKER = docker
    const before = Date.now()
    const client = start(w.input, { timeoutProgram: null })
    const ended = await client.ended
    leftPids.push(Number(readFileSync(pidFile, "utf8")))
    expect(Date.now() - before).toBeLessThan(20_000)
    expect(ended.code).toBe(1)
    expect(ended.seen.failed?.error).toContain("exit code: 1")
    expect(isAlive(leftPids[0]!)).toBe(true)
  }, 60_000)
})

describe("the client's time limit (T081, item 27 (a))", () => {
  test("on a server with /usr/bin/timeout: the exact prefix, the list after docker unchanged, the environment unchanged", async () => {
    const w = await world()
    const timeout = fakeTimeout()
    // The deploy's limit counted from this very moment: the whole of its 600 seconds is left.
    const now = Date.now()
    const input = {
      ...w.input,
      building: { ...w.input.building, since: new Date(now).toISOString() },
    }
    const client = start(input, {
      timeoutProgram: timeout.path,
      now: () => now,
    })
    expect((await client.ended).code).toBe(0)
    const [run] = w.docker.model().builds
    expect(timeout.args()).toEqual([
      "-k",
      "2",
      String(w.build.timeout),
      w.docker.path,
      ...run!.args,
    ])
    expect(client.timeoutSeconds).toBe(w.build.timeout)
    expect(run!.args).toEqual(
      dockerfileArgs({
        app: "web",
        build: w.build,
        sequence: w.input.building.sequence,
        context: "default",
        policyReset: true,
        work: client.work,
      })
    )
    expect(Object.keys(run!.env).sort()).toEqual(ENV_NAMES())
  }, 60_000)

  test("the seconds left after an earlier build of the deploy used part of the limit", async () => {
    // A deploy of two builds, 600 and 300 seconds: the first, and the steps after it, used 650 of its 900.
    const w = await world(project(), { timeout: 300 })
    const now = Date.now()
    const since = now - 650_000
    const input = {
      ...w.input,
      building: {
        ...w.input.building,
        since: new Date(since).toISOString(),
        limit: 900,
      },
    }
    const timeout = fakeTimeout()
    const client = start(input, {
      timeoutProgram: timeout.path,
      now: () => now,
    })
    expect((await client.ended).code).toBe(0)
    expect(client.deadline).toBe(since + 900_000)
    expect(client.timeoutSeconds).toBe(250)
    expect(timeout.args()!.slice(0, 3)).toEqual(["-k", "2", "250"])
    // The same build alone in its deploy: its own 300 seconds.
    const alone = await world(project(), { timeout: 300 })
    const fresh = fakeTimeout()
    const whole = start(
      {
        ...alone.input,
        building: {
          ...alone.input.building,
          since: new Date(now).toISOString(),
          limit: 300,
        },
      },
      { timeoutProgram: fresh.path, now: () => now }
    )
    expect((await whole.ended).code).toBe(0)
    expect(fresh.args()!.slice(0, 3)).toEqual(["-k", "2", "300"])
  }, 60_000)

  test("kill: SIGKILL through timeout ends timeout's whole group, so docker is not left without it", async () => {
    const w = await world()
    // A build whose step never ends and goes on through SIGTERM.
    w.docker.script({ build: { hang: true, ignoreTerm: true } })
    // As coreutils' timeout: its own process group, the command a child in it; this one ignores SIGTERM too.
    const dir = tempDir("timeout-group")
    const timeout = join(dir, "timeout")
    writeFileSync(
      timeout,
      `#!/usr/bin/perl\nsetpgrp(0, 0);\n$SIG{TERM} = "IGNORE";\nmy $pid = fork();\nif ($pid == 0) { exec @ARGV[3 .. $#ARGV]; exit 127 }\nwaitpid($pid, 0);\nexit($? >> 8);\n`
    )
    chmodSync(timeout, 0o755)
    const client = start(w.input, { timeoutProgram: timeout })
    await waitFor(
      () => w.lines.some((line) => line.includes("still building")),
      "the hanging step",
      30_000
    )
    const docker = w.docker.model().builds[0]!.pid
    expect(docker).not.toBe(client.child.pid)
    client.kill("SIGTERM")
    await Bun.sleep(1000)
    expect(isAlive(docker)).toBe(true)
    client.kill("SIGKILL")
    expect(await client.exited).toBe(137)
    await waitFor(() => !isAlive(docker), "docker to end", 10_000)
  }, 60_000)

  test("kill alone: the client is docker itself, and SIGTERM stops it", async () => {
    const w = await world()
    w.docker.script({ build: { hang: true } })
    const client = start(w.input, { timeoutProgram: null })
    await waitFor(
      () => w.lines.some((line) => line.includes("still building")),
      "the hanging step",
      30_000
    )
    client.kill("SIGTERM")
    expect(await client.exited).toBe(130)
    expect((await client.ended).code).toBe(130)
    // A client already ended is never signalled again.
    client.kill("SIGKILL")
  }, 60_000)

  test("on a server without it: no prefix, the client is docker itself, the environment the same", async () => {
    const w = await world()
    const timeout = fakeTimeout()
    const client = start(w.input, { timeoutProgram: null })
    expect((await client.ended).code).toBe(0)
    expect(timeout.args()).toBeUndefined()
    const [run] = w.docker.model().builds
    expect(run!.pid).toBe(client.child.pid)
    expect(client.timeoutSeconds).toBeNull()
    expect(Object.keys(run!.env).sort()).toEqual(ENV_NAMES())
  }, 60_000)
})

describe("deadlineOf and secondsLeft", () => {
  const T0 = Date.parse("2026-11-28T10:00:00.000Z")
  const at = (ms: number) => new Date(T0 + ms).toISOString()

  test("the build's own timeout, never past the deploy's limit from its start", () => {
    // Alone: its own 300 seconds.
    expect(deadlineOf({ timeout: 300 }, { since: at(0), limit: 300 }, T0)).toBe(
      T0 + 300_000
    )
    // After a first build and the steps between used 650 of the deploy's 900 seconds.
    expect(
      deadlineOf({ timeout: 300 }, { since: at(0), limit: 900 }, T0 + 650_000)
    ).toBe(T0 + 900_000)
    // Plenty left of the deploy's limit: its own timeout holds.
    expect(
      deadlineOf({ timeout: 300 }, { since: at(0), limit: 900 }, T0 + 100_000)
    ).toBe(T0 + 400_000)
    // A since that does not read: its own timeout.
    expect(
      deadlineOf({ timeout: 300 }, { since: "never", limit: 900 }, T0)
    ).toBe(T0 + 300_000)
  })

  test("whole seconds, rounded up, at least 1", () => {
    expect(secondsLeft(T0 + 250_000, T0)).toBe(250)
    expect(secondsLeft(T0 + 249_001, T0)).toBe(250)
    expect(secondsLeft(T0 + 1, T0)).toBe(1)
    expect(secondsLeft(T0, T0)).toBe(1)
    expect(secondsLeft(T0 - 5_000, T0)).toBe(1)
  })
})
