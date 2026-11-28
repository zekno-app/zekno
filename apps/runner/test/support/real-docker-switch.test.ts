/**
 * The switch of the tests that reach a real Docker (real-docker-switch.ts;
 * specs/016-build-from-source, tasks.md, open notes, "Tests that reach the
 * Mac's Docker"): without ZEKNO_REAL_DOCKER at exactly "1" a test prints one
 * line that names it and skips, and no process starts; with it, the test's
 * own look at Docker decides. Last, every test file of this package that
 * starts the program `docker` by its name goes through the switch, but the
 * Linux checks, which have their own gate. The only process started here is
 * a stand-in `docker` in a temporary folder.
 */
import { afterAll, describe, expect, test } from "bun:test"
import {
  chmodSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { tempDir } from "./helpers"
import { offLine, realDocker, SWITCH, switchedOn } from "./real-docker-switch"

/** Values that are not exactly "1", and so leave the switch off. */
const OFF = [undefined, "", "0", "true", "yes", "on", " 1", "1 ", "01", "1\n"]

const folders: string[] = []
afterAll(() => {
  for (const folder of folders) rmSync(folder, { recursive: true, force: true })
})

/** A look at Docker that counts its calls and says its own line when Docker does not answer. */
function counted(answers: boolean) {
  const calls = { count: 0 }
  const said: string[] = []
  const look = () => {
    calls.count += 1
    if (!answers) said.push("Skipping the set: Docker does not answer.")
    return answers
  }
  return { calls, said, look }
}

describe("the switch", () => {
  test("is ZEKNO_REAL_DOCKER, on only at exactly 1", () => {
    expect(SWITCH).toBe("ZEKNO_REAL_DOCKER")
    expect(switchedOn({ ZEKNO_REAL_DOCKER: "1" })).toBe(true)
    for (const value of OFF)
      expect([value, switchedOn({ ZEKNO_REAL_DOCKER: value })]).toEqual([
        value,
        false,
      ])
  })

  test("its line names the switch, in one line", () => {
    expect(offLine("the real-proxy tests")).toBe(
      "Skipping the real-proxy tests: it runs only with ZEKNO_REAL_DOCKER=1."
    )
    expect(() => offLine("")).toThrow("one line")
    expect(() => offLine("a\nb")).toThrow("one line")
  })

  test("without it: false, its one line, and the look at Docker is never called", async () => {
    for (const value of OFF) {
      const { calls, said, look } = counted(true)
      const ready = await realDocker("the set", look, {
        env: { ZEKNO_REAL_DOCKER: value },
        say: (line) => said.push(line),
      })
      expect({ value, ready, calls: calls.count, said }).toEqual({
        value,
        ready: false,
        calls: 0,
        said: ["Skipping the set: it runs only with ZEKNO_REAL_DOCKER=1."],
      })
    }
  })

  test("with it: the look decides, once, and says its own line only", async () => {
    for (const answers of [true, false]) {
      const { calls, said, look } = counted(answers)
      const ready = await realDocker("the set", look, {
        env: { ZEKNO_REAL_DOCKER: "1" },
        say: (line) => said.push(line),
      })
      expect({ ready, calls: calls.count, said }).toEqual({
        ready: answers,
        calls: 1,
        said: answers ? [] : ["Skipping the set: Docker does not answer."],
      })
    }
  })

  test("a stand-in docker on PATH: started no time without the switch, once with it", async () => {
    const folder = tempDir("real-docker-switch")
    folders.push(folder)
    const log = join(folder, "calls.log")
    const docker = join(folder, "docker")
    writeFileSync(docker, `#!/bin/sh\necho "$@" >> "${log}"\nexit 1\n`)
    chmodSync(docker, 0o755)
    // The look the real-proxy set uses first: `docker info`, found on PATH.
    const look = () =>
      Bun.spawnSync(["docker", "info"], {
        env: { PATH: folder },
        stdout: "ignore",
        stderr: "ignore",
      }).exitCode === 0
    const quiet = { say: () => {} }

    for (const value of OFF)
      expect(
        await realDocker("the set", look, {
          ...quiet,
          env: { ZEKNO_REAL_DOCKER: value },
        })
      ).toBe(false)
    expect(existsSync(log)).toBe(false)

    expect(
      await realDocker("the set", look, {
        ...quiet,
        env: { ZEKNO_REAL_DOCKER: "1" },
      })
    ).toBe(false)
    expect(readFileSync(log, "utf8")).toBe("info\n")
  })
})

/** The tests of this package. */
const TESTS = join(import.meta.dir, "..")
/** A line that starts the program `docker` by its name, found on PATH, or gives that name to the runner. */
const STARTS_DOCKER =
  /Bun\.spawn(?:Sync)?\(\s*\[\s*"docker"\s*,|path:\s*"docker"|ZEKNO_DOCKER\s*=\s*"docker"/
/** The Linux checks and their stand-in, which run Docker only under their own gate (support/linux-server/gate.ts). */
const OWN_GATE = /^(?:linux-checks|support\/linux-server)\//
/** The real-proxy set's helpers: each file that imports them goes through the switch (below). */
const HELPERS = "support/real-docker.ts"

test("every test file of this package that starts docker by its name goes through the switch", () => {
  const files = (readdirSync(TESTS, { recursive: true }) as string[])
    .filter((path) => /\.tsx?$/.test(path) && !OWN_GATE.test(path))
    .sort()
  const text = (path: string) => readFileSync(join(TESTS, path), "utf8")
  const switched = (path: string) =>
    /from "(?:\.\.\/support|\.)\/real-docker-switch"/.test(text(path))
  const starting = files.filter((path) => STARTS_DOCKER.test(text(path)))
  // The set the switch was made for, and its helpers, are among them, so the search finds what it looks for.
  for (const path of ["scenarios/real-proxy.test.ts", HELPERS])
    expect(starting).toContain(path)
  const users = files.filter((path) =>
    /from "(?:\.\.\/support|\.)\/real-docker"/.test(text(path))
  )
  const outside = [...new Set([...starting, ...users])].filter(
    (path) => path !== HELPERS && !switched(path)
  )
  expect(outside).toEqual([])
})
