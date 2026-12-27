/**
 * The app's screens for operating a server: Home, one app, a deploy in progress
 * and setting a secret, drawn from a state and run against a real runner; split
 * by subject. This file: when something happened, Home, the app screen, and
 * what the reducer keeps. At 80 columns and setting a secret are in
 * app-operate-narrow.test.tsx; the deploy screen and the history in
 * app-operate-deploy.test.tsx; a real runner in app-operate-runner.test.tsx and
 * app-operate-secrets.test.tsx.
 */
import { describe, expect, test } from "bun:test"

import { changedNote } from "../../src/app/screens/app"
import { top } from "../../src/app/state/reading"
import { initialState } from "../../src/app/state/state"
import type { TeamView } from "../../src/app/state/types"
import { clockTime, relativeTime } from "../../src/shared/time"
import {
  play,
  key,
  text,
  draw,
  words,
  lastLine,
  pane,
  drawnInColour,
  faintness,
  fits,
  dayAt,
  BOARD_TEAM,
  boardHome,
  boardApp,
  boardDeploy,
} from "./app-operate-helpers"

describe("when something happened", () => {
  const now = new Date(2026, 10, 14, 21, 54, 0)
  const at = (...parts: [number, number, number, number?, number?, number?]) =>
    new Date(...parts).toISOString()

  test("on Home: a short time ago, as the board says it", () => {
    expect(relativeTime(at(2026, 10, 14, 21, 53, 30), now)).toBe("just now")
    expect(relativeTime(at(2026, 10, 14, 21, 52), now)).toBe("2 min ago")
    expect(relativeTime(at(2026, 10, 14, 20, 50), now)).toBe("1 hour ago")
    expect(relativeTime(at(2026, 10, 14, 18, 10), now)).toBe("3 hours ago")
    // Less than a day, but on the day before: yesterday.
    expect(relativeTime(at(2026, 10, 13, 23, 0), now)).toBe("yesterday")
    expect(relativeTime(at(2026, 10, 13, 8, 0), now)).toBe("yesterday")
    expect(relativeTime(at(2026, 10, 11, 12, 0), now)).toBe("3 days ago")
    expect(relativeTime(at(2026, 10, 7, 12, 0), now)).toBe("1 week ago")
    expect(relativeTime(at(2026, 9, 25, 12, 0), now)).toBe("2 weeks ago")
    expect(relativeTime(at(2026, 8, 1, 12, 0), now)).toBe("1 Sep")
    expect(relativeTime(at(2025, 11, 1, 12, 0), now)).toBe("1 Dec 2025")
  })

  test("on Home: a time ahead of this clock is its date, a moment ahead is just now, and no time is nothing", () => {
    expect(relativeTime(at(2026, 10, 15, 10, 0), now)).toBe("15 Nov")
    expect(relativeTime(at(2026, 10, 14, 21, 54, 30), now)).toBe("just now")
    expect(relativeTime("not a time", now)).toBe("")
  })

  test("in an app's history: the day and the time", () => {
    expect(clockTime(at(2026, 10, 14, 21, 52), now)).toBe("today 21:52")
    expect(clockTime(at(2026, 10, 14, 9, 5), now)).toBe("today 09:05")
    expect(clockTime(at(2026, 10, 13, 21, 47), now)).toBe("yesterday 21:47")
    expect(clockTime(at(2026, 10, 12, 21, 41), now)).toBe("12 Nov 21:41")
    expect(clockTime(at(2025, 10, 12, 21, 41), now)).toBe("12 Nov 2025")
    expect(clockTime(at(2026, 10, 15, 10, 0), now)).toBe("15 Nov 10:00")
    expect(clockTime("", now)).toBe("")
  })
})

