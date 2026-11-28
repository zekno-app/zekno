/**
 * `background.ts` (specs/016-build-from-source, T160): a session's files
 * under the check's folder, the call that starts it detached, and the
 * script it runs, run here with this machine's `sh` on a stand-in command
 * (`setsid`, which macOS lacks, is left to the stand-in): it starts the
 * command on its input with its pid written, and with a state file it stops
 * the command with SIGSTOP the moment the state holds a build, and writes
 * the time. No Docker, no runner.
 */
import { afterEach, describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  argumentsOf,
  DETACH,
  launchArgs,
  pidIn,
  SESSION_SCRIPT,
  sessionFiles,
  type SessionFiles,
} from "./background"
import { placesOf, runnerCommand } from "./places"

const places = placesOf("/tmp/zekno-check-stopping-runner")
const folders: string[] = []
const started: number[] = []

afterEach(() => {
  for (const pid of started.splice(0))
    try {
      process.kill(pid, "SIGKILL")
    } catch {
      // Gone already.
    }
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true })
})

/** Files of a session in a folder of this machine, as the stand-in would have them. */
function localFiles(): SessionFiles & { folder: string } {
  const folder = mkdtempSync(join(tmpdir(), "zekno-background-"))
  folders.push(folder)
  return {
    folder,
    input: join(folder, "s.in"),
    output: join(folder, "s.out"),
    errors: join(folder, "s.err"),
    pid: join(folder, "s.pid"),
    frozen: join(folder, "s.frozen"),
  }
}

/** Runs the session script with `sh`, as the stand-in runs it after `setsid`. */
function runScript(files: SessionFiles, state: string, command: string[]) {
  return Bun.spawn(
    [
      ...["sh", "-c", SESSION_SCRIPT, "sh"],
      ...[files.pid, files.input, files.output, files.errors, state],
      files.frozen,
      ...command,
    ],
    { stdin: "ignore", stdout: "ignore", stderr: "ignore" }
  )
}

/** Looks every 100 ms until `ready` is true, for up to 10 seconds. */
async function eventually(ready: () => boolean): Promise<boolean> {
  const end = performance.now() + 10_000
  while (!ready()) {
    if (performance.now() > end) return false
    await Bun.sleep(100)
  }
  return true
}

const read = (path: string) =>
  existsSync(path) ? readFileSync(path, "utf8") : ""

describe("a session in the background", () => {
  test("keeps its files in the check's sessions folder, by a plain name", () => {
    expect(sessionFiles(places, "deploy-1")).toEqual({
      input: "/tmp/zekno-check-stopping-runner/sessions/deploy-1.in",
      output: "/tmp/zekno-check-stopping-runner/sessions/deploy-1.out",
      errors: "/tmp/zekno-check-stopping-runner/sessions/deploy-1.err",
      pid: "/tmp/zekno-check-stopping-runner/sessions/deploy-1.pid",
      frozen: "/tmp/zekno-check-stopping-runner/sessions/deploy-1.frozen",
    })
    for (const name of ["", "../x", "a b", "A"])
      expect(() => sessionFiles(places, name)).toThrow(
        "is not a session's name"
      )
  })

  test("is started detached with the runner's own command, the watcher on the state only when asked", () => {
    const files = sessionFiles(places, "deploy-1")
    const command = runnerCommand(places, "session")
    expect(launchArgs(files, command)).toEqual([
      ...["sh", "-c", DETACH, "sh", SESSION_SCRIPT],
      ...[
        files.pid,
        files.input,
        files.output,
        files.errors,
        "-",
        files.frozen,
      ],
      ...command,
    ])
    expect(launchArgs(files, command, `${places.home}/state.json`).at(9)).toBe(
      "/tmp/zekno-check-stopping-runner/home/state.json"
    )
    expect(DETACH).toContain("setsid")
    expect(() => launchArgs(files, [])).toThrow("runs a command")
  })

  test("the script starts the command on its input, its output and pid in their files, and returns at once with no state", async () => {
    const files = localFiles()
    writeFileSync(files.input, "hello from the input\n")
    const script = runScript(files, "-", ["cat"])
    expect(await script.exited).toBe(0)
    expect(
      await eventually(() => read(files.output) === "hello from the input\n")
    ).toBe(true)
    expect(pidIn(read(files.pid))).toBeGreaterThan(1)
    expect(existsSync(files.frozen)).toBe(false)
  })

  test("with a state file the script stops the command once the state holds a build, and writes the time", async () => {
    const files = localFiles()
    const state = join(files.folder, "state.json")
    writeFileSync(state, '{"building":null}\n')
    writeFileSync(files.input, "")
    const script = runScript(files, state, ["sleep", "30"])
    expect(await eventually(() => pidIn(read(files.pid)) !== undefined)).toBe(
      true
    )
    const pid = pidIn(read(files.pid))!
    started.push(pid)
    // No build in the state: the command runs on.
    await Bun.sleep(1000)
    expect(existsSync(files.frozen)).toBe(false)
    const next = join(files.folder, "state.next")
    writeFileSync(next, '{"building":{"phase":"building","run":"x"}}\n')
    renameSync(next, state)
    expect(await eventually(() => /^\d+\n$/.test(read(files.frozen)))).toBe(
      true
    )
    expect(await script.exited).toBe(0)
    const ps = Bun.spawnSync(["ps", "-o", "stat=", "-p", String(pid)])
    expect(ps.stdout.toString().trim()).toStartWith("T")
  })
})

describe("what a process is, read", () => {
  test("a pid file's id", () => {
    expect(pidIn("123\n")).toBe(123)
    for (const text of ["", "0", "1", "-3", "12a", "1.5"])
      expect(pidIn(text)).toBeUndefined()
  })

  test("the arguments of /proc/<pid>/cmdline, each ended by NUL", () => {
    expect(
      argumentsOf("/usr/bin/timeout\0-k\x002\x0030\0docker\0buildx\0build\0")
    ).toEqual([
      "/usr/bin/timeout",
      "-k",
      "2",
      "30",
      "docker",
      "buildx",
      "build",
    ])
    expect(argumentsOf("a\0\0b\0")).toEqual(["a", "", "b"])
  })
})
