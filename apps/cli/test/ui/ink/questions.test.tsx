/**
 * The questions single commands ask at a terminal (specs/006-cli-small-features,
 * contracts/questions.md, mock-ups 1 to 3): each drawn on a stand-in terminal,
 * driven by keys written to its input, and read back from what Ink wrote. Also
 * what the plain interface does with each: it never asks. Colour is checked in
 * the pseudo-terminal walkthrough, not here.
 *
 * This file: a list, a typed answer, one question after another and a
 * yes-or-no question. The hidden prompt and keys typed early are in
 * questions-hidden.test.tsx; lines between questions, leaving, the plain
 * interface and the mock-ups through the commands in
 * questions-lines.test.tsx.
 */
import { describe, expect, test } from "bun:test"

import { Left } from "../../../src/cli/errors"
import { shows, terminal, until } from "../../support/terminal"
import {
  UP,
  DOWN,
  ENTER,
  ESC,
  CTRL_C,
  BACKSPACE,
  settle,
  SERVERS,
  MOCK_UP_1,
  missing,
  whichServer,
} from "./questions-helpers"

describe("a list (mock-up 1)", () => {
  test("it draws the four lines of mock-up 1; ↓ and ↑ move and stop at the ends; Enter chooses and leaves one line", async () => {
    const t = terminal()
    const chosen = t.ui.choose(whichServer())
    await shows(t, "? Which server?")
    expect(t.lines()).toEqual(MOCK_UP_1)
    t.keys(DOWN)
    await shows(t, "  ❯ staging    this machine")
    expect(t.lines()).toContain("    prod       deploy@203.0.113.7")
    t.keys(DOWN)
    await settle()
    expect(t.lines()).toContain("  ❯ staging    this machine")
    t.keys(UP)
    await shows(t, "  ❯ prod       deploy@203.0.113.7")
    t.keys(DOWN)
    await shows(t, "  ❯ staging    this machine")
    t.keys(ENTER)
    expect(await chosen).toBe("staging")
    await shows(t, "✔ Server  staging")
    expect(t.lines()).toEqual(["✔ Server  staging"])
    await t.ui.close()
  })

  test("no other key answers it", async () => {
    const t = terminal()
    const chosen = t.ui.choose(whichServer())
    await shows(t, "? Which server?")
    for (const key of [
      "y",
      "n",
      "q",
      " ",
      "\t",
      "\x1b[C",
      "\x1b[D",
      "2",
      BACKSPACE,
    ]) {
      t.keys(key)
      await Bun.sleep(30)
    }
    expect(t.lines()).toEqual(MOCK_UP_1)
    t.keys(ENTER)
    expect(await chosen).toBe("prod")
    await t.ui.close()
  })

  test("Esc and Ctrl-C leave; the question's line stays, as the board draws it above Nothing was done.", async () => {
    for (const key of [ESC, CTRL_C]) {
      const t = terminal()
      const chosen = t.ui.choose(whichServer())
      await shows(t, "? Which server?")
      t.keys(key)
      expect(chosen).rejects.toBeInstanceOf(Left)
      await chosen.catch(() => {})
      await settle()
      expect(t.lines()).toEqual(["? Which server?"])
      await t.ui.close()
    }
  })

  test("a row that asks a question of its own, such as + a new app, leaves no line when chosen: that question follows the list", async () => {
    const t = terminal()
    const chosen = t.ui.choose({
      ...whichServer([
        ...SERVERS,
        { value: "new", label: "+ a new app", asksNext: true },
      ]),
      question: "Which app on prod?",
      collapsed: "App",
    })
    await shows(t, "? Which app on prod?")
    t.keys(DOWN)
    t.keys(DOWN)
    await shows(t, "  ❯ + a new app")
    t.keys(ENTER)
    expect(await chosen).toBe("new")
    const named = t.ui.ask({
      question: "Name for the new app",
      fill: "my-folder",
      check: () => undefined,
      missing,
    })
    await shows(t, "? Name for the new app › my-folder")
    expect(t.lines()).toEqual(["? Name for the new app › my-folder"])
    t.keys(ENTER)
    await named
    await settle()
    expect(t.lines()).toEqual(["? Name for the new app › my-folder"])
    await t.ui.close()
  })

  test("the label column is max(11, longest label + 2); a row with no detail ends after its label", async () => {
    const t = terminal()
    const chosen = t.ui.choose(
      whichServer([
        {
          value: "a",
          label: "a-very-long-server-name",
          detail: "this machine",
        },
        { value: "b", label: "b", detail: "deploy@x" },
        { value: "new", label: "+ a new app" },
      ])
    )
    await shows(t, "? Which server?")
    expect(t.lines()).toEqual([
      "? Which server?",
      "  ❯ a-very-long-server-name  this machine",
      "    b                        deploy@x",
      "    + a new app",
      "  ↑↓ move   enter choose   esc leave",
    ])
    t.keys(ESC)
    await chosen.catch(() => {})
    await t.ui.close()
  })

  test("fifty rows in a window of 80 by 10: at least three rows, how many more below, and above once at the end; every line fits", async () => {
    const t = terminal(80, 10)
    const rows = Array.from({ length: 50 }, (_, index) => ({
      value: index + 1,
      label: `server-${index + 1}`,
      detail: `deploy@203.0.113.${index + 1}`,
    }))
    const chosen = t.ui.choose({
      question: "Which server?",
      rows,
      collapsed: "Server",
      missing,
    })
    await shows(t, "? Which server?")
    const isRow = (line: string) => /^ {2}(❯| ) server-\d+ /.test(line)
    const top = t.lines()
    expect(top.filter(isRow).length).toBeGreaterThanOrEqual(3)
    const below = top.find((line) => /^ {2}↓ \d+ more$/.test(line))
    expect(below).toBeDefined()
    expect(top.filter(isRow).length + Number(/\d+/.exec(below!)![0])).toBe(50)
    expect(
      top.some((line) => line.includes("↑") && line.includes("more"))
    ).toBe(false)
    for (const line of top) expect([...line].length).toBeLessThanOrEqual(80)
    t.keys(DOWN.repeat(60))
    await until(
      () => t.lines().some((line) => line.startsWith("  ❯ server-50 ")),
      "the last row selected"
    )
    const end = t.lines()
    expect(end.some((line) => /^ {2}↑ \d+ more$/.test(line))).toBe(true)
    expect(end.some((line) => /^ {2}↓ \d+ more$/.test(line))).toBe(false)
    expect(end.filter(isRow).length).toBeGreaterThanOrEqual(3)
    for (const line of end) expect([...line].length).toBeLessThanOrEqual(80)
    t.keys(ENTER)
    expect(await chosen).toBe(50)
    await t.ui.close()
  })
})

