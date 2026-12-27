/**
 * What the tests of the app's operating screens share: keys and events, drawing
 * a state as text or in colour, reading a pane, and the boards' team, Home, app
 * screen and deploy.
 */
import { expect } from "bun:test"
import { renderToString } from "ink"
import { join } from "node:path"

import { AppView } from "../../src/app/app"
import type { AppKey } from "../../src/app/keys"
import type { AppEvent } from "../../src/app/state/events"
import { initialState, update } from "../../src/app/state/state"
import type { State, TeamView } from "../../src/app/state/types"
import { machine } from "../support/helpers"

export type Machine = ReturnType<typeof machine>

// ---------------------------------------------------------------------------
// Drawing

export const play = (state: State, ...events: AppEvent[]) =>
  events.reduce((current, event) => update(current, event).state, state)
export const key = (k: AppKey): AppEvent => ({ type: "key", key: k })
export const text = (value: string): AppEvent =>
  key({ kind: "text", text: value })

/** The window as the app draws it. */
export const draw = (state: State, columns = 100, rows = 30) =>
  renderToString(<AppView state={state} columns={columns} rows={rows} />, {
    columns,
  })
/** All the text, with the box lines and runs of spaces taken out, for wording that may wrap. */
export const words = (screen: string) =>
  screen.replace(/[│╭╮╰╯─]/g, " ").replace(/\s+/g, " ")
export const lastLine = (screen: string) =>
  screen
    .split("\n")
    .filter((line) => line.trim() !== "")
    .at(-1)!
    .trim()

/** The words of one pane, the one whose first line starts with `title`: its columns of every line, so text wrapped inside it reads whole. */
export function pane(screen: string, title: string): string {
  const lines = screen.split("\n").map((line) => [...line])
  const row = lines.findIndex((line) => line.join("").includes(`│ ${title}`))
  if (row === -1) throw new Error(`no pane "${title}"`)
  const left = lines[row]!.join("").indexOf(`│ ${title}`)
  const right = lines[row]!.indexOf("│", left + 1)
  return words(
    lines.map((line) => line.slice(left, right + 1).join("")).join("\n")
  )
}

/**
 * The window as a terminal that shows colours receives it. It is drawn in a
 * process of its own: how much colour Ink writes is fixed when it is loaded.
 */
export function drawnInColour(state: State, columns = 100, rows = 30): string {
  const script = [
    'import { createElement } from "react"',
    'import { renderToString } from "ink"',
    `import { AppView } from ${JSON.stringify(join(import.meta.dir, "../../src/app/app.tsx"))}`,
    "const state = JSON.parse(process.argv.at(-1))",
    `process.stdout.write(renderToString(createElement(AppView, { state, columns: ${columns}, rows: ${rows} }), { columns: ${columns} }))`,
  ].join("\n")
  const run = Bun.spawnSync(
    [process.execPath, "--no-env-file", "-e", script, JSON.stringify(state)],
    { env: { ...process.env, FORCE_COLOR: "1" } }
  )
  if (run.exitCode !== 0) throw new Error(run.stderr.toString())
  return run.stdout.toString()
}

