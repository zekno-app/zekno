/**
 * A client the runner stops itself, under a `timeout` that ends with its
 * own status 124 when it is sent SIGTERM (specs/016-build-from-source,
 * contracts/runner.md RB7 and RB10, RB16; item 27 (a)).
 *
 * GNU's `timeout`, sent SIGTERM, passes it on and ends as its command did,
 * or as the signal does: 143. The `timeout` of uutils, which Ubuntu 25.10
 * and later install as `/usr/bin/timeout`, passes it on and ends with 124,
 * the status both give when the limit stopped the command (seen on Ubuntu
 * 26.04 with uutils coreutils 0.10.0 and GNU coreutils 9.7 on 2026-12-11).
 * The runner stops a client before its limit for a piece that no longer
 * matches (RB7); that is `step_failed`, never `time_limit`, whichever
 * `timeout` the server has. The stand-in for `timeout` here answers as
 * uutils' does; the client under it is the stand-in for Docker.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { LIMITS } from "@workspace/core"
import { chmodSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  startClient,
  type Client,
  type ClientInput,
} from "../../src/builder/run"
import { placedBuild } from "../support/client-packs"
import { file, project, type PackFile } from "../support/code-packs"
import { fakeDocker } from "../support/docker/fake"
import { tempDir, waitFor } from "../support/helpers"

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

async function world(files: readonly PackFile[] = project()) {
  const w = await placedBuild(files, {})
  const docker = fakeDocker()
  process.env.ZEKNO_DOCKER = docker.path
  process.env.ZEKNO_RUNNER_UNPACKED = tempDir("unpacked")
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
  return { ...w, docker, lines, input }
}

/**
 * A `timeout` that answers as uutils' does: sent SIGTERM, it passes it on
 * to its command and ends with 124. With `limitSeconds`, it stops its
 * command itself after that long, whatever limit it was given, and ends
 * with 124 too.
 */
function timeoutAsUutils(limitSeconds?: number): string {
  const path = join(tempDir("timeout-uutils"), "timeout")
  const limit =
    limitSeconds === undefined
      ? ""
      : `$SIG{ALRM} = sub { $stopped = 1; kill "TERM", $pid };\nalarm ${limitSeconds};\n`
  writeFileSync(
    path,
    `#!/usr/bin/perl\nmy $stopped = 0;\nmy $pid = fork();\nif ($pid == 0) { exec @ARGV[3 .. $#ARGV]; exit 127 }\n$SIG{TERM} = sub { $stopped = 1; kill "TERM", $pid };\n${limit}1 while waitpid($pid, 0) != $pid;\nexit($stopped ? 124 : $? >> 8);\n`
  )
  chmodSync(path, 0o755)
  return path
}

describe("a client the runner stops itself, under a timeout that ends with 124 when it is signalled", () => {
  test("a piece changed on disk after K14d: the client is stopped, and its end is not the time limit's", async () => {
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

    const client = startClient(w.input, { timeoutProgram: timeoutAsUutils() })
    started.push(client)
    const ended = await client.ended
    expect(ended.input).toBe("mismatch")
    expect(ended.timedOut).toBe(false)
    // As GNU's timeout says it: ended by SIGTERM, which the watch does not read as the limit.
    expect(ended.code).toBe(143)
    expect(await client.exited).toBe(143)
    expect(w.docker.model().builds[0]!.ended).toBe("stopped")
  }, 60_000)

  test("the same timeout stopping its command at the limit, the runner having asked nothing: 124, and timed out", async () => {
    const w = await world()
    w.docker.script({ build: { hang: true } })
    const client = startClient(w.input, { timeoutProgram: timeoutAsUutils(1) })
    started.push(client)
    await waitFor(
      () => w.lines.some((line) => line.includes("still building")),
      "the hanging step",
      30_000
    )
    const ended = await client.ended
    expect(ended.timedOut).toBe(true)
    expect(ended.code).toBe(124)
    expect(await client.exited).toBe(124)
  }, 60_000)
})
