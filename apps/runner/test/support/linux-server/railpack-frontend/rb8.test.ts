/**
 * `rb8.ts` (specs/016-build-from-source, T219; contracts/runner.md RB8):
 * the list and the environment exactly as the contract writes them, the
 * command around them, the work folder's tree in core's one form, and one
 * build in the stand-in step by step. A stand-in function answers for the
 * stand-in; nothing here runs Docker. The shell scripts are only parsed
 * (`sh -n`), never run.
 */
import { describe, expect, test } from "bun:test"
import { builtImageName } from "@workspace/core"
import { readFileSync } from "node:fs"

import {
  KILL_AFTER_SECONDS,
  PROXY_NAMES,
  TIMEOUT_PROGRAM,
} from "../../../../src/builder/args"
import {
  SOURCE_POLICY,
  SOURCE_POLICY_FILE,
} from "../../../../src/builder/policy"
import { buildKeyOf, type InStandIn } from "../build-runs/rb7"
import type { Answer, RunOptions } from "../host/host-docker"
import {
  BUILD_SECONDS,
  builtWords,
  GONE_SCRIPT,
  LIST_SCRIPT,
  PUT_SCRIPT,
  rb8Args,
  rb8Build,
  rb8Command,
  rb8Env,
  type Rb8Options,
  removeFolder,
  traceArgs,
  treeTar,
  workFiles,
  workWords,
} from "./rb8"

const WORK = "/tmp/zekno-check-x/k1"
const HOME = "/tmp/zekno-check-x/home"
const TOKEN = "0123456789abcdef0123456789abcdef"
const FRONTEND = `ghcr.io/railwayapp/railpack-frontend:v0.44.0@sha256:${"c".repeat(64)}`
const HASH = "a".repeat(64)
const OPTIONS: Rb8Options = {
  app: "web",
  key: "k1",
  work: WORK,
  frontend: FRONTEND,
  secretsHash: HASH,
  policyReset: true,
}

/** The headers of a tar: each entry's name, kind and mode, in order. */
function headersOf(tar: Uint8Array) {
  const text = (from: number, length: number) =>
    new TextDecoder()
      .decode(tar.subarray(from, from + length))
      .replace(/\0.*$/s, "")
  const found: { name: string; kind: string; mode: string; size: number }[] = []
  let at = 0
  while (at + 512 <= tar.length && tar[at] !== 0) {
    const prefix = text(at + 345, 155)
    const name = text(at, 100)
    const size = parseInt(text(at + 124, 12), 8)
    found.push({
      name: prefix === "" ? name : `${prefix}/${name}`,
      kind: text(at + 156, 1) === "5" ? "folder" : "file",
      mode: text(at + 100, 8).replace(/^0+/, ""),
      size,
    })
    at += 512 + Math.ceil(size / 512) * 512
  }
  return found
}

const parses = (script: string) =>
  Bun.spawnSync(["sh", "-n", "-c", script]).exitCode === 0

