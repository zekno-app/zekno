/**
 * A session with a runner: several requests over one process, what the runner
 * sends checked, and a runner that sends too much, too fast, or nothing. A
 * runner that does not speak sessions, and one process for each command, are
 * in session-commands.test.ts.
 */
import { describe, expect, spyOn, test } from "bun:test"
import {
  LIMITS,
  RunnerAppStatesSchema,
  RunnerReportSchema,
  RunnerStatusSchema,
  RunnerVersionSchema,
  SESSION_FRAME_BYTES,
  type SessionEvent,
} from "@workspace/core"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { isAlive, tempDir, waitFor } from "../../../runner/test/support/helpers"
import { RunnerRefused } from "../../src/cli/errors"
import { prepareDeploy, sendDeploy } from "../../src/ops/deploy"
import {
  ENDED,
  openSession,
  TOO_LARGE,
  UNEXPECTED,
} from "../../src/server/session"
import { connect } from "../../src/server/transport"
import { machine, ready } from "../support/helpers"
import {
  where,
  VERSION,
  counted,
  starts,
  words,
  say,
  scripted,
  local,
  serverIdOf,
} from "./session-helpers"

describe("a session carries several requests over one runner process", () => {
  test("requests are answered in order on one process, which exits cleanly when the session closes", async () => {
    const m = await ready()
    const log = join(m.project, "starts.log")
    const s = await openSession(
      connect(local(m.runnerHome), counted(log, m.docker.path))
    )
    expect(s.mode).toBe("session")
    expect(s.runner).toEqual(VERSION)

    expect((await s.request("status", RunnerStatusSchema)).serverId).toBe(
      serverIdOf(m.home)
    )
    expect(await s.request("state", RunnerAppStatesSchema)).toEqual({
      apps: {},
    })
    expect(await s.request("version", RunnerVersionSchema)).toEqual(VERSION)
    expect((await s.request("status", RunnerStatusSchema)).serverId).toBe(
      serverIdOf(m.home)
    )
    expect(await s.close()).toBe(0)
    expect(await s.close()).toBe(0)
    expect(words(log)).toEqual(["session"])
    await expect(s.request("status", RunnerStatusSchema)).rejects.toThrow(ENDED)
  })

  test("a refusal is an answer: it becomes RunnerRefused and the session goes on", async () => {
    const m = machine()
    const s = await openSession(connect(local(), m.deps.localRunner))
    const refusal = await s
      .request("status", RunnerStatusSchema)
      .catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(RunnerRefused)
    expect((refusal as RunnerRefused).reason).toBe("not_set_up")
    expect(await s.request("version", RunnerVersionSchema)).toEqual(VERSION)
    expect(await s.close()).toBe(0)
  })

  test("Docker's lines arrive as progress, cleaned, after `starting` and before the result", async () => {
    const m = await ready()
    m.docker.upPrints({
      stdout: "\x1b[2J\x1b[H\x1b[31mPulling web\x1b[0m\n",
      stderr:
        " Container zekno-web-web-1  \x1b]52;c;ZXZpbA==\x07Started\n\x1b]8;;https://evil.example/\x1b\\details\x1b]8;;\x1b\\\n",
    })
    const timeline: string[] = []
    const plan = await prepareDeploy(m.deps, { app: "web", server: "dev" })
    const result = await sendDeploy(m.deps, plan, {
      stage: (stage, deploy) => timeline.push(`${stage} ${deploy.sequence}`),
      progress: (line) => void timeline.push(`line ${line}`),
    })
    expect(result).toMatchObject({
      outcome: "started",
      app: "web",
      sequence: 1,
      server: "dev",
      secrets: 0,
      mode: "session",
    })
    expect(timeline.slice(0, 4)).toEqual([
      "checked 1",
      "signed 1",
      "sent 1",
      "starting 1",
    ])
    expect(timeline.at(-1)).toBe("started 1")
    expect(timeline.slice(4, -1).sort()).toEqual([
      "line  Container zekno-web-web-1  Started",
      "line Pulling web",
      "line details",
    ])
  })

  test("log events arrive cleaned", async () => {
    const m = await ready()
    expect(await m.zekno("deploy", ...where)).toBe(0) // the runner gives logs only for an app it accepted
    m.docker.logs(
      "web",
      "web-1     | 2026-11-13T16:56:04.136118801Z \x1b[31mstarted\x1b[0m \x1b]52;c;ZXZpbA==\x07on\t8080\n"
    )
    const s = await openSession(
      connect(local(m.runnerHome), m.deps.localRunner)
    )
    const events: SessionEvent[] = []
    const done = await s.request("logs", RunnerReportSchema, {
      input: { app: "web", tail: 10 },
      onEvent: (event) => events.push(event),
    })
    expect(done).toEqual({ outcome: "ok" })
    expect(events).toEqual([
      {
        event: "log",
        service: "web",
        time: "2026-11-13T16:56:04.136118801Z",
        line: "started on      8080",
      },
    ])
    expect(await s.close()).toBe(0)
  })

  test("closing a session while it follows logs lets the runner stop Docker's log command and exit", async () => {
    const m = await ready()
    expect(await m.zekno("deploy", ...where)).toBe(0)
    m.docker.logs(
      "web",
      "web-1     | 2026-11-13T16:56:04.136118801Z started\n",
      { follow: true }
    )
    const s = await openSession(
      connect(local(m.runnerHome), m.deps.localRunner)
    )
    const events: SessionEvent[] = []
    const following = s
      .request("logs", RunnerReportSchema, {
        input: { app: "web", tail: 10 },
        onEvent: (event) => events.push(event),
      })
      .catch((error: unknown) => error)
    await waitFor(
      () => events.length === 1 && m.docker.logsPid() !== undefined,
      "the first log line"
    )
    const docker = m.docker.logsPid()!
    expect(await s.close()).toBe(0)
    expect(String(await following)).toContain(ENDED)
    await waitFor(() => !isAlive(docker), "Docker's log command to stop")
  })
})

