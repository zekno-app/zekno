/**
 * `calls.ts` (specs/016-build-from-source, T158 to T160), against a stand-in
 * for `inStandIn` that records each call and answers as told: the runner's
 * commands with the check's places, a session's frames, and the reads of
 * what it left, each read with the check's own buildx folder, never the
 * runner's. No process starts here, Docker least of all.
 */
import { describe, expect, test } from "bun:test"

import type { InStandIn } from "../build-runs/rb7"
import { HISTORY_LS } from "../build-runs/build-records"
import type { Answer, RunOptions } from "../host/host-docker"
import {
  appContainer,
  builtTags,
  readsEnv,
  recordCount,
  refFiles,
  runnerJson,
  sessionOf,
  standInNow,
  stateNow,
} from "./calls"
import { placesOf, runnerCommand } from "./places"

const places = placesOf("/tmp/zekno-check-calls")

function fakeRun(
  answer: (args: readonly string[]) => Partial<Answer> = () => ({})
) {
  const calls: { args: readonly string[]; options?: RunOptions }[] = []
  const run: InStandIn = async (args, options) => {
    calls.push({ args, options })
    return { code: 0, stdout: "", stderr: "", ...answer(args) }
  }
  return { run, calls }
}

describe("the runner's commands", () => {
  test("a one-shot command takes its message on standard input and gives its last JSON line", async () => {
    const { run, calls } = fakeRun(() => ({
      stdout: 'noise\n{"outcome":"ok"}\n',
    }))
    expect(await runnerJson(run, places, "sync", { rosters: [] })).toEqual({
      outcome: "ok",
    })
    expect(calls[0]!.args).toEqual(runnerCommand(places, "sync"))
    expect(calls[0]!.options?.stdin).toEqual({ text: '{"rosters":[]}' })
    const broken = fakeRun(() => ({ code: 1, stderr: "no runner here\n" }))
    await expect(runnerJson(broken.run, places, "setup", {})).rejects.toThrow(
      "the runner's setup answered no runner here"
    )
  })

  test("a session is given its text and read to its end: results, events, lines that were not JSON, and the whole output", async () => {
    const stdout =
      '{"event":"build","state":"building"}\n{"result":{"outcome":"started"}}\nnot json\n'
    const { run, calls } = fakeRun(() => ({ stdout, code: 0 }))
    const frames = await sessionOf(run, places, "text\n", 60_000)
    expect(frames).toEqual({
      results: [{ outcome: "started" }],
      events: [{ event: "build", state: "building" }],
      unreadable: ["not json"],
      code: 0,
      output: stdout,
    })
    expect(calls[0]!.args).toEqual(runnerCommand(places, "session"))
    expect(calls[0]!.options).toEqual({
      stdin: { text: "text\n" },
      timeoutMs: 60_000,
    })
  })
})

describe("the reads of what the runner left", () => {
  test("its state, from its folder", async () => {
    const { run, calls } = fakeRun(() => ({ stdout: '{"building":null}' }))
    expect(await stateNow(run, places)).toEqual({ building: null })
    expect(calls[0]!.args).toEqual([
      "cat",
      "/tmp/zekno-check-calls/home/state.json",
    ])
  })

  test("an app's images by its repository, sorted", async () => {
    const { run, calls } = fakeRun(() => ({
      stdout: "zekno.invalid/check-a:b\n\nzekno.invalid/check-a:a\n",
    }))
    expect(await builtTags(run, "check-a")).toEqual([
      "zekno.invalid/check-a:a",
      "zekno.invalid/check-a:b",
    ])
    expect(calls[0]!.args.at(-1)).toBe("zekno.invalid/check-a")
  })

  test("Docker's build records, counted with the check's own buildx folder", async () => {
    const { run, calls } = fakeRun(() => ({
      stdout: '{"ref":"a"}\n{"ref":"b"}\n',
    }))
    expect(await recordCount(run, places)).toBe(2)
    expect(calls[0]!.args).toEqual([...readsEnv(places), ...HISTORY_LS])
    expect(readsEnv(places)).toContain(
      "BUILDX_CONFIG=/tmp/zekno-check-calls/reads/buildx"
    )
    expect(readsEnv(places).join(" ")).not.toContain("/home/buildx")
  })

  test("the ref files under the runner's buildx folder", async () => {
    const { run, calls } = fakeRun(() => ({
      stdout: "/x/refs/default/default/r1\n",
    }))
    expect(await refFiles(run, places)).toEqual(["/x/refs/default/default/r1"])
    expect(calls[0]!.args.at(-1)).toContain(
      "/tmp/zekno-check-calls/home/buildx/refs"
    )
  })

  test("an app's one running web container, and only one", async () => {
    const one = fakeRun(() => ({ stdout: "c1\n" }))
    expect(await appContainer(one.run, "check-a")).toBe("c1")
    expect(one.calls[0]!.args).toContain(
      "label=com.docker.compose.project=zekno-check-a"
    )
    const none = fakeRun(() => ({ stdout: "" }))
    await expect(appContainer(none.run, "check-a")).rejects.toThrow(
      "check-a has 0 running containers, not one"
    )
  })

  test("the stand-in's clock, and a failing read thrown in one line", async () => {
    expect(
      await standInNow(fakeRun(() => ({ stdout: "1764300000\n" })).run)
    ).toBe(1764300000)
    await expect(
      standInNow(fakeRun(() => ({ code: 1, stderr: "date: no" })).run)
    ).rejects.toThrow("date +%s failed in the stand-in (exit 1): date: no")
  })
})
