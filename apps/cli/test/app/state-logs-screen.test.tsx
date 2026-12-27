/**
 * User Story 3, the CLI's side: whether each app is running, on Home, on the
 * app screen and in `zekno status`; and an app's logs, on the logs screen
 * and in `zekno logs` (tasks T038 to T042).
 *
 * This file: the logs screen. The tests are in seven files: state-logs.test.tsx
 * (whether an app is running), state-logs-home.test.tsx (Home and the app
 * screen), state-logs-screen.test.tsx (the logs screen),
 * state-logs-runner.test.tsx (logs against a real runner),
 * state-logs-again.test.tsx and state-logs-again-limits.test.tsx (what is read
 * again while the app is open), and state-logs-command.test.tsx (`zekno logs`).
 */
import { describe, expect, test } from "bun:test"

import {
  logRows,
  logsHints,
  STRAIGHT,
  STRAIGHT_HERE,
} from "../../src/app/screens/logs"
import { visibleLines } from "../../src/app/state/logs"
import { initialState, update } from "../../src/app/state/state"
import {
  LOG_LINES,
  LOG_TEXT_KEPT,
  type LogLine,
} from "../../src/app/state/types"
import { logClock } from "../../src/shared/time"
import {
  play,
  text,
  K,
  typing,
  draw,
  lastLine,
  fits,
  TEAM,
  SIZE,
  at,
  LINES,
  onLogs,
  logsOf,
  shown,
} from "./state-logs-helpers"

// ---------------------------------------------------------------------------
// The logs screen