describe("a typed answer (mock-up 2)", () => {
  const nameForTheNewApp = (
    check: (answer: string) => string | undefined = () => undefined
  ) => ({ question: "Name for the new app", fill: "my-folder", check, missing })

  test("the value filled in is the answer so far; Backspace takes one character; a good answer leaves its line without the cursor", async () => {
    const t = terminal()
    const answered = t.ui.ask(nameForTheNewApp())
    await shows(t, "? Name for the new app › my-folder")
    t.keys(BACKSPACE)
    await shows(t, "? Name for the new app › my-folde")
    t.keys("r")
    await shows(t, "? Name for the new app › my-folder")
    t.keys(ENTER)
    expect(await answered).toBe("my-folder")
    await settle()
    expect(t.lines()).toEqual(["? Name for the new app › my-folder"])
    // The line left behind is drawn once, after the prompt with its cursor is gone.
    const raw = t.raw()
    const last = raw.slice(raw.lastIndexOf("Name for the new app"))
    expect(last.slice(0, last.indexOf("\n"))).not.toContain("\x1b[7m")
    await t.ui.close()
  })

  test("a refused answer stays open as typed, with the reason under it in line with the question's words and no mark; a paste of two lines changes nothing", async () => {
    const t = terminal()
    const answered = t.ui.ask(
      nameForTheNewApp((answer) =>
        answer === "my-folder" ? "Not that one." : undefined
      )
    )
    await shows(t, "? Name for the new app › my-folder")
    t.keys(ENTER)
    // As the board "Questions in single commands" draws it: from column 2, under the question's words, without `!`.
    await shows(t, "  Not that one.")
    expect(t.lines()).toEqual([
      "? Name for the new app › my-folder",
      "  Not that one.",
    ])
    expect(t.raw()).not.toContain("!")
    t.keys("x\ny")
    await settle()
    expect(t.lines()).toContain("? Name for the new app › my-folder")
    t.keys("-2")
    await shows(t, "? Name for the new app › my-folder-2")
    t.keys(ENTER)
    expect(await answered).toBe("my-folder-2")
    await t.ui.close()
  })

  test("a reason wider than the window goes on under itself, never at the left edge", async () => {
    const t = terminal(40)
    const answered = t.ui.ask(
      nameForTheNewApp(
        () =>
          "Use lowercase letters, digits and hyphens, starting with a letter or a digit."
      )
    )
    await shows(t, "? Name for the new app › my-folder")
    t.keys(ENTER)
    await shows(t, "  Use lowercase letters, digits and")
    const reason = t.lines().slice(1)
    expect(reason.length).toBeGreaterThan(1)
    for (const line of reason) {
      expect(line.startsWith("  ")).toBe(true)
      expect(line.startsWith("   ")).toBe(false)
      expect([...line].length).toBeLessThanOrEqual(40)
    }
    t.keys(ESC)
    await answered.catch(() => {})
    await t.ui.close()
  })

  test("Esc and Ctrl-C leave; the question's line stays with what was typed, without the cursor", async () => {
    for (const key of [ESC, CTRL_C]) {
      const t = terminal()
      const answered = t.ui.ask(nameForTheNewApp())
      await shows(t, "? Name for the new app › my-folder")
      t.keys("-x")
      await shows(t, "? Name for the new app › my-folder-x")
      t.keys(key)
      expect(answered).rejects.toBeInstanceOf(Left)
      await answered.catch(() => {})
      await settle()
      expect(t.lines()).toEqual(["? Name for the new app › my-folder-x"])
      const raw = t.raw()
      const last = raw.slice(raw.lastIndexOf("Name for the new app"))
      expect(last.slice(0, last.indexOf("\n"))).not.toContain("\x1b[7m")
      await t.ui.close()
    }
  })
})

