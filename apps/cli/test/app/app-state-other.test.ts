/**
 * The app's state: setting a secret, remembering the folder, help, a profile
 * that does not verify, a window that is too small, other events, and reading
 * keys from Ink.
 */
import { describe, expect, test } from "bun:test"

import { toAppKey } from "../../src/app/keys"
import { top } from "../../src/app/state/reading"
import { initialState, update } from "../../src/app/state/state"
import { RUNNER_LINES } from "../../src/app/state/types"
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
  ALL_KEYS,
  describeKey,
  expectIgnored,
  effectsOf,
  screenAfter,
} from "./app-state-helpers"

describe("setting a secret", () => {
  const naming = () => play(onApp(), text("s")).state

  test("letters type into the name; enter opens the hidden prompt", () => {
    const named = play(naming(), ...typing("API_KEYq"), K.backspace).state
    expect(top(named)).toMatchObject({
      question: "name",
      secretName: "API_KEY",
    })
    expect(top(play(named, K.enter).state)).toMatchObject({
      question: "value",
      secretName: "API_KEY",
    })
  })

  test("while the hidden prompt is open the app acts on no key: q does not quit, letters are not commands", () => {
    const prompt = play(naming(), ...typing("API_KEY"), K.enter).state
    for (const event of [
      ...ALL_KEYS.filter((e) => describeKey(e) !== describeKey(K.esc)),
      text("q"),
    ]) {
      expect(update(prompt, event)).toEqual({ state: prompt, effects: [] })
    }
  })

  test("Ctrl-C in the hidden prompt cancels the prompt only; esc cancels setting the secret", () => {
    const prompt = play(naming(), ...typing("API_KEY"), K.enter).state
    const cancelled = play(prompt, K.ctrlC)
    expect(cancelled.effects).toEqual([])
    expect(cancelled.state.exiting).toBe(false)
    expect(top(cancelled.state)).toMatchObject({
      name: "set-secret",
      question: "name",
      secretName: "API_KEY",
    })
    expect(screenAfter(prompt, K.esc)).toMatchObject({ name: "app" })
  })

  test("a value stored returns to the app with a line; a value refused opens the prompt again", () => {
    const prompt = play(naming(), ...typing("API_KEY"), K.enter).state
    const saved = play(prompt, {
      type: "secret-saved",
      notice: { tone: "success", text: "API_KEY set." },
    }).state
    expect(top(saved)).toMatchObject({ name: "app" })
    expect(saved.notice).toEqual({ tone: "success", text: "API_KEY set." })
    const refused = play(prompt, {
      type: "secret-refused",
      notice: { tone: "error", text: "That value has more than one line." },
    }).state
    expect(top(refused)).toMatchObject({
      name: "set-secret",
      question: "value",
    })
  })

  test("before a deploy, each missing name is asked in turn, then the deploy goes on", () => {
    const missing = play(onApp(), {
      type: "missing-values",
      server: "prod",
      app: "demo",
      names: ["DATABASE_URL", "SESSION_KEY"],
    }).state
    expect(top(missing)).toMatchObject({
      name: "set-secret",
      missing: ["DATABASE_URL", "SESSION_KEY"],
      at: 0,
      question: "value",
    })
    const first = play(missing, {
      type: "secret-saved",
      notice: { tone: "success", text: "set" },
    }).state
    expect(top(first)).toMatchObject({ at: 1, question: "value" })
    const last = play(first, {
      type: "secret-saved",
      notice: { tone: "success", text: "set" },
    })
    expect(top(last.state)).toMatchObject({ name: "app" })
    expect(last.effects).toEqual([
      {
        kind: "deploy-continue",
        server: "prod",
        app: "demo",
        answer: "values-set",
      },
    ])
  })

  test("before a deploy, esc and Ctrl-C at the prompt close it only, back to the list, and sign nothing", () => {
    const missing = play(onApp(), {
      type: "missing-values",
      server: "prod",
      app: "demo",
      names: ["A", "B"],
    }).state
    for (const close of [K.esc, K.ctrlC]) {
      const closed = play(missing, close)
      expect(closed.effects).toEqual([])
      expect(closed.state.question).toBeUndefined()
      expect(top(closed.state)).toMatchObject({
        name: "set-secret",
        question: undefined,
        missing: ["A", "B"],
      })
    }
    const listed = play(missing, K.esc).state
    expect(screenAfter(listed, K.down)).toMatchObject({ at: 1 })
    expect(screenAfter(listed, K.down, K.enter)).toMatchObject({
      at: 1,
      question: "value",
    })
    expectIgnored(listed, [K.up, K.down, K.enter, K.esc, text("?")])
  })

  test("before a deploy, esc on the list asks; y deploys without the values not set, n or esc deploys nothing and says so", () => {
    const missing = play(onApp(), {
      type: "missing-values",
      server: "prod",
      app: "demo",
      names: ["A", "B"],
    }).state
    const asked = play(missing, K.esc, K.esc)
    expect(asked.effects).toEqual([])
    expect(asked.state.question).toEqual({
      kind: "skip-values",
      server: "prod",
      app: "demo",
      names: ["A", "B"],
    })
    const yes = play(asked.state, text("y"))
    expect(yes.effects).toEqual([
      {
        kind: "deploy-continue",
        server: "prod",
        app: "demo",
        answer: "skip-values",
      },
    ])
    expect(top(yes.state)).toMatchObject({ name: "app" })
    expect(yes.state.question).toBeUndefined()
    for (const no of [text("n"), K.esc]) {
      const step = play(asked.state, no)
      expect(step.effects).toEqual([])
      expect(top(step.state)).toMatchObject({ name: "app" })
      expect(step.state.question).toBeUndefined()
      expect(step.state.notice).toEqual({
        tone: "info",
        text: "Nothing was deployed.",
      })
    }
    // q does nothing in a question; Ctrl-C still quits.
    expect(update(asked.state, text("q"))).toEqual({
      state: asked.state,
      effects: [],
    })
    expect(update(asked.state, K.ctrlC).effects).toEqual([{ kind: "exit" }])
    expectIgnored(asked.state, [K.esc, text("n")])
  })
})

