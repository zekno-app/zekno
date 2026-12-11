import { describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  truncateSync,
  writeFileSync,
  chmodSync,
} from "node:fs"
import { join } from "node:path"

import { tempDir } from "../support/helpers"
import { git, release, releaseRepo } from "./release-helpers"

// ---------------------------------------------------------------------------

const X64 = "x64 runner\n".repeat(50)
const ARM64 = "arm64 runner\n".repeat(50)
const sha = (text: string | Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(text).digest("hex")

/** The release notes of contracts/release.md, written out here so the script's text is checked against the contract's. */
function expectedNotes(version: string, dev: boolean, commit: string): string {
  return [
    `zekno-runner ${version}, a ${dev ? "development release" : "release"} built from commit ${commit} with Bun 1.4.4.`,
    "",
    "Pre-alpha and unaudited. Do not use it for anything you could not afford to lose.",
    "",
    ...(dev
      ? [
          "This is a development release, for proving a runner on a real server. A zekno built from `main` never installs it.",
          "",
        ]
      : []),
    "## Built for",
    "",
    "- Linux on x86-64 (`bun-linux-x64-baseline`): processors with SSE4.2, Intel Nehalem or AMD Bulldozer and newer.",
    "- Linux on 64-bit ARM (`bun-linux-arm64`).",
    "- The GNU C library (glibc) 2.17 or newer: Debian, Ubuntu, RHEL and similar. Not Alpine or other systems with musl.",
    "",
    "These are what Bun documents for its Linux builds. What was tried is added below after the release.",
    "",
    "## Checksums",
    "",
    "SHA-256 of each unpacked file, as in `SHA256SUMS`:",
    "",
    `    ${sha(X64)}  zekno-runner-linux-x64`,
    `    ${sha(ARM64)}  zekno-runner-linux-arm64`,
    "",
    "zekno installs this release only once these checksums are recorded in its",
    "`apps/cli/src/version/runner-release.json`, after a second build on another machine produced the same files.",
    "",
    "## Second build",
    "",
    "Not made yet.",
    "",
  ].join("\n")
}

/** A dist folder with the two stand-in binaries, and a runner that answers `version` with `answers`. */
function dist(answers: string): { dir: string; runner: string } {
  const dir = tempDir("dist")
  writeFileSync(join(dir, "zekno-runner-linux-x64"), X64)
  writeFileSync(join(dir, "zekno-runner-linux-arm64"), ARM64)
  const runner = join(tempDir("answers"), "runner.sh")
  writeFileSync(
    runner,
    `#!/bin/sh\n[ "$1" = version ] || exit 2\nprintf '%s\\n' '${answers}'\n`
  )
  chmodSync(runner, 0o755)
  return { dir, runner }
}

describe("release.ts files: what the release carries", () => {
  test("a dev release: SHA256SUMS, two .gz files and the notes, exactly", async () => {
    const repo = releaseRepo()
    git(repo.root, "switch", "-q", "--detach", repo.commits.b)
    const { dir, runner } = dist('{"version":"0.1.0-dev.1","protocol":2}')
    const run = await release(
      repo.root,
      "files",
      "--tag",
      "runner-v0.1.0-dev.1",
      "--commit",
      repo.commits.b,
      "--bun",
      "1.4.4",
      "--dir",
      dir,
      "--runner",
      runner
    )
    const sums = `${sha(X64)}  zekno-runner-linux-x64\n${sha(ARM64)}  zekno-runner-linux-arm64\n`
    expect(run).toEqual({
      code: 0,
      stdout: `zekno-runner-linux-x64.gz\nzekno-runner-linux-arm64.gz\nSHA256SUMS\nRELEASE-NOTES.md\n${sums}`,
      stderr: "",
    })
    expect(readFileSync(join(dir, "SHA256SUMS"), "utf8")).toBe(sums)
    expect(
      new TextDecoder().decode(
        Bun.gunzipSync(readFileSync(join(dir, "zekno-runner-linux-x64.gz")))
      )
    ).toBe(X64)
    expect(
      new TextDecoder().decode(
        Bun.gunzipSync(readFileSync(join(dir, "zekno-runner-linux-arm64.gz")))
      )
    ).toBe(ARM64)
    expect(readFileSync(join(dir, "RELEASE-NOTES.md"), "utf8")).toBe(
      expectedNotes("0.1.0-dev.1", true, repo.commits.b)
    )
    // gzip's own tool agrees, as a server's will.
    const gzip = Bun.spawnSync([
      "gzip",
      "-t",
      join(dir, "zekno-runner-linux-x64.gz"),
    ])
    expect(gzip.exitCode).toBe(0)
  })

  test("a prod release: the same, without the development paragraph", async () => {
    const prod = { runner: "0.1.0", cli: "0.1.0" }
    const repo = releaseRepo({ a: prod, b: prod })
    git(repo.root, "switch", "-q", "--detach", repo.commits.a)
    const { dir, runner } = dist('{"version":"0.1.0","protocol":2}')
    const run = await release(
      repo.root,
      "files",
      "--tag",
      "runner-v0.1.0",
      "--commit",
      repo.commits.a,
      "--bun",
      "1.4.4",
      "--dir",
      dir,
      "--runner",
      runner
    )
    expect(run.code).toBe(0)
    expect(readFileSync(join(dir, "RELEASE-NOTES.md"), "utf8")).toBe(
      expectedNotes("0.1.0", false, repo.commits.a)
    )
  })

  test("refused when the runner built answers another version, nothing written", async () => {
    const repo = releaseRepo()
    git(repo.root, "switch", "-q", "--detach", repo.commits.b)
    for (const [answers, said] of [
      ['{"version":"9.9.9","protocol":2}', '{"version":"9.9.9","protocol":2}'],
      ["Illegal instruction \u001b[2J", "Illegal instruction ?[2J"],
      ["x".repeat(300), "x".repeat(200)],
    ] as const) {
      const { dir, runner } = dist(answers)
      const run = await release(
        repo.root,
        "files",
        "--tag",
        "runner-v0.1.0-dev.1",
        "--commit",
        repo.commits.b,
        "--bun",
        "1.4.4",
        "--dir",
        dir,
        "--runner",
        runner
      )
      expect(run).toEqual({
        code: 1,
        stdout: "",
        stderr: `The built runner says ${said}, not version 0.1.0-dev.1.\n`,
      })
      expect(existsSync(join(dir, "SHA256SUMS"))).toBe(false)
    }
    const { dir } = dist("")
    const silent = join(tempDir("answers"), "runner.sh")
    writeFileSync(silent, "#!/bin/sh\nexit 1\n")
    chmodSync(silent, 0o755)
    const run = await release(
      repo.root,
      "files",
      "--tag",
      "runner-v0.1.0-dev.1",
      "--commit",
      repo.commits.b,
      "--bun",
      "1.4.4",
      "--dir",
      dir,
      "--runner",
      silent
    )
    expect(run).toEqual({
      code: 1,
      stdout: "",
      stderr: "The built runner says nothing, not version 0.1.0-dev.1.\n",
    })
  })

  test("refused when a binary is missing or larger than 256 MiB, or the checkout is another commit", async () => {
    const repo = releaseRepo()
    git(repo.root, "switch", "-q", "--detach", repo.commits.b)
    const answers = '{"version":"0.1.0-dev.1","protocol":2}'
    const args = (dir: string, runner: string, commit = repo.commits.b) =>
      [
        "files",
        "--tag",
        "runner-v0.1.0-dev.1",
        "--commit",
        commit,
        "--bun",
        "1.4.4",
        "--dir",
        dir,
        "--runner",
        runner,
      ] as const

    const missing = dist(answers)
    Bun.spawnSync(["rm", join(missing.dir, "zekno-runner-linux-arm64")])
    expect(
      await release(repo.root, ...args(missing.dir, missing.runner))
    ).toEqual({
      code: 1,
      stdout: "",
      stderr: "zekno-runner-linux-arm64 was not built.\n",
    })

    const folder = dist(answers)
    Bun.spawnSync(["rm", join(folder.dir, "zekno-runner-linux-x64")])
    mkdirSync(join(folder.dir, "zekno-runner-linux-x64"))
    expect(
      await release(repo.root, ...args(folder.dir, folder.runner))
    ).toEqual({
      code: 1,
      stdout: "",
      stderr: "zekno-runner-linux-x64 was not built.\n",
    })

    const big = dist(answers)
    // A sparse file one byte over the limit: its size is read, not its bytes.
    truncateSync(join(big.dir, "zekno-runner-linux-x64"), 256 * 1024 * 1024 + 1)
    expect(await release(repo.root, ...args(big.dir, big.runner))).toEqual({
      code: 1,
      stdout: "",
      stderr: "zekno-runner-linux-x64 is larger than 256 MiB.\n",
    })

    const other = dist(answers)
    expect(
      await release(repo.root, ...args(other.dir, other.runner, repo.commits.a))
    ).toEqual({
      code: 1,
      stdout: "",
      stderr: `The checked-out commit ${repo.commits.b} is not ${repo.commits.a}.\n`,
    })
    expect(existsSync(join(other.dir, "SHA256SUMS"))).toBe(false)
  })
})
