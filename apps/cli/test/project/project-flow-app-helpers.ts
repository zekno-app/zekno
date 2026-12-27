/**
 * What the project-flow tests of the app share: who signed a folder's
 * zekno.json, a change of the team, the app opened on a test machine with no
 * terminal, and the steps its tests repeat.
 */
import { expect } from "bun:test"
import { type Key } from "ink"
import { proposeRoster, type Member, type TeamTrust } from "@workspace/core"

import { waitFor } from "../../../runner/test/support/helpers"
import { createStore } from "../../src/app/app"
import { createEffects, type Effects } from "../../src/app/effects/effects"
import { loadStart } from "../../src/app/effects/profile"
import { emptyHiddenValue, hiddenPromptKey } from "../../src/app/hidden-prompt"
import type { AppKey } from "../../src/app/keys"
import { hiddenPromptOpen, top } from "../../src/app/state/reading"
import { initialState } from "../../src/app/state/state"
import { openTeam, type OpDeps } from "../../src/cli/context"
import { findProject } from "../../src/project/file"
import { signerOf } from "../../src/project/signed"
import { ready } from "../support/helpers"
import { draw, type Machine } from "./project-flow-helpers"

/** Who signed the zekno.json that applies to `m`'s folder, judged against `m`'s verified team list. */
export async function signerOfFolder(m: Machine) {
  return signerOf(findProject(m.deps.cwd)!, (await openTeam(m.deps)).trust)
}

/**
 * An admin's change to the team's members, as a later zekno would make it:
 * the next team list, signed with this machine's key and added to the
 * profile. Returns the new team list.
 */
export async function changeTeam(
  m: Machine,
  members: (trust: TeamTrust) => Member[]
): Promise<TeamTrust> {
  const team = await openTeam(m.deps)
  const next = await team.withSigner((signer) =>
    proposeRoster({ trust: team.trust, members: members(team.trust), signer })
  )
  m.tamper("profile.json", (profile) => ({
    ...profile,
    rosters: [...profile.rosters, next.envelope],
  }))
  return next.trust
}

// ---------------------------------------------------------------------------
// The app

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
  // As app.tsx does: the effects know what the app opened on, the verified team list included.
  effects = createEffects(
    deps,
    store.dispatch,
    (error) => failures.push(error),
    undefined,
    {},
    start
  )
  opened.push(effects)
  const held = emptyHiddenValue()
  return {
    store,
    failures,
    get state() {
      return store.get()
    },
    press: (...keys: AppKey[]) =>
      keys.forEach((k) => store.dispatch({ type: "key", key: k })),
    type: (value: string) =>
      [...value].forEach((char) =>
        store.dispatch({ type: "key", key: { kind: "text", text: char } })
      ),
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

/** A machine with demo deployed once from the command line, and the app open on Home with demo selected. */
export async function onHome(
  compose: string,
  prepare?: (m: Machine) => Promise<unknown> | unknown
) {
  const m = await ready()
  expect(await m.zekno("deploy", "--app", "demo", "--server", "dev")).toBe(0)
  m.compose(compose)
  await prepare?.(m)
  const app = openApp(m, await loadStart(m.deps))
  app.press({ kind: "right" })
  return { m, app }
}

export const ended = (app: App) =>
  app.until(() => app.state.deploy?.running === false, "the deploy to end")

/** Goes ahead without the values not set: esc closes the prompt, esc on the list asks, and y answers (P4). */
export function skipValues(app: App) {
  expect(hiddenPromptOpen(app.state)).toBe(true)
  app.press({ kind: "escape" })
  expect(top(app.state)).toMatchObject({
    name: "set-secret",
    question: undefined,
  })
  app.press({ kind: "escape" })
  expect(app.state.question?.kind).toBe("skip-values")
  app.type("y")
}

/** Types a value at the hidden prompt and presses enter, and waits for it to be stored. */
export async function setValue(app: App, value: string) {
  expect(hiddenPromptOpen(app.state)).toBe(true)
  const before = app.state.notice
  app.hidden(value)
  app.hidden("\r", { return: true })
  await app.until(
    () => app.state.notice !== before && app.state.notice?.tone === "success",
    "the value to be stored"
  )
}
