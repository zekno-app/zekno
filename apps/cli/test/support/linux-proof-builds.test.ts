/**
 * The proofs' reads of builds (specs/016-build-from-source, T170 to T173;
 * `support/linux-proof-builds.ts`), on what runs no Docker: the runner's
 * session as zekno reaches it, a `builder` answer read and refused, the
 * doctor's rows, B10's sentence against its row, the job's processor, the
 * small disk's commands, the build plugin below the floor, run with
 * `sh` in a temporary folder and read as the runner reads it, and step 1b's
 * Dockerfile and what its step printed (T206). A stand-in for `inStandIn`
 * records each call; nothing reaches a stand-in or Docker.
 */
import { describe, expect, test } from "bun:test"
import { LIMITS } from "@workspace/core"
import { createHash } from "node:crypto"
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { canBuild } from "../../../runner/src/builder/facts"
import {
  DIFFERED,
  MATCHED,
} from "../../../runner/test/support/linux-server/checks/secret-checks"
import type { InStandIn } from "../../../runner/test/support/linux-server/build-runs/rb7"
import type { Answer } from "../../../runner/test/support/linux-server/host/host-docker"
import { RUNNER_PATH } from "./linux-proof"
import {
  askBuilder,
  doctorRows,
  jobArch,
  mountSmallScript,
  OLD_BUILDX,
  oldBuildxScript,
  placeOldBuildxScript,
  proofLabels,
  readsSentence,
  removeOldBuildxScript,
  runnerSession,
  secretRead,
  secretWebDockerfile,
  SMALL_DISK,
  unmountSmallScript,
} from "./linux-proof-builds"
import { RUNNER_UNPACKED } from "./linux-proof-stand-in"

const LINES = join(
  import.meta.dir,
  "../../../../specs/016-build-from-source/design/lines.md"
)

/** A `builder` answer as a runner of protocol 6 gives it. */
const BUILDER = {
  docker: {
    engine: "29.5.0",
    buildx: "0.34.1",
    buildkit: "0.25.1",
    driver: "docker",
  },
  arch: "arm64",
  memory: 8_000_000_000,
  disk: { free: 40_000_000_000, floor: LIMITS.diskFloorBytes },
  can: "yes",
  stale: 0,
  usage: { images: 12_000_000, cache: 3_000_000 },
}

/** A stand-in for `inStandIn` that answers each call with `stdout` and keeps it. */
function standIn(stdout: string) {
  const calls: { args: readonly string[]; stdin?: string }[] = []
  const run: InStandIn = async (args, options) => {
    const input = options?.stdin
    calls.push({
      args,
      ...(input !== undefined && "text" in input ? { stdin: input.text } : {}),
    })
    return { code: 0, stdout, stderr: "" } as Answer
  }
  return { run, calls }
}

describe("the runner zekno reaches, asked on a session of its own", () => {
  test("the session runs the runner of up as root with an environment of its own, and its own folders: no ZEKNO_RUNNER_HOME", () => {
    const args = runnerSession()
    expect(args.slice(0, 2)).toEqual(["env", "-i"])
    expect(args.slice(-2)).toEqual([RUNNER_PATH, "session"])
    expect(args).toContain("HOME=/root")
    expect(args.some((arg) => arg.startsWith("ZEKNO_"))).toBe(false)
  })

  test("builder with usage: the request zekno's doctor sends, its answer read by core's schema; another answer throws", async () => {
    const { run, calls } = standIn(`${JSON.stringify({ result: BUILDER })}\n`)
    expect(await askBuilder(run)).toEqual(BUILDER as never)
    expect(calls).toEqual([
      {
        args: runnerSession(),
        stdin: `${JSON.stringify({ command: "builder", input: { usage: true } })}\n`,
      },
    ])
    const refused = standIn(
      `${JSON.stringify({ result: { outcome: "refused", reason: "invalid_state" } })}\n`
    )
    await expect(askBuilder(refused.run)).rejects.toThrow(
      "the runner's builder answered"
    )
  })
})

