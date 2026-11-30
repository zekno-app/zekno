/**
 * B6's helper (linux-proof-update.ts, T174), with no Docker and no network:
 * whether zekno carries a runner newer than 0.1.1, runner 0.1.1 fetched and
 * put in place as L1 does it (each call answered by a stand-in for
 * `inStandIn`), the put-back script run with this machine's own `sh` in a
 * temporary folder, the reading of the runner there, and the two settings
 * files, held to the CLI's own reader.
 */
import { describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { InStandIn } from "../../../runner/test/support/linux-server/build-runs/rb7"
import {
  downloadScript,
  KEPT,
  placeScript,
  releaseUrl,
  ROOT,
  RUNNER,
} from "../../../runner/test/support/linux-server/checks/released-runner"
import { BASE } from "../../../runner/test/support/real-build"
import { checkSettings, isSettings } from "../../src/settings/schema"
import { SETTINGS_FILE } from "../../src/settings/values"
import type { RunnerRelease } from "../../src/version/runner-release"
import { APP_PORT } from "./linux-proof"
import {
  builtBody,
  buildWithDomain,
  carriedHash,
  carriesNewer,
  IMAGE_BODY,
  imageSettings,
  noNewerRunner,
  placeReleased,
  putBack,
  putBackScript,
  type ReleasedMade,
  runnerAt,
  versionIn,
} from "./linux-proof-update"

const X64 = "a".repeat(64)
const ARM64 = "b".repeat(64)
const release = (
  version: string,
  x64: string | null = X64,
  arm64: string | null = ARM64
): RunnerRelease => ({
  version,
  files: { "linux-x64": { sha256: x64 }, "linux-arm64": { sha256: arm64 } },
})

/** runner-release.json as `ee40f7d` recorded it, for runner 0.1.1. */
const RECORDED = JSON.stringify({
  version: "0.1.1",
  files: {
    "linux-x64": { sha256: "1".repeat(64) },
    "linux-arm64": { sha256: "2".repeat(64) },
  },
})

/** `inStandIn` answering from `script`, every call kept. */
function fakeRun(
  script: (
    args: readonly string[]
  ) => { code?: number; stdout?: string; stderr?: string } | undefined
) {
  const calls: string[][] = []
  const run: InStandIn = async (args) => {
    calls.push([...args])
    const answer = script(args) ?? {}
    return {
      code: answer.code ?? 0,
      stdout: answer.stdout ?? "",
      stderr: answer.stderr ?? "",
    }
  }
  return { run, calls }
}

describe("whether zekno carries a runner newer than 0.1.1", () => {
  test("newer with both checksums: yes; 0.1.1, an older one, or a checksum missing: no", () => {
    expect(carriesNewer(release("0.1.2-dev.1"))).toBe(true)
    expect(carriesNewer(release("0.1.2"))).toBe(true)
    expect(carriesNewer(release("0.1.1"))).toBe(false)
    expect(carriesNewer(release("0.1.1-dev.2"))).toBe(false)
    expect(carriesNewer(release("0.1.0"))).toBe(false)
    expect(carriesNewer(release("0.1.2-dev.1", null))).toBe(false)
    expect(carriesNewer(release("0.1.2-dev.1", X64, null))).toBe(false)
  })

  test("its skip line is one line naming the proof and the version zekno carries", () => {
    const line = noNewerRunner("B6 (T174)", release("0.1.1"))
    expect(line.startsWith("B6 (T174) skipped: ")).toBe(true)
    expect(line).toContain("runner 0.1.1")
    expect(line).not.toMatch(/[\r\n]/)
  })

  test("the SHA-256 it holds for a processor; none throws", () => {
    expect(carriedHash(release("0.1.2-dev.1"), "x64")).toBe(X64)
    expect(carriedHash(release("0.1.2-dev.1"), "arm64")).toBe(ARM64)
    expect(() => carriedHash(release("0.1.2-dev.1", null), "x64")).toThrow(
      "no SHA-256 of runner 0.1.2-dev.1 for linux-x64"
    )
  })
})

describe("runner 0.1.1 fetched and put in place as L1 does it", () => {
  test("for the stand-in's processor with L1's script, held to the recorded SHA-256, then put in place", async () => {
    const { run, calls } = fakeRun((args) => {
      if (args[0] === "uname") return { stdout: "aarch64\n" }
      if (args[2] === downloadScript(releaseUrl("arm64")))
        return { stdout: `${"2".repeat(64)}\n` }
      return undefined
    })
    const made: ReleasedMade = { fetched: false }
    expect(await placeReleased(run, made, () => RECORDED)).toEqual({
      arch: "arm64",
      hash: "2".repeat(64),
    })
    expect(made).toEqual({
      fetched: true,
      placed: { arch: "arm64", hash: "2".repeat(64) },
    })
    expect(calls).toEqual([
      ["uname", "-m"],
      ["sh", "-c", downloadScript(releaseUrl("arm64"))],
      ["sh", "-c", placeScript()],
    ])
  })

  test("another SHA-256 stops with one line before anything is put in place", async () => {
    const { run, calls } = fakeRun((args) => {
      if (args[0] === "uname") return { stdout: "x86_64\n" }
      if (args[0] === "sh") return { stdout: `${"9".repeat(64)}\n` }
      return undefined
    })
    const made: ReleasedMade = { fetched: false }
    await expect(placeReleased(run, made, () => RECORDED)).rejects.toThrow(
      `B6 stopped: the runner 0.1.1 downloaded for linux-x64 has SHA-256 ${"9".repeat(64)}, not ${"1".repeat(64)} as ee40f7d recorded`
    )
    expect(made).toEqual({ fetched: true })
    expect(calls.some((args) => args[2] === placeScript())).toBe(false)
  })

  test("a failed download, and a record with no checksum, stop with one line as B6's", async () => {
    const failing = fakeRun((args) =>
      args[0] === "uname"
        ? { stdout: "x86_64\n" }
        : { code: 22, stderr: "curl: (22) 404\n" }
    )
    await expect(
      placeReleased(failing.run, { fetched: false }, () => RECORDED)
    ).rejects.toThrow(
      `B6 stopped: the download of ${releaseUrl("x64")} failed: curl: (22) 404`
    )
    const unread = fakeRun(() => ({ stdout: "x86_64\n" }))
    await expect(
      placeReleased(unread.run, { fetched: false }, () => "{}")
    ).rejects.toThrow("B6 fetches runner 0.1.1 as L1 does, and that stopped:")
    expect(unread.calls).toEqual([["uname", "-m"]])
  })

  test("afterwards: the stand-in's own runner put back by the two SHA-256s, and L1's folder removed; nothing when nothing was made", async () => {
    const { run, calls } = fakeRun(() => undefined)
    const made: ReleasedMade = {
      fetched: true,
      placed: { arch: "x64", hash: "1".repeat(64) },
    }
    expect(await putBack(run, made, release("0.1.2-dev.1"))).toEqual([])
    expect(calls).toEqual([
      ["sh", "-c", putBackScript(["1".repeat(64), X64])],
      ["rm", "-rf", ROOT],
    ])
    const none = fakeRun(() => undefined)
    expect(
      await putBack(none.run, { fetched: false }, release("0.1.2"))
    ).toEqual([])
    expect(none.calls).toEqual([])
    const refused = fakeRun((args) =>
      args[0] === "sh" ? { code: 1, stderr: "left\n" } : undefined
    )
    expect(await putBack(refused.run, made, release("0.1.2-dev.1"))).toEqual([
      `${RUNNER} (left)`,
    ])
  })
})

describe("the put-back script, run here", () => {
  const hasSha256sum =
    Bun.spawnSync(["sh", "-c", "command -v sha256sum"], { stdout: "ignore" })
      .exitCode === 0
  const sha = (text: string) =>
    new Bun.CryptoHasher("sha256").update(text).digest("hex")
  const sh = (script: string) =>
    Bun.spawnSync(["sh", "-c", script], { stdout: "pipe", stderr: "pipe" })

  function folder() {
    const root = mkdtempSync(join(tmpdir(), "zekno-update-"))
    const paths = {
      runner: join(root, "zekno-runner"),
      kept: join(root, "zekno-runner.zekno-check-kept"),
      download: join(root, "download"),
    }
    return { root, paths }
  }

  test.skipIf(!hasSha256sum)(
    "removes either released runner and puts the kept one back",
    () => {
      for (const there of ["runner 0.1.1\n", "runner 0.1.2-dev.1\n"]) {
        const { root, paths } = folder()
        try {
          writeFileSync(paths.runner, there)
          writeFileSync(paths.kept, "the commit's runner\n")
          const hashes = [sha("runner 0.1.1\n"), sha("runner 0.1.2-dev.1\n")]
          expect(sh(putBackScript(hashes, paths)).exitCode).toBe(0)
          expect(readFileSync(paths.runner, "utf8")).toBe(
            "the commit's runner\n"
          )
          expect(existsSync(paths.kept)).toBe(false)
        } finally {
          rmSync(root, { recursive: true, force: true })
        }
      }
    }
  )

  test.skipIf(!hasSha256sum)(
    "never removes a runner of another SHA-256, and then leaves the kept one where it is",
    () => {
      const { root, paths } = folder()
      try {
        writeFileSync(paths.runner, "something else\n")
        writeFileSync(paths.kept, "the commit's runner\n")
        const done = sh(putBackScript([sha("runner 0.1.1\n")], paths))
        expect(done.exitCode).toBe(1)
        expect(done.stderr.toString()).toContain(
          "is none of the released runners the proof put there"
        )
        expect(readFileSync(paths.runner, "utf8")).toBe("something else\n")
        expect(readFileSync(paths.kept, "utf8")).toBe("the commit's runner\n")
      } finally {
        rmSync(root, { recursive: true, force: true })
      }
    }
  )

  test.skipIf(!hasSha256sum)(
    "with no runner kept, the released one is removed and none is left",
    () => {
      const { root, paths } = folder()
      try {
        writeFileSync(paths.runner, "runner 0.1.1\n")
        expect(sh(putBackScript([sha("runner 0.1.1\n")], paths)).exitCode).toBe(
          0
        )
        expect(existsSync(paths.runner)).toBe(false)
      } finally {
        rmSync(root, { recursive: true, force: true })
      }
    }
  )

  test("each SHA-256 is 64 hex, and one at least; by default the stand-in's paths, L1's", () => {
    expect(() => putBackScript([])).toThrow("64 hex")
    expect(() => putBackScript(["abc"])).toThrow("64 hex")
    const script = putBackScript([X64])
    expect(script).toContain(`'${RUNNER}'`)
    expect(script).toContain(`'${KEPT}'`)
  })
})

describe("the runner at the runner's path", () => {
  test("its SHA-256 and its version answer, held to core's schema", async () => {
    const { run } = fakeRun((args) =>
      args[0] === "sha256sum"
        ? { stdout: `${X64}  ${RUNNER}\n` }
        : { stdout: '{"version":"0.1.1","protocol":5}\n' }
    )
    expect(await runnerAt(run)).toEqual({
      sha: X64,
      version: { version: "0.1.1", protocol: 5 },
      said: '{"version":"0.1.1","protocol":5}',
    })
  })

  test("none there: no SHA-256, no version, and what failed", async () => {
    const { run } = fakeRun(() => ({ code: 127, stderr: "not found\n" }))
    expect(await runnerAt(run)).toEqual({
      said: "nothing (exit 127: not found)",
    })
    expect(versionIn('{"version":"0.1.1"}')).toBeUndefined()
    expect(versionIn("not json")).toBeUndefined()
  })
})

describe("the app's settings files", () => {
  const domain = "proof-a1b2c3.example.com"

  test("first: the fixtures' base serving its page on the fixtures' port, at one domain; the CLI's reader takes it", () => {
    const read = checkSettings(imageSettings(domain), SETTINGS_FILE)
    expect(isSettings(read)).toBe(true)
    if (!isSettings(read)) return
    const [[name, service]] = read.services as [[string, never]]
    expect(name).toBe("web")
    expect(service).toMatchObject({
      image: BASE,
      port: APP_PORT,
      domains: [domain],
    })
    expect(imageSettings(domain)).toContain(
      `echo ${IMAGE_BODY.trimEnd()} > /tmp/index.html`
    )
  })

  test("then: the fixture dockerfile-web with the same domain; the CLI's reader takes it", () => {
    const root = mkdtempSync(join(tmpdir(), "zekno-update-"))
    try {
      writeFileSync(join(root, SETTINGS_FILE), imageSettings(domain))
      buildWithDomain(root, domain)
      for (const file of ["Dockerfile", "start.sh", "www/index.html"])
        expect(existsSync(join(root, file))).toBe(true)
      expect(readFileSync(join(root, "www", "index.html"), "utf8")).toBe(
        builtBody()
      )
      const read = checkSettings(
        readFileSync(join(root, SETTINGS_FILE), "utf8"),
        SETTINGS_FILE
      )
      expect(isSettings(read)).toBe(true)
      if (!isSettings(read)) return
      const [[, service]] = read.services as [[string, never]]
      expect(service).toMatchObject({
        build: { builder: "dockerfile", dockerfile: "Dockerfile" },
        port: APP_PORT,
        domains: [domain],
      })
      expect(service).not.toHaveProperty("image")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
