/**
 * User Story 3, the CLI's side: whether each app is running, on Home, on the
 * app screen and in `zekno status`; and an app's logs, on the logs screen
 * and in `zekno logs` (tasks T038 to T042).
 *
 * This file: `zekno logs`. The tests are in seven files: state-logs.test.tsx
 * (whether an app is running), state-logs-home.test.tsx (Home and the app
 * screen), state-logs-screen.test.tsx (the logs screen),
 * state-logs-runner.test.tsx (logs against a real runner),
 * state-logs-again.test.tsx and state-logs-again-limits.test.tsx (what is read
 * again while the app is open), and state-logs-command.test.tsx (`zekno logs`).
 */
import { afterEach, describe, expect, test } from "bun:test"
import { renderToString, Static } from "ink"

import { residentMiB, waitFor } from "../../../runner/test/support/helpers"
import { logClock } from "../../src/shared/time"
import { parseTail } from "../../src/commands/logs"
import { logsTooOld } from "../../src/ops/logs"
import { LogItem } from "../../src/ui/ink/lines"
import { machine } from "../support/helpers"
import {
  closeOpened,
  at,
  counting,
  within,
  logsProcess,
  deployed,
} from "./state-logs-helpers"

// ---------------------------------------------------------------------------
// `zekno logs`

afterEach(closeOpened)