describe("what zekno said", () => {
  test("doctorRows: the server's rows by check; a report without the server throws", () => {
    const json = JSON.stringify({
      servers: [
        {
          name: "stand-in",
          where: "root@zekno-stand-in",
          checks: [
            { check: "builds", result: "good", detail: "Docker 29.5.0" },
            { check: "disk", result: "warning", detail: "a", next: "b" },
          ],
        },
      ],
    })
    const rows = doctorRows(json, "stand-in")
    expect(rows.get("builds")).toEqual({
      check: "builds",
      result: "good",
      detail: "Docker 29.5.0",
    })
    expect(rows.get("disk")?.next).toBe("b")
    expect(() => doctorRows(json, "prod-1")).toThrow("named no server prod-1")
  })

  test("readsSentence is B10 as B29's row writes it with no terminal", () => {
    const row = readFileSync(LINES, "utf8")
      .split("\n")
      .find((line) => line.startsWith("| B29 |"))!
    expect(row).toContain(`\`${readsSentence("web", ["API_URL"])}\``)
  })
})

describe("the processor and the labels of a Dockerfile proof (T173)", () => {
  test("jobArch: on GitHub the job's machine, arm64 on ubuntu-24.04-arm and amd64 on ubuntu-24.04; by hand or on the Mac, none", () => {
    const github = (job: string) => ({
      GITHUB_ACTIONS: "true",
      ZEKNO_CHECK_JOB: job,
    })
    expect(jobArch(github("arm64"))).toBe("arm64")
    expect(jobArch(github("proof"))).toBe("amd64")
    expect(jobArch({ ZEKNO_CHECK_JOB: "proof" })).toBeUndefined()
    expect(jobArch({ GITHUB_ACTIONS: "true" })).toBeUndefined()
    expect(() => jobArch(github("nightly"))).toThrow("is no job")
  })

  test("proofLabels: B4's proof part, and in job arm64 B1's Dockerfile part with B4's ARM64 part", () => {
    expect(proofLabels({})).toEqual(["B4 (proof part)"])
    expect(proofLabels({ ZEKNO_CHECK_JOB: "proof" })).toEqual([
      "B4 (proof part)",
    ])
    expect(proofLabels({ ZEKNO_CHECK_JOB: "arm64" })).toEqual([
      "B1 (Dockerfile part)",
      "B4 (ARM64 part)",
    ])
  })
})

describe("the small disk (G38)", () => {
  test("a tmpfs of half the floor on the work folders' parent, mode 700, refused when something is mounted there; unmounted only by its name", () => {
    expect(SMALL_DISK.bytes).toBeLessThan(LIMITS.diskFloorBytes)
    const mount = mountSmallScript()
    expect(mount).toContain(
      `mount -t tmpfs -o size=${SMALL_DISK.bytes},mode=0700 ${SMALL_DISK.name} ${RUNNER_UNPACKED}`
    )
    expect(mount).toContain(`if mountpoint -q ${RUNNER_UNPACKED}; then`)
    const unmount = unmountSmallScript()
    expect(unmount).toContain(`^${SMALL_DISK.name} ${RUNNER_UNPACKED} `)
    expect(unmount.match(/umount [^\s;]+/g)).toEqual([
      `umount ${RUNNER_UNPACKED}`,
    ])
  })
})

