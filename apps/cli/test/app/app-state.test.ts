/**
 * The app's state: start, Home, the app screen and a deploy in progress.
 * Quitting, live logs, the first run and adding a server are in
 * app-state-flows.test.ts; the rest in app-state-other.test.ts.
 */
import { describe, expect, test } from "bun:test"

import { top } from "../../src/app/state/reading"
import { initialState, update } from "../../src/app/state/state"
import { type State, type TeamView } from "../../src/app/state/types"
import {
  SIZE,
  TEAM,
  home,
  play,
  text,
  K,
  onApp,
  deploying,
  ALL_KEYS,
  expectIgnored,
  effectsOf,
  screenAfter,
} from "./app-state-helpers"

describe("start", () => {
  test("a verified team opens on Home, no team on first run, a profile that does not verify on the error screen", () => {
    expect(top(home())).toEqual({
      name: "home",
      pane: "servers",
      server: 0,
      app: 0,
    })
    expect(top(initialState({ kind: "no-team" }, SIZE))).toEqual({
      name: "welcome",
      value: "",
      creating: false,
    })
    const error = initialState(
      {
        kind: "profile-error",
        reason: "The team list is wrong.",
        folder: "~/.zekno",
      },
      SIZE
    )
    expect(top(error)).toEqual({
      name: "profile-error",
      reason: "The team list is wrong.",
      folder: "~/.zekno",
    })
  })

  test("a linked folder opens with its server and app selected", () => {
    const linked = initialState(
      { kind: "team", team: TEAM, linked: { server: "prod", app: "api" } },
      SIZE
    )
    expect(top(linked)).toEqual({
      name: "home",
      pane: "apps",
      server: 0,
      app: 1,
    })
    const unknown = initialState(
      { kind: "team", team: TEAM, linked: { server: "nope", app: "api" } },
      SIZE
    )
    expect(top(unknown)).toEqual({
      name: "home",
      pane: "servers",
      server: 0,
      app: 0,
    })
  })
})

