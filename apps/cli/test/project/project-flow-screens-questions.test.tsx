/**
 * zekno.json in use: what single commands and the app take from a folder's
 * project file, whoever wrote it. This file: the question about a zekno.json on
 * its screen, and what the reducer keeps. The tests are in nine files:
 * project-flow.test.tsx (single commands in a linked folder),
 * project-flow-unsigned.test.tsx (a file not signed by the team),
 * project-flow-copy.test.tsx (a signed file copied into another folder),
 * project-flow-signed.test.tsx (the happy paths), project-flow-app.test.tsx,
 * project-flow-app-values.test.tsx and project-flow-app-other.test.tsx (the app
 * in a project folder), and project-flow-screens.test.tsx and
 * project-flow-screens-questions.test.tsx (the two screens and the reducer's
 * part).
 */
import { describe, expect, test } from "bun:test"

import { loadStart } from "../../src/app/effects/profile"
import type { AppKey } from "../../src/app/keys"
import { top } from "../../src/app/state/reading"
import { initialState, update } from "../../src/app/state/state"
import type { State } from "../../src/app/state/types"
import { findProject } from "../../src/project/file"
import { useQuestion } from "../../src/project/project"
import { twin } from "../support/helpers"
import {
  linkedCompose,
  linkedElsewhere as linkedToDeployFile,
} from "../support/settings-places"
import { draw, lastLine, words } from "./project-flow-helpers"

