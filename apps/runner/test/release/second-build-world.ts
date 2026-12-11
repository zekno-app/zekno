/**
 * The world the second build's tests run in (second-build.test.ts): a
 * release's two files and its notes, the record the script prints, and a
 * repository with stand-ins for everything the script reaches, so no test
 * downloads, builds or pushes.
 */
import { expect } from "bun:test"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { type SecondBuildDeps } from "../../scripts/second-build"
import { tempDir } from "../support/helpers"
import { copied, git, releaseRepo, type ReleaseRepo } from "./release-helpers"

export const TAG = "runner-v0.1.0-dev.1"
export const X64 = new TextEncoder().encode("the x64 runner\n".repeat(64))
export const ARM64 = new TextEncoder().encode("the arm64 runner\n".repeat(64))
export const sha = (bytes: Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")
export const RELEASE_JSON = "apps/cli/src/version/runner-release.json"

/** The release notes the workflow writes (contracts/release.md), for this stand-in release. */
export function notes(
  commit: string,
  x64 = sha(X64),
  arm64 = sha(ARM64)
): string {
  return [
    `zekno-runner 0.1.0-dev.1, a development release built from commit ${commit} with Bun 1.4.4.`,
    "",
    "Pre-alpha and unaudited. Do not use it for anything you could not afford to lose.",
    "",
    "This is a development release, for proving a runner on a real server. A zekno built from `main` never installs it.",
    "",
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
    `    ${x64}  zekno-runner-linux-x64`,
    `    ${arm64}  zekno-runner-linux-arm64`,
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

/** "The record" of contracts/second-build.md, written out here. The stand-in repository's commit B says "b". */
export function record(
  commit: string,
  rows: [string, string, string, string, string][],
  matched: boolean,
  subject = "b"
): string {
  return [
    `Second build of ${TAG} (dev): ${matched ? "matched" : "did not match"}.`,
    "",
    `Commit ${commit}, "${subject}", built from \`git archive\` with Bun 1.4.4 on darwin arm64 by Ada Lovelace, 2026-11-14.`,
    "",
    "| File | This build | Downloaded | SHA256SUMS | Result |",
    "|------|------------|------------|------------|--------|",
    ...rows.map((row) => `| ${row.join(" | ")} |`),
    "",
    matched
      ? "The checksums are recorded in apps/cli/src/version/runner-release.json on dev."
      : "Nothing was recorded. No zekno installs this release.",
    "",
  ].join("\n")
}

export type World = {
  repo: ReleaseRepo
  files: string
  deps: SecondBuildDeps
  out: string[]
  err: string[]
  built: { x64: Uint8Array; arm64: Uint8Array }
  builds: string[]
  downloads: string[]
  before: { json: string; origin: string }
}

/**
 * A repository whose dev branch carries 0.1.0-dev.1 with no checksums, a tag pushed for it, and
 * its release in a folder. The tag is on commit B of `dev`, or on the commit `at` names: A, on
 * `main` and so on `dev` too, or C, on `feature` only.
 */
export function world(
  options: { recorded?: string; at?: "a" | "b" | "c" } = {}
): World {
  const at = options.at ?? "b"
  const repo = copied(
    `second build, recorded ${options.recorded ?? "nothing"}, tag at ${at}`,
    () => {
      const made = releaseRepo()
      git(made.root, "switch", "-q", "dev")
      if (options.recorded !== undefined) {
        writeFileSync(join(made.root, RELEASE_JSON), options.recorded)
        git(made.root, "commit", "-q", "-am", "recorded")
      }
      git(made.root, "tag", TAG, made.commits[at])
      git(made.root, "push", "-q", "origin", TAG)
      return made
    }
  )
  const commit = repo.commits[at]
  const files = tempDir("release-files")
  writeFileSync(join(files, "zekno-runner-linux-x64.gz"), Bun.gzipSync(X64))
  writeFileSync(join(files, "zekno-runner-linux-arm64.gz"), Bun.gzipSync(ARM64))
  writeFileSync(
    join(files, "SHA256SUMS"),
    `${sha(X64)}  zekno-runner-linux-x64\n${sha(ARM64)}  zekno-runner-linux-arm64\n`
  )
  writeFileSync(join(files, "RELEASE-NOTES.md"), notes(commit))
  const out: string[] = []
  const err: string[] = []
  const built = { x64: X64, arm64: ARM64 }
  const builds: string[] = []
  const downloads: string[] = []
  const deps: SecondBuildDeps = {
    root: repo.root,
    git: async (args) => {
      const result = Bun.spawnSync(["git", ...args], {
        cwd: repo.root,
        env: {
          ...process.env,
          GIT_CONFIG_GLOBAL: "/dev/null",
          GIT_CONFIG_NOSYSTEM: "1",
        },
      })
      return {
        code: result.exitCode,
        stdout: result.stdout.toString(),
        stderr: result.stderr.toString(),
      }
    },
    download: async (name, limit) => {
      downloads.push(name)
      const path = join(files, name)
      if (!existsSync(path)) return { ok: false, reason: "HTTP 404" }
      return {
        ok: true,
        bytes: new Uint8Array(readFileSync(path)).subarray(0, limit + 1),
      }
    },
    build: async (built_commit, folder) => {
      builds.push(built_commit)
      expect(existsSync(folder)).toBe(true)
      return { ok: true, x64: world.built.x64, arm64: world.built.arm64 }
    },
    bunVersion: "1.4.4",
    date: "2026-11-14",
    userName: "Ada Lovelace",
    system: { os: "darwin", arch: "arm64" },
    tmp: tempDir("second-build-tmp"),
    out: (text) => out.push(text),
    err: (text) => err.push(text),
  }
  const world: World = {
    repo,
    files,
    deps,
    out,
    err,
    built,
    builds,
    downloads,
    before: {
      json: readFileSync(join(repo.root, RELEASE_JSON), "utf8"),
      origin: git(repo.origin, "for-each-ref"),
    },
  }
  return world
}

export const unchanged = (w: World) => {
  expect(readFileSync(join(w.repo.root, RELEASE_JSON), "utf8")).toBe(
    w.before.json
  )
  expect(git(w.repo.origin, "for-each-ref")).toBe(w.before.origin)
  expect(git(w.repo.root, "status", "--porcelain")).toBe("")
}

/** The one sentence it said on standard error. */
export const said = (w: World) => w.err.join("")