describe("remembering the folder", () => {
  test("enter writes zekno.json and deploys, n deploys without it, esc cancels; q does nothing in a question", () => {
    const asked = play(onApp(), {
      type: "ask-remember-folder",
      server: "prod",
      app: "demo",
      compose: "compose.yaml",
    }).state
    expect(asked.question).toEqual({
      kind: "remember-folder",
      server: "prod",
      app: "demo",
      compose: "compose.yaml",
    })
    expect(effectsOf(asked, K.enter)).toEqual([
      {
        kind: "deploy-continue",
        server: "prod",
        app: "demo",
        answer: "write-link",
      },
    ])
    expect(effectsOf(asked, text("n"))).toEqual([
      {
        kind: "deploy-continue",
        server: "prod",
        app: "demo",
        answer: "skip-link",
      },
    ])
    expect(play(asked, K.esc)).toEqual({
      state: { ...asked, question: undefined },
      effects: [],
    })
    expect(update(asked, text("q"))).toEqual({ state: asked, effects: [] })
    expect(update(asked, K.ctrlC).effects).toEqual([{ kind: "exit" }])
    expectIgnored(asked, [K.enter, K.esc, text("n")])
  })
})

describe("help", () => {
  test("? opens help on every screen that has keys; esc closes it, back where it was opened", () => {
    for (const state of [
      home(),
      onApp(),
      deploying(),
      onLogs(),
      play(home(), text("a"), ...typing("h"), K.enter, ...typing("n"), K.enter)
        .state,
    ]) {
      const opened = play(state, text("?")).state
      expect(top(opened)).toEqual({ name: "help" })
      expect(play(opened, K.esc).state.stack).toEqual(state.stack)
    }
  })

  test("on help only esc, q and Ctrl-C do anything", () => {
    const help = play(home(), text("?")).state
    expectIgnored(help, [K.esc])
  })
})

describe("the profile that does not verify", () => {
  test("there is no action but quit", () => {
    const state = initialState(
      { kind: "profile-error", reason: "No.", folder: "~/.zekno" },
      SIZE
    )
    expectIgnored(state, [])
    expect(effectsOf(state, text("q"))).toEqual([{ kind: "exit" }])
    expect(effectsOf(state, K.ctrlC)).toEqual([{ kind: "exit" }])
  })
})