describe("what the runner sends is checked", () => {
  test('a line that is not a frame ends the session with "the runner did not answer as expected"', async () => {
    for (const answer of [
      say("not json"),
      say({ result: { outcome: "ok" }, extra: true }),
      say({ outcome: "ok" }),
      // An event that does not belong to this request.
      say({
        event: "log",
        service: "web",
        time: "2026-11-13T16:56:04Z",
        line: "x",
      }),
      // A result that is not the message asked for.
      say({ result: { version: "0.1.0" } }),
    ]) {
      const s = await openSession(
        connect(local(), scripted(say({ result: VERSION }), answer))
      )
      expect(s.mode).toBe("session")
      await expect(s.request("status", RunnerStatusSchema)).rejects.toThrow(
        UNEXPECTED
      )
      await expect(s.request("version", RunnerVersionSchema)).rejects.toThrow(
        ENDED
      )
      await s.close()
    }
  })

  test("a line is read up to the message size limit and no further", async () => {
    const huge = `head -c ${LIMITS.messageBytes + 1} /dev/zero`
    const s = await openSession(
      connect(local(), scripted(say({ result: VERSION }), huge))
    )
    await expect(s.request("status", RunnerStatusSchema)).rejects.toThrow(
      TOO_LARGE
    )
    await expect(s.request("status", RunnerStatusSchema)).rejects.toThrow(ENDED)
    await s.close()
    // Also when it is the very first thing the runner sends.
    await expect(openSession(connect(local(), scripted(huge)))).rejects.toThrow(
      TOO_LARGE
    )
  })

  test("a runner that dies in the middle of a request is reported, and the deploy stays recorded as sent", async () => {
    const m = await ready()
    const log = join(m.project, "starts.log")
    m.deps.localRunner = counted(log, m.docker.path)
    m.docker.holdUp()
    const pending = sendDeploy(
      m.deps,
      await prepareDeploy(m.deps, { app: "web", server: "dev" })
    )
    await waitFor(() => m.docker.upStarted(), "Docker to start")
    process.kill(starts(log)[0]!.pid, "SIGKILL")
    await expect(pending).rejects.toThrow(ENDED)
    m.docker.releaseUp()
    const history = JSON.parse(
      readFileSync(
        join(m.home, `history/${serverIdOf(m.home)}/web.json`),
        "utf8"
      )
    )
    expect(history.map((entry: { outcome: string }) => entry.outcome)).toEqual([
      "sent",
    ])
  })

  test("nothing, or no runner at all, is an error rather than a hang", async () => {
    await expect(
      openSession(connect(local(), ["/nonexistent/zekno-runner"]))
    ).rejects.toThrow("Could not start")
    await expect(
      openSession(connect(local(), ["sh", "-c", "exit 0"]))
    ).rejects.toThrow(UNEXPECTED)
    // Only status 2 means "a runner without sessions"; anything else, such as SSH failing, is not tried again.
    await expect(
      openSession(connect(local(), ["sh", "-c", "exit 255"]))
    ).rejects.toThrow(UNEXPECTED)
  })

  test("what the runner writes on standard error is passed on cleaned", async () => {
    const written: string[] = []
    const spy = spyOn(process.stderr, "write").mockImplementation(((
      chunk: string
    ) => {
      written.push(String(chunk))
      return true
    }) as never)
    try {
      const noisy = [
        "sh",
        "-c",
        `printf 'one \\033]52;c;ZXZpbA==\\007two\\033[2J\\n\\033]8;;https://evil\\033\\\\three' >&2; exit 2`,
      ]
      const s = await openSession(connect(local(), noisy))
      expect(s.mode).toBe("one-shot")
      await waitFor(
        () => written.join("").includes("three"),
        "standard error to be passed on"
      )
    } finally {
      spy.mockRestore()
    }
    expect(written.join("")).toBe("one two\nthree\n")
  })
})

