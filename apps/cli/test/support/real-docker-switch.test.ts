/**
 * The switch of the tests that reach a real Docker (real-docker-switch.ts;
 * specs/016-build-from-source, tasks.md, open notes, "Tests that reach the
 * Mac's Docker"): without ZEKNO_REAL_DOCKER at exactly "1" a test prints one
 * line that names it and skips, and no process starts; with it, the test's
 * own look at Docker decides. Last, every test file of this package that
 * starts the program `docker` by its name goes through the switch. The only
 * process started here is a stand-in `docker` in a temporary folder.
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

import { tempDir } from "../../../runner/test/support/helpers"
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
    expect(offLine("the real-Docker run")).toBe(
      "Skipping the real-Docker run: it runs only with ZEKNO_REAL_DOCKER=1."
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
    // A look that waits for a process gives its answer the same way.
    expect(
      await realDocker("the set", () => Promise.resolve(true), {
        env: { ZEKNO_REAL_DOCKER: "1" },
        say: () => {},
      })
    ).toBe(true)
  })

  test("a stand-in docker on PATH: started no time without the switch, once with it", async () => {
    const folder = tempDir("real-docker-switch")
    folders.push(folder)
    const log = join(folder, "calls.log")
    const docker = join(folder, "docker")
    writeFileSync(docker, `#!/bin/sh\necho "$@" >> "${log}"\nexit 1\n`)
    chmodSync(docker, 0o755)
    // The look the tests use: `docker info`, found on PATH.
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
/** A line that starts the program `docker` by its name, found on PATH. */
const STARTS_DOCKER = /Bun\.spawn(?:Sync)?\(\s*\[\s*"docker"\s*,/
/** The test files that start Docker under a switch of their own, and which. */
const OWN_SWITCH: Record<string, string> = {
  "templates/docker.test.ts":
    "ZEKNO_TEMPLATES_DOCKER, which `bun run test:templates` sets",
}

test("every test file of this package that starts docker by its name goes through the switch", () => {
  const starting = (readdirSync(TESTS, { recursive: true }) as string[])
    .filter((path) => /\.tsx?$/.test(path))
    .filter((path) =>
      STARTS_DOCKER.test(readFileSync(join(TESTS, path), "utf8"))
    )
    .sort()
  // The files the switch was made for are among them, so the search finds what it looks for.
  for (const path of [
    "scenarios/real-docker.test.ts",
    "scenarios/templates-real-docker.test.ts",
    "settings/compose-random.test.ts",
    "templates/hand.test.ts",
  ])
    expect(starting).toContain(path)
  const outside = starting.filter(
    (path) =>
      OWN_SWITCH[path] === undefined &&
      !/from "(?:\.\.\/support|\.)\/real-docker-switch"/.test(
        readFileSync(join(TESTS, path), "utf8")
      )
  )
  expect(outside).toEqual([])
})
