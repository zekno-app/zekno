/**
 * `zekno settings init` through `run`, piped and at a terminal
 * (specs/010-app-settings, contracts/commands.md, `init`; board
 * `CmdSettings`; tasks T053), moved out of settings.test.tsx, which had
 * passed 500 lines, when step 2 of specs/016-build-from-source (I29, T240)
 * put the first Railpack question before the image in a folder with no
 * Dockerfile: no to it goes on to today's `? Image ›`.
 */
import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { checkSettings } from "../../src/settings/schema"
import { settingsText } from "../../src/settings/text"
import type { Settings } from "../../src/settings/types"
import { IN1_RULE, IN4, IN5, IN6 } from "../../src/settings/words"
import { answering, COMPOSE_V1, machine } from "../support/helpers"
import { DESIGN_FILE } from "../support/settings-files"
import { shows, showsStart, terminal } from "../support/terminal"

type Machine = ReturnType<typeof machine>

/** The plain run of `zekno <args>`: its status and what it wrote on each stream. */
async function piped(m: Machine, ...args: string[]) {
  m.out.length = 0
  m.err.length = 0
  const code = await m.zekno(...args)
  return { code, out: [...m.out], err: [...m.err] }
}

/** A machine whose folder holds `file` as its zekno.app.json, which may touch neither the keychain nor a server. */
function settingsHere(file = DESIGN_FILE) {
  const m = machine()
  writeFileSync(join(m.project, "zekno.app.json"), file)
  const no = (what: string) => () => {
    throw new Error(what)
  }
  m.deps.keyStore = {
    get: no("the keychain was read"),
    set: no("the keychain was written"),
    delete: no("the keychain was written"),
  }
  m.deps.connect = no("a connection was made")
  return m
}

const fileOf = (m: Machine): string =>
  readFileSync(join(m.project, "zekno.app.json"), "utf8")

describe("zekno settings init (T053)", () => {
  const IMAGE = "ghcr.io/acme/demo-web:1.4.2"
  const CREATED: Settings = {
    version: 1,
    services: [["web", { image: IMAGE }]],
  }

  test("at a terminal: the image, Enter keeps web; the lines of the contract; the file is settingsText of the answers and reads back", async () => {
    const m = machine()
    const t = terminal(100, 30)
    m.deps.ui = t.ui
    const init = m.zekno("settings", "init")
    // specs/016-build-from-source, step 2 (I29): a folder with no Dockerfile is asked the first Railpack question
    // first, by its id until T243 writes its words; no to it goes on to the image, and nothing is fetched or run.
    await showsStart(t, "? I1")
    t.keys("n")
    await shows(t, "? Image ›")
    t.keys(`${IMAGE}\r`)
    await shows(t, "? Service name › web")
    t.keys("\r")
    expect(await init).toBe(0)
    await t.ui.close()
    expect(t.lines().slice(-3)).toEqual([
      `? Image › ${IMAGE}`,
      "? Service name › web",
      "✔ Written zekno.app.json  Run zekno deploy to use it.",
    ])
    expect(fileOf(m)).toBe(settingsText(CREATED))
    expect(checkSettings(fileOf(m), "zekno.app.json")).toEqual(CREATED)
  })

  test("a refused image keeps the question open with its reason; IN6 with compose.yaml here, a warning as everywhere it is said", async () => {
    const m = machine()
    m.compose(COMPOSE_V1)
    const t = terminal(100, 30)
    m.deps.ui = t.ui
    const init = m.zekno("settings", "init")
    await shows(t, "? Image ›")
    t.keys("Not Valid\r")
    await shows(t, `  ${IN1_RULE}`)
    t.keys(`${"\x7f".repeat(9)}${IMAGE}\r`)
    await shows(t, "? Service name › web")
    t.keys("\r")
    expect(await init).toBe(0)
    await t.ui.close()
    expect(t.lines()).toEqual([
      `? Image › ${IMAGE}`,
      "? Service name › web",
      "✔ Written zekno.app.json  Run zekno deploy to use it.",
      `! ${IN6}`,
    ])
  })

  test("IN4 before any question when zekno.app.json is here; with no terminal, IN5; neither writes", async () => {
    const here = settingsHere()
    const asking = answering(here, [])
    here.err.length = 0
    expect(await here.zekno("settings", "init")).toBe(1)
    expect(asking.asked).toEqual([])
    expect(here.err).toEqual([IN4])
    expect(fileOf(here)).toBe(DESIGN_FILE)

    const m = machine()
    expect(await piped(m, "settings", "init")).toEqual({
      code: 1,
      out: [],
      err: [IN5],
    })
    expect(readdirSync(m.project)).toEqual([])
  })

  test("Esc at each question: Nothing was done., status 1, no file", async () => {
    // Step 2 (I29): the first Railpack question comes first; no to it goes on to the image.
    for (const answers of [
      ["leave"],
      [{ yes: false }, "leave"],
      [{ yes: false }, { type: IMAGE }, "leave"],
    ] as const) {
      const m = machine()
      answering(m, [...answers])
      m.err.length = 0
      expect(await m.zekno("settings", "init")).toBe(1)
      expect(m.err).toEqual(["Nothing was done."])
      expect(readdirSync(m.project)).toEqual([])
    }
  })
})
