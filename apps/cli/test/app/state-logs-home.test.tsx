/**
 * User Story 3, the CLI's side: whether each app is running, on Home, on the
 * app screen and in `zekno status`; and an app's logs, on the logs screen
 * and in `zekno logs` (tasks T038 to T042).
 *
 * This file: state on Home and the app screen. The tests are in seven files:
 * state-logs.test.tsx (whether an app is running), state-logs-home.test.tsx
 * (Home and the app screen), state-logs-screen.test.tsx (the logs screen),
 * state-logs-runner.test.tsx (logs against a real runner),
 * state-logs-again.test.tsx and state-logs-again-limits.test.tsx (what is read
 * again while the app is open), and state-logs-command.test.tsx (`zekno logs`).
 */
import { afterEach, describe, expect, test } from "bun:test"

import { refreshAllowed } from "../../src/app/state/reading"
import { initialState, update } from "../../src/app/state/state"
import type { DeployRow } from "../../src/shared/views"
import {
  closeOpened,
  play,
  effectsOf,
  key,
  text,
  K,
  typing,
  draw,
  fits,
  TEAM,
  SIZE,
  home,
  states,
  at,
  onLogs,
} from "./state-logs-helpers"

afterEach(closeOpened)

describe("state on Home and the app screen (boards 'Home' and 'One app')", () => {
  test("each app's state by a word and a symbol, on Home at 100 and at 80 columns", () => {
    const state = play(home(), states)
    const screen = draw(state)
    expect(screen).toMatch(/❯ demo +4 +● running/)
    // The board's state column has no room for `● partly running` at 100 columns: it is cut at a word, never in one.
    expect(screen).toMatch(/ {3}api +12 +● partly +│/)
    expect(screen).not.toContain("● partly r")
    expect(screen).toMatch(/ {3}worker +3 +● stopped/)
    const narrow = draw(play(home({ columns: 80, rows: 24 }), states), 80, 24)
    expect(narrow).toMatch(/❯ demo +4 +● running/)
    expect(narrow).toMatch(/ {3}worker +3 +● stopped/)
    fits(narrow, 80, 24)
    // Another server's apps are not touched; an app the runner did not name is unknown.
    expect(play(home(), states).team?.servers[1]?.apps[0]?.state).toBe(
      "unknown"
    )
    expect(
      play(home(), {
        type: "app-states",
        server: "prod",
        states: { demo: "running" },
      }).team?.servers[0]?.apps.map((app) => app.state)
    ).toEqual(["running", "unknown", "unknown"])
  })

  test("a server that cannot be reached has every app's state unknown; its history, read again, keeps the last known state", () => {
    const known = play(home(), states)
    const gone = play(known, {
      type: "server-reached",
      server: "prod",
      reachable: false,
      problem: "no route",
    })
    expect(gone.team?.servers[0]?.apps.map((app) => app.state)).toEqual([
      "unknown",
      "unknown",
      "unknown",
    ])
    expect(draw(gone)).toMatch(/❯ demo +4 +● unknown/)
    const reread = play(known, {
      type: "server-apps",
      server: "prod",
      apps: TEAM.servers[0]!.apps,
    })
    expect(reread.team?.servers[0]?.apps.map((app) => app.state)).toEqual([
      "running",
      "partly running",
      "stopped",
    ])
  })

  test("the app screen: the state in its header, and `● running now` on the deploy that runs, only while it runs", () => {
    const opened = play(home(), states, K.enter, {
      type: "app-view",
      server: "prod",
      app: "demo",
      deploys: [
        { sequence: 5, outcome: "sent", at: at(50) },
        { sequence: 4, outcome: "started", at: at(40) },
        { sequence: 3, outcome: "started", at: at(30), rollbackTo: 1 },
      ],
      secrets: [],
    })
    const screen = draw(opened)
    expect(screen.split("\n")[2]!.trimEnd()).toMatch(/● running deploy 4$/)
    expect(screen).toMatch(/4 +● running now/)
    expect(screen).toMatch(/5 +! no answer recorded/)
    expect(screen).toMatch(/3 +✔ started, a rollback to 1/)
    const stopped = draw(
      play(opened, {
        type: "app-states",
        server: "prod",
        states: { demo: "stopped" },
        accepted: { demo: 4 },
      })
    )
    expect(stopped.split("\n")[2]!.trimEnd()).toMatch(/● stopped deploy 4$/)
    expect(stopped).not.toContain("running now")
    expect(stopped).toMatch(/4 +✔ started/)
    fits(
      draw(
        update(opened, { type: "resize", columns: 80, rows: 24 }).state,
        80,
        24
      ),
      80,
      24
    )
  })

  test("`● running now` and the deploy numbers come from what the runner said: a latest deploy that did not start runs nothing (L5)", () => {
    const appScreen = (
      deploys: DeployRow[],
      accepted: Record<string, number> | undefined
    ) =>
      draw(
        play(
          home(),
          K.enter,
          {
            type: "app-view",
            server: "prod",
            app: "demo",
            deploys,
            secrets: [],
          },
          {
            type: "app-states",
            server: "prod",
            states: { demo: "running" },
            accepted,
          }
        )
      )
    // `up` for deploy 4 failed; the runner accepted it, so it holds 4, and the containers that run are not deploy 4's.
    const failed = appScreen(
      [
        { sequence: 4, outcome: "start_failed", at: at(40) },
        { sequence: 3, outcome: "started", at: at(30) },
      ],
      { demo: 4 }
    )
    expect(failed).not.toContain("running now")
    expect(failed).toMatch(/4 +✖ did not start/)
    expect(failed).toMatch(/3 +✔ started/)
    expect(failed.split("\n")[2]!.trimEnd()).toMatch(/● running deploy 4$/)
    // Deploy 5 never reached the runner, which still holds 4: 4 is the one running now.
    const unsent = appScreen(
      [
        { sequence: 5, outcome: "sent", at: at(50) },
        { sequence: 4, outcome: "started", at: at(40) },
      ],
      { demo: 4 }
    )
    expect(unsent).toMatch(/4 +● running now/)
    expect(unsent).toMatch(/5 +! no answer recorded/)
    // The runner holds a deploy this machine did not send: none of these is running now, and the header says which it holds.
    const elsewhere = appScreen(
      [{ sequence: 4, outcome: "started", at: at(40) }],
      { demo: 6 }
    )
    expect(elsewhere).not.toContain("running now")
    expect(elsewhere.split("\n")[2]!.trimEnd()).toMatch(/● running deploy 6$/)
    // Before the runner has said which deploy it holds, nothing is marked.
    expect(
      appScreen([{ sequence: 4, outcome: "started", at: at(40) }], undefined)
    ).not.toContain("running now")

    // Home: the deploy column is the runner's number once it has said, and this machine's again once the server cannot be reached.
    const read = play(home(), {
      ...states,
      accepted: { demo: 6, api: 12, worker: 3 },
    })
    expect(draw(read)).toMatch(/❯ demo +6 +● running/)
    const lost = play(read, {
      type: "server-reached",
      server: "prod",
      reachable: false,
      problem: "no route",
    })
    expect(draw(lost)).toMatch(/❯ demo +4 +● unknown/)
    // A deploy from the app that the runner accepted is its number at once, whether or not the app started.
    const deployedNow = play(
      read,
      { type: "deploy-started", server: "prod", app: "demo", at: 0 },
      { type: "deploy-stage", stage: "checked", sequence: 7, secrets: 0 },
      {
        type: "deploy-ended",
        outcome: "start_failed",
        notice: { tone: "error", text: "x" },
        at: 1,
      }
    )
    expect(deployedNow.team?.servers[0]?.apps[0]?.accepted).toBe(7)
  })

  test("every 5 seconds Home reads every server and the app screen its own; never with a question open, nor on another screen", () => {
    expect(effectsOf(home(), { type: "tick" })).toEqual([{ kind: "refresh" }])
    const onApp = play(home(), K.enter)
    expect(effectsOf(onApp, { type: "tick" })).toEqual([
      { kind: "refresh", server: "prod" },
    ])
    // A question on the app screen, the hidden prompt, a text question, and other screens.
    const asking = play(
      onApp,
      {
        type: "app-view",
        server: "prod",
        app: "demo",
        deploys: [],
        secrets: [{ name: "A", version: 1, removed: false }],
      },
      key({ kind: "tab" }),
      text("x")
    )
    expect(asking.question?.kind).toBe("remove-secret")
    const prompting = play(onApp, text("s"), ...typing("API_KEY"), K.enter)
    const naming = play(onApp, text("s"))
    const outdated = play(
      initialState(
        {
          kind: "team",
          team: {
            ...TEAM,
            servers: [
              {
                ...TEAM.servers[0]!,
                runner: {
                  version: "0.1.0",
                  relation: "older",
                  missing: "nothing",
                },
              },
            ],
          },
        },
        SIZE
      ),
      text("u")
    )
    expect(outdated.question?.kind).toBe("update-runner")
    const filtering = play(onLogs(), text("/"))
    const small = update(home(), {
      type: "resize",
      columns: 70,
      rows: 20,
    }).state
    for (const state of [
      asking,
      prompting,
      naming,
      outdated,
      filtering,
      onLogs(),
      play(home(), text("?")),
      play(home(), text("a")),
      small,
    ]) {
      expect(refreshAllowed(state)).toBe(false)
      expect(update(state, { type: "tick" })).toEqual({ state, effects: [] })
    }
  })
})