describe("Home", () => {
  test("↑ ↓ move in the focused pane and stop at the ends; the servers list ends with '+ add a server'", () => {
    expect(screenAfter(home(), K.down)).toMatchObject({ server: 1, app: 0 })
    expect(screenAfter(home(), K.down, K.down)).toMatchObject({ server: 2 })
    expect(screenAfter(home(), K.down, K.down, K.down)).toMatchObject({
      server: 2,
    })
    expect(screenAfter(home(), K.up)).toMatchObject({ server: 0 })
    expect(screenAfter(home(), K.right, K.down)).toMatchObject({
      pane: "apps",
      app: 1,
    })
    expect(screenAfter(home(), K.right, K.down, K.down)).toMatchObject({
      app: 1,
    })
  })

  test("moving to another server selects its first app", () => {
    expect(screenAfter(home(), K.right, K.down, K.left, K.down)).toMatchObject({
      pane: "servers",
      server: 1,
      app: 0,
    })
  })

  test("← → and tab move between the panes", () => {
    expect(screenAfter(home(), K.right)).toMatchObject({ pane: "apps" })
    expect(screenAfter(home(), K.right, K.left)).toMatchObject({
      pane: "servers",
    })
    expect(screenAfter(home(), K.tab)).toMatchObject({ pane: "apps" })
    expect(screenAfter(home(), K.tab, K.tab)).toMatchObject({ pane: "servers" })
  })

  test("enter on a server goes to its apps, on '+ add a server' adds one, on an app opens it", () => {
    expect(screenAfter(home(), K.enter)).toMatchObject({
      name: "home",
      pane: "apps",
    })
    expect(screenAfter(home(), K.down, K.down, K.enter)).toMatchObject({
      name: "add-server",
      step: "destination",
    })
    const opened = play(home(), K.right, K.down, K.enter)
    expect(top(opened.state)).toEqual({
      name: "app",
      server: "prod",
      app: "api",
      pane: "deploys",
      deploy: 0,
      secret: 0,
    })
    expect(opened.effects).toEqual([
      { kind: "open-app", server: "prod", app: "api" },
    ])
  })

  test("d deploys, r rolls back to the one before the latest, l logs, s sets a secret, a adds a server", () => {
    const onDemo = play(home(), K.right).state
    expect(effectsOf(onDemo, text("d"))).toEqual([
      { kind: "deploy", server: "prod", app: "demo" },
    ])
    expect(effectsOf(onDemo, text("r"))).toEqual([
      { kind: "rollback", server: "prod", app: "demo" },
    ])
    const logs = play(onDemo, text("l"))
    expect(top(logs.state)).toMatchObject({
      name: "logs",
      server: "prod",
      app: "demo",
      following: true,
    })
    expect(logs.effects).toEqual([
      { kind: "logs", server: "prod", app: "demo" },
    ])
    expect(screenAfter(onDemo, text("s"))).toMatchObject({
      name: "set-secret",
      server: "prod",
      app: "demo",
      question: "name",
      missing: [],
    })
    expect(screenAfter(onDemo, text("a"))).toMatchObject({ name: "add-server" })
  })

  test("on a server with no apps, d deploys the linked folder and r, l, s do nothing", () => {
    const staging = play(home(), K.down).state
    expect(effectsOf(staging, text("d"))).toEqual([
      { kind: "deploy", server: "staging", app: undefined },
    ])
    for (const letter of ["r", "l", "s"])
      expect(update(staging, text(letter))).toEqual({
        state: staging,
        effects: [],
      })
  })

  test("u asks before updating a runner that is out of date, and only then", () => {
    const asked = play(home(), text("u")).state
    expect(asked.question).toEqual({ kind: "update-runner", server: "prod" })
    expect(play(asked, text("u")).effects).toEqual([
      { kind: "update-runner", server: "prod" },
    ])
    expect(play(asked, text("u")).state.question).toBeUndefined()
    expect(play(asked, K.esc)).toEqual({
      state: { ...asked, question: undefined },
      effects: [],
    })
    const current = play(home(), K.down).state
    expect(update(current, text("u"))).toEqual({ state: current, effects: [] })
  })

  test("u asks about an older runner whatever it lacks, and never about a newer one, one of this version, or one not known (contracts/versions.md)", () => {
    const withRunner = (runner: TeamView["servers"][number]["runner"]): State =>
      initialState(
        {
          kind: "team",
          team: {
            ...TEAM,
            servers: [{ ...TEAM.servers[0]!, runner }, TEAM.servers[1]!],
          },
        },
        SIZE
      )
    for (const missing of ["state and logs", "some", "nothing"] as const) {
      const older = withRunner({
        version: missing === "state and logs" ? undefined : "0.0.9",
        relation: "older",
        missing,
      })
      expect(play(older, text("u")).state.question).toEqual({
        kind: "update-runner",
        server: "prod",
      })
    }
    for (const runner of [
      { version: "0.2.0", relation: "newer", missing: "nothing" } as const,
      { version: "0.1.0", relation: "same", missing: "nothing" } as const,
      undefined,
    ]) {
      const state = withRunner(runner)
      expect(update(state, text("u"))).toEqual({ state, effects: [] })
    }
    // A server that answers with a newer runner keeps it so; one that cannot be reached has no runner known.
    const newer = {
      version: "0.2.0",
      relation: "newer",
      missing: "nothing",
    } as const
    const reached = play(home(), {
      type: "server-reached",
      server: "prod",
      reachable: true,
      runner: newer,
    }).state
    expect(reached.team?.servers[0]?.runner).toEqual(newer)
    expect(update(reached, text("u"))).toEqual({ state: reached, effects: [] })
    expect(
      play(reached, {
        type: "server-reached",
        server: "prod",
        reachable: false,
        problem: "gone",
      }).state.team?.servers[0]?.runner
    ).toBeUndefined()
  })

  test("? opens help; esc on Home does nothing; keys Home does not use are ignored", () => {
    expect(screenAfter(home(), text("?"))).toEqual({ name: "help" })
    expect(update(home(), K.esc)).toEqual({ state: home(), effects: [] })
    const onDemo = play(home(), K.right).state
    expectIgnored(onDemo, [
      K.up,
      K.down,
      K.left,
      K.right,
      K.tab,
      K.enter,
      text("d"),
      text("r"),
      text("l"),
      text("s"),
      text("a"),
      text("u"),
      text("?"),
    ])
  })
})