describe("Home (board 'Home')", () => {
  test("servers, the selected server's apps with deploy number, state and when, and the selected app's details and actions", () => {
    const screen = draw(boardHome())
    const lines = screen.split("\n")
    expect(lines[2]).toContain("ada's team")
    expect(lines[2]!.trimEnd()).toMatch(/team list v2 {2}pre-alpha, unaudited$/)
    expect(screen).toContain("│ Servers")
    expect(screen).toMatch(/❯ prod +●/)
    expect(screen).toContain("deploy@203.0.11")
    expect(screen).toMatch(/ {3}staging +●/)
    expect(screen).toContain("staging-box")
    expect(screen).toContain("+ add a server")
    expect(screen).toMatch(/Apps on prod +3 │/)
    expect(screen).toMatch(/app +deploy +state +when/)
    expect(screen).toMatch(/❯ demo +4 +● unknown +2 min ago/)
    expect(screen).toMatch(/ {3}api +12 +● unknown +yesterday/)
    expect(screen).toMatch(/ {3}worker +3 +● unknown +3 days ago/)
    expect(screen).toMatch(/│ demo +│/)
    expect(screen).toMatch(/deploy +4, started/)
    expect(screen).toMatch(/signed by +ada/)
    expect(screen).toMatch(/secrets +2/)
    expect(screen).toContain("d  Deploy this folder")
    expect(screen).toContain("r  Roll back to deploy 3")
    expect(screen).toContain("l  Logs")
    expect(screen).toContain("s  Secrets")
    expect(lastLine(screen)).toBe(
      "↑↓ move  ←→ pane  enter open  a add  ? help  q quit"
    )
    fits(screen, 100, 30)
  })

  test("the servers pane: at 100 columns and more as on board 'Home', the address whole; below, as on 'Home at 80 columns'", () => {
    /** The width of the servers pane: its top border, from corner to corner. */
    const serversWidth = (screen: string) => {
      const top = [...screen.split("\n").find((line) => line.includes("╭"))!]
      return top.indexOf("╮") - top.indexOf("╭") + 1
    }
    for (const columns of [100, 120]) {
      const screen = draw(boardHome({ columns, rows: 30 }), columns, 30)
      expect(screen).toMatch(/│ {3}deploy@203\.0\.113\.7 +│/)
      expect(serversWidth(screen)).toBe(24)
      fits(screen, columns, 30)
    }
    expect(
      serversWidth(draw(boardHome({ columns: 80, rows: 24 }), 80, 24))
    ).toBe(22)
    expect(
      serversWidth(draw(boardHome({ columns: 99, rows: 24 }), 99, 24))
    ).toBe(22)
  })

  test("says 'This folder is linked' only when it is", () => {
    expect(draw(boardHome())).not.toContain("This folder is linked")
    const linked = initialState(
      {
        kind: "team",
        team: BOARD_TEAM,
        linked: { server: "prod", app: "demo" },
      },
      { columns: 100, rows: 30 }
    )
    expect(words(draw(linked))).toContain(
      "This folder is linked to demo on prod by zekno.json."
    )
  })

  test("in that sentence the app and the server are in the text colour and the rest is dim, as on the board", () => {
    const linked = initialState(
      {
        kind: "team",
        team: BOARD_TEAM,
        linked: { server: "prod", app: "demo" },
      },
      { columns: 100, rows: 30 }
    )
    const line = drawnInColour(linked)
      .split("\n")
      .find((row) => row.includes("This folder is linked"))!
    const shown = faintness(line)
    const at = shown.text.indexOf("This folder is linked to demo on prod by")
    expect(at).toBeGreaterThan(0)
    const dimOf = (words: string, from = at) => {
      const start = shown.text.indexOf(words, from)
      return [...words].map((_, index) => shown.dim[start + index])
    }
    expect(dimOf("This folder is linked to ").every(Boolean)).toBe(true)
    expect(dimOf("demo", at + 20).some(Boolean)).toBe(false)
    expect(dimOf(" on ", at + 20).every(Boolean)).toBe(true)
    expect(dimOf("prod", at + 30).some(Boolean)).toBe(false)
    expect(dimOf(" by", at + 30).every(Boolean)).toBe(true)
  })

  test("a server that could not be reached is marked, keeps its apps' numbers, and says why; the others are as they were", () => {
    const team: TeamView = {
      ...BOARD_TEAM,
      servers: [
        BOARD_TEAM.servers[0]!,
        {
          name: "staging",
          destination: "staging-box",
          apps: [
            {
              name: "web",
              deploy: 7,
              at: dayAt(2, 9, 0),
              state: "unknown",
              outcome: "started",
            },
          ],
        },
      ],
    }
    const problem =
      "The runner did not answer as expected. Check that it is installed and reachable."
    const state = play(
      initialState({ kind: "team", team }, { columns: 100, rows: 30 }),
      { type: "server-reached", server: "staging", reachable: false, problem }
    )
    expect(draw(state)).toMatch(/ {3}staging +✖/)
    expect(draw(state)).toMatch(/❯ prod +●/)
    const onStaging = play(state, key({ kind: "down" }))
    const screen = draw(onStaging)
    expect(screen).toMatch(/❯ staging +✖/)
    expect(screen).toMatch(/web +7 +● unknown +2 days ago/)
    expect(pane(screen, "Apps on staging")).toContain(
      "✖ staging could not be reached. Numbers are from this machine's history."
    )
    expect(pane(screen, "Apps on staging")).toContain(problem)
    // Once it answers again, the mark and the line go.
    const back = draw(
      play(onStaging, {
        type: "server-reached",
        server: "staging",
        reachable: true,
      })
    )
    expect(back).toMatch(/❯ staging +●/)
    expect(back).not.toContain("could not be reached")
  })

  test("a server with no apps says so; no app selected says so", () => {
    const state = play(
      boardHome(),
      key({ kind: "left" }),
      key({ kind: "down" })
    )
    const screen = draw(state)
    expect(pane(screen, "Apps on staging")).toContain(
      "Nothing deployed to staging from this machine yet."
    )
    expect(screen).toContain("No app selected.")
  })

  test("fits 80 by 24", () => {
    fits(draw(boardHome({ columns: 80, rows: 24 }), 80, 24), 80, 24)
  })
})