describe("the logs screen (board 'Live logs')", () => {
  test("time, service and text, following, and the line saying the logs do not pass through Zekno", () => {
    const screen = draw(onLogs())
    const lines = screen.split("\n")
    expect(lines[2]).toContain("› prod › demo › logs")
    expect(lines[2]!.trimEnd()).toMatch(/all services {2}● following$/)
    expect(screen).toContain(`${logClock(at(3))}  web     started`)
    expect(screen).toContain(
      `${logClock(at(21))}  worker  job 1842 failed: connection refused, retry in 5s`
    )
    expect(screen).toContain(STRAIGHT)
    expect(lastLine(screen)).toBe(
      "f pause following  / filter  1-9 one service  ↑↓ scroll  esc back"
    )
    fits(screen, 100, 30)
    // A runner on this machine is not reached over SSH, and the line says so.
    const local = play(
      initialState(
        {
          kind: "team",
          team: {
            ...TEAM,
            servers: [{ ...TEAM.servers[0]!, destination: undefined }],
          },
        },
        SIZE
      ),
      K.right,
      text("l")
    )
    expect(draw(local)).toContain(STRAIGHT_HERE)
    expect(draw(local)).toContain("No lines yet.")
  })

  test("a time is shown in this machine's zone, a time it cannot place by its own digits", () => {
    const local = new Date(2026, 10, 14, 9, 5, 7)
    expect(logClock(local.toISOString())).toBe("09:05:07")
    expect(logClock("2026-11-14T21:52:03.123456789Z")).toBe(
      logClock("2026-11-14T21:52:03Z")
    )
    expect(logClock("2026-13-45T21:52:03Z")).toBe("21:52:03")
    expect(logClock("yesterday")).toBe("--:--:--")
  })

  test("f pauses where the view is: new lines are kept but do not move it; f again goes back to the newest", () => {
    const paused = play(onLogs(), text("f"))
    expect(logsOf(paused).following).toBe(false)
    expect(draw(paused).split("\n")[2]!.trimEnd()).toMatch(/● paused$/)
    expect(lastLine(draw(paused))).toBe(
      "f resume following  / filter  1-9 one service  ↑↓ scroll  esc back"
    )
    const more = play(paused, {
      type: "log-lines",
      lines: [{ time: at(40), service: "web", line: "new while paused" }],
    })
    expect(logsOf(more).lines).toHaveLength(6)
    expect(logsOf(more).scroll).toBe(1)
    expect(draw(more)).not.toContain("new while paused")
    const resumed = play(more, text("f"))
    expect(logsOf(resumed).scroll).toBe(0)
    expect(draw(resumed)).toContain("new while paused")
  })

  test("while following at the newest line, new lines move the view; scrolled back, the view stays", () => {
    const following = play(onLogs(), {
      type: "log-lines",
      lines: [{ time: at(40), service: "web", line: "next" }],
    })
    expect(logsOf(following).scroll).toBe(0)
    const back = play(onLogs(), K.up, K.up, {
      type: "log-lines",
      lines: [{ time: at(40), service: "web", line: "next" }],
    })
    expect(logsOf(back).scroll).toBe(3)
    expect(logsOf(play(back, K.down, K.down, K.down, K.down)).scroll).toBe(0)
  })

  test("at most 2000 lines are kept, paused or not; past that the oldest go, and a paused view shows the oldest kept", () => {
    const flood = (from: number, count: number): LogLine[] =>
      Array.from({ length: count }, (_, n) => ({
        time: at(1),
        service: "web",
        line: `line ${from + n}`,
      }))
    const full = play(onLogs([]), {
      type: "log-lines",
      lines: flood(0, LOG_LINES + 500),
    })
    expect(logsOf(full).lines).toHaveLength(LOG_LINES)
    expect(logsOf(full).lines[0]!.line).toBe("line 500")
    const paused = play(full, text("f"), {
      type: "log-lines",
      lines: flood(LOG_LINES + 500, LOG_LINES),
    })
    const screen = logsOf(paused)
    expect(screen.lines).toHaveLength(LOG_LINES)
    expect(screen.lines[0]!.line).toBe(`line ${LOG_LINES + 500}`)
    // The view held its place until the lines it showed were let go; now it is at the oldest kept.
    expect(screen.scroll).toBe(LOG_LINES - 1)
    const drawn = draw(paused)
    expect(drawn).toContain(`line ${LOG_LINES + 500}`)
    expect(drawn).not.toContain(`line ${2 * LOG_LINES + 499}`)
  })

  test("/ filters by plain text, whatever the case, never as a pattern; esc clears it", () => {
    const lines: LogLine[] = [
      ...LINES,
      { time: at(30), service: "web", line: "GET /a.b 200" },
      { time: at(31), service: "web", line: "GET /aXb 200" },
      { time: at(32), service: "web", line: "price $5 (net)" },
    ]
    const filter = (value: string) =>
      shown(play(onLogs(lines), text("/"), ...typing(value), K.enter))
    expect(filter("FAILED")).toEqual([
      "job 1842 failed: connection refused, retry in 5s",
    ])
    expect(filter("a.b")).toEqual(["GET /a.b 200"])
    expect(filter("$5 (")).toEqual(["price $5 (net)"])
    expect(filter(".*")).toEqual([])
    expect(filter("[")).toEqual([])
    const typed = play(onLogs(lines), text("/"), ...typing("healthz"))
    expect(draw(typed)).toContain("? Filter › healthz")
    expect(lastLine(draw(typed))).toBe("enter keep  esc clear")
    const kept = play(typed, K.enter)
    expect(draw(kept)).toContain("filter › healthz")
    expect(shown(kept)).toEqual([
      "GET /healthz 200 2ms",
      "GET /healthz 200 1ms",
    ])
    expect(shown(play(kept, text("/"), K.esc))).toHaveLength(lines.length)
    expect(
      draw(
        play(onLogs(lines), text("/"), ...typing("nothing like it"), K.enter)
      )
    ).toContain("No line matches.")
  })

  test("1–9 show one service, in the order they appeared, 0 all of them; the header names the one shown", () => {
    const web = play(onLogs(), text("1"))
    expect(
      new Set(visibleLines(logsOf(web)).map((line) => line.service))
    ).toEqual(new Set(["web"]))
    expect(draw(web).split("\n")[2]!.trimEnd()).toMatch(/web {2}● following$/)
    expect(draw(web)).not.toContain("connected to the queue")
    expect(shown(play(onLogs(), text("2")))).toEqual([
      "connected to the queue",
      "job 1842 failed: connection refused, retry in 5s",
    ])
    expect(shown(play(onLogs(), text("2"), text("0")))).toHaveLength(
      LINES.length
    )
  })

  test("a line is one row, cut at the edge of the box; nothing a server sends moves the layout, at 100 or at 80 columns", () => {
    const long: LogLine[] = [
      { time: at(1), service: "a".repeat(63), line: "x".repeat(LOG_TEXT_KEPT) },
      { time: at(2), service: "web", line: "宽".repeat(3000) },
      ...Array.from({ length: 60 }, (_, n) => ({
        time: at(3),
        service: "web",
        line: `filler ${n}`,
      })),
    ]
    for (const [columns, rows] of [
      [100, 30],
      [80, 24],
    ] as const) {
      const state = update(onLogs(long), {
        type: "resize",
        columns,
        rows,
      }).state
      const screen = draw(state, columns, rows)
      fits(screen, columns, rows)
      expect(lastLine(screen)).toBe(
        "f pause following  / filter  1-9 one service  ↑↓ scroll  esc back"
      )
      // Scrolled back to the oldest, the long lines are drawn on one row each, cut.
      const back = draw(
        play(state, ...Array.from({ length: 70 }, () => K.up)),
        columns,
        rows
      )
      fits(back, columns, rows)
      expect(back).toContain("aaaaaaaaaaaaaaa…")
      expect(back).toContain("…")
    }
    // The rows for log lines leave room for everything else on the screen.
    expect(logRows(24, 1, false, 1)).toBe(13)
    expect(logRows(24, 2, true, 2)).toBe(9)
  })

  test("when the logs stop coming, the screen says why and enter reconnects; the first lines of the new connection replace the old", () => {
    const dropped = play(onLogs(), {
      type: "logs-dropped",
      problem: "The connection to prod ended.",
    })
    const screen = draw(dropped)
    expect(screen.split("\n")[2]!.trimEnd()).toMatch(/✖ disconnected$/)
    expect(screen).toContain("✖ The connection to prod ended.")
    expect(lastLine(screen)).toBe(
      "enter reconnect  f pause following  / filter  1-9 one service  ↑↓ scroll  esc back"
    )
    expect(logsHints(logsOf(dropped))[0]).toEqual(["enter", "reconnect"])
    fits(
      draw(
        update(dropped, { type: "resize", columns: 80, rows: 24 }).state,
        80,
        24
      ),
      80,
      24
    )
    const again = update(dropped, K.enter)
    expect(again.effects).toEqual([
      { kind: "logs", server: "prod", app: "demo" },
    ])
    expect(logsOf(again.state)).toMatchObject({
      dropped: false,
      problem: undefined,
      lines: LINES,
    })
    const fresh = play(again.state, {
      type: "log-lines",
      lines: [{ time: at(59), service: "web", line: "after" }],
      fresh: true,
    })
    expect(shown(fresh)).toEqual(["after"])
    // Enter does nothing while connected.
    expect(update(onLogs(), K.enter)).toEqual({ state: onLogs(), effects: [] })
  })
})
