/**
 * The publish job's two steps that hold logic of their own (contracts/
 * release.md, "The workflow"; security review RV1), run here with bash, as
 * GitHub runs them: its check of the four files the build handed on, and
 * its publishing step. The jobs' shape is in workflow.test.ts.
 */
import { describe, expect, test } from "bun:test"
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { releaseNotes, sha256sumsText } from "../../scripts/release-lib"
import { tempDir } from "../support/helpers"
import {
  ENVIRONMENTS,
  FILES,
  PUBLISH,
  release,
  runStep,
  STEP_PATH,
} from "./workflow-files"

const ZEKNO_X64 = "zekno-runner-linux-x64"
const ZEKNO_ARM64 = "zekno-runner-linux-arm64"
const sha256 = (text: string) =>
  new Bun.CryptoHasher("sha256").update(text).digest("hex")
const gzip = (text: string) =>
  Bun.gzipSync(new TextEncoder().encode(text), { level: 9 })

/** A runner that, if anything ever ran it, would leave a mark. */
const hostile = (mark: string) => `#!/bin/sh\ntouch '${mark}'\n`

/**
 * The folder the artifact was downloaded to, as a good build hands it on: the four files
 * `release.ts files` writes. `mark` is a file that exists only if something ran what is in it.
 */
function handedOn(mark: string, notes?: string): string {
  const dir = join(tempDir("artifact"), "release")
  mkdirSync(dir)
  const x64 = hostile(mark)
  const arm64 = `${hostile(mark)}# arm64\n`
  writeFileSync(join(dir, `${ZEKNO_X64}.gz`), gzip(x64))
  writeFileSync(join(dir, `${ZEKNO_ARM64}.gz`), gzip(arm64))
  writeFileSync(
    join(dir, "SHA256SUMS"),
    sha256sumsText(sha256(x64), sha256(arm64))
  )
  writeFileSync(
    join(dir, "RELEASE-NOTES.md"),
    notes ??
      releaseNotes({
        version: "0.1.0-dev.1",
        environment: "dev",
        commit: "a".repeat(40),
        bun: "1.4.4",
        x64: sha256(x64),
        arm64: sha256(arm64),
      })
  )
  for (const file of FILES) chmodSync(join(dir, file), 0o755)
  return dir
}

