/**
 * The app's state: quitting, live logs, the first run and adding a server.
 * Start, Home, the app screen and a deploy in progress are in
 * app-state.test.ts.
 */
import { describe, expect, test } from "bun:test"

import { top } from "../../src/app/state/reading"
import { initialState, update } from "../../src/app/state/state"
import { LOG_LINES } from "../../src/app/state/types"
import {
  SIZE,
  TEAM,
  home,
  play,
  text,
  K,
  typing,
  onApp,
  deploying,
  onLogs,
  expectIgnored,
  effectsOf,
  screenAfter,
} from "./app-state-helpers"

describe("quitting", () => {
  test("q and Ctrl-C quit at once when nothing is in progress", () => {
    for (const state of [
      home(),
      onApp(),
      onLogs(),
      play(home(), text("?")).state,
    ]) {
      for (const quit of [text("q"), K.ctrlC]) {
        const step = update(state, quit)
        expect(step.effects).toEqual([{ kind: "exit" }])
        expect(step.state.exiting).toBe(true)
        expect(update(step.state, text("?"))).toEqual({
          state: step.state,
          effects: [],
        })
      }
    }
  })

  test("a deploy that has ended does not hold the app open", () => {
    const ended = play(deploying(), {
      type: "deploy-ended",
      outcome: "started",
      notice: { tone: "success", text: "done" },
    }).state
    expect(update(ended, text("q")).effects).toEqual([{ kind: "exit" }])
  })
})

describe("live logs", () => {
  test("f pauses and resumes following", () => {
    expect(screenAfter(onLogs(), text("f"))).toMatchObject({ following: false })
    expect(screenAfter(onLogs(), text("f"), text("f"))).toMatchObject({
      following: true,
    })
  })

  test("1–9 show one service in the order they appeared, 0 shows all; a number with no service does nothing", () => {
    expect(screenAfter(onLogs(), text("1"))).toMatchObject({ service: "web" })
    expect(screenAfter(onLogs(), text("2"))).toMatchObject({
      service: "worker",
    })
    expect(screenAfter(onLogs(), text("2"), text("0"))).toMatchObject({
      service: undefined,
    })
    const state = onLogs()
    expect(update(state, text("9"))).toEqual({ state, effects: [] })
  })

  test("/ opens the filter: letters type into it, enter keeps it, esc clears it", () => {
    const open = play(onLogs(), text("/")).state
    expect(top(open)).toMatchObject({ filtering: true, filter: "" })
    // Letters that are keys elsewhere, q included, type into the filter.
    const typed = play(open, ...typing("q?fd/1"), K.backspace).state
    expect(top(typed)).toMatchObject({ filtering: true, filter: "q?fd/" })
    expect(typed.exiting).toBe(false)
    expect(screenAfter(typed, K.enter)).toMatchObject({
      filtering: false,
      filter: "q?fd/",
    })
    expect(screenAfter(typed, K.esc)).toMatchObject({
      name: "logs",
      filtering: false,
      filter: "",
    })
    expect(update(typed, K.ctrlC).effects).toEqual([{ kind: "exit" }])
  })

  test("↑ ↓ scroll back and forward, never past the ends", () => {
    expect(screenAfter(onLogs(), K.up, K.up)).toMatchObject({ scroll: 2 })
    expect(screenAfter(onLogs(), K.up, K.up, K.up, K.up)).toMatchObject({
      scroll: 2,
    })
    expect(screenAfter(onLogs(), K.up, K.down, K.down)).toMatchObject({
      scroll: 0,
    })
  })

  test("esc goes back and stops following; at most 2000 lines are kept", () => {
    const back = play(onLogs(), K.esc)
    expect(top(back.state)).toMatchObject({ name: "app" })
    expect(back.effects).toEqual([{ kind: "stop-logs" }])
    const many = Array.from({ length: LOG_LINES + 10 }, (_, n) => ({
      time: "2026-11-14T21:52:03Z",
      service: "web",
      line: `${n}`,
    }))
    const kept = top(play(onLogs(), { type: "log-lines", lines: many }).state)
    expect(kept.name === "logs" && kept.lines.length).toBe(LOG_LINES)
  })

  test("a dropped connection is shown, and enter reconnects", () => {
    const dropped = play(onLogs(), { type: "logs-dropped" }).state
    expect(top(dropped)).toMatchObject({ dropped: true })
    const again = play(dropped, K.enter)
    expect(again.effects).toEqual([
      { kind: "logs", server: "prod", app: "demo" },
    ])
    expect(top(again.state)).toMatchObject({ dropped: false })
  })

  test("keys the logs screen does not use are ignored", () => {
    expectIgnored(onLogs(), [
      K.up,
      K.esc,
      text("f"),
      text("/"),
      text("0"),
      text("1"),
      text("2"),
      text("?"),
    ])
  })
})

