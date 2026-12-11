/**
 * The questions single commands ask at a terminal (specs/006-cli-small-features,
 * contracts/questions.md, mock-ups 1 to 3): each drawn on a stand-in terminal,
 * driven by keys written to its input, and read back from what Ink wrote. Also
 * what the plain interface does with each: it never asks. Colour is checked in
 * the pseudo-terminal walkthrough, not here.
 *
 * This file: the hidden prompt that can be skipped, what shows between two
 * hidden values, and keys typed before a question is on the screen.
 */
import { describe, expect, spyOn, test } from "bun:test"

import { Left, NOTHING_DONE } from "../../../src/cli/errors"
import { ready } from "../../support/helpers"
import { shows, terminal, until } from "../../support/terminal"
import {
  DOWN,
  ENTER,
  ESC,
  CTRL_C,
  settle,
  missing,
  whichServer,
} from "./questions-helpers"

describe("the hidden prompt that can be skipped (mock-up 3)", () => {
  const QUESTION = "Value for DATABASE_URL (demo on prod): "
  const OPEN =
    "? Value for DATABASE_URL (demo on prod): (hidden)   esc skips it"

  test("it draws the line of mock-up 3, takes a value without drawing any of it, and leaves the line ending (hidden)", async () => {
    const t = terminal()
    const value = t.ui.askValue(QUESTION, "DATABASE_URL")
    await shows(t, OPEN)
    t.keys("s3cret")
    await settle()
    t.keys(ENTER)
    expect(await value).toBe("s3cret")
    await shows(t, "? Value for DATABASE_URL (demo on prod): (hidden)")
    expect(t.raw()).not.toContain("s3cret")
    await t.ui.close()
  })

  test("nothing typed: A9, and it keeps asking; several lines: A10, and it keeps asking; Esc skips it", async () => {
    // Wide enough for A10 on one line.
    const t = terminal(200)
    const value = t.ui.askValue(QUESTION, "DATABASE_URL")
    await shows(t, OPEN)
    t.keys(ENTER)
    // Drawn as a refused typed answer's reason (specs/008-cli-decisions): from column 2, under the question's words, without `!`.
    await shows(t, "  A value cannot be empty. Press esc to skip it.")
    expect(t.lines()).toEqual([
      OPEN,
      "  A value cannot be empty. Press esc to skip it.",
    ])
    t.keys("zk_first_9f3a\nzk_second_9f3a\n")
    // The command without its backticks, as an error line draws one at a terminal.
    await shows(
      t,
      "  That value has more than one line. Press esc to skip it, and set it later with zekno secret set DATABASE_URL --stdin."
    )
    expect(t.lines()).toEqual([
      OPEN,
      "  That value has more than one line. Press esc to skip it, and set it later with zekno secret set DATABASE_URL --stdin.",
    ])
    expect(t.raw()).not.toContain("!")
    expect(t.raw()).not.toContain("`")
    t.keys(ESC)
    expect(await value).toBeUndefined()
    await shows(t, "? Value for DATABASE_URL (demo on prod): skipped")
    // The reason goes with the prompt: only the line that says the value was skipped stays.
    await settle()
    expect(t.lines()).toEqual([
      "? Value for DATABASE_URL (demo on prod): skipped",
    ])
    expect(t.raw()).not.toContain("9f3a")
    await t.ui.close()
  })

  test("Ctrl-C leaves, and its line stays as it was drawn, with nothing of the value and without a reason that was under it", async () => {
    const t = terminal()
    const value = t.ui.askValue(QUESTION, "DATABASE_URL")
    await shows(t, OPEN)
    t.keys(ENTER)
    await shows(t, "  A value cannot be empty. Press esc to skip it.")
    t.keys("zk_typed_9f3a")
    await settle()
    t.keys(CTRL_C)
    expect(value).rejects.toBeInstanceOf(Left)
    await value.catch(() => {})
    await settle()
    expect(t.lines()).toEqual([OPEN])
    await t.ui.close()
    expect(t.raw()).not.toContain("9f3a")
  })

  test("Ctrl-C after A10: the line stays as it was drawn, without the reason, above Nothing was done.", async () => {
    const t = terminal(200)
    const value = t.ui.askValue(QUESTION, "DATABASE_URL")
    await shows(t, OPEN)
    t.keys("zk_first_9f3a\nzk_second_9f3a\n")
    await shows(
      t,
      "  That value has more than one line. Press esc to skip it, and set it later with zekno secret set DATABASE_URL --stdin."
    )
    t.keys(CTRL_C)
    expect(value).rejects.toBeInstanceOf(Left)
    await value.catch(() => {})
    t.ui.error(NOTHING_DONE)
    await settle()
    expect(t.lines()).toEqual([OPEN, "✖ Nothing was done."])
    await t.ui.close()
    expect(t.raw()).not.toContain("9f3a")
  })

  test("zekno secret set's own hidden prompt is as before: several lines, or nothing, end the command with its error, and no reason is drawn under the prompt", async () => {
    const m = await ready()
    const plain = m.deps.ui
    for (const [typed, said] of [
      [
        "zk_first_9f3a\nzk_second_9f3a\n",
        [
          "✖ That value has more than one line.",
          "  Pipe it in and add --stdin.",
        ],
      ],
      [ENTER, ["✖ No value was given, so nothing was set."]],
    ] as const) {
      const t = terminal(200)
      m.deps.ui = t.ui
      const done = m
        .zekno("secret", "set", "GREETING", "--app", "web", "--server", "dev")
        .finally(() => (m.deps.ui = plain))
      await shows(t, "? Value for GREETING (web on dev): (hidden)", 20_000)
      t.keys(typed)
      expect(await done).toBe(1)
      await t.ui.close()
      // The prompt leaves nothing, as before; what is said is the command's error, after ✖.
      expect(t.lines()).toEqual([...said])
      expect(t.raw()).not.toContain("9f3a")
    }
  }, 60_000)

  test("a yes-or-no question asked without leave, and the hidden prompt of zekno secret set, are as before", async () => {
    const t = terminal()
    const asked = t.ui.confirm("Use it here?", "no terminal")
    await shows(t, "? Use it here? (y/N)")
    t.keys(ESC)
    expect(await asked).toBe(false)
    await shows(t, "? Use it here? (y/N) no")
    const secret = t.ui.askSecret("Value for A (demo on prod): ", false)
    await shows(t, "? Value for A (demo on prod): (hidden)")
    t.keys(CTRL_C)
    expect(secret).rejects.toThrow("Cancelled.")
    await secret.catch(() => {})
    await settle()
    expect(t.lines()).toEqual(["? Use it here? (y/N) no"])
    await t.ui.close()
  })
})

