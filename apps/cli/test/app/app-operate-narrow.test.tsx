/**
 * The app's screens for operating a server: Home, one app, a deploy in progress
 * and setting a secret, drawn from a state and run against a real runner; split
 * by subject. This file: the screens at 80 columns, and setting a secret. The
 * rest is in app-operate.test.tsx, app-operate-deploy.test.tsx,
 * app-operate-runner.test.tsx and app-operate-secrets.test.tsx.
 */
import { describe, expect, test } from "bun:test"
import { Box, renderToString, Text } from "ink"

import { inkRows, rowsOf } from "../../src/app/screens/home/rows"
import { hiddenPromptOpen, top } from "../../src/app/state/reading"
import { secretNameProblem } from "../../src/app/state/set-secret"
import { initialState, update } from "../../src/app/state/state"
import type { State } from "../../src/app/state/types"
import {
  play,
  key,
  text,
  draw,
  words,
  lastLine,
  pane,
  fits,
  dayAt,
  BOARD_TEAM,
  boardApp,
} from "./app-operate-helpers"

describe("at 80 columns (boards 'Home at 80 columns' and 'One app at 80 columns')", () => {
  const NARROW = { columns: 80, rows: 24 }
  /** What the board shows running: demo and api running, worker stopped, and this folder linked to demo on prod. */
  const RUNNING = {
    type: "app-states",
    server: "prod",
    states: { demo: "running", api: "running", worker: "stopped" },
    accepted: { demo: 4, api: 12, worker: 3 },
  } as const
  const narrowHome = () =>
    play(
      initialState(
        {
          kind: "team",
          team: BOARD_TEAM,
          linked: { server: "prod", app: "demo", compose: "compose.yaml" },
        },
        NARROW
      ),
      key({ kind: "right" }),
      RUNNING
    )

  test("Home: the servers without their addresses, the apps, the selected app's details at the foot and its actions as keys", () => {
    const screen = draw(narrowHome(), 80, 24)
    const lines = screen.split("\n")
    expect(lines[2]).toMatch(/ada's team +pre-alpha$/)
    expect(screen).not.toContain("unaudited")
    expect(screen).not.toContain("team list v2")
    expect(screen).toMatch(/│ ❯ prod +● │/)
    expect(screen).toMatch(/│ {3}staging +● │/)
    expect(screen).toContain("+ add a server")
    expect(screen).not.toContain("deploy@203.0.113.7")
    expect(screen).not.toContain("staging-box")
    expect(screen).toMatch(/Apps on prod +3 │/)
    expect(screen).toMatch(/app +deploy +state +when/)
    expect(screen).toMatch(/❯ demo +4 +● running +2 min ago/)
    expect(screen).toMatch(/ {3}api +12 +● running +yesterday/)
    expect(screen).toMatch(/ {3}worker +3 +● stopped +3 days ago/)
    // No details pane: its words are at the foot of the apps pane, under a rule, and its actions are keys.
    expect(screen).not.toContain("Deploy this folder")
    expect(screen).not.toContain("This folder is linked to")
    expect(pane(screen, "Apps on prod")).toContain(
      "demo deploy 4, started, signed by ada"
    )
    expect(pane(screen, "Apps on prod")).toContain(
      "2 secrets, compose.yaml, this folder is linked"
    )
    expect(screen).toMatch(/│ ─+ │/)
    expect(words(lines.slice(-2).join(" "))).toBe(
      " ↑↓ move ←→ pane enter open d deploy r roll back l logs s secrets a add ? help q quit"
    )
    fits(screen, 80, 24)
  })

  test("Home: a folder linked to another app is said as at 100 columns; an app with no history says so", () => {
    const onApi = play(narrowHome(), key({ kind: "down" }))
    const screen = draw(onApi, 80, 24)
    expect(pane(screen, "Apps on prod")).toContain(
      "api deploy 12, started, signed by ada"
    )
    expect(pane(screen, "Apps on prod")).toContain("1 secret")
    expect(pane(screen, "Apps on prod")).not.toContain("this folder is linked")
    expect(pane(screen, "Apps on prod")).toContain(
      "This folder is linked to demo on prod by zekno.json."
    )
    fits(screen, 80, 24)
    // A server that could not be reached, with the folder linked elsewhere, still fits.
    const gone = play(onApi, {
      type: "server-reached",
      server: "prod",
      reachable: false,
      problem: "The connection to the runner ended before it answered.",
    })
    fits(draw(gone, 80, 24), 80, 24)
  })

  test("Home: a long reason a server could not be reached is cut to the rows that are free, at a word, and the apps table keeps its rows whole", () => {
    // Four lines and more of reason at 80 columns, as SSH can give.
    const reason =
      "ssh: connect to host 203.0.113.7 port 22: Operation timed out. The connection was closed by the remote host before any answer came back, " +
      "and SSH gave up after three tries. Check the address, the port and the firewall in front of the server."
    for (const [columns, rows] of [
      [80, 24],
      [100, 30],
    ] as const) {
      const gone = play(
        update(narrowHome(), { type: "resize", columns, rows }).state,
        {
          type: "server-reached",
          server: "prod",
          reachable: false,
          problem: reason,
        }
      )
      for (const state of [
        gone,
        play(gone, key({ kind: "down" })),
        play(gone, key({ kind: "down" }), key({ kind: "down" })),
      ]) {
        const screen = draw(state, columns, rows)
        const at = (
          top(state) as Extract<State["stack"][number], { name: "home" }>
        ).app
        const what = { columns, rows, selected: at }
        fits(screen, columns, rows)
        const marked = (name: string) =>
          `${at === ["demo", "api", "worker"].indexOf(name) ? "❯" : " "} ${name}`
        // Each row of the table whole, on a line of its own: its name, its number, its state and when.
        for (const [name, deploy, when] of [
          ["demo", 4, "2 min ago"],
          ["api", 12, "yesterday"],
          ["worker", 3, "3 days ago"],
        ] as const) {
          const row = new RegExp(
            `│ ${marked(name).replace(/[❯]/, "\\$&")} +${deploy} +● unknown +${when} +│`
          )
          expect({
            what,
            name,
            whole: screen.split("\n").some((line) => row.test(line)),
          }).toEqual({ what, name, whole: true })
        }
        expect({
          what,
          header: /app +deploy +state +when/.test(screen),
        }).toEqual({ what, header: true })
        const apps = pane(screen, "Apps on prod")
        expect(apps).toContain(
          "✖ prod could not be reached. Numbers are from this machine's history."
        )
        // The reason as it was given, whole, or cut after a word with "…".
        const from = apps.indexOf("ssh: connect to host 203.0.113.7 port 22:")
        expect({ what, from: from >= 0 }).toEqual({ what, from: true })
        const end = apps.indexOf("…", from)
        if (end === -1) expect(apps).toContain(reason)
        else {
          const shown = apps.slice(from, end)
          expect({
            what,
            prefix: reason.startsWith(shown),
            atWord: reason.charAt(shown.length) === " ",
          }).toEqual({ what, prefix: true, atWord: true })
        }
      }
      // At 80 by 24 there is room for its first line only.
      if (columns === 80)
        expect(pane(draw(gone, columns, rows), "Apps on prod")).toContain(
          "ssh: connect to host 203.0.113.7 port 22:… "
        )
    }
  })

  test("a text cut to the rows there are: wrapped at spaces, a long word broken, the last row ending at a word with …", () => {
    expect(rowsOf("one two three", 1, 20)).toEqual(["one two three"])
    expect(rowsOf("one two three four", 1, 12)).toEqual(["one two…"])
    expect(rowsOf("one two three four", 2, 9)).toEqual(["one two", "three…"])
    expect(
      rowsOf("/a/very/long/path/that/cannot/wrap and more", 2, 10)
    ).toEqual(["/a/very/lo", "ng/path/t…"])
    expect(rowsOf("anything", 0, 10)).toEqual([])
    // The rows Ink draws, as measured with Ink: a space just past a full row starts the next one, even a row of its own.
    expect(inkRows("ab cd ef", 5)).toBe(2)
    expect(inkRows("abcdef", 3)).toBe(2)
    expect(inkRows("abc def", 3)).toBe(3)
    expect(inkRows("abcd efgh ijkl", 4)).toBe(5)
    for (const [words, width] of [
      [
        "✖ prod could not be reached. Numbers are from this machine's history.",
        40,
      ],
      ["This folder is linked to demo on prod by zekno.json.", 40],
      [
        "ssh: connect to host 203.0.113.7 port 22: Operation timed out. The connection was closed",
        51,
      ],
      ["abc def", 3],
    ] as const) {
      const drawn = renderToString(
        <Box width={width}>
          <Text>{words}</Text>
        </Box>,
        { columns: 100 }
      ).split("\n").length
      expect({ words, rows: inkRows(words, width) }).toEqual({
        words,
        rows: drawn,
      })
    }
  })

  test("`● partly running` is cut at a word where the boards' state column is, never in a word; in full where there is room", () => {
    const partly = play(narrowHome(), {
      ...RUNNING,
      states: { ...RUNNING.states, api: "partly running" },
    })
    for (const [columns, rows] of [
      [80, 24],
      [100, 30],
    ] as const) {
      const screen = draw(
        update(partly, { type: "resize", columns, rows }).state,
        columns,
        rows
      )
      expect(screen).toMatch(/ {3}api +12 +● partly +yesterday/)
      expect(screen).not.toContain("● partly r")
    }
    const wide = draw(
      update(partly, { type: "resize", columns: 130, rows: 30 }).state,
      130,
      30
    )
    expect(wide).toMatch(/ {3}api +12 +● partly running +yesterday/)
  })

  test("the app screen: the state alone in the header, deploys without column names, short results and versions, the details at the foot", () => {
    const state = play(boardApp(NARROW), RUNNING)
    const screen = draw(state, 80, 24)
    const lines = screen.split("\n")
    expect(lines[2]).toContain("› prod › demo")
    expect(lines[2]!.trimEnd()).toMatch(/● running$/)
    expect(lines[2]).not.toContain("deploy 4")
    expect(screen).toMatch(/│ Deploys +│/)
    expect(screen).not.toContain("last 50 are kept")
    expect(screen).not.toMatch(/no\. +result/)
    expect(screen).toMatch(/❯ 4 +● running now +today 21:52/)
    expect(screen).toMatch(/ {3}3 +✔ rollback to 1 +today 21:50/)
    expect(screen).toMatch(/ {3}2 +✔ started +today 21:47/)
    expect(screen).toMatch(/ {3}1 +✔ started +today 21:41/)
    expect(pane(screen, "Deploys")).toContain(
      "deploy 4, signed by ada, team list v2"
    )
    expect(pane(screen, "Deploys")).toContain("web (caddy:2), 1 secret")
    expect(screen).toMatch(/DATABASE_URL +v3 │/)
    expect(screen).toMatch(/SESSION_KEY +v1 ! │/)
    expect(screen).toMatch(/GREETING +removed │/)
    expect(screen).toContain("+ set a secret")
    // The secrets pane is as wide as the board's, and its last lines fit on one line each.
    expect(screen).toMatch(/│ ! not deployed yet +│/)
    expect(screen).toMatch(/│ Values are never shown\. │/)
    expect(screen).not.toContain("To change one")
    expect(words(lines.slice(-2).join(" "))).toBe(
      " d deploy r roll back to selected l logs s set secret x remove secret e settings tab pane esc back"
    )
    fits(screen, 80, 24)
  })

  test("the app screen: a time or number longer than the board's column widens it, never cut", () => {
    const state = play(boardApp(NARROW), {
      type: "app-view",
      server: "prod",
      app: "demo",
      deploys: [
        {
          sequence: 10432,
          outcome: "start_failed",
          at: dayAt(1, 21, 47),
          rollbackTo: 3,
        },
        { sequence: 10431, outcome: "sent", at: dayAt(40, 9, 5) },
      ],
      secrets: [
        { name: "TOKEN", version: 2, removed: true, afterDeploy: true },
      ],
    })
    const screen = draw(state, 80, 24)
    expect(screen).toMatch(/❯ 10432 +✖ did not start +yesterday 21:47/)
    // Forty days ago: a date with its time, or in another year the date alone (time.ts `clockTime`).
    expect(screen).toMatch(
      / {3}10431 +! no answer recorded +\d{1,2} [A-Z][a-z]{2} (09:05|\d{4}) +│/
    )
    expect(screen).toMatch(/TOKEN +removed ! │/)
    fits(screen, 80, 24)
  })
})

describe("setting a secret (board 'Set a secret')", () => {
  test("the name, then the hidden value, with the board's sentences", () => {
    const naming = play(boardApp(), text("s"), ...[..."API_KEY"].map(text))
    const asked = draw(naming)
    expect(asked.split("\n")[2]).toContain("› prod › demo › set a secret")
    expect(asked).toContain("╭─ New secret ─")
    expect(asked).toContain("? Name › API_KEY")
    expect(lastLine(asked)).toBe("enter continue  esc cancel")

    const value = play(naming, key({ kind: "enter" }))
    expect(hiddenPromptOpen(value)).toBe(true)
    const screen = draw(value)
    expect(screen).toContain("╭─ API_KEY ─")
    expect(screen).toMatch(/\? Value › +hidden as you type/)
    expect(screen).toContain(
      "Pasting is fine. Nothing shows, not even the length."
    )
    expect(screen).toContain(
      "For a value of several lines, use: zekno secret set API_KEY --stdin < file"
    )
    expect(screen).toContain(
      "Encrypted on this machine for prod's key and signed by you."
    )
    expect(screen).toContain(
      "It cannot be shown again after it is set, only replaced."
    )
    expect(lastLine(screen)).toBe("enter save  esc cancel")
    fits(screen, 100, 30)
    fits(
      draw(
        update(value, { type: "resize", columns: 80, rows: 24 }).state,
        80,
        24
      ),
      80,
      24
    )
  })

  test("before a deploy: the names that are missing, one of them asked for, and how many", () => {
    const missing = play(boardApp(), {
      type: "missing-values",
      server: "prod",
      app: "demo",
      names: ["DATABASE_URL", "SESSION_KEY"],
    })
    const screen = draw(missing)
    expect(screen.split("\n")[2]!.trimEnd()).toMatch(/1 of 2$/)
    expect(screen).toMatch(/❯ DATABASE_URL +not set/)
    expect(screen).toMatch(/ {3}SESSION_KEY +not set/)
    expect(screen).toContain("╭─ DATABASE_URL ─")
  })

  test("a name that cannot be a secret's is refused before any value is asked for", () => {
    expect(secretNameProblem("API_KEY")).toBeUndefined()
    expect(secretNameProblem("9LIVES")).toBe(
      "A secret name uses letters, digits and underscore, and does not start with a digit."
    )
    expect(secretNameProblem("my-key")).toBe(
      "A secret name uses letters, digits and underscore, and does not start with a digit."
    )
    expect(secretNameProblem("A".repeat(129))).toBe(
      "A secret name uses letters, digits and underscore, and does not start with a digit."
    )
    expect(secretNameProblem("DOCKER_HOST")).toBe(
      '"DOCKER_HOST" is reserved: the runner uses it to start Docker. Choose another name.'
    )
    const refused = play(
      boardApp(),
      text("s"),
      ...[..."PATH"].map(text),
      key({ kind: "enter" })
    )
    expect(hiddenPromptOpen(refused)).toBe(false)
    expect(top(refused)).toMatchObject({
      name: "set-secret",
      question: "name",
      secretName: "PATH",
    })
    expect(refused.notice).toEqual({
      tone: "error",
      text: '"PATH" is reserved: the runner uses it to start Docker. Choose another name.',
    })
  })
})
