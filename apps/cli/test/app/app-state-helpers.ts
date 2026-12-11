/**
 * What the three app-state tests share: a team and a size, the states a test
 * starts from, the keys, and the ways a test plays events and reads what came
 * of them.
 */
import { expect } from "bun:test"

import { type AppKey } from "../../src/app/keys"
import type { AppEvent, Effect, Step } from "../../src/app/state/events"
import { top } from "../../src/app/state/reading"
import { initialState, update } from "../../src/app/state/state"
import {
  type Screen,
  type State,
  type TeamView,
} from "../../src/app/state/types"

// ---------------------------------------------------------------------------
// Fixtures

export const SIZE = { columns: 100, rows: 30 }

export const TEAM: TeamView = {
  member: "Ada",
  version: 2,
  servers: [
    {
      name: "prod",
      destination: "deploy@203.0.113.7",
      runner: { version: "0.1.0", relation: "older", missing: "nothing" },
      apps: [
        { name: "demo", deploy: 4, state: "running" },
        { name: "api", deploy: 12, state: "running" },
      ],
    },
    {
      name: "staging",
      destination: "staging-box",
      runner: { version: "0.1.1", relation: "same", missing: "nothing" },
      apps: [],
    },
  ],
}

export const home = (): State =>
  initialState({ kind: "team", team: TEAM }, SIZE)

/** Plays events in order and returns the last step. */
export function play(state: State, ...events: AppEvent[]): Step {
  let step: Step = { state, effects: [] }
  for (const event of events) {
    const next = update(step.state, event)
    step = { state: next.state, effects: [...step.effects, ...next.effects] }
  }
  return step
}

export const key = (k: AppKey): AppEvent => ({ type: "key", key: k })
export const text = (value: string): AppEvent =>
  key({ kind: "text", text: value })
export const K = {
  up: key({ kind: "up" }),
  down: key({ kind: "down" }),
  left: key({ kind: "left" }),
  right: key({ kind: "right" }),
  tab: key({ kind: "tab" }),
  enter: key({ kind: "enter" }),
  esc: key({ kind: "escape" }),
  backspace: key({ kind: "backspace" }),
  ctrlC: key({ kind: "ctrl-c" }),
}

/** Types each character as its own key press, as a person does. */
export const typing = (value: string): AppEvent[] => [...value].map(text)

export const onApp = (): State =>
  play(home(), K.right, K.enter, {
    type: "app-view",
    server: "prod",
    app: "demo",
    deploys: [
      { sequence: 4, outcome: "started", at: "2026-11-14T21:52:00Z" },
      { sequence: 3, outcome: "started", at: "2026-11-14T21:50:00Z" },
      { sequence: 2, outcome: "start_failed", at: "2026-11-14T21:47:00Z" },
    ],
    secrets: [
      { name: "DATABASE_URL", version: 3, removed: false },
      { name: "GREETING", version: 2, removed: true },
    ],
  }).state

export const deploying = (from: State = onApp()): State =>
  play(
    from,
    { type: "deploy-started", server: "prod", app: "demo", at: 1000 },
    { type: "deploy-stage", stage: "checked", sequence: 5, secrets: 1 }
  ).state

export const logLines = [
  { time: "2026-11-14T21:52:03Z", service: "web", line: "started" },
  {
    time: "2026-11-14T21:52:04Z",
    service: "worker",
    line: "connected to the queue",
  },
  {
    time: "2026-11-14T21:52:09Z",
    service: "web",
    line: "GET /healthz 200 2ms",
  },
]
export const onLogs = (): State =>
  play(onApp(), text("l"), { type: "log-lines", lines: logLines }).state

/** Every key the app knows, and letters no screen uses. */
export const ALL_KEYS: AppEvent[] = [
  K.up,
  K.down,
  K.left,
  K.right,
  K.tab,
  K.enter,
  K.esc,
  K.backspace,
  ...[
    "d",
    "r",
    "l",
    "s",
    "x",
    "a",
    "u",
    "o",
    "f",
    "/",
    "0",
    "1",
    "2",
    "9",
    "?",
    "n",
    "z",
    "Q",
    "ab",
  ].map(text),
]
export const describeKey = (event: AppEvent) =>
  event.type === "key" ? JSON.stringify(event.key) : event.type

/**
 * Every key not in `active` leaves the state exactly as it was and asks for
 * nothing. `q` and Ctrl-C are left to their own tests.
 */
export function expectIgnored(state: State, active: AppEvent[]) {
  const activeKeys = new Set(active.map(describeKey))
  for (const event of ALL_KEYS) {
    if (activeKeys.has(describeKey(event))) continue
    const step = update(state, event)
    expect({
      key: describeKey(event),
      state: step.state,
      effects: step.effects,
    }).toEqual({ key: describeKey(event), state, effects: [] })
  }
}

export const effectsOf = (state: State, ...events: AppEvent[]): Effect[] =>
  play(state, ...events).effects
export const screenAfter = (state: State, ...events: AppEvent[]): Screen =>
  top(play(state, ...events).state)

// ---------------------------------------------------------------------------
