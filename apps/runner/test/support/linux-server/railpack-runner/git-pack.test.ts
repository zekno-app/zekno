/**
 * R5's `.git` through the runner (T246; pick 5): the pack's `.git` names
 * the check's own programs, each appends to the marks file if it ever runs,
 * and strace's words record every program the runner's session starts.
 */
import { describe, expect, test } from "bun:test"
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  gitPackFiles,
  markScript,
  markScripts,
  marksIn,
  marksOf,
  programsOf,
  STRACE,
  traceRunner,
} from "./git-pack"

const ROOT = "/tmp/zekno-check-rp-git"

describe("the pack's .git", () => {
  test("HEAD, a config naming the check's programs, and git's folders, each folder listed before its files", () => {
    const files = gitPackFiles(ROOT)
    expect(files.map((one) => `${one.kind} ${one.name}`)).toEqual([
      "folder .git/",
      "file .git/HEAD",
      "file .git/config",
      "folder .git/objects/",
      "folder .git/refs/",
      "folder .git/refs/heads/",
    ])
    const config = new TextDecoder().decode(
      files.find((one) => one.name === ".git/config")!.data
    )
    expect(config).toContain(`\tfsmonitor = ${ROOT}/git-fsmonitor\n`)
    expect(config).toContain(`\thooksPath = ${ROOT}/git-hooks\n`)
  })

  test("only a check's folder under /tmp", () => {
    for (const root of ["/tmp/zekno-check-rp-git/..", "/var/x", "relative"])
      expect(() => gitPackFiles(root)).toThrow("is not a check's folder")
  })

  test("each program appends its path and arguments to the marks file when run", async () => {
    const at = mkdtempSync(join(tmpdir(), "zekno-git-pack-"))
    const marks = join(at, "marks")
    const script = join(at, "program")
    writeFileSync(script, markScript(ROOT).replace(marksOf(ROOT), marks))
    chmodSync(script, 0o755)
    const child = Bun.spawn([script, "2", "token"], { stdout: "ignore" })
    expect(await child.exited).toBe(0)
    expect(marksIn(readFileSync(marks, "utf8"))).toEqual([`${script} 2 token`])
    expect(marksIn("\n \n")).toEqual([])
  })

  test("the scripts placed: fsmonitor, and the hooks git runs, under the hooks folder", () => {
    const placed = markScripts(ROOT)
    expect(placed.map((one) => one.path)).toEqual([
      programsOf(ROOT).fsmonitor,
      `${ROOT}/git-hooks/pre-commit`,
      `${ROOT}/git-hooks/post-checkout`,
      `${ROOT}/git-hooks/post-index-change`,
      `${ROOT}/git-hooks/fsmonitor-watchman`,
    ])
    for (const one of placed) expect(one.text).toBe(markScript(ROOT))
  })
})

describe("strace before the runner", () => {
  test("follows every child, records execve only, into the check's file", () => {
    expect(traceRunner(`${ROOT}/trace`)).toEqual([
      STRACE,
      "-f",
      "-qq",
      "-s",
      "256",
      "-e",
      "trace=execve,execveat",
      "-o",
      `${ROOT}/trace`,
      "--",
    ])
    expect(() => traceRunner("/root/trace")).toThrow(
      "is not a file of a check's folder"
    )
  })
})