describe("the publish job's check of the four files", () => {
  const step = release.workflow.jobs["publish-dev"]!.steps[2]!
  const REFUSED = "The build did not hand on exactly the four release files.\n"
  const mark = () => join(tempDir("mark"), "ran")
  const check = (dir: string) => runStep(step, {}, dir)

  test("passes the four files a good build hands on, and says what the runners unpack to", () => {
    const ran = mark()
    const dir = handedOn(ran)
    const result = check(dir)
    expect({ code: result.code, stderr: result.stderr }).toEqual({
      code: 0,
      stderr: "",
    })
    expect(result.stdout).toBe(
      `The four release files are there, and the runners unpack to what SHA256SUMS says:\n${readFileSync(join(dir, "SHA256SUMS"), "utf8")}`
    )
    expect(existsSync(ran)).toBe(false)
  })

  test("refuses anything but exactly the four files, as regular files: one missing, one more, a hidden one, a folder, a link", () => {
    const cases: [string, (dir: string) => void][] = [
      ["one missing", (dir) => Bun.spawnSync(["rm", join(dir, "SHA256SUMS")])],
      ["a fifth file", (dir) => writeFileSync(join(dir, "zekno-runner"), "x")],
      [
        "a hidden file",
        (dir) => writeFileSync(join(dir, ".gitconfig"), "[alias]\n"),
      ],
      ["a hidden folder", (dir) => mkdirSync(join(dir, ".git"))],
      [
        "a folder in place of one",
        (dir) => (
          Bun.spawnSync(["rm", join(dir, "RELEASE-NOTES.md")]),
          mkdirSync(join(dir, "RELEASE-NOTES.md"))
        ),
      ],
      [
        "a link in place of one",
        (dir) => (
          Bun.spawnSync(["rm", join(dir, "RELEASE-NOTES.md")]),
          symlinkSync("/etc/hosts", join(dir, "RELEASE-NOTES.md"))
        ),
      ],
      [
        "a name that is not one of them",
        (dir) =>
          Bun.spawnSync([
            "mv",
            join(dir, "SHA256SUMS"),
            join(dir, "SHA256SUMS.txt"),
          ]),
      ],
    ]
    for (const [what, change] of cases) {
      const dir = handedOn(mark())
      change(dir)
      expect({ what, ...pick(check(dir)) }).toEqual({
        what,
        code: 1,
        stderr: REFUSED,
      })
    }
  })

  test("refuses SHA256SUMS that does not name the runners exactly as they unpack, in exactly its form", () => {
    const SUMS = "SHA256SUMS does not name the two runners as they unpack.\n"
    const cases: [string, (sums: string) => string][] = [
      [
        "one checksum another",
        (sums) => sums.replace(/^./, (first) => (first === "0" ? "1" : "0")),
      ],
      [
        "the lines swapped",
        (sums) => sums.split("\n").slice(0, 2).reverse().join("\n") + "\n",
      ],
      ["one space", (sums) => sums.replaceAll("  ", " ")],
      ["CRLF", (sums) => sums.replaceAll("\n", "\r\n")],
      ["no last line feed", (sums) => sums.slice(0, -1)],
      ["a third line", (sums) => `${sums}${"0".repeat(64)}  zekno-runner\n`],
      [
        "upper-case hex",
        (sums) =>
          sums
            .toUpperCase()
            .replaceAll("ZEKNO-RUNNER-LINUX", "zekno-runner-linux"),
      ],
    ]
    for (const [what, change] of cases) {
      const dir = handedOn(mark())
      writeFileSync(
        join(dir, "SHA256SUMS"),
        change(readFileSync(join(dir, "SHA256SUMS"), "utf8"))
      )
      expect({ what, ...pick(check(dir)) }).toEqual({
        what,
        code: 1,
        stderr: SUMS,
      })
    }
    // A runner one byte different from the one SHA256SUMS names.
    const dir = handedOn(mark())
    writeFileSync(
      join(dir, `${ZEKNO_ARM64}.gz`),
      gzip(`${hostile("elsewhere")}# arm65\n`)
    )
    expect(pick(check(dir))).toEqual({ code: 1, stderr: SUMS })
  })

  test("refuses a runner that is not gzip, has data after it, or unpacks to nothing or to more than 256 MiB", () => {
    const UNPACK = `${ZEKNO_X64}.gz does not unpack to one runner of at most 256 MiB.\n`
    const cases: [string, (path: string) => void][] = [
      ["not gzip", (path) => writeFileSync(path, "#!/bin/sh\n")],
      [
        "cut off",
        (path) => writeFileSync(path, readFileSync(path).subarray(0, 20)),
      ],
      [
        "data after it",
        (path) =>
          writeFileSync(
            path,
            Buffer.concat([readFileSync(path), Buffer.from("more")])
          ),
      ],
      ["unpacks to nothing", (path) => writeFileSync(path, gzip(""))],
      // 256 MiB and one byte of zeros, packed by gzip as a stream.
      [
        "unpacks to more than 256 MiB",
        (path) =>
          Bun.spawnSync([
            "sh",
            "-c",
            'head -c 268435457 /dev/zero | gzip -1 > "$0"',
            path,
          ]),
      ],
    ]
    for (const [what, change] of cases) {
      const dir = handedOn(mark())
      change(join(dir, `${ZEKNO_X64}.gz`))
      const result = check(dir)
      // gzip may say what it found first, on a line of its own; gzip 1.14 puts an empty line before it.
      const said = result.stderr.split("\n").slice(0, -2)
      expect({
        what,
        code: result.code,
        last: result.stderr.slice(-UNPACK.length),
        gzip: said.every((line) => line === "" || line.startsWith("gzip: ")),
      }).toEqual({ what, code: 1, last: UNPACK, gzip: true })
    }
    // Nothing unpacked is left behind, whichever way it ended.
    const tmp = tempDir("unpacked")
    const dir = handedOn(mark())
    writeFileSync(join(dir, `${ZEKNO_X64}.gz`), "not gzip")
    expect(runStep(step, { TMPDIR: tmp }, dir).code).toBe(1)
    expect(Bun.spawnSync(["ls", "-A", tmp]).stdout.toString()).toBe("")
    expect(runStep(step, { TMPDIR: tmp }, handedOn(mark())).code).toBe(0)
    expect(Bun.spawnSync(["ls", "-A", tmp]).stdout.toString()).toBe("")
  })

  test("bounds every file's size: the notes are public text of at most 64 KiB", () => {
    const at = (bytes: number) => {
      const dir = handedOn(mark(), "n".repeat(bytes))
      return pick(check(dir))
    }
    expect(at(65536)).toEqual({ code: 0, stderr: "" })
    expect(at(65537)).toEqual({
      code: 1,
      stderr: "RELEASE-NOTES.md is empty or larger than 64 KiB.\n",
    })
    expect(at(0)).toEqual({
      code: 1,
      stderr: "RELEASE-NOTES.md is empty or larger than 64 KiB.\n",
    })
    const dir = handedOn(mark())
    writeFileSync(join(dir, "SHA256SUMS"), "0".repeat(4097))
    expect(pick(check(dir))).toEqual({
      code: 1,
      stderr: "SHA256SUMS is empty or larger than 4 KiB.\n",
    })
    const empty = handedOn(mark())
    writeFileSync(join(empty, `${ZEKNO_ARM64}.gz`), "")
    expect(pick(check(empty))).toEqual({
      code: 1,
      stderr: `${ZEKNO_ARM64}.gz is empty or larger than 256 MiB.\n`,
    })
  })
})

