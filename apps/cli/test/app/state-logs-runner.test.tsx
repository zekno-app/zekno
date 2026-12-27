/**
 * User Story 3, the CLI's side: whether each app is running, on Home, on the
 * app screen and in `zekno status`; and an app's logs, on the logs screen
 * and in `zekno logs` (tasks T038 to T042).
 *
 * This file: logs from the app, against a real runner. The tests are in seven
 * files: state-logs.test.tsx (whether an app is running),
 * state-logs-home.test.tsx (Home and the app screen),
 * state-logs-screen.test.tsx (the logs screen), state-logs-runner.test.tsx
 * (logs against a real runner), state-logs-again.test.tsx and
 * state-logs-again-limits.test.tsx (what is read again while the app is open),
 * and state-logs-command.test.tsx (`zekno logs`).
 */
import { afterEach, describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { isAlive, tempDir, waitFor } from "../../../runner/test/support/helpers"
import { LOG_BATCH_MS } from "../../src/app/effects/batcher"
import { loadStart } from "../../src/app/effects/profile"
import { top } from "../../src/app/state/reading"
import { LOG_LINES } from "../../src/app/state/types"
import { followLogs, logsDropped, prepareLogs } from "../../src/ops/logs"
import {
  closeOpened,
  at,
  logsOf,
  openApp,
  lyingRunner,
  VERSION,
  frame,
  logEvent,
  floodingLogs,
  realStatus,
  deployed,
  disk,
} from "./state-logs-helpers"

// ---------------------------------------------------------------------------
// Against a real runner process with the stand-in Docker

afterEach(closeOpened)

describe("logs from the app, against a real runner", () => {
  test("lines arrive as plain text; leaving stops Docker's log command; nothing is written to disk", async () => {
    const m = await deployed("demo")
    m.docker.logs(
      "demo",
      "web-1  | 2026-11-14T21:52:03.000000001Z \x1b[2J\x1b]52;c;ZXZpbA==\x07started\there\x1b[31m red\x1b[0m\n" +
        "worker-1  | 2026-11-14T21:52:04Z \x1b]8;;https://evil.example\x07click\x1b]8;;\x07 ‮eman\n",
      { follow: true }
    )
    const before = disk(m)
    const app = openApp(m, await loadStart(m.deps))
    app.press({ kind: "right" })
    app.type("l")
    await app.until(() => logsOf(app.state).lines.length === 2, "two log lines")
    const lines = logsOf(app.state).lines
    expect(lines.map((line) => [line.service, line.line])).toEqual([
      ["web", "started here red"],
      ["worker", "click eman"],
    ])
    const screen = app.draw()
    expect(screen).not.toContain("\x1b")
    expect(screen).not.toContain("‮")
    expect(screen).toContain("started here red")
    await app.until(
      () => m.docker.logsPid() !== undefined,
      "Docker's log command"
    )
    const pid = m.docker.logsPid()!
    expect(isAlive(pid)).toBe(true)

    const pressed = app.events.length
    app.press({ kind: "escape" })
    expect(top(app.state).name).toBe("home")
    await app.until(() => !isAlive(pid), "Docker's log command to stop")
    expect(app.failures).toEqual([])
    // Lines of a session that was let go never reach the screen: no batch of them is handed on after esc.
    await Bun.sleep(LOG_BATCH_MS * 3)
    expect(
      app.events.slice(pressed).filter((event) => event.type === "log-lines")
    ).toEqual([])
    expect(disk(m)).toEqual(before)
    const tail = m.docker
      .inspections()
      .find((call) => call.args.includes("logs"))!
    expect(tail.args).toContain(
      "logs --follow --timestamps --no-color --tail 200"
    )
  })

  test("a runner that sends lines without pause: a key is taken at once, esc lets the logs go and q quits (L1)", async () => {
    const m = await deployed("demo")
    const flood = floodingLogs(m)
    const app = openApp(m, await loadStart(m.deps))
    app.press({ kind: "right" })
    app.type("l")
    await app.until(() => logsOf(app.state).lines.length > 0, "the first lines")
    // A key reaches the app as an event on the loop, as a timer does: a timer every 10 ms may not fire late while the lines pour in.
    let last = performance.now()
    let late = 0
    const timer = setInterval(() => {
      const now = performance.now()
      late = Math.max(late, now - last)
      last = now
    }, 10)
    await Bun.sleep(600)
    clearInterval(timer)
    expect(late).toBeLessThan(100)
    const shown = () =>
      app.events.flatMap((event) =>
        event.type === "log-lines" ? event.lines : []
      ).length
    expect(shown()).toBeGreaterThan(LOG_LINES)
    expect(logsOf(app.state).lines.length).toBeLessThanOrEqual(LOG_LINES)

    // esc, pressed in the middle of it, is taken at once, and the runner stops Docker's log command and exits.
    const asked = performance.now()
    const taken = await new Promise<number>((resolve) =>
      setTimeout(() => {
        app.press({ kind: "escape" })
        resolve(performance.now())
      }, 20)
    )
    expect(taken - asked).toBeLessThan(120)
    expect(top(app.state).name).toBe("home")
    const pressed = app.events.length
    const docker = Number(readFileSync(join(flood, "logs.pid"), "utf8"))
    const runners = readFileSync(join(flood, "runner.pids"), "utf8")
      .trim()
      .split("\n")
      .map(Number)
    await app.until(
      () => !isAlive(docker) && runners.every((pid) => !isAlive(pid)),
      "Docker's log command and the runner to stop",
      2000
    )
    await Bun.sleep(LOG_BATCH_MS * 3)
    expect(
      app.events.slice(pressed).filter((event) => event.type === "log-lines")
    ).toEqual([])
    app.type("q")
    expect(app.state.exiting).toBe(true)
    expect(app.failures).toEqual([])
  })

  test("leaving the logs before the runner has answered stops the connection at once, whatever it was waiting for (L4)", async () => {
    const m = await deployed("demo")
    const plan = await prepareLogs(m.deps, { app: "demo", server: "dev" })
    const dir = tempDir("silent")
    const version = JSON.stringify({
      result: { version: "0.1.0", protocol: 2 },
    })
    // One that never answers at all, as SSH still connecting or asking; one that answers its version and never `status`.
    for (const [label, script] of [
      ["nothing", 'echo $$ > "$0"; exec sleep 30'],
      [
        "no status",
        `echo $$ > "$0"; read -r line; printf '%s\\n' '${version}'; exec sleep 30`,
      ],
    ] as const) {
      const pidFile = join(dir, label.replace(" ", "-"))
      m.deps.localRunner = ["sh", "-c", script, pidFile]
      const stop = new AbortController()
      const reading = followLogs(
        m.deps,
        plan,
        { tail: 10, follow: true, stop: stop.signal },
        () => {}
      )
      await waitFor(
        () =>
          existsSync(pidFile) && readFileSync(pidFile, "utf8").trim() !== "",
        "the runner to start"
      )
      const pid = Number(readFileSync(pidFile, "utf8"))
      // Long enough for the version to have been answered, and before a runner on this machine counts as slow.
      await Bun.sleep(150)
      const left = Date.now()
      stop.abort()
      expect(await reading).toBe("stopped")
      await waitFor(
        () => !isAlive(pid),
        `the runner that answered ${label} to be stopped`,
        1000
      )
      expect(Date.now() - left).toBeLessThan(1000)
    }
  })

  test("when Docker stops sending, the screen says so; enter reads them again, and the new lines replace the old", async () => {
    const m = await deployed("demo")
    m.docker.logs("demo", "web-1  | 2026-11-14T21:52:03Z first\n")
    const app = openApp(m, await loadStart(m.deps))
    app.press({ kind: "right" })
    app.type("l")
    await app.until(() => logsOf(app.state).dropped, "the logs to stop")
    expect(logsOf(app.state).problem).toBe(
      "Docker stopped sending the logs of demo."
    )
    expect(logsOf(app.state).lines.map((line) => line.line)).toEqual(["first"])
    m.docker.logs(
      "demo",
      "web-1  | 2026-11-14T21:52:03Z first\nweb-1  | 2026-11-14T21:52:05Z second\n"
    )
    app.press({ kind: "enter" })
    await app.until(
      () => logsOf(app.state).lines.length === 2,
      "the logs read again"
    )
    expect(logsOf(app.state).lines.map((line) => line.line)).toEqual([
      "first",
      "second",
    ])
    expect(app.failures).toEqual([])
  })

  test("a runner that lies in its log events: what breaks the definition ends the logs with a sentence; a dropped connection says so", async () => {
    const m = await deployed("demo")
    const status = await realStatus(m)
    const follow = async (logs: string) => {
      m.deps.localRunner = lyingRunner({ version: VERSION, status, logs })
      const plan = await prepareLogs(m.deps, { app: "demo", server: "dev" })
      const got: string[] = []
      const end = await followLogs(
        m.deps,
        plan,
        { tail: 10, follow: true },
        (line) => void got.push(`${line.time}|${line.service}|${line.text}`)
      ).catch((error: Error) => error.message)
      return { end, got }
    }
    const good = logEvent("web", at(1), "fine")
    // A service name longer than the pattern, a time that is not one, a line past 16384 characters, another kind of event.
    for (const bad of [
      logEvent("w".repeat(64), at(2), "x"),
      logEvent("we b", at(2), "x"),
      logEvent("web", "\x1b[2J", "x"),
      logEvent("web", `${at(2)}\n`, "x"),
      logEvent("web", at(2), "y".repeat(16385)),
      frame({ event: "progress", line: "not a log" }),
      frame({
        event: "log",
        service: "web",
        time: at(2),
        line: "x",
        extra: true,
      }),
    ]) {
      const { end, got } = await follow(good + bad)
      expect(end).toBe(
        "The runner did not answer as expected. Check that it is installed and reachable."
      )
      expect(got).toEqual([`${at(1)}|web|fine`])
    }
    // Control characters in the text are made plain, and a tab or line break cannot make a field or line of its own.
    const { end, got } = await follow(
      logEvent("web", at(3), "a\tb\nc\rd\x1b[2Je\u0007") +
        frame({ result: { outcome: "ok" } })
    )
    expect(end).toBe("ended")
    expect(got).toEqual([`${at(3)}|web|a       bcde`])
    // The runner goes away without an answer.
    expect((await follow(good)).end).toBe(logsDropped("dev"))
  })
})
