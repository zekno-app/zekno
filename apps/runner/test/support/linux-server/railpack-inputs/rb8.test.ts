/**
 * `rb8.ts` (specs/016-build-from-source, T220; contracts/runner.md RB8):
 * one Railpack build in the stand-in, step by step; a file read from an
 * image; the search of a saved image; Railpack's images in Docker's list.
 * A stand-in function answers for the stand-in; nothing here runs Docker.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"

import { SOURCE_POLICY } from "../../../../src/builder/policy"
import type { Answer, RunOptions } from "../host/host-docker"
import { packOf } from "../build-runs/pack-tar"
import type { InStandIn } from "../build-runs/rb7"
import { WRITE_SCRIPT } from "../build-runs/stand-in-files"
import {
  foundInImage,
  IMAGE_FILE_SCRIPT,
  imageFile,
  railpackImagesOf,
  rb8Build,
  SAVED_SEARCH_SCRIPT,
  WORK_SCRIPT,
  workFiles,
} from "./rb8"
import { rb8Args, rb8Command, rb8Env, type Rb8Options } from "./rb8-args"

const WORK = "/tmp/zekno-check-railpack-inputs/check-rp-vars-k1"
const HOME = "/tmp/zekno-check-railpack-inputs/home"
const TOKEN = "0123456789abcdef0123456789abcdef"
const OPTIONS: Rb8Options = {
  app: "check-rp-vars",
  key: "k1",
  work: WORK,
  frontend: `ghcr.io/railwayapp/railpack-frontend:v0.44.0@sha256:${"a".repeat(64)}`,
  secretsHash: "b".repeat(64),
  reads: [{ name: "API_URL", kind: "var" }],
}
const CODE = [{ path: "package.json", data: "{}\n" }]
const PLAN = '{"steps":[]}'

type Seen = {
  readonly args: readonly string[]
  readonly options: RunOptions | undefined
  readonly stdin: Uint8Array | undefined
}

function fakeRun(
  answer: (args: readonly string[]) => Partial<Answer> | undefined = () =>
    undefined
) {
  const calls: Seen[] = []
  const run: InStandIn = async (args, options) => {
    const input = options?.stdin
    calls.push({
      args,
      options,
      stdin:
        input !== undefined && "file" in input
          ? new Uint8Array(readFileSync(input.file))
          : input !== undefined
            ? new TextEncoder().encode(input.text)
            : undefined,
    })
    return { code: 0, stdout: "", stderr: "", ...answer(args) }
  }
  return { run, calls }
}

describe("the work folder", () => {
  test("holds the code, the plan with an empty ignore file beside it, and the runner's source policy", () => {
    expect(workFiles(CODE, PLAN)).toEqual([
      { path: "code/package.json", data: "{}\n" },
      { path: "plan/plan.json", data: PLAN },
      { path: "plan/plan.json.dockerignore", data: "" },
      { path: "source-policy.json", data: SOURCE_POLICY, mode: 0o600 },
    ])
  })
})

describe("a build in the stand-in", () => {
  test("writes the work folder whole, each value to its file on standard input, runs RB8's command, removes the files, reads meta.json", async () => {
    const log = JSON.stringify({
      vertexes: [{ digest: "sha256:1", name: "npm run build", cached: false }],
    })
    const { run, calls } = fakeRun((args) =>
      args[0] === "cat"
        ? { stdout: '{"buildx.build.ref":"default/default/r1abcdefghij"}' }
        : args[0] === "sh" && args[2]?.startsWith("set -eu\nv0=")
          ? { stderr: `${log}\n` }
          : undefined
    )
    const built = await rb8Build(run, {
      options: OPTIONS,
      home: HOME,
      code: CODE,
      plan: PLAN,
      values: ["zekno-r7-value-0123456789abcdef"],
      run: TOKEN,
      timeoutSeconds: 60,
    })
    expect(built.built).toBe(true)
    expect(built.metadata).toEqual({
      "buildx.build.ref": "default/default/r1abcdefghij",
    })
    expect(built.progress.vertexes.map((vertex) => vertex.name)).toEqual([
      "npm run build",
    ])
    expect(calls[0]!.args).toEqual([
      ...["sh", "-c", WORK_SCRIPT, "sh", WORK],
      `${HOME}/buildx`,
    ])
    expect(calls[0]!.stdin).toEqual(packOf(workFiles(CODE, PLAN)))
    expect(calls[1]!.args).toEqual([
      ...["sh", "-c", WRITE_SCRIPT, "sh"],
      `${WORK}/zekno-value-0`,
    ])
    expect(new TextDecoder().decode(calls[1]!.stdin)).toBe(
      "zekno-r7-value-0123456789abcdef"
    )
    const env = rb8Env({ home: HOME, run: TOKEN, work: WORK })
    expect(calls[2]!.args).toEqual(
      rb8Command(rb8Args(OPTIONS), env, {
        work: WORK,
        timeoutSeconds: 60,
        values: [
          { file: `${WORK}/zekno-value-0`, variable: "ZEKNO_BUILD_VAR_0" },
        ],
      })
    )
    expect(calls[2]!.options?.timeoutMs).toBe(120_000)
    // No call holds the value in an argument.
    expect(
      calls.some((call) =>
        call.args.some((arg) => arg.includes("zekno-r7-value"))
      )
    ).toBe(false)
    expect(calls[3]!.args).toEqual(["rm", "-f", "--", `${WORK}/zekno-value-0`])
    expect(calls[4]!.args).toEqual(["cat", `${WORK}/meta.json`])
  })

  test("a failed build gives the builder's first error, or its time limit", async () => {
    const failed = fakeRun((args) =>
      args[0] === "/usr/bin/timeout"
        ? { code: 1, stderr: "ERROR: failed to solve: no network\n" }
        : args[0] === "cat"
          ? { code: 1 }
          : undefined
    )
    const built = await rb8Build(failed.run, {
      options: { ...OPTIONS, reads: [] },
      home: HOME,
      code: CODE,
      plan: PLAN,
    })
    expect([built.built, built.error, built.metadata]).toEqual([
      false,
      "failed to solve: no network",
      undefined,
    ])
    const stopped = fakeRun((args) =>
      args[0] === "/usr/bin/timeout" ? { code: 124 } : undefined
    )
    const late = await rb8Build(stopped.run, {
      options: { ...OPTIONS, reads: [] },
      home: HOME,
      code: CODE,
      plan: PLAN,
      timeoutSeconds: 30,
    })
    expect(late.error).toBe("stopped at its time limit of 30 s")
  })

  test("refuses a value for no read, a NUL, and a work folder it cannot write", async () => {
    const { run } = fakeRun()
    await expect(
      rb8Build(run, { options: OPTIONS, home: HOME, code: CODE, plan: PLAN })
    ).rejects.toThrow("a value is given for each read")
    await expect(
      rb8Build(run, {
        options: OPTIONS,
        home: HOME,
        code: CODE,
        plan: PLAN,
        values: ["a\0b"],
      })
    ).rejects.toThrow("holds a NUL")
    const refused = fakeRun((args) =>
      args[2] === WORK_SCRIPT ? { code: 2, stderr: "tar: full\n" } : undefined
    )
    await expect(
      rb8Build(refused.run, {
        options: OPTIONS,
        home: HOME,
        code: CODE,
        plan: PLAN,
        values: ["v"],
      })
    ).rejects.toThrow("writing the work folder")
    expect(refused.calls.at(-1)!.args).toEqual([
      "rm",
      "-f",
      "--",
      `${WORK}/zekno-value-0`,
    ])
  })
})

describe("what a check reads after a build", () => {
  test("a file of the image, from a container made and never started", async () => {
    const { run, calls } = fakeRun((args) =>
      args[5] === "/app/zekno-check-seen.json"
        ? { stdout: "{}\n" }
        : { code: 2 }
    )
    expect(
      await imageFile(run, "zekno.invalid/a:k", "/app/zekno-check-seen.json")
    ).toBe("{}\n")
    expect(calls[0]!.args).toEqual([
      ...["sh", "-c", IMAGE_FILE_SCRIPT, "sh", "zekno.invalid/a:k"],
      "/app/zekno-check-seen.json",
    ])
    expect(
      await imageFile(run, "zekno.invalid/a:k", "/app/none")
    ).toBeUndefined()
    await expect(imageFile(run, "i", "/app/../etc/passwd")).rejects.toThrow(
      "not a plain absolute path"
    )
    const none = fakeRun(() => ({ code: 125, stderr: "No such image\n" }))
    await expect(imageFile(none.run, "i", "/app/a")).rejects.toThrow(
      "no container could be made of i: No such image"
    )
  })

  test("the saved image searched for each value, the values on standard input only", async () => {
    const { run, calls } = fakeRun(() => ({ stdout: "none\nfound\n" }))
    const values = ["zekno-a-0123456789abcdef", "b".repeat(64)]
    expect(
      await foundInImage(
        run,
        "zekno.invalid/a:k",
        values,
        "/tmp/zekno-check-railpack-inputs"
      )
    ).toEqual([false, true])
    expect(calls[0]!.args).toEqual([
      ...["sh", "-c", SAVED_SEARCH_SCRIPT, "sh", "zekno.invalid/a:k"],
      "/tmp/zekno-check-railpack-inputs",
    ])
    expect(new TextDecoder().decode(calls[0]!.stdin)).toBe(
      `${values.join("\n")}\n`
    )
    await expect(
      foundInImage(run, "i", ["short"], "/tmp/zekno-check-railpack-inputs")
    ).rejects.toThrow("at least 16 characters")
    await expect(
      foundInImage(run, "i", values, "/var/lib/docker")
    ).rejects.toThrow("not a folder under /tmp/zekno-check-*")
    const short = fakeRun(() => ({ stdout: "none\n" }))
    await expect(
      foundInImage(short.run, "i", values, "/tmp/zekno-check-railpack-inputs")
    ).rejects.toThrow("1 answers for 2 values")
  })

  test("Railpack's images in Docker's list, by tag, else digest, else id; others left out", () => {
    expect(
      railpackImagesOf(
        [
          "ghcr.io/railwayapp/railpack-builder\tmise-2026.11.12\tsha256:1\tsha256:a",
          "ghcr.io/railwayapp/railpack-runtime\t<none>\tsha256:2\tsha256:b",
          "ghcr.io/railwayapp/railpack-frontend\t<none>\t<none>\tsha256:c",
          "zekno.invalid/check-rp-vars\tabc\t<none>\tsha256:d",
          "ubuntu\t24.04\tsha256:3\tsha256:e",
          "",
        ].join("\n")
      )
    ).toEqual([
      "ghcr.io/railwayapp/railpack-builder:mise-2026.11.12",
      "ghcr.io/railwayapp/railpack-runtime@sha256:2",
      "sha256:c",
    ])
  })
})