function pick(run: { code: number; stderr: string }) {
  return { code: run.code, stderr: run.stderr }
}

describe("the publish job's publishing step", () => {
  /** A stand-in gh first on PATH: it writes each call's arguments, one per line, and finds no release unless told. */
  function standInGh(exists = false) {
    const dir = tempDir("gh")
    const log = join(dir, "calls")
    const gh = join(dir, "gh")
    writeFileSync(
      gh,
      `#!/bin/sh\nprintf 'call\\n' >> '${log}'\nprintf '%s\\n' "$@" >> '${log}'\nprintf 'GH_TOKEN=%s\\n' "$GH_TOKEN" >> '${log}'\ncase "$1 $2" in\n  "release view") exit ${exists ? 0 : 1} ;;\nesac\nexit 0\n`
    )
    chmodSync(gh, 0o755)
    const calls = () =>
      existsSync(log)
        ? readFileSync(log, "utf8")
            .split("call\n")
            .filter((call) => call !== "")
            .map((call) => call.trimEnd().split("\n"))
        : []
    return { path: `${dir}:${STEP_PATH}`, calls }
  }

  for (const environment of ENVIRONMENTS) {
    const step = release.workflow.jobs[PUBLISH[environment]]!.steps[3]!
    const version = environment === "dev" ? "0.1.0-dev.1" : "0.1.0"
    const env = (path: string) => ({
      PATH: path,
      GH_TOKEN: "token-of-the-run",
      TAG: `runner-v${version}`,
      VERSION: version,
      GITHUB_REPOSITORY: "zekno-app/zekno",
    })

    test(`${environment}: the files go to gh by their fixed names, the notes as a file, whatever the files hold; nothing in them runs`, () => {
      const ran = join(tempDir("mark"), "ran")
      // Notes and checksums that would run something if a shell ever read them as commands or expanded them.
      const dir = handedOn(
        ran,
        `$(touch '${ran}')\n\`touch '${ran}'\`\n--repo other/repository\n`
      )
      const gh = standInGh()
      const result = runStep(step, env(gh.path), dir)
      expect({ code: result.code, stderr: result.stderr }).toEqual({
        code: 0,
        stderr: "",
      })
      expect(gh.calls()).toEqual([
        ["--version", "GH_TOKEN=token-of-the-run"],
        [
          "release",
          "view",
          `runner-v${version}`,
          "--repo",
          "zekno-app/zekno",
          "GH_TOKEN=token-of-the-run",
        ],
        [
          "release",
          "create",
          `runner-v${version}`,
          "--repo",
          "zekno-app/zekno",
          "--verify-tag",
          "--title",
          `zekno-runner ${version}`,
          "--notes-file",
          "RELEASE-NOTES.md",
          ...(environment === "dev" ? ["--prerelease", "--latest=false"] : []),
          ...FILES,
          "GH_TOKEN=token-of-the-run",
        ],
      ])
      expect(existsSync(ran)).toBe(false)
    })

    test(`${environment}: a tag that already has a release gets no second one`, () => {
      const gh = standInGh(true)
      const result = runStep(
        step,
        env(gh.path),
        handedOn(join(tempDir("mark"), "ran"))
      )
      expect({ code: result.code, stderr: result.stderr }).toEqual({
        code: 1,
        stderr: `A release for runner-v${version} already exists. A version is released once.\n`,
      })
      expect(gh.calls().map((call) => call.slice(0, 2).join(" "))).toEqual([
        "--version GH_TOKEN=token-of-the-run",
        "release view",
      ])
    })
  }
})