describe("one question after another", () => {
  test("each starts afresh: a second list from its first row, a second answer from its own value", async () => {
    const t = terminal()
    const first = t.ui.choose(whichServer())
    await shows(t, "? Which server?")
    t.keys(DOWN)
    await shows(t, "  ❯ staging    this machine")
    t.keys(ENTER)
    expect(await first).toBe("staging")
    const second = t.ui.choose({
      ...whichServer(),
      question: "Which app on staging?",
      collapsed: "App",
    })
    await shows(t, "? Which app on staging?")
    expect(t.lines()).toContain("  ❯ prod       deploy@203.0.113.7")
    t.keys(ENTER)
    expect(await second).toBe("prod")
    const where = t.ui.ask({
      question: "Where is the server?",
      check: () => undefined,
      missing,
    })
    await shows(t, "? Where is the server? ›")
    t.keys("deploy@203.0.113.7")
    await shows(t, "? Where is the server? › deploy@203.0.113.7")
    t.keys(ENTER)
    expect(await where).toBe("deploy@203.0.113.7")
    const name = t.ui.ask({
      question: "A name for it",
      check: () => undefined,
      missing,
    })
    await shows(t, "? A name for it ›")
    t.keys("prod")
    t.keys(ENTER)
    expect(await name).toBe("prod")
    await settle()
    expect(t.lines()).toEqual([
      "✔ Server  staging",
      "✔ App  prod",
      "? Where is the server? › deploy@203.0.113.7",
      "? A name for it › prod",
    ])
    await t.ui.close()
  })
})

describe("a yes-or-no question", () => {
  test("as today: y is yes, and Esc and Ctrl-C are no; the answered line stays with ? and (y/N)", async () => {
    for (const [key, answer] of [
      ["y", true],
      [ESC, false],
      [CTRL_C, false],
      ["n", false],
      [ENTER, false],
    ] as const) {
      const t = terminal()
      const asked = t.ui.confirm("Remember this folder?", "no terminal")
      await shows(t, "? Remember this folder? (y/N)")
      t.keys(key)
      expect(await asked).toBe(answer)
      await shows(t, `? Remember this folder? (y/N) ${answer ? "yes" : "no"}`)
      await t.ui.close()
    }
  })

  test("no other key answers it", async () => {
    const t = terminal()
    const asked = t.ui.confirm("Remember this folder?", "no terminal", {
      leave: true,
    })
    await shows(t, "? Remember this folder? (y/N)")
    for (const key of ["x", "q", " ", "1", "\t", DOWN, "yes"]) {
      t.keys(key)
      await Bun.sleep(30)
    }
    expect(t.lines()).toEqual(["? Remember this folder? (y/N)"])
    t.keys("y")
    expect(await asked).toBe(true)
    await t.ui.close()
  })

  test("asked with leave: Esc and Ctrl-C leave, and its line stays as it was drawn; n and Enter are no", async () => {
    for (const key of [ESC, CTRL_C]) {
      const t = terminal()
      const asked = t.ui.confirm(
        "Remember this folder? It writes zekno.json.",
        "no terminal",
        { leave: true }
      )
      await shows(t, "? Remember this folder? It writes zekno.json. (y/N)")
      t.keys(key)
      expect(asked).rejects.toBeInstanceOf(Left)
      await asked.catch(() => {})
      await settle()
      expect(t.lines()).toEqual([
        "? Remember this folder? It writes zekno.json. (y/N)",
      ])
      await t.ui.close()
    }
    for (const key of ["n", ENTER]) {
      const t = terminal()
      const asked = t.ui.confirm("Remember this folder?", "no terminal", {
        leave: true,
      })
      await shows(t, "? Remember this folder? (y/N)")
      t.keys(key)
      expect(await asked).toBe(false)
      await t.ui.close()
    }
  })
})