describe("a window that is too small", () => {
  test("below 80 by 24 only q and Ctrl-C do anything, and the screen underneath is kept", () => {
    for (const size of [
      { columns: 79, rows: 30 },
      { columns: 100, rows: 23 },
    ]) {
      const small = play(onApp(), { type: "resize", ...size }).state
      expectIgnored(small, [])
      expect(effectsOf(small, text("q"))).toEqual([{ kind: "exit" }])
      const roomy = play(small, { type: "resize", columns: 80, rows: 24 }).state
      expect(top(roomy)).toEqual(top(onApp()))
      expect(screenAfter(roomy, K.tab)).toMatchObject({ pane: "secrets" })
    }
  })

  test("q while too small still waits for a deploy", () => {
    const small = play(
      deploying(),
      { type: "resize", columns: 40, rows: 10 },
      text("q")
    ).state
    expect(small.quitting).toBe(true)
    expect(small.exiting).toBe(false)
  })
})

describe("other events", () => {
  test("a new team keeps each selection inside its list", () => {
    const onApi = play(home(), K.right, K.down).state
    const fewer = play(onApi, {
      type: "team",
      team: {
        ...TEAM,
        servers: [{ ...TEAM.servers[0]!, apps: [TEAM.servers[0]!.apps[0]!] }],
      },
    }).state
    expect(top(fewer)).toMatchObject({ server: 0, app: 0 })
  })

  test("what runners write on standard error is kept, the last 200 lines", () => {
    const lines = Array.from(
      { length: RUNNER_LINES + 5 },
      (_, n) => ({ type: "runner-line", line: `${n}` }) as const
    )
    const state = play(home(), ...lines).state
    expect(state.runnerLines).toHaveLength(RUNNER_LINES)
    expect(state.runnerLines.at(-1)).toBe(`${RUNNER_LINES + 4}`)
  })

  test("opening a screen clears a line about something done elsewhere", () => {
    const noticed = play(home(), {
      type: "notice",
      notice: { tone: "info", text: "x" },
    }).state
    expect(noticed.notice).toBeDefined()
    expect(play(noticed, text("?")).state.notice).toBeUndefined()
  })
})

describe("reading keys from Ink", () => {
  const none = {}
  test("arrows, tab, enter, esc, backspace and Ctrl-C", () => {
    expect(toAppKey("", { upArrow: true })).toEqual({ kind: "up" })
    expect(toAppKey("", { downArrow: true })).toEqual({ kind: "down" })
    expect(toAppKey("", { leftArrow: true })).toEqual({ kind: "left" })
    expect(toAppKey("", { rightArrow: true })).toEqual({ kind: "right" })
    expect(toAppKey("", { tab: true })).toEqual({ kind: "tab" })
    expect(toAppKey("\r", { return: true })).toEqual({ kind: "enter" })
    expect(toAppKey("", { escape: true })).toEqual({ kind: "escape" })
    expect(toAppKey("", { backspace: true })).toEqual({ kind: "backspace" })
    expect(toAppKey("", { delete: true })).toEqual({ kind: "backspace" })
    expect(toAppKey("c", { ctrl: true })).toEqual({ kind: "ctrl-c" })
  })

  test("letters and pastes are text; other control and Alt keys are ignored", () => {
    expect(toAppKey("q", none)).toEqual({ kind: "text", text: "q" })
    expect(toAppKey("deploy@host", none)).toEqual({
      kind: "text",
      text: "deploy@host",
    })
    expect(toAppKey("x", { ctrl: true })).toBeUndefined()
    expect(toAppKey("d", { meta: true })).toBeUndefined()
    expect(toAppKey("", none)).toBeUndefined()
  })

  test("pieces of a terminal's late answer to the background question are never taken as keys", () => {
    // How Ink splits an answer to OSC 11 and DA1 that arrives after the app started (checked against Ink 8).
    expect(toAppKey("]", { meta: true })).toBeUndefined()
    expect(toAppKey("11;rgb:0b0b/0d0d/1010\x07", none)).toBeUndefined()
    expect(toAppKey("11;rgb:ffff/ffff/ffff", none)).toBeUndefined()
    expect(toAppKey("\\", { meta: true })).toBeUndefined()
    expect(toAppKey("[?62;22c", none)).toBeUndefined()
  })
})