/** A line's characters, and for each whether it is drawn dim (SGR 2, until SGR 22 or a reset). */
export function faintness(line: string): { text: string; dim: boolean[] } {
  let text = ""
  const dim: boolean[] = []
  let faint = false
  for (const part of line.split(/(\x1b\[[0-9;]*m)/)) {
    const codes = /^\x1b\[([0-9;]*)m$/.exec(part)?.[1]
    if (codes === undefined) {
      for (const char of part) {
        text += char
        dim.push(faint)
      }
      continue
    }
    for (const code of codes.split(";")) {
      if (code === "2") faint = true
      if (code === "22" || code === "0" || code === "") faint = false
    }
  }
  return { text, dim }
}

/** Nothing is drawn past the window. */
export function fits(screen: string, columns: number, rows: number) {
  const lines = screen.split("\n")
  expect(lines.length).toBeLessThanOrEqual(rows)
  for (const line of lines)
    expect([...line].length).toBeLessThanOrEqual(columns)
}

export const NOW = new Date()
export const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString()
/** A local day `days` before today, at a time of that day. */
export const dayAt = (days: number, hours: number, minutes: number) =>
  new Date(
    NOW.getFullYear(),
    NOW.getMonth(),
    NOW.getDate() - days,
    hours,
    minutes
  ).toISOString()

/** The team of board "Home". */
export const BOARD_TEAM: TeamView = {
  member: "ada",
  version: 2,
  servers: [
    {
      name: "prod",
      destination: "deploy@203.0.113.7",
      reachable: true,
      apps: [
        {
          name: "demo",
          deploy: 4,
          at: ago(125_000),
          state: "unknown",
          outcome: "started",
          signer: "ada",
          secrets: 2,
          previous: 3,
        },
        {
          name: "api",
          deploy: 12,
          at: dayAt(1, 12, 0),
          state: "unknown",
          outcome: "started",
          signer: "ada",
          secrets: 1,
          previous: 11,
        },
        {
          name: "worker",
          deploy: 3,
          at: dayAt(3, 12, 0),
          state: "unknown",
          outcome: "started",
          signer: "ada",
          secrets: 0,
          previous: 2,
        },
      ],
    },
    { name: "staging", destination: "staging-box", reachable: true, apps: [] },
  ],
}

export const boardHome = (size = { columns: 100, rows: 30 }) =>
  play(
    initialState({ kind: "team", team: BOARD_TEAM }, size),
    key({ kind: "right" })
  )

/** Board "One app: deploys and secrets". */
export const boardApp = (size = { columns: 100, rows: 30 }) =>
  play(boardHome(size), key({ kind: "enter" }), {
    type: "app-view",
    server: "prod",
    app: "demo",
    deploys: [
      {
        sequence: 4,
        outcome: "started",
        at: dayAt(0, 21, 52),
        signer: "ada",
        teamVersion: 2,
        services: ["web (caddy:2)"],
        secrets: [{ name: "DATABASE_URL", version: 3 }],
      },
      {
        sequence: 3,
        outcome: "started",
        at: dayAt(0, 21, 50),
        rollbackTo: 1,
        signer: "ada",
        teamVersion: 2,
        services: ["web (caddy:2)"],
        secrets: [],
      },
      {
        sequence: 2,
        outcome: "started",
        at: dayAt(0, 21, 47),
        signer: "ada",
        teamVersion: 2,
        services: ["web (caddy:2)"],
        secrets: [],
      },
      {
        sequence: 1,
        outcome: "started",
        at: dayAt(0, 21, 41),
        signer: "ada",
        teamVersion: 2,
        services: ["web (caddy:2)"],
        secrets: [],
      },
    ],
    secrets: [
      { name: "DATABASE_URL", version: 3, removed: false, afterDeploy: false },
      { name: "SESSION_KEY", version: 1, removed: false, afterDeploy: true },
      { name: "GREETING", version: 2, removed: true, afterDeploy: false },
    ],
  })

/** Board "A deploy in progress". */
export const boardDeploy = (size = { columns: 100, rows: 30 }) =>
  play(
    boardApp(size),
    {
      type: "deploy-started",
      server: "prod",
      app: "demo",
      at: Date.now() - 4200,
      from: "~/code/demo/compose.yaml",
      replaces: 4,
      secretNames: ["DATABASE_URL", "SESSION_KEY"],
    },
    { type: "deploy-stage", stage: "checked", sequence: 5, secrets: 2 },
    { type: "deploy-stage", stage: "signed", sequence: 5, secrets: 2 },
    { type: "deploy-stage", stage: "sent", sequence: 5, secrets: 2 },
    { type: "deploy-stage", stage: "starting", sequence: 5, secrets: 2 },
    { type: "deploy-progress", lines: ["pulled caddy:2"] },
    { type: "deploy-progress", lines: ["pulling caddy:2, 7.3 MB of 14 MB"] }
  )

// ---------------------------------------------------------------------------