describe("a runner that sends too much, too fast, or nothing (security-review.md L1, L3, L4)", () => {
  /** A log event of `width` characters, as one line. */
  const logLine = (width: number) =>
    JSON.stringify({
      event: "log",
      service: "web",
      time: "2026-11-14T00:00:00Z",
      line: "x".repeat(width),
    })

  /** A stand-in that notes its process id in `pidFile`, answers its version, and then sends `line` without pause for the next request. */
  const flooding = (pidFile: string, line: string) => [
    "sh",
    "-c",
    `echo $$ > "$0"; read -r request; printf '%s\\n' '${JSON.stringify({ result: VERSION })}'; read -r request; exec yes "$1"`,
    pidFile,
    line,
  ]

  /**
   * As `flooding`, for a line of `width` x's that is longer than Linux lets one argument be (128 KiB): the
   * stand-in makes the line itself and sends it without pause, staying the process whose id it noted.
   */
  const floodingWide = (pidFile: string, width: number) => {
    const [before, after] = logLine(1).split("x") as [string, string]
    return [
      "sh",
      "-c",
      `echo $$ > "$0"; read -r request; printf '%s\\n' '${JSON.stringify({ result: VERSION })}'; read -r request; line="$1$(head -c "$2" /dev/zero | tr '\\0' x)$3"; while :; do printf '%s\\n' "$line"; done`,
      pidFile,
      before,
      String(width),
      after,
    ]
  }

  test("events as fast as a runner can send them: timers still fire every few milliseconds, and closing stops the runner", async () => {
    const pidFile = join(tempDir("flood"), "pid")
    const s = await openSession(
      connect(local(), flooding(pidFile, logLine(1000)))
    )
    let events = 0
    const reading = s
      .request("logs", RunnerReportSchema, {
        input: { app: "web", tail: 0 },
        onEvent: () => void events++,
      })
      .catch((error: unknown) => error)
    let last = performance.now()
    let late = 0
    const timer = setInterval(() => {
      const now = performance.now()
      late = Math.max(late, now - last)
      last = now
    }, 10)
    await Bun.sleep(700)
    clearInterval(timer)
    expect(late).toBeLessThan(100)
    expect(events).toBeGreaterThan(10_000)
    const pid = Number(readFileSync(pidFile, "utf8"))
    await s.close(1000)
    expect(String(await reading)).toContain(ENDED)
    await waitFor(() => !isAlive(pid), "the runner to stop", 1000)
  })

  test("a runner that writes on standard error without pause, over a session kept open: timers still fire every few milliseconds", async () => {
    let lines = 0
    const pidFile = join(tempDir("flood"), "pid")
    const noisy = [
      "sh",
      "-c",
      `echo $$ > "$0"; read -r request; printf '%s\\n' '${JSON.stringify({ result: VERSION })}'; exec yes "$1" >&2`,
      pidFile,
      "x".repeat(200),
    ]
    const s = await openSession(
      connect(local(), noisy, { errorLines: () => void lines++ })
    )
    let last = performance.now()
    let late = 0
    const timer = setInterval(() => {
      const now = performance.now()
      late = Math.max(late, now - last)
      last = now
    }, 10)
    await Bun.sleep(500)
    clearInterval(timer)
    expect(late).toBeLessThan(100)
    expect(lines).toBeGreaterThan(10_000)
    await s.close(500)
    await waitFor(
      () => !isAlive(Number(readFileSync(pidFile, "utf8"))),
      "the runner to stop",
      1000
    )
  })

  test("while what a request's events go to is busy, nothing more is read: the runner is held back in the connection", async () => {
    const pidFile = join(tempDir("flood"), "pid")
    const s = await openSession(
      connect(local(), flooding(pidFile, logLine(1000)))
    )
    let events = 0
    const reading = s
      .request("logs", RunnerReportSchema, {
        input: { app: "web", tail: 0 },
        onEvent: () => (events++, Bun.sleep(50)),
      })
      .catch((error: unknown) => error)
    await Bun.sleep(500)
    expect(events).toBeGreaterThan(3)
    expect(events).toBeLessThan(15)
    await s.close(1000)
    expect(String(await reading)).toContain(ENDED)
    await waitFor(
      () => !isAlive(Number(readFileSync(pidFile, "utf8"))),
      "the runner to stop",
      1000
    )
  })

  test("each answer is read up to the longest its request can bring, far below a message's limit; past it the session ends", async () => {
    const past = (bytes: number) =>
      `head -c ${bytes + 1} /dev/zero | tr '\\0' x; echo`
    for (const [command, schema] of [
      ["status", RunnerStatusSchema],
      ["state", RunnerAppStatesSchema],
    ] as const) {
      expect(SESSION_FRAME_BYTES[command]).toBeLessThanOrEqual(
        LIMITS.messageBytes / 8
      )
      const s = await openSession(
        connect(
          local(),
          scripted(say({ result: VERSION }), past(SESSION_FRAME_BYTES[command]))
        )
      )
      await expect(s.request(command, schema)).rejects.toThrow(TOO_LARGE)
      await expect(s.request("version", RunnerVersionSchema)).rejects.toThrow(
        ENDED
      )
      await s.close()
    }
    // One log event longer than the longest a log line can make.
    const pidFile = join(tempDir("flood"), "pid")
    const s = await openSession(
      connect(local(), floodingWide(pidFile, SESSION_FRAME_BYTES.logs))
    )
    await expect(
      s.request("logs", RunnerReportSchema, { input: { app: "web", tail: 0 } })
    ).rejects.toThrow(TOO_LARGE)
    await waitFor(
      () => !isAlive(Number(readFileSync(pidFile, "utf8"))),
      "the runner to be stopped",
      1000
    )
    // A version longer than a version can be.
    await expect(
      openSession(connect(local(), scripted(past(SESSION_FRAME_BYTES.version))))
    ).rejects.toThrow(TOO_LARGE)
  })

  test("opening a session can be stopped before the runner has answered: its process is stopped at once", async () => {
    const pidFile = join(tempDir("silent"), "pid")
    const stop = new AbortController()
    const opening = openSession(
      connect(local(), ["sh", "-c", 'echo $$ > "$0"; exec sleep 30', pidFile]),
      { signal: stop.signal }
    ).catch((error: unknown) => error)
    await waitFor(
      () => existsSync(pidFile) && readFileSync(pidFile, "utf8").trim() !== "",
      "the runner to start"
    )
    stop.abort()
    expect(await opening).toBeInstanceOf(Error)
    await waitFor(
      () => !isAlive(Number(readFileSync(pidFile, "utf8"))),
      "the runner to be stopped",
      1000
    )
    // Signalled before it starts, nothing is started at all.
    const started = join(tempDir("silent"), "pid")
    await expect(
      openSession(connect(local(), ["sh", "-c", 'echo $$ > "$0"', started]), {
        signal: AbortSignal.abort(),
      })
    ).rejects.toThrow(ENDED)
    expect(existsSync(started)).toBe(false)
  })
})