describe("`zekno logs`", () => {
  test("prints `<time>\\t<service>\\t<text>`, one line each, cleaned; ends with 0 when Docker's log command ends", async () => {
    const m = await deployed("web")
    m.docker.logs(
      "web",
      "web-1  | 2026-11-14T21:52:03.000000001Z started\there\n" +
        "db-1  | 2026-11-14T21:52:04Z \x1b[2J\x1b]0;title\x07ready\x1b[0m\n" +
        "web-1  | 2026-11-14T21:52:05Z GET / 200\n"
    )
    expect(await m.zekno("logs", "--app", "web", "--server", "dev")).toBe(0)
    expect(m.out).toEqual([
      "2026-11-14T21:52:03.000000001Z\tweb\tstarted here",
      "2026-11-14T21:52:04Z\tdb\tready",
      "2026-11-14T21:52:05Z\tweb\tGET / 200",
    ])
    for (const line of m.out) expect(line.split("\t")).toHaveLength(3)
    expect(m.err).toEqual([])
    expect(m.docker.inspections().at(-1)!.args).toContain("--tail 200")
  })

  test("--no-follow asks the runner not to follow: Docker prints what it has and the command ends; --tail is passed on", async () => {
    const m = await deployed("web")
    // Asked to follow, the stand-in Docker would stay alive.
    m.docker.logs(
      "web",
      "web-1  | 2026-11-14T21:52:03Z one\nweb-1  | 2026-11-14T21:52:04Z two\n",
      { follow: true }
    )
    const started = Date.now()
    expect(
      await m.zekno(
        "logs",
        "--app",
        "web",
        "--server",
        "dev",
        "--no-follow",
        "--tail",
        "5"
      )
    ).toBe(0)
    // No quiet time is waited for: it ends when Docker's log command does.
    expect(Date.now() - started).toBeLessThan(5000)
    expect(m.out).toEqual([
      "2026-11-14T21:52:03Z\tweb\tone",
      "2026-11-14T21:52:04Z\tweb\ttwo",
    ])
    expect(m.docker.inspections().at(-1)!.args).toBe(
      "compose -p zekno-web logs --timestamps --no-color --tail 5"
    )
    expect(m.docker.logsPid()).toBeUndefined()
  }, 20_000)

  test("`zekno logs | head -1`: once the reader closes its end, the reading stops and the command ends quietly with 0, leaving nothing running (L2)", async () => {
    const run = logsProcess()
    const first = await run.firstLine()
    expect(first).toMatch(/^2026-11-14T00:00:00Z\tweb\tx{200}$/)
    // The reader goes, as `head -1` does once it has its line.
    await run.closeOutput()
    const closed = Date.now()
    expect(await within(run.child.exited, 3000)).toBe(0)
    expect(Date.now() - closed).toBeLessThan(2000)
    await waitFor(
      () => run.left().length === 0,
      "the runner and Docker's log command to stop",
      1000
    )
  }, 15_000)

  test("`zekno logs` while the runner sends lines without pause: memory stays bounded, and Ctrl-C stops it at once with 0, leaving nothing running (L1)", async () => {
    const run = logsProcess()
    await run.firstLine()
    // Read as fast as it comes, for a moment, as a terminal does.
    const draining = run.drain()
    await Bun.sleep(700)
    expect(residentMiB(run.child.pid)!).toBeLessThan(400)
    expect(run.received()).toBeGreaterThan(1_000_000)
    run.child.kill("SIGINT")
    const interrupted = Date.now()
    expect(await within(run.child.exited, 3000)).toBe(0)
    expect(Date.now() - interrupted).toBeLessThan(1500)
    await draining
    await waitFor(
      () => run.left().length === 0,
      "the runner and Docker's log command to stop",
      1000
    )
  }, 15_000)

  test("--tail is a whole number from 0 to 1000, checked before anything is read or sent", async () => {
    expect(parseTail(undefined)).toBe(200)
    expect(parseTail("0")).toBe(0)
    expect(parseTail("1000")).toBe(1000)
    const m = await deployed("web")
    const starts = counting(m)
    for (const tail of ["1001", "-1", "1.5", "abc", "", "1e3", " 5", "99999"]) {
      m.err.length = 0
      expect(
        await m.zekno(
          "logs",
          "--app",
          "web",
          "--server",
          "dev",
          `--tail=${tail}`
        )
      ).toBe(2)
      expect(m.err[0]).toStartWith(
        "`--tail` takes a whole number from 0 to 1000."
      )
    }
    // Written apart, a value that starts with a dash is not taken as one: wrong usage too.
    expect(
      await m.zekno("logs", "--app", "web", "--server", "dev", "--tail", "-1")
    ).toBe(2)
    expect(starts()).toBe(0)
    expect(m.docker.inspections()).toEqual([])
  })

  test("a missing app or server is wrong usage; an app the server never ran, or a runner from before sessions, is said and is exit 1", async () => {
    const m = await deployed("web")
    expect(await m.zekno("logs", "--server", "dev")).toBe(2)
    expect(m.lastErr()).toStartWith(
      "Say which app with `--app <name>`, or link this folder to it with `zekno link`, which keeps it in zekno.json."
    )
    expect(await m.zekno("logs", "--app", "web")).toBe(2)
    expect(m.lastErr()).toStartWith(
      "Say which server with `--server <name>`, or link this folder to it with `zekno link`, which keeps it in zekno.json."
    )
    expect(await m.zekno("logs", "--app", "other", "--server", "dev")).toBe(1)
    expect(m.lastErr()).toBe(
      "dev has no deploy of other, so there are no logs to read."
    )
    const real = m.deps.localRunner
    m.deps.localRunner = [
      "sh",
      "-c",
      'for word; do :; done; [ "$word" = session ] && exit 2; exec "$@"',
      "sh",
      ...real,
    ]
    expect(await m.zekno("logs", "--app", "web", "--server", "dev")).toBe(1)
    expect(m.lastErr()).toBe(logsTooOld("dev"))
    expect(m.out).toEqual([])
    expect(
      m.docker.inspections().filter((call) => call.args.includes(" logs "))
    ).toEqual([])
  })

  test("at a terminal: the board's time, service and text, and a long line goes on under its own text", () => {
    const lines = renderToString(
      <LogItem
        line={{ time: at(3), service: "web", text: "word ".repeat(30).trim() }}
        serviceWidth={6}
      />,
      { columns: 60 }
    ).split("\n")
    expect(lines[0]).toStartWith(`${logClock(at(3))}  web     word`)
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines.slice(1)) expect(line).toStartWith(" ".repeat(18))
    // As `zekno logs` draws it, among the lines already written: a word longer than the room left is broken by zekno, never by the terminal.
    for (const columns of [80, 100]) {
      const long = {
        time: at(3),
        service: "web",
        text: `GET ${"/a".repeat(80)} 200`,
      }
      const drawn = renderToString(
        <Static items={[long]}>
          {(line) => (
            <LogItem
              key={line.text}
              line={line}
              serviceWidth={6}
              columns={columns}
            />
          )}
        </Static>,
        { columns }
      )
      const rows = drawn.split("\n").filter((line) => line !== "")
      expect(rows.length).toBeGreaterThan(2)
      for (const line of rows.slice(1)) expect(line).toMatch(/^ {18}/)
      for (const line of rows)
        expect(Bun.stringWidth(line)).toBeLessThanOrEqual(columns)
    }
  })

  test("`zekno logs` is in the help", async () => {
    const m = machine()
    expect(await m.zekno("--help")).toBe(0)
    expect(m.out.join("\n")).toContain(
      "zekno logs [--app <app>] [--server <name>] [--tail <n>] [--no-follow]"
    )
  })
})