describe("the two screens, and the reducer's part", () => {
  const TEAM = {
    member: "Ada",
    version: 2,
    servers: [
      { name: "prod", apps: [{ name: "demo", state: "unknown" as const }] },
    ],
  }
  const home = () =>
    initialState({ kind: "team", team: TEAM }, { columns: 100, rows: 30 })
  const fits = (screen: string, columns: number) => {
    for (const line of screen.split("\n"))
      expect([...line].length).toBeLessThanOrEqual(columns)
  }

  test("use this zekno.json here?: its words at 100 and 80 columns, long names said whole; only y uses it; n and esc say nothing; enter does nothing", () => {
    const start = {
      kind: "team",
      team: TEAM,
      firstUse: {
        member: "Ada",
        server: "prod",
        app: "demo",
        compose: "compose.yaml",
        path: "/x/zekno.json",
        sha256: "0".repeat(64),
      },
    } as const
    const asked = initialState(start, { columns: 100, rows: 30 })
    expect(asked.question).toEqual({
      kind: "use-link",
      member: "Ada",
      server: "prod",
      app: "demo",
    })
    expect(asked.linked).toBeUndefined()
    expect(top(asked)).toEqual({
      name: "home",
      pane: "servers",
      server: 0,
      app: 0,
    })
    for (const [columns, rows] of [
      [100, 30],
      [80, 24],
    ] as const) {
      const screen = draw({ ...asked, size: { columns, rows } }, columns, rows)
      fits(screen, columns)
      expect(screen.split("\n").length).toBeLessThanOrEqual(rows)
      expect(screen).toContain("╭─ Ada linked this folder to demo on prod ─")
      expect(words(screen)).toContain(
        "The link is signed by your team. It has not been used in this folder on this machine. Use it here?"
      )
      expect(lastLine(screen)).toBe("y use it  n not now")
    }
    // Names as long as the rules allow: the title is cut on the panel's line, and said whole above the question.
    const long = {
      member: "M".repeat(64),
      server: `p${"r".repeat(62)}`,
      app: `a${"p".repeat(62)}`,
    }
    const longAsked = initialState(
      { ...start, firstUse: { ...start.firstUse, ...long } },
      { columns: 80, rows: 24 }
    )
    const longScreen = draw(longAsked, 80, 24)
    fits(longScreen, 80)
    expect(words(longScreen)).toContain(
      `${long.member} linked this folder to ${long.app} on ${long.server}.`
    )
    // In a folder above the one it opened in: that folder and its Compose file are named.
    const above = { folder: "~/Downloads", compose: "~/Downloads/compose.yaml" }
    const aboveAsked = initialState(
      { ...start, firstUse: { ...start.firstUse, above } },
      { columns: 80, rows: 24 }
    )
    expect(aboveAsked.question).toEqual({
      kind: "use-link",
      member: "Ada",
      server: "prod",
      app: "demo",
      above,
    })
    const aboveScreen = draw(aboveAsked, 80, 24)
    fits(aboveScreen, 80)
    expect(aboveScreen).toContain(
      "╭─ Ada linked ~/Downloads to demo on prod, with ~/Downloads/compose.yaml ─"
    )
    expect(words(aboveScreen)).toContain(
      "The link is signed by your team. It has not been used in this folder on this machine. Use it here?"
    )

    const press = (state: State, k: AppKey) =>
      update(state, { type: "key", key: k })
    expect(press(asked, { kind: "text", text: "y" })).toEqual({
      state: { ...asked, question: undefined },
      effects: [{ kind: "use-link", server: "prod", app: "demo" }],
    })
    for (const no of [
      { kind: "text", text: "n" },
      { kind: "escape" },
    ] as AppKey[]) {
      expect(press(asked, no)).toEqual({
        state: { ...asked, question: undefined },
        effects: [],
      })
    }
    for (const k of [
      { kind: "enter" },
      { kind: "text", text: "q" },
      { kind: "text", text: "d" },
      { kind: "tab" },
      { kind: "down" },
    ] as AppKey[]) {
      expect(press(asked, k)).toEqual({ state: asked, effects: [] })
    }
    expect(press(asked, { kind: "ctrl-c" }).effects).toEqual([{ kind: "exit" }])
    // Nothing is read again while it is open.
    expect(update(asked, { type: "tick" }).effects).toEqual([])
    // Recorded: Home on its server and app, as a linked folder opens; nothing is said.
    const withDemo = {
      ...asked,
      question: undefined,
      team: {
        ...TEAM,
        servers: [
          {
            ...TEAM.servers[0]!,
            apps: [
              { name: "other", state: "unknown" as const },
              ...TEAM.servers[0]!.apps,
            ],
          },
        ],
      },
    }
    const used = update(withDemo, {
      type: "link-used",
      linked: { server: "prod", app: "demo", compose: "compose.yaml" },
    }).state
    expect(used.linked).toEqual({
      server: "prod",
      app: "demo",
      compose: "compose.yaml",
    })
    expect(top(used)).toEqual({ name: "home", pane: "apps", server: 0, app: 1 })
    expect(used.notice).toBeUndefined()
  })

  test("use this zekno.json here?, the file in this folder naming another file than compose.yaml: the question names it, in the single commands' words (security review S6)", () => {
    const start = {
      kind: "team",
      team: TEAM,
      firstUse: {
        member: "Ada",
        server: "prod",
        app: "demo",
        compose: "deploy/zekno.app.json",
        path: "/x/zekno.json",
        sha256: "0".repeat(64),
        file: "deploy/zekno.app.json",
      },
    } as const
    const asked = initialState(start, { columns: 100, rows: 30 })
    expect(asked.question).toEqual({
      kind: "use-link",
      member: "Ada",
      server: "prod",
      app: "demo",
      file: "deploy/zekno.app.json",
    })
    for (const [columns, rows] of [
      [100, 30],
      [80, 24],
    ] as const) {
      const screen = draw({ ...asked, size: { columns, rows } }, columns, rows)
      fits(screen, columns)
      expect(screen.split("\n").length).toBeLessThanOrEqual(rows)
      expect(screen).toContain(
        "╭─ Ada linked this folder to demo on prod, with deploy/zekno.app.json ─"
      )
      expect(words(screen)).toContain(
        "The link is signed by your team. It has not been used in this folder on this machine. Use it here?"
      )
      expect(lastLine(screen)).toBe("y use it  n not now")
    }
    // Only the words change: y uses it, as for compose.yaml.
    expect(
      update(asked, { type: "key", key: { kind: "text", text: "y" } })
    ).toEqual({
      state: { ...asked, question: undefined },
      effects: [{ kind: "use-link", server: "prod", app: "demo" }],
    })
  })

  test("the app opened on a second machine of the member in a folder whose zekno.json names deploy/zekno.app.json asks with that file; one naming compose.yaml asks as before (security review S6)", async () => {
    const { m } = await linkedToDeployFile()
    const other = await twin(m)
    other.deps.cwd = m.project
    const start = await loadStart(other.deps)
    if (start.kind !== "team") throw new Error(start.kind)
    expect(start.firstUse?.file).toBe("deploy/zekno.app.json")
    const question = useQuestion("Ada", findProject(m.project)!, m.project)
    expect(question).toBe(
      "Ada linked this folder to demo on dev, with deploy/zekno.app.json. Use it here?"
    )
    for (const [columns, rows] of [
      [100, 30],
      [80, 24],
    ] as const) {
      const screen = draw(initialState(start, { columns, rows }), columns, rows)
      fits(screen, columns)
      // The single command's sentence, then the app's own line under it.
      expect(screen).toContain(`╭─ ${question.replace(". Use it here?", "")} ─`)
      expect(words(screen)).toContain(
        "The link is signed by your team. It has not been used in this folder on this machine. Use it here?"
      )
    }

    const plain = await linkedCompose()
    const second = await twin(plain.m)
    second.deps.cwd = plain.m.project
    const before = await loadStart(second.deps)
    if (before.kind !== "team") throw new Error(before.kind)
    expect(before.firstUse?.file).toBeUndefined()
    const screen = draw(initialState(before, { columns: 100, rows: 30 }))
    expect(screen).toContain("╭─ Ada linked this folder to demo on dev ─")
    expect(screen).not.toContain(", with")
  }, 60_000)

  test("after a value is stored, the next name not set yet is asked, going round to an earlier one left out", () => {
    let state = update(home(), {
      type: "missing-values",
      server: "prod",
      app: "demo",
      names: ["A", "B", "C"],
    }).state
    // Ctrl-C closes the prompt; ↓ ↓ and enter ask for C first.
    for (const k of [
      { kind: "ctrl-c" },
      { kind: "down" },
      { kind: "down" },
      { kind: "enter" },
    ] as AppKey[])
      state = update(state, { type: "key", key: k }).state
    expect(top(state)).toMatchObject({ at: 2, question: "value" })
    const saved = {
      type: "secret-saved",
      notice: { tone: "success", text: "set" },
    } as const
    state = update(state, saved).state
    expect(top(state)).toMatchObject({ at: 0, done: ["C"], question: "value" })
    state = update(state, saved).state
    expect(top(state)).toMatchObject({ at: 1, done: ["C", "A"] })
    const last = update(state, saved)
    expect(top(last.state).name).toBe("home")
    expect(last.effects).toEqual([
      {
        kind: "deploy-continue",
        server: "prod",
        app: "demo",
        answer: "values-set",
      },
    ])
  })

  test("writing zekno.json marks the folder linked; a project file that cannot be used is a line from the start", () => {
    const linked = update(home(), {
      type: "linked",
      linked: { server: "prod", app: "demo", compose: "compose.yaml" },
    }).state
    expect(linked.linked).toEqual({
      server: "prod",
      app: "demo",
      compose: "compose.yaml",
    })
    expect(words(draw(linked))).toContain(
      "This folder is linked to demo on prod by zekno.json."
    )
    const problem = initialState(
      { kind: "team", team: TEAM, problem: "zekno.json is not valid JSON." },
      { columns: 100, rows: 30 }
    )
    expect(problem.notice).toEqual({
      tone: "error",
      text: "zekno.json is not valid JSON.",
    })
  })
})
