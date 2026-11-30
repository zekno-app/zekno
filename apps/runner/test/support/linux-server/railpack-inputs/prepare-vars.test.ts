/**
 * `prepare-vars.ts` (specs/016-build-from-source, T220; contracts/cli.md
 * CL10): `railpack prepare` with variables given as `--env`, run in the
 * stand-in as T217's `prepareInStandIn` runs it, step by step. A stand-in
 * function answers for the stand-in; nothing here runs Docker or Railpack.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"

import {
  prepareArgs,
  prepareEnv,
  runPaths,
} from "../../../../../cli/test/support/railpack/prepare-run"
import type { Answer, RunOptions } from "../host/host-docker"
import type { InStandIn } from "../build-runs/rb7"
import {
  LIST_SCRIPT,
  PLAN_SCRIPT,
  prepareArgsWith,
  prepareWithVariables,
  RUN_SCRIPT,
  UNPACK_SCRIPT,
} from "./prepare-vars"

type Seen = {
  readonly args: readonly string[]
  readonly options: RunOptions | undefined
  readonly stdin: Uint8Array | undefined
}

const PLAN = '{"steps":[]}'

/** Answers for the stand-in: /tmp/railpack gains mise during the run; the plan is there. */
function fakeRun(code = 0) {
  const calls: Seen[] = []
  let listed = 0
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
    const answer = (stdout = "", exit = 0): Answer => ({
      code: exit,
      stdout,
      stderr: "",
    })
    if (args[2] === LIST_SCRIPT)
      return answer(
        listed++ === 0
          ? "/tmp/railpack\0/tmp/railpack/old\0"
          : "/tmp/railpack\0/tmp/railpack/old\0/tmp/railpack/mise\0/tmp/railpack/mise/mise-2026.11.12\0"
      )
    if (args[2] === RUN_SCRIPT) return answer("planned\n", code)
    if (args[2] === PLAN_SCRIPT) return answer(PLAN)
    return answer()
  }
  return { run, calls }
}

describe("CL10's arguments with variables", () => {
  test("each variable is --env NAME=value, before the folder; none gives CL10's own", () => {
    const paths = runPaths("/tmp/zekno-check-railpack-0a1b2c3d")
    expect(prepareArgsWith(paths, [])).toEqual(prepareArgs(paths))
    expect(
      prepareArgsWith(paths, [
        ["API_URL", "zekno-a"],
        ["CHECK_TOKEN", "zekno-b"],
      ])
    ).toEqual([
      ...prepareArgs(paths).slice(0, -1),
      ...["--env", "API_URL=zekno-a", "--env", "CHECK_TOKEN=zekno-b"],
      paths.code,
    ])
    expect(() => prepareArgsWith(paths, [["API-URL", "a"]])).toThrow(
      "is not a variable's name"
    )
    expect(() => prepareArgsWith(paths, [["A", "a\nb"]])).toThrow(
      "is not one line"
    )
  })
})

describe("a run in the stand-in", () => {
  test("lists /tmp/railpack, unpacks the program and the app, runs it under env -i and timeout, reads the plan, removes what it added and its folder", async () => {
    const { run, calls } = fakeRun()
    const program = new Uint8Array([1, 2, 3])
    const made = await prepareWithVariables(
      run,
      program,
      [{ path: "package.json", data: "{}\n" }],
      [["API_URL", "zekno-a"]]
    )
    expect(made.code).toBe(0)
    expect(new TextDecoder().decode(made.plan)).toBe(PLAN)
    expect(made.added).toBe(2)
    expect(made.output).toBe("planned\n")
    const scripts = calls.map((call) =>
      call.args[0] === "sh" ? call.args[2] : call.args.slice(0, 3).join(" ")
    )
    expect(scripts).toEqual([
      LIST_SCRIPT,
      UNPACK_SCRIPT,
      RUN_SCRIPT,
      PLAN_SCRIPT,
      LIST_SCRIPT,
      "rm -rf --",
      "rm -rf --",
    ])
    const root = calls[1]!.args[4]!
    expect(root).toMatch(/^\/tmp\/zekno-check-railpack-[0-9a-f]{8}$/)
    const paths = runPaths(root)
    const env = prepareEnv(paths.home)
    expect(calls[1]!.args.slice(4)).toEqual([root, paths.home, env.TMPDIR!])
    // The tar holds the program, mode 700, and the app under railpack/code.
    const tar = calls[1]!.stdin!
    const name = (at: number) =>
      new TextDecoder().decode(tar.subarray(at, at + 100)).replace(/\0.*$/s, "")
    const mode = (at: number) =>
      new TextDecoder().decode(tar.subarray(at + 100, at + 107))
    expect([name(0), mode(0)]).toEqual(["program/railpack", "0000700"])
    expect([name(1024), mode(1024)]).toEqual([
      "railpack/code/package.json",
      "0000644",
    ])
    expect(calls[2]!.args).toEqual([
      ...["sh", "-c", RUN_SCRIPT, "sh", paths.home],
      ...Object.entries(env).map(([key, value]) => `${key}=${value}`),
      ...["/usr/bin/timeout", "-k", "2", "120", paths.program],
      ...prepareArgsWith(paths, [["API_URL", "zekno-a"]]),
    ])
    expect(calls[2]!.options?.timeoutMs).toBe(150_000)
    expect(calls[3]!.args.slice(4)).toEqual([
      paths.plan,
      String(1024 * 1024 + 1),
    ])
    expect(calls[5]!.args).toEqual(["rm", "-rf", "--", "/tmp/railpack/mise"])
    expect(calls[6]!.args).toEqual(["rm", "-rf", "--", root])
  })

  test("a run stopped at its time limit is -1, and the folder and what was added still go", async () => {
    const { run, calls } = fakeRun(124)
    const made = await prepareWithVariables(run, new Uint8Array([1]), [], [])
    expect(made.code).toBe(-1)
    expect(calls.at(-1)!.args.slice(0, 3)).toEqual(["rm", "-rf", "--"])
  })

  test("a failed unpack throws one line, and still removes the run's folder", async () => {
    const calls: string[][] = []
    const run: InStandIn = async (args) => {
      calls.push([...args])
      if (args[2] === UNPACK_SCRIPT)
        return { code: 2, stdout: "", stderr: "tar: no space\n" }
      return { code: 0, stdout: "", stderr: "" }
    }
    await expect(
      prepareWithVariables(run, new Uint8Array([1]), [], [])
    ).rejects.toThrow(
      "writing the run's folder in the stand-in failed (exit 2): tar: no space"
    )
    expect(calls.at(-1)!.slice(0, 3)).toEqual(["rm", "-rf", "--"])
  })
})