describe("RB8's list and environment", () => {
  test("the list is RB8's, exactly and in its order, for a build with no plain variable", () => {
    expect(rb8Args(OPTIONS)).toEqual([
      ...["docker", "buildx", "build", "--builder", "default"],
      ...["--file", `${WORK}/plan/plan.json`],
      ...["--build-arg", `BUILDKIT_SYNTAX=${FRONTEND}`],
      ...["--build-arg", "cache-key=zekno-web_"],
      ...["--build-arg", `secrets-hash=${HASH}`],
      ...PROXY_NAMES.flatMap((name) => ["--build-arg", `${name}=`]),
      ...["--network", "default", "--policy", "reset=true"],
      ...["--provenance=false", "--sbom=false"],
      ...["--tag", builtImageName("web", buildKeyOf("k1"))],
      ...["--metadata-file", `${WORK}/meta.json`, "--progress=rawjson"],
      `${WORK}/code`,
    ])
    expect(PROXY_NAMES).toHaveLength(10)
    const plain = rb8Args({ ...OPTIONS, policyReset: false })
    expect(plain).not.toContain("--policy")
    expect(plain).not.toContain("--secret")
    for (const flag of [
      "--allow",
      "--ssh",
      "--build-context",
      "--load",
      "--push",
      "--output",
      "--no-cache",
      "--pull",
    ])
      expect(plain).not.toContain(flag)
  })

  test("a frontend not by digest, a secrets-hash that is not 64 hex, or a folder outside the check's are refused", () => {
    expect(() =>
      rb8Args({
        ...OPTIONS,
        frontend: "ghcr.io/railwayapp/railpack-frontend:v0.44.0",
      })
    ).toThrow("not a reference by digest")
    expect(() =>
      rb8Args({
        ...OPTIONS,
        frontend: `zekno.invalid/x@sha256:${"c".repeat(64)}`,
      })
    ).toThrow("not a reference by digest")
    expect(() => rb8Args({ ...OPTIONS, secretsHash: "abc" })).toThrow("64 hex")
    expect(() =>
      rb8Args({ ...OPTIONS, work: "/var/lib/zekno-unpacked/x" })
    ).toThrow("/tmp/zekno-check-*")
  })

  test("the environment is RB7's and the source policy's path in the work folder; a control takes names out", () => {
    expect(rb8Env({ home: HOME, run: TOKEN, work: WORK })).toEqual({
      PATH: "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
      HOME: "/root",
      BUILDX_CONFIG: `${HOME}/buildx`,
      BUILDX_GIT_INFO: "0",
      BUILDX_GIT_LABELS: "0",
      ZEKNO_BUILD_RUN: TOKEN,
      EXPERIMENTAL_BUILDKIT_SOURCE_POLICY: `${WORK}/${SOURCE_POLICY_FILE}`,
    })
    const control = rb8Env({
      home: HOME,
      run: TOKEN,
      work: WORK,
      without: ["BUILDX_GIT_INFO", "BUILDX_GIT_LABELS"],
    })
    expect(Object.keys(control)).not.toContain("BUILDX_GIT_INFO")
    expect(Object.keys(control)).not.toContain("BUILDX_GIT_LABELS")
    expect(() =>
      rb8Env({ home: HOME, run: TOKEN, work: WORK, without: ["NOPE"] })
    ).toThrow("not in RB8's environment")
  })

  test("the command: exactly the environment, in the work folder, under /usr/bin/timeout -k 2; under strace when asked", () => {
    const env = { PATH: "/usr/bin", ZEKNO_BUILD_RUN: TOKEN }
    const list = rb8Args(OPTIONS)
    const command = rb8Command(list, env, { work: WORK, seconds: 600 })
    expect(command).toEqual([
      ...[
        "env",
        "-i",
        `--chdir=${WORK}`,
        "PATH=/usr/bin",
        `ZEKNO_BUILD_RUN=${TOKEN}`,
      ],
      ...[TIMEOUT_PROGRAM, "-k", String(KILL_AFTER_SECONDS), "600"],
      ...list,
    ])
    expect([TIMEOUT_PROGRAM, KILL_AFTER_SECONDS]).toEqual([
      "/usr/bin/timeout",
      2,
    ])
    const traced = rb8Command(list, env, {
      work: WORK,
      seconds: 600,
      trace: `${WORK}-trace`,
    })
    expect(traced).toEqual([...traceArgs(`${WORK}-trace`), ...command])
    expect(traceArgs("/tmp/zekno-check-x/t")).toEqual([
      "strace",
      "-f",
      "-qq",
      "-s",
      "512",
      "-e",
      "trace=execve,execveat",
      "-o",
      "/tmp/zekno-check-x/t",
    ])
    expect(() => rb8Command(["sh"], env, { work: WORK, seconds: 1 })).toThrow(
      "docker"
    )
    expect(() => rb8Command(list, env, { work: WORK, seconds: 0 })).toThrow(
      "whole number"
    )
    expect(() =>
      rb8Command(list, { "A-B": "x" }, { work: WORK, seconds: 1 })
    ).toThrow()
  })
})