describe("first run", () => {
  const welcome = () => initialState({ kind: "no-team" }, SIZE)

  test("letters type into the name, q and ? included; enter creates the key", () => {
    const typed = play(
      welcome(),
      ...typing("Ada q?"),
      K.backspace,
      K.backspace,
      K.backspace
    ).state
    expect(top(typed)).toEqual({
      name: "welcome",
      value: "Ada",
      creating: false,
    })
    const created = play(typed, K.enter)
    expect(created.effects).toEqual([{ kind: "create-key", name: "Ada" }])
    expect(top(created.state)).toEqual({
      name: "welcome",
      value: "Ada",
      creating: true,
    })
  })

  test("enter with no name does nothing; a pasted name followed by Enter is taken", () => {
    expect(effectsOf(welcome(), K.enter)).toEqual([])
    expect(effectsOf(welcome(), ...typing("   "), K.enter)).toEqual([])
    expect(effectsOf(welcome(), text("Ada Lovelace\r"))).toEqual([
      { kind: "create-key", name: "Ada Lovelace" },
    ])
  })

  test("esc and Ctrl-C quit, as the board says", () => {
    expect(effectsOf(welcome(), K.esc)).toEqual([{ kind: "exit" }])
    expect(effectsOf(welcome(), K.ctrlC)).toEqual([{ kind: "exit" }])
  })

  test("once the key is created, adding a server follows, with Home underneath", () => {
    const state = play(welcome(), ...typing("Ada"), K.enter, {
      type: "team-created",
      team: { ...TEAM, servers: [] },
    }).state
    expect(state.stack.map((screen) => screen.name)).toEqual([
      "home",
      "add-server",
    ])
  })

  test("if creating the key failed, the name can be tried again", () => {
    const state = play(welcome(), ...typing("Ada"), K.enter, {
      type: "failed",
      notice: { tone: "error", text: "The keychain said no." },
    }).state
    expect(top(state)).toEqual({
      name: "welcome",
      value: "Ada",
      creating: false,
    })
    expect(state.notice).toEqual({
      tone: "error",
      text: "The keychain said no.",
    })
  })
})

describe("adding a server", () => {
  const adding = () => play(home(), text("a")).state

  test("the destination, then the name; letters type into each; enter on both starts it", () => {
    const named = play(
      adding(),
      ...typing("deploy@203.0.113.7"),
      K.enter,
      ...typing("prod-2q"),
      K.backspace
    )
    expect(top(named.state)).toMatchObject({
      step: "name",
      destination: "deploy@203.0.113.7",
      serverName: "prod-2",
    })
    const started = play(named.state, K.enter)
    expect(started.effects).toEqual([
      { kind: "add-server", destination: "deploy@203.0.113.7", name: "prod-2" },
    ])
    expect(top(started.state)).toMatchObject({ step: "working" })
  })

  test("enter on an empty answer does nothing; esc cancels", () => {
    expect(screenAfter(adding(), K.enter)).toMatchObject({
      name: "add-server",
      step: "destination",
    })
    expect(screenAfter(adding(), ...typing("x"), K.esc)).toMatchObject({
      name: "home",
    })
    expect(screenAfter(adding(), ...typing("x"), K.enter, K.esc)).toMatchObject(
      { name: "home" }
    )
  })

  test("while it works, o shows the details and esc goes back", () => {
    const working = play(
      adding(),
      ...typing("h"),
      K.enter,
      ...typing("n"),
      K.enter
    ).state
    expect(screenAfter(working, text("o"))).toMatchObject({ output: true })
    expect(screenAfter(working, K.esc)).toMatchObject({ name: "home" })
    expectIgnored(working, [K.esc, text("o"), text("?")])
  })

  test("when it is done the screen stays, with the server code, until enter or esc; then Home with the new server selected and a line says so; when it fails the details can be fixed", () => {
    const working = play(
      adding(),
      ...typing("h"),
      K.enter,
      ...typing("n"),
      K.enter,
      { type: "add-started", destination: "h", name: "n", local: false },
      { type: "add-code", code: "ABCD-EFGH" }
    ).state
    const notice = {
      tone: "success",
      text: "Connected n and added it to the signed team list.",
    } as const
    const added = play(working, {
      type: "server-added",
      team: TEAM,
      notice,
      code: "ABCD-EFGH",
    }).state
    // The code is in its panel (FR-013): nothing is said on a line yet.
    expect(top(added)).toMatchObject({
      name: "add-server",
      step: "done",
      destination: "h",
      serverName: "n",
    })
    expect(added.adding).toMatchObject({
      running: false,
      serverCode: "ABCD-EFGH",
    })
    expect(added.notice).toBeUndefined()
    // Only enter and esc do anything; ? opens help and esc there comes back to it.
    expectIgnored(added, [K.enter, K.esc, text("?")])
    expect(top(play(added, text("?"), K.esc).state)).toMatchObject({
      name: "add-server",
      step: "done",
    })
    for (const leave of [K.enter, K.esc]) {
      const back = play(added, leave).state
      expect(top(back)).toEqual({
        name: "home",
        pane: "servers",
        server: TEAM.servers.length - 1,
        app: 0,
      })
      expect(back.notice).toEqual(notice)
    }
    // Left with esc while it worked, the panel was not seen: the line on Home gives the code.
    const left = play(working, K.esc, {
      type: "server-added",
      team: TEAM,
      notice,
      code: "ABCD-EFGH",
    }).state
    expect(top(left)).toMatchObject({
      name: "home",
      server: TEAM.servers.length - 1,
    })
    expect(left.notice).toEqual({
      tone: "success",
      text: "Connected n and added it to the signed team list. Server code ABCD-EFGH.",
    })
    const failed = play(working, {
      type: "failed",
      notice: { tone: "error", text: "No." },
    }).state
    expect(top(failed)).toMatchObject({
      name: "add-server",
      step: "destination",
      destination: "h",
      serverName: "n",
    })
  })
})