describe("between two hidden values of one flow (security review, 'Echo between the first deploy's hidden prompts')", () => {
  const A = "Value for A (demo on prod): "
  const B = "Value for B (demo on prod): "
  const open = (question: string) => `? ${question}(hidden)   esc skips it`

  test("raw mode stays on from one to the next, so nothing typed between them is echoed; what is typed reaches neither; anything drawn next lets go", async () => {
    const t = terminal()
    const first = t.ui.askValue(A, "A")
    await shows(t, open(A))
    t.keys("one")
    await settle()
    t.keys(ENTER)
    expect(await first).toBe("one")
    const after = t.modes.length
    // The value is stored meanwhile, and the next name prepared: keys typed now, as a paste would come.
    t.keys("typed-between")
    await Bun.sleep(150)
    expect(t.input.isRaw).toBe(true)
    const second = t.ui.askValue(B, "B")
    await shows(t, open(B))
    // Raw mode never went off between the first value and the second prompt.
    expect(t.modes.slice(after)).not.toContain(false)
    t.keys("two")
    await settle()
    t.keys(ENTER)
    expect(await second).toBe("two")
    expect(t.raw()).not.toContain("typed-between")
    // What the flow draws next ends the hold: raw mode goes off.
    t.ui.note("Deploying.")
    await until(() => t.input.isRaw === false, "raw mode off")
    await t.ui.close()
  })

  test("with nothing drawn and nothing asked, raw mode goes off on its own; closing lets go too", async () => {
    const t = terminal()
    const value = t.ui.askValue(A, "A")
    await shows(t, open(A))
    t.keys(ESC)
    expect(await value).toBeUndefined()
    expect(t.input.isRaw).toBe(true)
    await until(() => t.input.isRaw === false, "raw mode off on its own", 4000)
    const again = t.ui.askValue(B, "B")
    await shows(t, open(B))
    t.keys(ESC)
    await again
    await t.ui.close()
    expect(t.input.isRaw).toBe(false)
  })

  test("Ctrl-C between them: raw mode off, then the interrupt the terminal would have sent", async () => {
    const kill = spyOn(process, "kill").mockImplementation(() => true)
    try {
      const t = terminal()
      const value = t.ui.askValue(A, "A")
      await shows(t, open(A))
      t.keys(ESC)
      await value
      t.keys(CTRL_C)
      await until(() => kill.mock.calls.length > 0, "the interrupt")
      expect(kill.mock.calls).toEqual([[process.pid, "SIGINT"]])
      expect(t.input.isRaw).toBe(false)
      await t.ui.close()
    } finally {
      kill.mockRestore()
    }
  })

  test("only a hidden value holds raw mode: after a list, a typed answer or a yes-or-no question it goes off as before", async () => {
    const t = terminal()
    const chosen = t.ui.choose(whichServer())
    await shows(t, "? Which server?")
    t.keys(ENTER)
    await chosen
    await settle()
    expect(t.input.isRaw).toBe(false)
    const asked = t.ui.confirm("Remember this folder?", "no terminal")
    await shows(t, "? Remember this folder? (y/N)")
    t.keys("n")
    await asked
    await settle()
    expect(t.input.isRaw).toBe(false)
    await t.ui.close()
  })
})