describe("the work folder", () => {
  test("RB8's layout: code/, the plan with an empty ignore file beside it, the source policy beside them", () => {
    const files = workFiles([{ path: "server.js", data: "x" }], "{}")
    expect(files.map((file) => [file.path, String(file.data)])).toEqual([
      ["code/server.js", "x"],
      ["plan/plan.json", "{}"],
      ["plan/plan.json.dockerignore", ""],
      [SOURCE_POLICY_FILE, SOURCE_POLICY],
    ])
    expect(workFiles([], "{}", "work/").map((file) => file.path)).toEqual([
      "work/plan/plan.json",
      "work/plan/plan.json.dockerignore",
      `work/${SOURCE_POLICY_FILE}`,
    ])
  })

  test("the tree is one tar of core's one form: folders first and 0755, files 0644 or 0755, in byte order", () => {
    const tar = treeTar([
      { path: "code/server.js", data: "x\n" },
      { path: "code/.dockerignore", data: "server.js\n" },
      { path: "plan/plan.json.dockerignore", data: "" },
      { path: "programs/top", data: "#!/bin/sh\n", mode: 0o755 },
      { path: ".git/objects/", data: "" },
    ])
    expect(headersOf(tar)).toEqual([
      { name: ".git/", kind: "folder", mode: "755", size: 0 },
      { name: ".git/objects/", kind: "folder", mode: "755", size: 0 },
      { name: "code/", kind: "folder", mode: "755", size: 0 },
      { name: "code/.dockerignore", kind: "file", mode: "644", size: 10 },
      { name: "code/server.js", kind: "file", mode: "644", size: 2 },
      { name: "plan/", kind: "folder", mode: "755", size: 0 },
      {
        name: "plan/plan.json.dockerignore",
        kind: "file",
        mode: "644",
        size: 0,
      },
      { name: "programs/", kind: "folder", mode: "755", size: 0 },
      { name: "programs/top", kind: "file", mode: "755", size: 10 },
    ])
    expect(tar.length % 512).toBe(0)
    expect(() =>
      treeTar([
        { path: "a", data: "1" },
        { path: "a", data: "2" },
      ])
    ).toThrow()
    expect(() => treeTar([{ path: "../a", data: "1" }])).toThrow()
  })

  test("the scripts parse as sh", () => {
    for (const script of [PUT_SCRIPT, LIST_SCRIPT, GONE_SCRIPT])
      expect({ script, parses: parses(script) }).toEqual({
        script,
        parses: true,
      })
  })
})

type Seen = {
  args: readonly string[]
  options?: RunOptions
  stdin?: Uint8Array
}

function fakeRun(
  answer: (args: readonly string[], seen: number) => Partial<Answer> | undefined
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
          : undefined,
    })
    return { code: 0, stdout: "", stderr: "", ...answer(args, calls.length) }
  }
  return { run, calls }
}

const isList = (args: readonly string[]) => args[2] === LIST_SCRIPT