describe("the app screen", () => {
  test("↑ ↓ move in the deploys, or in the secrets with '+ set a secret' last", () => {
    expect(screenAfter(onApp(), K.down, K.down, K.down)).toMatchObject({
      pane: "deploys",
      deploy: 2,
    })
    expect(screenAfter(onApp(), K.tab, K.down, K.down, K.down)).toMatchObject({
      pane: "secrets",
      secret: 2,
    })
  })

  test("← → and tab move between deploys and secrets", () => {
    expect(screenAfter(onApp(), K.right)).toMatchObject({ pane: "secrets" })
    expect(screenAfter(onApp(), K.right, K.left)).toMatchObject({
      pane: "deploys",
    })
    expect(screenAfter(onApp(), K.tab, K.tab)).toMatchObject({
      pane: "deploys",
    })
  })

  test("r rolls back to the selected deploy; d deploys; l logs; s sets a secret", () => {
    expect(effectsOf(onApp(), K.down, text("r"))).toEqual([
      { kind: "rollback", server: "prod", app: "demo", to: 3 },
    ])
    expect(effectsOf(onApp(), text("d"))).toEqual([
      { kind: "deploy", server: "prod", app: "demo" },
    ])
    expect(screenAfter(onApp(), text("l"))).toMatchObject({
      name: "logs",
      app: "demo",
    })
    expect(screenAfter(onApp(), text("s"))).toMatchObject({
      name: "set-secret",
      question: "name",
      secretName: "",
    })
  })

  test("x asks before removing the selected secret, only in the secrets pane and not for one already removed", () => {
    const asked = play(onApp(), K.tab, text("x")).state
    expect(asked.question).toEqual({
      kind: "remove-secret",
      server: "prod",
      app: "demo",
      name: "DATABASE_URL",
    })
    expect(play(asked, K.enter).effects).toEqual([
      {
        kind: "remove-secret",
        server: "prod",
        app: "demo",
        name: "DATABASE_URL",
      },
    ])
    expect(play(asked, K.esc).effects).toEqual([])
    expect(play(asked, K.esc).state.question).toBeUndefined()
    const inDeploys = onApp()
    expect(update(inDeploys, text("x"))).toEqual({
      state: inDeploys,
      effects: [],
    })
    const removed = play(onApp(), K.tab, K.down).state
    expect(update(removed, text("x"))).toEqual({ state: removed, effects: [] })
  })

  test("enter on a secret asks for its new value; on '+ set a secret' asks for a name", () => {
    expect(screenAfter(onApp(), K.tab, K.enter)).toMatchObject({
      name: "set-secret",
      secretName: "DATABASE_URL",
      question: "value",
    })
    expect(screenAfter(onApp(), K.tab, K.down, K.down, K.enter)).toMatchObject({
      name: "set-secret",
      secretName: "",
      question: "name",
    })
  })

  test("esc goes back to Home; keys the app screen does not use are ignored", () => {
    expect(screenAfter(onApp(), K.esc)).toMatchObject({ name: "home" })
    expectIgnored(onApp(), [
      K.up,
      K.down,
      K.left,
      K.right,
      K.tab,
      K.esc,
      text("d"),
      text("r"),
      text("l"),
      text("s"),
      text("?"),
    ])
  })

  test("before its deploys have been read, r does nothing", () => {
    const unread = play(home(), K.right, K.enter).state
    expect(update(unread, text("r"))).toEqual({ state: unread, effects: [] })
  })
})

describe("a deploy in progress", () => {
  test("starting a deploy opens its screen; o shows Docker's output; esc goes back and the deploy carries on", () => {
    const state = deploying()
    expect(top(state)).toEqual({ name: "deploy", output: false })
    expect(state.deploy).toMatchObject({
      server: "prod",
      app: "demo",
      sequence: 5,
      stage: "checked",
      running: true,
    })
    expect(screenAfter(state, text("o"))).toEqual({
      name: "deploy",
      output: true,
    })
    expect(screenAfter(state, text("o"), text("o"))).toEqual({
      name: "deploy",
      output: false,
    })
    const back = play(state, K.esc)
    expect(top(back.state)).toMatchObject({ name: "app" })
    expect(back.state.deploy?.running).toBe(true)
    expect(back.effects).toEqual([])
    expectIgnored(state, [K.esc, text("o"), text("?")])
  })

  test("the result arrives as a line on whatever screen is showing", () => {
    const state = play(deploying(), K.esc, {
      type: "deploy-ended",
      outcome: "started",
      notice: { tone: "success", text: "demo is live on prod" },
    }).state
    expect(top(state)).toMatchObject({ name: "app" })
    expect(state.notice).toEqual({
      tone: "success",
      text: "demo is live on prod",
    })
    expect(state.deploy).toMatchObject({ running: false, outcome: "started" })
  })

  test("Docker's output is kept, the last 500 lines", () => {
    const lines = Array.from(
      { length: 600 },
      (_, n) => ({ type: "deploy-progress", lines: [`line ${n}`] }) as const
    )
    const state = play(deploying(), ...lines).state
    expect(state.deploy?.lines).toHaveLength(500)
    expect(state.deploy?.lines.at(-1)).toBe("line 599")
  })

  test("q and Ctrl-C wait for the deploy, then close when it ends", () => {
    for (const quit of [text("q"), K.ctrlC]) {
      const waiting = play(deploying(), quit)
      expect(waiting.effects).toEqual([])
      expect(waiting.state.quitting).toBe(true)
      expect(waiting.state.exiting).toBe(false)
      // Nothing else is done while waiting, not even a second q.
      for (const event of [...ALL_KEYS, text("q"), K.ctrlC])
        expect(update(waiting.state, event)).toEqual({
          state: waiting.state,
          effects: [],
        })
      const ended = play(waiting.state, {
        type: "deploy-ended",
        outcome: "start_failed",
        notice: { tone: "error", text: "it did not start" },
      })
      expect(ended.effects).toEqual([{ kind: "exit" }])
      expect(ended.state.exiting).toBe(true)
    }
  })

  test("q waits from any screen, also after leaving the deploy screen", () => {
    const state = play(deploying(), K.esc, K.esc, text("q")).state
    expect(top(state)).toMatchObject({ name: "home" })
    expect(state.quitting).toBe(true)
  })

  test("d and r do nothing while a deploy is in progress", () => {
    const back = play(deploying(), K.esc).state
    expect(update(back, text("d"))).toEqual({ state: back, effects: [] })
    expect(update(back, text("r"))).toEqual({ state: back, effects: [] })
  })
})