describe("keys typed before a question is on the screen never answer it (FR-007, feature 004 K12)", () => {
  /**
   * Types `before` while nothing reads it (as while the keychain asks), opens
   * the question, types `during` while it is opening, waits until it is drawn,
   * then types `late`. Each early key is typed on its own, so that it would be
   * read as one key if it were read at all.
   */
  async function early<T>(
    open: (t: ReturnType<typeof terminal>) => Promise<T>,
    keys: { before?: string; during?: string; drawn: string; late: string[] }
  ): Promise<{ answer: T; raw: boolean; screen: string }> {
    const t = terminal()
    if (keys.before !== undefined) t.keys(keys.before)
    const asked = open(t)
    if (keys.during !== undefined) setTimeout(() => t.keys(keys.during!), 10)
    await until(
      () => t.lines().some((line) => line.startsWith(keys.drawn)),
      `the question ${keys.drawn}`
    )
    for (const key of keys.late) {
      t.keys(key)
      await settle()
    }
    const answer = await asked
    // Whatever the flow does next: raw mode is off once it moves on, also after a hidden value, which holds it until then.
    t.ui.note("what comes next")
    await settle()
    const raw = t.input.isRaw
    const screen = t.raw()
    await t.ui.close()
    return { answer, raw, screen }
  }

  test("a list: y, Enter and abc typed before, or Enter while it opens, never choose", async () => {
    for (const before of ["y", ENTER, "abc"]) {
      const { answer, raw } = await early((t) => t.ui.choose(whichServer()), {
        before,
        drawn: "? Which server?",
        late: [DOWN, ENTER],
      })
      expect({ before, answer, raw }).toEqual({
        before,
        answer: "staging",
        raw: false,
      })
    }
    const { answer } = await early((t) => t.ui.choose(whichServer()), {
      during: ENTER,
      drawn: "? Which server?",
      late: [DOWN, ENTER],
    })
    expect(answer).toBe("staging")
  })

  test("a typed answer: nothing typed before becomes part of it or answers it", async () => {
    for (const before of ["y", ENTER, "abc"]) {
      const { answer, raw } = await early(
        (t) =>
          t.ui.ask({
            question: "Your name",
            fill: "ada",
            check: () => undefined,
            missing,
          }),
        { before, drawn: "? Your name", late: ["z", ENTER] }
      )
      expect({ before, answer, raw }).toEqual({
        before,
        answer: "adaz",
        raw: false,
      })
    }
  })

  test("a yes-or-no question: y and Enter typed before, or y while it opens, never answer it", async () => {
    const ask = (t: ReturnType<typeof terminal>) =>
      t.ui.confirm("Use it here?", "no terminal")
    for (const [before, late, expected] of [
      ["y", "n", false],
      [ENTER, "y", true],
      ["abc", "y", true],
    ] as const) {
      const { answer, raw } = await early(ask, {
        before,
        drawn: "? Use it here?",
        late: [late],
      })
      expect({ before, answer, raw }).toEqual({
        before,
        answer: expected,
        raw: false,
      })
    }
    expect(
      (await early(ask, { during: "y", drawn: "? Use it here?", late: ["n"] }))
        .answer
    ).toBe(false)
  })

  test("the hidden prompt that can be skipped: nothing typed before reaches the value", async () => {
    for (const before of ["y", ENTER, "abc"]) {
      const { answer, raw, screen } = await early(
        (t) => t.ui.askValue("Value for A (demo on prod): ", "A"),
        { before, drawn: "? Value for A", late: ["v", ENTER] }
      )
      expect({ before, answer, raw }).toEqual({
        before,
        answer: "v",
        raw: false,
      })
      expect(screen).not.toContain("cannot be empty")
    }
  })

  test("the hidden prompt of zekno secret set: nothing typed before reaches the value", async () => {
    for (const before of ["y", ENTER, "abc"]) {
      const { answer, raw } = await early(
        (t) => t.ui.askSecret("Value for A (demo on prod): ", false),
        { before, drawn: "? Value for A", late: ["v", ENTER] }
      )
      expect({ before, answer, raw }).toEqual({
        before,
        answer: "v",
        raw: false,
      })
    }
    const { answer } = await early(
      (t) => t.ui.askSecret("Value for A (demo on prod): ", false),
      { during: "x", drawn: "? Value for A", late: ["v", ENTER] }
    )
    expect(answer).toBe("v")
  })
})
