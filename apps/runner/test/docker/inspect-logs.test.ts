import { describe, expect, test } from "bun:test"
import { parseMessage, SessionFrameSchema } from "@workspace/core"

import {
  deployed,
  fakeDocker,
  isAlive,
  session,
  tempDir,
  waitFor,
} from "../support/helpers"

describe("logs, through a session", () => {
  const LINES = [
    "web-1     | 2026-11-13T16:56:04.136118801Z started",
    "worker-1  | 2026-11-13T16:56:05.000000000Z waiting for jobs",
    "not a log line",
    "web-1     | 2026-11-13T16:56:06.500Z GET / 200",
    "",
  ].join("\n")

  test("sends each log line as an event and answers ok when Docker's log command ends", async () => {
    const w = await deployed(["web"])
    w.docker.logs("web", LINES)
    const s = session(w.home, w.docker.path)
    const { events, result } = await s.request({
      command: "logs",
      input: { app: "web", tail: 2 },
    })
    expect(events).toEqual([
      {
        event: "log",
        service: "web",
        time: "2026-11-13T16:56:04.136118801Z",
        line: "started",
      },
      {
        event: "log",
        service: "worker",
        time: "2026-11-13T16:56:05.000000000Z",
        line: "waiting for jobs",
      },
      {
        event: "log",
        service: "web",
        time: "2026-11-13T16:56:06.500Z",
        line: "GET / 200",
      },
    ])
    expect(result).toEqual({ outcome: "ok" })
    // The session goes on after the logs.
    expect((await s.request({ command: "state" })).result).toEqual({
      apps: { web: { services: [] } },
    })
    expect((await s.close()).code).toBe(0)
    for (const frame of s.frames)
      expect(parseMessage(SessionFrameSchema, frame).ok).toBe(true)

    const [call] = w.docker.inspections()
    expect(call!.args).toBe(
      "compose -p zekno-web logs --follow --timestamps --no-color --tail 2"
    )
    expect(call!.env.GREETING).toBeUndefined()
    expect(w.docker.calls()).toHaveLength(1)
  })

  test("an app the runner has not accepted a deploy for is refused, and Docker is not asked", async () => {
    const w = await deployed(["web"])
    const s = session(w.home, w.docker.path)
    for (const app of ["api", "zekno-web", "constructor", "__proto__"]) {
      expect(
        await s.request({ command: "logs", input: { app, tail: 10 } })
      ).toEqual({
        events: [],
        result: { outcome: "refused", reason: "invalid_request" },
      })
      expect(
        await s.request({
          command: "logs",
          input: { app, tail: 10, follow: false },
        })
      ).toEqual({
        events: [],
        result: { outcome: "refused", reason: "invalid_request" },
      })
    }
    expect((await s.close()).code).toBe(0)
    expect(w.docker.inspections()).toEqual([])
  })

  test("without following, the lines Docker has are sent and the request ends by itself, though Docker would follow", async () => {
    const w = await deployed(["web"])
    // Asked to follow, the stand-in would stay alive; without `--follow` it ends, as Docker's does.
    w.docker.logs("web", LINES, { follow: true })
    const s = session(w.home, w.docker.path)
    const { events, result } = await s.request({
      command: "logs",
      input: { app: "web", tail: 5, follow: false },
    })
    expect(events.map((event) => event.line)).toEqual([
      "started",
      "waiting for jobs",
      "GET / 200",
    ])
    expect(result).toEqual({ outcome: "ok" })
    // The session goes on, with the input still open.
    expect((await s.request({ command: "state" })).result).toEqual({
      apps: { web: { services: [] } },
    })
    expect((await s.close()).code).toBe(0)
    const [call] = w.docker.inspections()
    expect(call!.args).toBe(
      "compose -p zekno-web logs --timestamps --no-color --tail 5"
    )
    expect(w.docker.logsPid()).toBeUndefined()
  })

  test("follow: true is the same as leaving it out: Docker is asked to follow until the reader goes", async () => {
    const w = await deployed(["web"])
    w.docker.logs("web", LINES, { follow: true })
    const s = session(w.home, w.docker.path)
    s.send({ command: "logs", input: { app: "web", tail: 3, follow: true } })
    expect((await s.next())?.line).toBe("started")
    await waitFor(
      () => w.docker.logsPid() !== undefined,
      "docker compose logs to start"
    )
    expect(w.docker.inspections()[0]!.args).toBe(
      "compose -p zekno-web logs --follow --timestamps --no-color --tail 3"
    )
    expect((await s.close()).code).toBe(0)
    expect(isAlive(w.docker.logsPid()!)).toBe(false)
    expect(s.frames.at(-1)).toEqual({ result: { outcome: "ok" } })
  })

  test("an app name outside the pattern, or a tail out of range, never reaches Docker", async () => {
    const w = await deployed(["web"])
    const s = session(w.home, w.docker.path)
    const inputs = [
      ...[
        "../web",
        "Web",
        "web;rm -rf /",
        "web web",
        "-p",
        "web\n",
        "web/../x",
        "",
        "a".repeat(64),
        "$(id)",
      ].map((app) => ({ app, tail: 10 })),
      { app: "web", tail: -1 },
      { app: "web", tail: 1001 },
      { app: "web", tail: 1.5 },
      { app: "web", tail: "10" },
      { app: "web" },
      { app: "web", tail: 10, follow: "false" },
      { app: "web", tail: 10, follow: 0 },
      { app: "web", tail: 10, follow: null },
      { app: "web", tail: 10, since: "1h" },
      { app: ["web"], tail: 10 },
    ]
    for (const input of inputs) {
      expect(await s.request({ command: "logs", input })).toEqual({
        events: [],
        result: { outcome: "refused", reason: "invalid_request" },
      })
    }
    expect((await s.close()).code).toBe(0)
    expect(w.docker.inspections()).toEqual([])
  })

  test("needs a runner that is set up", async () => {
    const s = session(tempDir("runner"), fakeDocker().path)
    expect(
      (await s.request({ command: "logs", input: { app: "web", tail: 10 } }))
        .result
    ).toEqual({ outcome: "refused", reason: "not_set_up" })
    expect((await s.close()).code).toBe(0)
  })

  test("logs end when the reader closes the session: Docker's log command is stopped and the runner exits", async () => {
    const w = await deployed(["web"])
    w.docker.logs("web", LINES, { follow: true })
    const s = session(w.home, w.docker.path)
    s.send({ command: "logs", input: { app: "web", tail: 200 } })
    const lines = [await s.next(), await s.next(), await s.next()].map(
      (frame) => frame?.line
    )
    expect(lines).toEqual(["started", "waiting for jobs", "GET / 200"])
    await waitFor(
      () => w.docker.logsPid() !== undefined,
      "docker compose logs to start"
    )
    const pid = w.docker.logsPid()!
    // Docker's log command is still following; the request has no result yet.
    await Bun.sleep(200)
    expect(isAlive(pid)).toBe(true)
    expect(s.frames).toHaveLength(3)

    const { code } = await s.close()
    expect(code).toBe(0)
    expect(isAlive(pid)).toBe(false)
    // The request ended with its result.
    expect(s.frames).toHaveLength(4)
    expect(s.frames.at(-1)).toEqual({ result: { outcome: "ok" } })
  })

  test("logs end when the connection drops, even when Docker leaves a process holding its output", async () => {
    const w = await deployed(["web"])
    w.docker.logs("web", LINES, { follow: true, leaveChild: true })
    const s = session(w.home, w.docker.path)
    s.send({ command: "logs", input: { app: "web", tail: 200 } })
    expect((await s.next())?.line).toBe("started")
    await waitFor(
      () =>
        w.docker.logsPid() !== undefined &&
        w.docker.leftChildPid() !== undefined,
      "docker compose logs to start"
    )
    const pid = w.docker.logsPid()!
    const left = w.docker.leftChildPid()!
    try {
      await s.goAway()
      expect(await s.exited()).toBe(0)
      expect(isAlive(pid)).toBe(false)
    } finally {
      if (isAlive(left)) process.kill(left)
    }
  })
})