describe("the app screen (board 'One app: deploys and secrets')", () => {
  test("the deploy history, the selected deploy's details, the secrets by name and version, and the note", () => {
    const screen = draw(boardApp())
    const lines = screen.split("\n")
    expect(lines[2]).toContain("› prod › demo")
    expect(lines[2]!.trimEnd()).toMatch(/● unknown deploy 4$/)
    expect(screen).toMatch(/Deploys +last 50 are kept/)
    expect(screen).toMatch(/no\. +result +when/)
    expect(screen).toMatch(/❯ 4 +✔ started +today 21:52/)
    expect(screen).toMatch(/ {3}3 +✔ started, a rollback to 1 +today 21:50/)
    expect(screen).toMatch(/ {3}2 +✔ started +today 21:47/)
    expect(screen).toMatch(/ {3}1 +✔ started +today 21:41/)
    expect(screen).toMatch(/deploy 4 +signed by ada, from team list v2/)
    expect(screen).toMatch(/services +web \(caddy:2\)/)
    expect(screen).toMatch(/secrets +DATABASE_URL v3/)
    expect(screen).toMatch(/│ Secrets/)
    expect(screen).toMatch(/DATABASE_URL +version 3/)
    expect(screen).toMatch(/SESSION_KEY +version 1/)
    expect(screen).toMatch(/GREETING +removed/)
    expect(screen).toContain("+ set a secret")
    expect(pane(screen, "Secrets")).toContain(
      "Values are never shown. To change one, set it again."
    )
    expect(pane(screen, "Secrets")).toContain(
      "! SESSION_KEY was set after deploy 4. It takes effect on the next deploy."
    )
    // With `e settings` (specs/010-app-settings, research R7) the hints take two lines at 100 columns.
    const hints = screen
      .split("\n")
      .filter((line) => line.trim() !== "")
      .slice(-2)
      .map((line) => line.trim())
    expect(hints).toEqual([
      "d deploy  r roll back to selected  l logs  s set secret  x remove secret  e settings  tab pane",
      "esc back",
    ])
    fits(screen, 100, 30)
  })

  test("the selection follows the keys; a deploy that did not start, or had no answer, says so", () => {
    const state = play(boardApp(), key({ kind: "down" }), key({ kind: "down" }))
    const screen = draw(state)
    expect(screen).toMatch(/❯ 2 +✔ started/)
    expect(screen).toMatch(/deploy 2 +signed by ada/)
    const odd = play(state, {
      type: "app-view",
      server: "prod",
      app: "demo",
      deploys: [
        { sequence: 6, outcome: "sent", at: dayAt(0, 22, 1) },
        { sequence: 5, outcome: "start_failed", at: dayAt(0, 22, 0) },
      ],
      secrets: [],
    })
    expect(draw(odd)).toMatch(/6 +! no answer recorded/)
    expect(draw(odd)).toMatch(/5 +✖ did not start/)
  })

  test("x asks before removing, worded with the secret, with enter and esc", () => {
    const asking = play(
      boardApp(),
      key({ kind: "tab" }),
      key({ kind: "down" }),
      text("x")
    )
    const screen = draw(asking)
    expect(screen).toContain("╭─ Remove SESSION_KEY? ─")
    expect(words(screen)).toContain(
      "demo on prod keeps it until the next deploy. The removal is signed now."
    )
    expect(screen).toContain("enter remove it  esc cancel")
    expect(lastLine(screen)).toBe("enter remove it  esc cancel")
  })

  test("the note names each secret when several changed, and is not shown when none did or nothing was deployed", () => {
    const secrets = [
      { name: "A", version: 2, removed: false, afterDeploy: true },
      { name: "B", version: 1, removed: true, afterDeploy: true },
      { name: "C", version: 1, removed: false, afterDeploy: true },
    ]
    expect(changedNote(secrets, 4)).toBe(
      "A, B and C changed after deploy 4. They take effect on the next deploy."
    )
    expect(changedNote([secrets[1]!], 4)).toBe(
      "B was removed after deploy 4. It takes effect on the next deploy."
    )
    expect(changedNote(secrets, undefined)).toBeUndefined()
    expect(
      changedNote(
        [{ name: "A", version: 1, removed: false, afterDeploy: false }],
        4
      )
    ).toBeUndefined()
  })

  test("fits 80 by 24", () => {
    fits(draw(boardApp({ columns: 80, rows: 24 }), 80, 24), 80, 24)
  })
})

