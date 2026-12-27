/**
 * What the first-run tests share: keys and drawing, reading a panel, a release
 * of the runner for a stand-in server, the app opened on a test machine, and a
 * machine with a name and with a server added.
 */
import { expect } from "bun:test"
import { renderToString } from "ink"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { waitFor } from "../../../runner/test/support/helpers"
import { AppView, createStore } from "../../src/app/app"
import { createEffects } from "../../src/app/effects/effects"
import { loadStart } from "../../src/app/effects/profile"
import { type Terminal } from "../../src/app/hand-over"
import type { AppKey } from "../../src/app/keys"
import type { AppEvent } from "../../src/app/state/events"
import { top } from "../../src/app/state/reading"
import { initialState } from "../../src/app/state/state"
import type { State } from "../../src/app/state/types"
import { type OpDeps } from "../../src/cli/context"
import { type RunnerRelease } from "../../src/version/runner-release"
import runnerPackage from "../../../runner/package.json"
import { machine } from "../support/helpers"
import { type StandInServer } from "../support/stand-in-server"

export type Machine = ReturnType<typeof machine>

export const SIZE = { columns: 100, rows: 30 }
export const key = (k: AppKey): AppEvent => ({ type: "key", key: k })
export const text = (value: string): AppEvent =>
  key({ kind: "text", text: value })
export const draw = (state: State, columns = 100, rows = 30) =>
  renderToString(<AppView state={state} columns={columns} rows={rows} />, {
    columns,
  })
export const words = (screen: string) =>
  screen.replace(/[│╭╮╰╯─]/g, " ").replace(/\s+/g, " ")
export const lastLine = (screen: string) =>
  screen
    .split("\n")
    .filter((line) => line.trim() !== "")
    .at(-1)!
    .trim()
/** The words of one panel, the one whose top line starts with `title`: its columns of every line below, so text wrapped inside it reads whole. */
export function panel(screen: string, title: string): string {
  const lines = screen.split("\n").map((line) => [...line])
  const row = lines.findIndex((line) => line.join("").includes(`╭─ ${title}`))
  if (row === -1) throw new Error(`no panel "${title}"`)
  const left = lines[row]!.join("").indexOf(`╭─ ${title}`)
  const right = lines[row]!.indexOf("╮", left)
  const bottom = lines.findIndex(
    (line, index) => index > row && line[left] === "╰"
  )
  return words(
    lines
      .slice(row, bottom + 1)
      .map((line) => line.slice(left, right + 1).join(""))
      .join("\n")
  )
}
export function fits(screen: string, columns: number, rows: number) {
  const lines = screen.split("\n")
  expect(lines.length).toBeLessThanOrEqual(rows)
  for (const line of lines)
    expect([...line].length).toBeLessThanOrEqual(columns)
}

/**
 * The version the repository's runner reports. A stand-in release made from that runner carries it,
 * so these tests hold whatever version runner-release.json names.
 */
export const OWN = runnerPackage.version

/** A release of the runner whose x64 file is `content`, as a test's stand-in server serves it. */
export function releaseOf(
  server: StandInServer,
  content: string
): RunnerRelease {
  return {
    version: OWN,
    files: {
      "linux-x64": { sha256: server.release(content) },
      "linux-arm64": { sha256: null },
    },
  }
}

/** The effects of every app a test opened: closed after each test, so no runner a test reached is left running. */
export const opened: ReturnType<typeof createEffects>[] = []
/** Closes them: each test file calls it after each test. */
export async function closeOpened() {
  await Promise.all(opened.splice(0).map((effects) => effects.close()))
}

/**
 * The app on a test machine, without a terminal unless one is given: the
 * reducer, the effects, and the window drawn on request. `events` holds
 * every event the effects sent, in order.
 */
export function openApp(
  m: Machine,
  start: Awaited<ReturnType<typeof loadStart>>,
  terminal?: Terminal,
  deps: OpDeps = m.deps
) {
  const failures: unknown[] = []
  const events: AppEvent[] = []
  let effects: ReturnType<typeof createEffects> | undefined
  const store = createStore(initialState(start, SIZE), (effect) => {
    if (effect.kind !== "exit") effects!.run(effect)
  })
  const dispatch = (event: AppEvent) => {
    events.push(event)
    store.dispatch(event)
  }
  effects = createEffects(
    deps,
    dispatch,
    (error) => failures.push(error),
    terminal
  )
  opened.push(effects)
  return {
    store,
    effects,
    failures,
    events,
    get state() {
      return store.get()
    },
    press: (...keys: AppKey[]) => keys.forEach((k) => store.dispatch(key(k))),
    type: (value: string) =>
      [...value].forEach((char) => store.dispatch(text(char))),
    draw: (columns = 100, rows = 30) => draw(store.get(), columns, rows),
    until: (ready: () => boolean, what: string, ms = 20_000) =>
      waitFor(ready, what, ms),
  }
}
export type App = ReturnType<typeof openApp>

/** First run up to "add a server": a name typed, the key created. */
export async function named(m: Machine, terminal?: Terminal) {
  const app = openApp(m, await loadStart(m.deps), terminal)
  expect(top(app.state)).toEqual({
    name: "welcome",
    value: "",
    creating: false,
  })
  app.type("Ada")
  app.press({ kind: "enter" })
  await app.until(
    () => top(app.state).name === "add-server",
    "the key to be created"
  )
  return app
}

/**
 * Types a destination and a name into "add a server" and waits for it to
 * end. Once the server is added the screen stays, with the server code in its
 * panel and `enter done`; enter is pressed there, as a person would, to go to
 * Home. Returns that finished screen as drawn, or undefined when it failed.
 */
export async function added(
  app: App,
  destination: string,
  name: string
): Promise<string | undefined> {
  app.type(destination)
  app.press({ kind: "enter" })
  app.type(name)
  app.press({ kind: "enter" })
  await app.until(
    () =>
      top(app.state).name !== "add-server" ||
      app.state.adding?.running === false,
    `${name} to be added`
  )
  const screen = top(app.state)
  if (screen.name !== "add-server" || screen.step !== "done") return undefined
  const finished = app.draw()
  expect(lastLine(finished)).toBe("enter done")
  expect(panel(finished, "Server code")).toContain(
    `${app.state.adding!.serverCode} Identifies this server's key. Teammates compare it before they trust the server.`
  )
  app.press({ kind: "enter" })
  return finished
}

/** The profile's servers, as written. */
export const profileServers = (m: Machine) =>
  existsSync(join(m.home, "profile.json"))
    ? (JSON.parse(readFileSync(join(m.home, "profile.json"), "utf8"))
        .servers as { name: string; target: unknown }[])
    : []

// ---------------------------------------------------------------------------
