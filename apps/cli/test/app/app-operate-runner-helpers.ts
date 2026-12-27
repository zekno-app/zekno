/**
 * What app-operate-runner.test.tsx and app-operate-secrets.test.tsx share: the
 * app opened on a test machine with no terminal, against a real runner process
 * with the stand-in Docker, and the steps their tests repeat.
 */
import { expect } from "bun:test"
import { type Key } from "ink"

import { waitFor } from "../../../runner/test/support/helpers"
import { createStore } from "../../src/app/app"
import { createEffects, type Effects } from "../../src/app/effects/effects"
import { loadStart } from "../../src/app/effects/profile"
import { emptyHiddenValue, hiddenPromptKey } from "../../src/app/hidden-prompt"
import type { AppKey } from "../../src/app/keys"
import { top } from "../../src/app/state/reading"
import { initialState } from "../../src/app/state/state"
import { type OpDeps } from "../../src/cli/context"
import { ready } from "../support/helpers"
import { key, text, draw, type Machine } from "./app-operate-helpers"

/** The effects of every app a test opened: closed after each test, so no runner a test reached is left running. */
const opened: Effects[] = []
/** Closes them: each test file calls it after each test. */
export async function closeOpened() {
  await Promise.all(opened.splice(0).map((effects) => effects.close()))
}

/** The app on a test machine, without a terminal: the reducer, the effects, and the window drawn on request. */
export function openApp(
  m: Machine,
  start: Awaited<ReturnType<typeof loadStart>>,
  deps: OpDeps = m.deps
) {
  const failures: unknown[] = []
  let effects: Effects | undefined
  const store = createStore(
    initialState(start, { columns: 100, rows: 30 }),
    (effect) => {
      if (effect.kind !== "exit") effects!.run(effect)
    }
  )
  effects = createEffects(deps, store.dispatch, (error) => failures.push(error))
  opened.push(effects)
  const held = emptyHiddenValue()
  return {
    store,
    effects,
    failures,
    get state() {
      return store.get()
    },
    press: (...keys: AppKey[]) => keys.forEach((k) => store.dispatch(key(k))),
    type: (value: string) =>
      [...value].forEach((char) => store.dispatch(text(char))),
    /** One key press or paste at the hidden prompt, as app.tsx hands it over. */
    hidden: (input: string, k: Partial<Key> = {}) =>
      hiddenPromptKey(
        held,
        input,
        k,
        store.get(),
        store.dispatch,
        effects!.saveSecret
      ),
    draw: () => draw(store.get()),
    until: (ready: () => boolean, what: string) => waitFor(ready, what),
  }
}
export type App = ReturnType<typeof openApp>

/**
 * A machine with demo deployed once, the folder linked to demo on dev (so `d`
 * deploys it without asking to remember it), and the app open on Home with
 * demo selected.
 */
export async function onHome(
  prepare?: (m: Machine) => Promise<void>,
  options: { linked?: boolean } = {}
) {
  const m = await ready()
  expect(await m.zekno("deploy", "--app", "demo", "--server", "dev")).toBe(0)
  if (options.linked !== false)
    expect(await m.zekno("link", "--app", "demo", "--server", "dev")).toBe(0)
  await prepare?.(m)
  const app = openApp(m, await loadStart(m.deps))
  app.press({ kind: "right" })
  return { m, app }
}

/**
 * Presses d, and goes ahead without the value compose.yaml expects and no
 * secret gives (GREETING): esc closes the prompt, esc on the list asks
 * whether to deploy without it, and y says yes (board "Set a secret").
 */
export async function deployKey(app: App) {
  app.type("d")
  await app.until(
    () => top(app.state).name === "set-secret",
    "the values compose.yaml expects"
  )
  expect(top(app.state)).toMatchObject({
    name: "set-secret",
    missing: ["GREETING"],
    file: "compose.yaml",
  })
  app.press({ kind: "escape" }, { kind: "escape" })
  expect(app.state.question).toEqual({
    kind: "skip-values",
    server: "dev",
    app: "demo",
    names: ["GREETING"],
  })
  app.type("y")
}

/** Opens demo's screen and waits for its history. */
export async function openDemo(app: App) {
  app.press({ kind: "enter" })
  await app.until(() => app.state.appView?.app === "demo", "demo's history")
}

export const ended = (app: App) =>
  app.until(() => app.state.deploy?.running === false, "the deploy to end")