describe("what the reducer keeps for these screens", () => {
  test("a server's apps read again keep the selected app selected, wherever its row moved", () => {
    const onApi = play(boardHome(), key({ kind: "down" }))
    expect(top(onApi)).toMatchObject({ name: "home", server: 0, app: 1 })
    const apps = BOARD_TEAM.servers[0]!.apps
    // A deploy of api moves it to the top.
    const moved = play(onApi, {
      type: "server-apps",
      server: "prod",
      apps: [{ ...apps[1]!, deploy: 13 }, apps[0]!, apps[2]!],
    })
    expect(top(moved)).toMatchObject({ server: 0, app: 0 })
    expect(moved.team?.servers[0]?.apps[0]).toMatchObject({
      name: "api",
      deploy: 13,
    })
    // Another server's apps leave the selection alone; an unknown server changes nothing.
    expect(
      top(play(onApi, { type: "server-apps", server: "staging", apps: [] }))
    ).toMatchObject({ app: 1 })
    expect(
      play(onApi, { type: "server-apps", server: "nowhere", apps: [] })
    ).toEqual(onApi)
  })

  test("whether a server answered, and why not, is kept until it answers again", () => {
    const gone = play(boardHome(), {
      type: "server-reached",
      server: "staging",
      reachable: false,
      problem: "why",
    })
    expect(gone.team?.servers[1]).toMatchObject({
      reachable: false,
      problem: "why",
    })
    expect(gone.team?.servers[0]).toMatchObject({ reachable: true })
    const back = play(gone, {
      type: "server-reached",
      server: "staging",
      reachable: true,
      problem: "ignored",
    })
    expect(back.team?.servers[1]).toMatchObject({
      reachable: true,
      problem: undefined,
    })
  })

  test("a deploy keeps what its summary shows, and how and when it ended", () => {
    const state = play(boardDeploy(), {
      type: "deploy-ended",
      outcome: "start_failed",
      notice: { tone: "error", text: "it did not start" },
      at: 123,
    })
    expect(state.deploy).toMatchObject({
      from: "~/code/demo/compose.yaml",
      replaces: 4,
      secretNames: ["DATABASE_URL", "SESSION_KEY"],
      running: false,
      outcome: "start_failed",
      endedAt: 123,
      result: { tone: "error", text: "it did not start" },
    })
  })
})