describe("a build plugin below the floor (T172)", () => {
  /** The script run with `sh` from a temporary folder, as Docker's client runs a plugin. */
  async function plugin(...args: string[]) {
    const folder = mkdtempSync(join(tmpdir(), "zekno-old-buildx-"))
    try {
      const path = join(folder, "docker-buildx")
      writeFileSync(path, oldBuildxScript("0.30.1"))
      chmodSync(path, 0o755)
      const child = Bun.spawn(["/bin/sh", path, ...args], {
        stdout: "pipe",
        stderr: "pipe",
        env: { PATH: "/usr/bin:/bin" },
      })
      const stdout = await new Response(child.stdout).text()
      return { code: await child.exited, stdout }
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  }

  test("answers Docker's plugin metadata with the version", async () => {
    const answer = await plugin("docker-cli-plugin-metadata")
    expect(answer.code).toBe(0)
    expect(JSON.parse(answer.stdout)).toMatchObject({
      SchemaVersion: "0.1.0",
      Version: "v0.30.1",
    })
  })

  test("answers docker buildx version in buildx's form, which the runner reads as below the floor: docker_too_old", async () => {
    const answer = await plugin("buildx", "version")
    expect(answer.code).toBe(0)
    const [name, version] = answer.stdout.trim().split(/\s+/)
    expect(name).toMatch(/\/buildx$/)
    expect(version).toBe("v0.30.1")
    const facts = {
      engine: "29.5.0",
      arch: "amd64" as const,
      buildx: version!.slice(1),
      context: "default",
      driver: null,
      buildkit: null,
      policy: false,
      maxUsedSpace: false,
    }
    expect(canBuild(facts)).toEqual({
      can: "docker_too_old",
      docker: { engine: "29.5.0", buildx: "0.30.1" },
    })
  })

  test("anything else fails, so nothing builds with it; a version that is not one is refused", async () => {
    for (const args of [["buildx", "build", "--help"], ["buildx", "du"], []])
      expect((await plugin(...args)).code).toBe(1)
    expect(() => oldBuildxScript("0.30")).toThrow("is not a version")
    expect(() => oldBuildxScript("0.30.1; rm -rf /")).toThrow()
  })

  test("placed only where none is, at its own path, and removed with its folders when they hold nothing else", () => {
    const place = placeOldBuildxScript()
    expect(place).toContain(`if [ -e ${OLD_BUILDX} ]; then`)
    expect(place).toContain(`cat > ${OLD_BUILDX}.part`)
    expect(place).toContain(`mv -f ${OLD_BUILDX}.part ${OLD_BUILDX}`)
    const remove = removeOldBuildxScript()
    expect(remove).toContain(`rm -f ${OLD_BUILDX} ${OLD_BUILDX}.part`)
    expect(remove).not.toContain("rm -rf")
  })
})

describe("step 1b's proof (T206)", () => {
  const base = `busybox@sha256:${"b".repeat(64)}`
  const value = `zekno-proof-secret-${"c".repeat(32)}`
  const sha = createHash("sha256").update(value).digest("hex")

  test("dockerfile-web from the base with check L12's step first: the build secret mounted by name, its hash and never its value", () => {
    const text = secretWebDockerfile(base, "NPM_TOKEN", sha, "d".repeat(32))
    const lines = text.split("\n")
    expect(lines[0]).toBe(`FROM ${base}`)
    expect(lines[1]).toStartWith("RUN --mount=type=secret,id=NPM_TOKEN ")
    expect(lines[1]).toContain(sha)
    expect(lines.slice(2)).toEqual([
      "COPY . /app",
      'CMD ["/bin/sh", "/app/start.sh"]',
      "",
    ])
    expect(text).not.toContain(value)
    expect(() =>
      secretWebDockerfile("busybox:1.36", "NPM_TOKEN", sha, "d".repeat(32))
    ).toThrow()
  })

  test("what the step printed, read from the remote: lines in its check's words", () => {
    const read = (line: string) =>
      secretRead(["Sends 1 file, 1 MB to stand-in.", `remote: #7 0.21 ${line}`])
    expect(read(MATCHED)).toBe("a step read the secret, its value as given")
    expect(read(DIFFERED)).toBe("a step ran and did not read the value given")
    expect(secretRead(["remote: #7 DONE 0.1s"])).toBe(
      "the step's output was not seen"
    )
  })
})
