/**
 * The calls of the gated real-Docker set (real-build-calls.ts; specs/016-
 * build-from-source, T102): what each asks the stand-in, read with a
 * stand-in for `inStandIn` that records each call and answers as scripted,
 * and what each makes of the answer. No process starts here, Docker least
 * of all.
 */
import { describe, expect, test } from "bun:test"

import type { InStandIn } from "./linux-server/build-runs/rb7"
import type { Answer } from "./linux-server/host/host-docker"
import { HOME, ROOT, runnerCommand } from "./real-build"
import {
  appContainer,
  bodyOf,
  builtTags,
  recordCount,
  sessionOf,
  stateNow,
  ticksOf,
} from "./real-build-calls"

/** A stand-in for `inStandIn`: each call recorded with its options, answered by `answer` (status 0 and nothing, when it gives none). */
function fakeRun(
  answer: (args: readonly string[]) => Partial<Answer> = () => ({})
) {
  const calls: { args: string[]; options?: Parameters<InStandIn>[1] }[] = []
  const run: InStandIn = async (args, options) => {
    calls.push({ args: [...args], options })
    return { code: 0, stdout: "", stderr: "", ...answer(args) }
  }
  return { run, calls }
}

describe("the runner's session", () => {
  test("a session is the runner's `session` with the text on its input and a time limit; its frames and status", async () => {
    const { run, calls } = fakeRun(() => ({
      code: 0,
      stdout: '{"result":{"outcome":"ok"}}\n',
    }))
    expect(await sessionOf(run, "line\n")).toEqual({
      results: [{ outcome: "ok" }],
      events: [],
      unreadable: [],
      code: 0,
    })
    expect(calls).toEqual([
      {
        args: runnerCommand("session"),
        options: { stdin: { text: "line\n" }, timeoutMs: 15 * 60_000 },
      },
    ])
  })
})

describe("what the set reads", () => {
  test("each read asks the stand-in what it says: the state, the tags, the records with a buildx folder of the set's own, the container, its clock, the route", async () => {
    const { run, calls } = fakeRun((args) => {
      if (args[0] === "cat") return { stdout: '{"building":null}' }
      if (args.includes("image")) return { stdout: "b\na\n\n" }
      if (args.includes("history")) return { stdout: '{"ref":"x"}\n' }
      if (args[1] === "ps") return { stdout: "c0ffee\n" }
      if (args[1] === "exec") return { stdout: "100\n98\n99\n100\n" }
      return { code: 7, stderr: "curl: (7) refused" }
    })
    expect(await stateNow(run)).toEqual({ building: null })
    expect(await builtTags(run)).toEqual(["a", "b"])
    expect(await recordCount(run)).toBe(1)
    expect(await appContainer(run)).toBe("c0ffee")
    expect(await ticksOf(run, "c0ffee")).toEqual({
      now: 100,
      ticks: [98, 99, 100],
    })
    expect(await bodyOf(run)).toBe("(no answer: curl: (7) refused)")
    expect(calls.map((call) => call.args)).toEqual([
      ["cat", `${HOME}/state.json`],
      [
        ...["docker", "image", "ls", "--format", "{{.Repository}}:{{.Tag}}"],
        "zekno.invalid/real-build",
      ],
      [
        ...["env", "-i"],
        "PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
        "HOME=/root",
        `BUILDX_CONFIG=${ROOT}/reads/buildx`,
        `DOCKER_CONFIG=${ROOT}/docker`,
        ...["docker", "buildx", "history", "ls"],
        ...["--builder", "default", "--format", "json"],
      ],
      [
        ...["docker", "ps", "--no-trunc", "--format", "{{.ID}}"],
        ...["--filter", "label=com.docker.compose.project=zekno-real-build"],
        ...["--filter", "label=com.docker.compose.service=web"],
      ],
      ["docker", "exec", "c0ffee", "sh", "-c", "date +%s; cat /data/ticks"],
      [
        ...["curl", "--silent", "--show-error", "--insecure"],
        ...["--max-time", "5"],
        ...["--resolve", "real-build.example.com:18443:127.0.0.1"],
        "https://real-build.example.com:18443/",
      ],
    ])
  })

  test("a call that fails throws one line naming it; an app with no running container or two is said", async () => {
    const failing = fakeRun(() => ({ code: 1, stderr: "No such file\nmore" }))
    await expect(stateNow(failing.run)).rejects.toThrow(
      `cat ${HOME}/state.json failed in the stand-in (exit 1): No such file`
    )
    const two = fakeRun(() => ({ stdout: "a\nb\n" }))
    await expect(appContainer(two.run)).rejects.toThrow("2 running containers")
  })
})