describe("one build in the stand-in", () => {
  test("writes the tree, makes the folder 700, lists it, runs the client, lists it again, reads meta.json", async () => {
    let lists = 0
    const { run, calls } = fakeRun((args) => {
      if (isList(args)) {
        lists++
        return {
          stdout: lists === 1 ? "code\ncode/a\n" : "code\ncode/a\nmeta.json\n",
        }
      }
      if (args[0] === "cat")
        return { stdout: '{"buildx.build.ref":"default/default/abc123defg"}' }
      return undefined
    })
    const built = await rb8Build(run, {
      options: OPTIONS,
      home: HOME,
      run: TOKEN,
      files: workFiles([{ path: "a", data: "a" }], "{}"),
    })
    expect(calls.map((call) => call.args.slice(0, 3))).toEqual([
      ["sh", "-c", PUT_SCRIPT],
      ["chmod", "700", WORK],
      ["mkdir", "-p", `${HOME}/buildx`],
      ["sh", "-c", LIST_SCRIPT],
      ["env", "-i", `--chdir=${WORK}`],
      ["sh", "-c", LIST_SCRIPT],
      ["cat", `${WORK}/meta.json`],
    ])
    expect(calls[0]!.args.at(-1)).toBe(WORK)
    expect(headersOf(calls[0]!.stdin!).map((entry) => entry.name)).toContain(
      "plan/plan.json"
    )
    const client = calls[4]!
    expect(client.args).toEqual(
      rb8Command(
        rb8Args(OPTIONS),
        rb8Env({ home: HOME, run: TOKEN, work: WORK }),
        {
          work: WORK,
          seconds: BUILD_SECONDS,
        }
      )
    )
    expect(client.options?.timeoutMs).toBe(BUILD_SECONDS * 1000 + 60_000)
    expect(built.built).toBe(true)
    expect(built.metadata).toEqual({
      "buildx.build.ref": "default/default/abc123defg",
    })
    expect(workWords(built)).toBe("added meta.json")
  })

  test("a build stopped at its limit, or one the builder failed, says so; a trace is read back", async () => {
    const stopped = await rb8Build(
      fakeRun((args) => (args[0] === "env" ? { code: 124 } : undefined)).run,
      { options: OPTIONS, home: HOME, files: [], seconds: 30 }
    )
    expect(stopped).toMatchObject({
      built: false,
      error: "stopped at its time limit of 30 s",
    })
    const failed = await rb8Build(
      fakeRun((args) =>
        args[0] === "strace"
          ? { code: 1, stderr: "ERROR: failed to solve: denied by policy\n" }
          : args[0] === "cat" && args[1]!.endsWith("/trace")
            ? { stdout: "1 execve(...) = 0\n" }
            : undefined
      ).run,
      {
        options: OPTIONS,
        home: HOME,
        files: [],
        trace: "/tmp/zekno-check-x/trace",
      }
    )
    expect(failed).toMatchObject({
      built: false,
      error: "failed to solve: denied by policy",
    })
    expect(failed.trace).toBe("1 execve(...) = 0\n")
  })

  test("the folder removed and said gone, or left with why", async () => {
    expect(
      await removeFolder(fakeRun(() => ({ stdout: "gone\n" })).run, WORK)
    ).toBe("gone")
    expect(
      await removeFolder(fakeRun(() => ({ stdout: "left\n" })).run, WORK)
    ).toBe("left (left)")
    await expect(
      removeFolder(fakeRun(() => undefined).run, "/etc")
    ).rejects.toThrow()
  })

  test("the words of a build and of what it left", () => {
    const vertex = (digest: string, name: string, cached: boolean) =>
      JSON.stringify({ vertexes: [{ digest, name, cached, completed: "t" }] })
    const answer: Answer = {
      code: 0,
      stdout: "",
      stderr: [
        vertex("a", "[internal] load build definition", true),
        vertex("b", "install mise packages: node", true),
        vertex("c", "npm install", false),
      ].join("\n"),
    }
    const base = {
      answer,
      seconds: 41.6,
      before: ["code"],
      after: ["code", "meta.json"],
    }
    expect(builtWords({ ...base, built: true })).toBe(
      "built in 42 s, 1 of 2 steps cached"
    )
    expect(builtWords({ ...base, built: false, error: "boom" })).toBe(
      "not built: boom after 42 s"
    )
    expect(workWords({ before: ["a", "b"], after: ["b", "c"] })).toBe(
      "added c, gone from it a"
    )
    expect(workWords({ before: ["a"], after: ["a"] })).toBe("nothing added")
  })
})
