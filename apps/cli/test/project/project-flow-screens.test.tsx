/**
 * zekno.json in use: what single commands and the app take from a folder's
 * project file, whoever wrote it. This file: the two screens, their fit, the
 * list of missing names and the questions before a deploy. The tests are in
 * nine files: project-flow.test.tsx (single commands in a linked folder),
 * project-flow-unsigned.test.tsx (a file not signed by the team),
 * project-flow-copy.test.tsx (a signed file copied into another folder),
 * project-flow-signed.test.tsx (the happy paths), project-flow-app.test.tsx,
 * project-flow-app-values.test.tsx and project-flow-app-other.test.tsx (the app
 * in a project folder), and project-flow-screens.test.tsx and
 * project-flow-screens-questions.test.tsx (the two screens and the reducer's
 * part).
 */
import { describe, expect, test } from "bun:test"

import type { AppKey } from "../../src/app/keys"
import { nameWindow } from "../../src/app/screens/set-secret"
import { NOT_DEPLOYED } from "../../src/app/state/questions"
import { hiddenPromptOpen, top } from "../../src/app/state/reading"
import { initialState, update } from "../../src/app/state/state"
import type { State } from "../../src/app/state/types"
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

  test("both fit at 80 columns, with the board's words", () => {
    const asked = update(home(), {
      type: "ask-remember-folder",
      server: "prod",
      app: "demo",
      compose: "compose.yaml",
    }).state
    const question = draw(asked, 80, 24)
    fits(question, 80)
    expect(words(question)).toContain(
      "Write zekno.json here, so this folder always deploys demo to prod."
    )
    const listed = update(home(), {
      type: "missing-values",
      server: "prod",
      app: "demo",
      names: ["DATABASE_URL", "SESSION_KEY"],
      file: "compose.yaml",
    }).state
    const list = draw(listed, 80, 24)
    fits(list, 80)
    expect(words(list)).toContain(
      "! compose.yaml expects 2 values that are not set yet."
    )
  })

  test("the list of missing names fits the window: the line that says how many and the marked name are always drawn", () => {
    for (const size of [
      { columns: 80, rows: 24 },
      { columns: 100, rows: 30 },
    ]) {
      for (const count of [3, 4, 20, 64]) {
        const names = Array.from(
          { length: count },
          (_, n) => `VALUE_NUMBER_${n}`
        )
        let state = update(home(), {
          type: "missing-values",
          server: "prod",
          app: "demo",
          names,
          file: "compose.yaml",
        }).state
        state = update(state, { type: "resize", ...size }).state
        for (const at of [0, Math.floor(count / 2), count - 1]) {
          const marked = {
            ...state,
            stack: [...state.stack.slice(0, -1), { ...top(state), at }],
          } as State
          const shown = [
            marked,
            update(marked, { type: "key", key: { kind: "escape" } }).state,
            { ...marked, notice: { tone: "success", text: "Set A." } } as State,
          ]
          for (const each of shown) {
            const screen = draw(each, size.columns, size.rows)
            const lines = screen.split("\n")
            const what = {
              size,
              count,
              at,
              prompt: hiddenPromptOpen(each),
              notice: each.notice !== undefined,
            }
            expect({ what, lines: lines.length }).toEqual({
              what,
              lines: size.rows,
            })
            expect({
              what,
              said: lines.some((line) =>
                line.includes(
                  `! compose.yaml expects ${count} values that are not set yet.`
                )
              ),
            }).toEqual({ what, said: true })
            expect({
              what,
              marked: lines.some((line) =>
                new RegExp(`❯ VALUE_NUMBER_${at} +not set`).test(line)
              ),
            }).toEqual({ what, marked: true })
            expect({ what, hints: lastLine(screen).length > 0 }).toEqual({
              what,
              hints: true,
            })
            // Nothing is drawn over anything else: the foot's lines are whole.
            const foot = [
              "Encrypted on this machine for prod's key and signed by you.",
              "It cannot be shown again after it is set, only replaced.",
            ]
            for (const text of foot)
              expect({
                what,
                text,
                whole: lines.some((line) => line.trim() === text),
              }).toEqual({ what, text, whole: true })
            if (count >= 20) expect(words(screen)).toMatch(/and \d+ more/)
          }
        }
      }
    }
  })

  test("which names are drawn: all when they fit, else a window around the marked one and a line for the rest", () => {
    expect(nameWindow(3, 2, 5)).toEqual({ start: 0, end: 3, hidden: 0 })
    expect(nameWindow(20, 0, 5)).toEqual({ start: 0, end: 4, hidden: 16 })
    expect(nameWindow(20, 10, 5)).toEqual({ start: 8, end: 12, hidden: 16 })
    expect(nameWindow(20, 19, 5)).toEqual({ start: 16, end: 20, hidden: 16 })
    expect(nameWindow(64, 63, 2)).toEqual({ start: 63, end: 64, hidden: 63 })
  })

  test("the question before deploying without them: its words, its keys, and q and other keys do nothing", () => {
    const listed = update(home(), {
      type: "missing-values",
      server: "prod",
      app: "demo",
      names: ["A", "B"],
    }).state
    // A was set from the list, and the prompt for B closed: only B is left.
    const left = {
      ...listed,
      stack: [
        ...listed.stack.slice(0, -1),
        { ...top(listed), done: ["A"], at: 1, question: undefined },
      ],
    } as State
    const state = update(left, { type: "key", key: { kind: "escape" } }).state
    expect(state.question).toEqual({
      kind: "skip-values",
      server: "prod",
      app: "demo",
      names: ["B"],
    })
    expect(words(draw(state, 80, 24))).toContain(
      "Deploy demo to prod without B?"
    )
    for (const key of [
      { kind: "text", text: "q" },
      { kind: "enter" },
      { kind: "down" },
      { kind: "text", text: "d" },
    ] as AppKey[]) {
      expect(update(state, { type: "key", key })).toEqual({
        state,
        effects: [],
      })
    }
  })

  test("deploy this folder elsewhere?: its words at 100 and 80 columns; only y deploys; enter does nothing; it waits under the too-small rule", () => {
    const ask = {
      type: "ask-deploy-elsewhere",
      server: "prod",
      app: "demo",
      linked: { server: "dev", app: "web" },
    } as const
    const asked = update(home(), ask).state
    expect(asked.question).toEqual({
      kind: "deploy-elsewhere",
      server: "prod",
      app: "demo",
      linked: { server: "dev", app: "web" },
    })
    for (const [columns, rows] of [
      [100, 30],
      [80, 24],
    ] as const) {
      const screen = draw({ ...asked, size: { columns, rows } }, columns, rows)
      fits(screen, columns)
      expect(screen.split("\n").length).toBeLessThanOrEqual(rows)
      expect(screen).toContain("╭─ This folder is linked to web on dev ─")
      expect(words(screen)).toContain(
        "You selected demo on prod. Deploy this folder to demo on prod? It replaces what demo runs now."
      )
      expect(words(screen)).toContain("y deploy to demo n do not deploy")
      expect(lastLine(screen)).toBe("y deploy to demo  n do not deploy")
    }
    // On the link's own server the sentence names the app alone.
    const same = update(home(), {
      ...ask,
      linked: { server: "prod", app: "web" },
    }).state
    expect(words(draw(same))).toContain(
      "You selected demo. Deploy this folder to demo? It replaces what demo runs now."
    )

    const press = (state: State, k: AppKey) =>
      update(state, { type: "key", key: k })
    expect(press(asked, { kind: "text", text: "y" })).toEqual({
      state: { ...asked, question: undefined },
      effects: [
        {
          kind: "deploy-continue",
          server: "prod",
          app: "demo",
          answer: "deploy-elsewhere",
        },
      ],
    })
    for (const no of [
      { kind: "text", text: "n" },
      { kind: "escape" },
    ] as AppKey[]) {
      expect(press(asked, no)).toEqual({
        state: {
          ...asked,
          question: undefined,
          notice: { tone: "info", text: NOT_DEPLOYED },
        },
        effects: [],
      })
    }
    for (const k of [
      { kind: "enter" },
      { kind: "text", text: "q" },
      { kind: "text", text: "d" },
      { kind: "tab" },
    ] as AppKey[]) {
      expect(press(asked, k)).toEqual({ state: asked, effects: [] })
    }
    expect(press(asked, { kind: "ctrl-c" }).effects).toEqual([{ kind: "exit" }])
    // Below 80 by 24 it is not drawn and takes no answer; once the window is larger it is there again.
    const small = update(asked, { type: "resize", columns: 70, rows: 20 }).state
    expect(draw(small, 70, 20)).not.toContain("This folder is linked")
    expect(press(small, { kind: "text", text: "y" })).toEqual({
      state: small,
      effects: [],
    })
    expect(
      update(small, { type: "resize", columns: 80, rows: 24 }).state.question
    ).toEqual(asked.question)
    // Never open with another question: the other stays, and nothing is deployed.
    const updating = {
      ...home(),
      question: { kind: "update-runner", server: "prod" },
    } as State
    expect(update(updating, ask).state).toMatchObject({
      question: { kind: "update-runner" },
      notice: { text: NOT_DEPLOYED },
    })
    const listed = update(home(), {
      type: "missing-values",
      server: "prod",
      app: "demo",
      names: ["A"],
    }).state
    expect(update(listed, ask).state.question).toBeUndefined()
  })
})
