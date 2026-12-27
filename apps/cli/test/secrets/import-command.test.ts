/**
 * `zekno secret import <file>` (specs/006-cli-small-features, User Story 3,
 * contracts/import.md, mock-up 4): how the names are grouped and the limits,
 * storing every value in one write or none (FR-019), and the command at a
 * terminal, through the stand-in terminal and with no terminal. A value from
 * the file is never anywhere but in its sealed record (FR-021): every output,
 * every file of the profile and project folders, and every argument of a
 * process started are searched for each one.
 *
 * This file: the command at a terminal, and an import file that is a link.
 * Storing is in import.test.ts; the command with no terminal, and what it
 * never shows, in import-command-quiet.test.ts.
 */
import { describe, expect, test } from "bun:test"
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { HELP } from "../../src/cli/cli"
import {
  importFor,
  importNeedsYes,
  importStillThere,
  importStored,
  nothingToImport,
  SAY_WHICH_FILE,
  storeQuestion,
} from "../../src/commands/secret"
import { NOTHING_DONE } from "../../src/cli/errors"
import { sanitize } from "../../src/server/sanitize"
import { answering, machine, ready } from "../support/helpers"
import { shows, terminal } from "../support/terminal"
import { SENTINEL, secret, storeOf, holding, listed } from "./import-helpers"

/**
 * Mock-up 4's machine: a team with `prod` (a runner on this machine), a
 * project folder linked to demo on prod, API_URL already set for it, and the
 * mock-up's `.env` in the folder, each value holding the sentinel.
 */
async function mockUp4() {
  const m = machine()
  expect(await m.zekno("init", "--name", "Ada")).toBe(0)
  expect(
    await m.zekno("server", "add", "prod", "--local", "--home", tempDir("prod"))
  ).toBe(0)
  m.compose("services:\n  web:\n    image: example/web:1\n")
  expect(await m.zekno("link", "--app", "demo", "--server", "prod")).toBe(0)
  m.typing("https://api.example.test")
  expect(await m.zekno("secret", "set", "API_URL")).toBe(0)
  const text = [
    "# demo's values",
    `DATABASE_URL=${secret("db")}`,
    `export SESSION_KEY="${secret("session")}"`,
    `STRIPE_KEY='${secret("stripe")}' # live key`,
    `API_URL=${secret("api")}`,
    `PATH=${secret("path")}`,
    `my-var=${secret("var")}`,
    "",
  ].join("\n")
  writeFileSync(join(m.project, ".env"), text)
  m.out.length = 0
  m.err.length = 0
  return { m, text }
}

/** The four summary lines of mock-up 4, as plain output prints them. */
const SUMMARY = [
  ".env, for demo on prod",
  "new\tDATABASE_URL, SESSION_KEY, STRIPE_KEY",
  "replaces\tAPI_URL",
  "left out\tPATH (zekno keeps this name), line 7 (not a valid name)",
]
const STORED = [
  "Stored 4 values for demo on prod. They take effect on the next deploy.",
  ".env still holds them in plain text. Delete it, or keep it out of git.",
] as const

describe("the command (contracts/import.md, mock-up 4)", () => {
  test("the sentences of contracts/import.md", () => {
    expect(importFor(".env", "demo", "prod")).toBe(".env, for demo on prod")
    expect(SAY_WHICH_FILE).toBe("Say which file: `zekno secret import <file>`.")
    expect(nothingToImport(".env")).toBe(
      "No value in .env can be stored, so nothing was stored."
    )
    expect(storeQuestion(1)).toBe("Store 1 value? Values are never shown.")
    expect(storeQuestion(4)).toBe("Store 4 values? Values are never shown.")
    expect(importNeedsYes(".env")).toBe(
      "There is no terminal to ask on. Add `--yes` to store the values from .env."
    )
    expect(importStored(1, "demo", "prod")).toBe(
      "Stored 1 value for demo on prod. It takes effect on the next deploy."
    )
    expect(importStored(4, "demo", "prod")).toBe(STORED[0])
    expect(importStillThere(".env", 1)).toBe(
      ".env still holds it in plain text. Delete it, or keep it out of git."
    )
    expect(importStillThere(".env", 4)).toBe(STORED[1])
    expect(HELP).toContain(
      "  zekno secret set <NAME> [--app <app>] [--server <name>] [--stdin]\n  zekno secret import <file> [--app <app>] [--server <name>] [--yes]\n"
    )
  })

  test("at a terminal: the summary, one question, then stored; the file byte for byte as it was", async () => {
    const { m, text } = await mockUp4()
    const asking = answering(m, [{ yes: true }])
    expect(await m.zekno("secret", "import", ".env")).toBe(0)
    expect(asking.asked).toEqual([
      { kind: "confirm", question: "Store 4 values? Values are never shown." },
    ])
    expect(asking.lines).toEqual([
      ["note", ".env, for demo on prod"],
      ["gap"],
      ["groups", ...SUMMARY.slice(1)],
      ["gap"],
      ["note", STORED[1]],
    ])
    expect(m.out).toEqual([...SUMMARY, ...STORED])
    expect(m.err).toEqual([])
    expect((await listed(m, { app: "demo", server: "prod" })).sort()).toEqual([
      "API_URL\tversion 2",
      "DATABASE_URL\tversion 1",
      "SESSION_KEY\tversion 1",
      "STRIPE_KEY\tversion 1",
    ])
    expect(readFileSync(join(m.project, ".env"), "utf8")).toBe(text)
  }, 30_000)

  test("at a terminal: no, and Esc, store nothing and say Nothing was done.; --yes stores without the question", async () => {
    for (const answer of [{ yes: false }, "leave"] as const) {
      const { m } = await mockUp4()
      const store = storeOf(m, "demo", "prod")
      const before = readFileSync(store.path)
      answering(m, [answer])
      expect(await m.zekno("secret", "import", ".env")).toBe(1)
      expect(m.err).toEqual([NOTHING_DONE])
      expect(readFileSync(store.path).equals(before)).toBe(true)
    }
    const { m } = await mockUp4()
    const asking = answering(m, [])
    expect(await m.zekno("secret", "import", ".env", "--yes")).toBe(0)
    expect(asking.asked).toEqual([])
    expect(m.out).toEqual([...SUMMARY, ...STORED])
  }, 60_000)

  test("at a terminal with no app or server: the file is read first, then the server and the app are asked", async () => {
    const m = await ready()
    expect(
      await m.zekno(
        "server",
        "add",
        "staging",
        "--local",
        "--home",
        tempDir("staging")
      )
    ).toBe(0)
    m.typing("hello")
    expect(
      await m.zekno(
        "secret",
        "set",
        "GREETING",
        "--app",
        "web",
        "--server",
        "dev"
      )
    ).toBe(0)
    expect(await m.zekno("deploy", "--app", "web", "--server", "dev")).toBe(0)
    // A missing file and a bad line each stop before any question, and before the server is read.
    for (const [file, content, said] of [
      ["missing.env", undefined, "No file at missing.env."],
      [
        "bad.env",
        `A=1\nB=${secret("b")}#x\n`,
        "bad.env, line 2: a # inside a value. Quote the value to keep it, or put a space before # to start a comment. Nothing was stored.",
      ],
    ] as const) {
      if (content !== undefined) writeFileSync(join(m.project, file), content)
      const asking = answering(m, [])
      const before = m.err.length
      expect(await m.zekno("secret", "import", file)).toBe(1)
      expect(asking.asked).toEqual([])
      expect(m.err.slice(before)).toEqual([said])
    }
    writeFileSync(join(m.project, ".env"), `NEW_ONE=${secret("new")}\n`)
    const asking = answering(m, [
      { choose: "dev" },
      { choose: "web" },
      { yes: true },
    ])
    expect(await m.zekno("secret", "import", ".env")).toBe(0)
    expect(asking.asked.map((question) => question.question)).toEqual([
      "Which server?",
      "Which app on dev?",
      "Store 1 value? Values are never shown.",
    ])
    expect(m.out.slice(-2)).toEqual([
      "Stored 1 value for web on dev. It takes effect on the next deploy.",
      ".env still holds it in plain text. Delete it, or keep it out of git.",
    ])
  }, 60_000)

  test("through the stand-in terminal: mock-up 4, line for line", async () => {
    const { m } = await mockUp4()
    const plain = m.deps.ui
    const t = terminal()
    m.deps.ui = t.ui
    const done = m
      .zekno("secret", "import", ".env")
      .finally(() => (m.deps.ui = plain))
    await shows(t, "? Store 4 values? Values are never shown. (y/N)", 20_000)
    expect(t.screen().slice(0, 7)).toEqual([
      "  .env, for demo on prod",
      "",
      "  new         DATABASE_URL, SESSION_KEY, STRIPE_KEY",
      "  replaces    API_URL",
      "  left out    PATH (zekno keeps this name), line 7 (not a valid name)",
      "",
      "? Store 4 values? Values are never shown. (y/N)",
    ])
    t.keys("y")
    expect(await done).toBe(0)
    await t.ui.close()
    const screen = t.screen()
    while (screen.at(-1) === "") screen.pop()
    expect(screen).toEqual([
      "  .env, for demo on prod",
      "",
      "  new         DATABASE_URL, SESSION_KEY, STRIPE_KEY",
      "  replaces    API_URL",
      "  left out    PATH (zekno keeps this name), line 7 (not a valid name)",
      "",
      "? Store 4 values? Values are never shown. (y/N) yes",
      "✔ Stored 4 values for demo on prod. They take effect on the next deploy.",
      "  .env still holds them in plain text. Delete it, or keep it out of git.",
    ])
    expect(t.raw()).not.toContain(SENTINEL)
  }, 60_000)

  test("through the stand-in terminal: Esc at the one question answers no, its line stays, and nothing is stored", async () => {
    const { m } = await mockUp4()
    const store = storeOf(m, "demo", "prod")
    const before = readFileSync(store.path)
    const plain = m.deps.ui
    const t = terminal()
    m.deps.ui = t.ui
    const done = m
      .zekno("secret", "import", ".env")
      .finally(() => (m.deps.ui = plain))
    await shows(t, "? Store 4 values? Values are never shown. (y/N)", 20_000)
    t.keys("\x1b")
    expect(await done).toBe(1)
    await t.ui.close()
    expect(t.lines().slice(-2)).toEqual([
      "? Store 4 values? Values are never shown. (y/N) no",
      "✖ Nothing was done.",
    ])
    expect(readFileSync(store.path).equals(before)).toBe(true)
    expect(t.raw()).not.toContain(SENTINEL)
  }, 60_000)

  test("through the stand-in terminal: a bad line is named by its number, its first sentence after ✖ and the rest under it", async () => {
    const { m } = await mockUp4()
    writeFileSync(
      join(m.project, ".env"),
      `A=1\nB=2\nC=3\nD=4\nE=5\nF=6\nnot a line ${SENTINEL}\n`
    )
    const plain = m.deps.ui
    const t = terminal()
    m.deps.ui = t.ui
    expect(
      await m
        .zekno("secret", "import", ".env")
        .finally(() => (m.deps.ui = plain))
    ).toBe(1)
    await t.ui.close()
    expect(t.lines()).toEqual([
      "✖ .env, line 7: this is not a NAME=value line.",
      "  Nothing was stored.",
    ])
    expect(t.raw()).not.toContain(SENTINEL)
  }, 30_000)
})

describe("an import file that is a link (security review S4, specs/008-cli-decisions)", () => {
  /** A ready machine whose project's `.env` is a link to a file of values in a folder outside the project. */
  async function linked(folderName = "elsewhere") {
    const m = await ready()
    const outside = join(tempDir("outside"), folderName)
    mkdirSync(outside)
    const target = join(outside, "other.env")
    const text = `OTHER_PROJECT_TOKEN=${secret("other")}\n`
    writeFileSync(target, text)
    symlinkSync(target, join(m.project, ".env"))
    return { m, target, text, real: realpathSync(target) }
  }

  test("a link inside the folder to a file outside it: I1 names the real path of the file read, in plain output and at a terminal; I18 the path as typed; no value anywhere", async () => {
    const { m, target, text, real } = await linked()
    const [out, err] = [m.out.length, m.err.length]
    expect(
      await m.zekno(
        "secret",
        "import",
        ".env",
        "--app",
        "web",
        "--server",
        "dev",
        "--yes"
      )
    ).toBe(0)
    expect(m.out.slice(out)).toEqual([
      `.env (a link to ${real}), for web on dev`,
      "new\tOTHER_PROJECT_TOKEN",
      "Stored 1 value for web on dev. It takes effect on the next deploy.",
      ".env still holds it in plain text. Delete it, or keep it out of git.",
    ])
    expect(m.err.slice(err)).toEqual([])

    // At a terminal, with the one question; the window is wide enough for the line.
    const plain = m.deps.ui
    const t = terminal(300)
    m.deps.ui = t.ui
    const done = m
      .zekno("secret", "import", ".env", "--app", "web", "--server", "dev")
      .finally(() => (m.deps.ui = plain))
    await shows(t, "? Store 1 value? Values are never shown. (y/N)", 20_000)
    expect(t.screen().slice(0, 5)).toEqual([
      `  .env (a link to ${real}), for web on dev`,
      "",
      "  replaces    OTHER_PROJECT_TOKEN",
      "",
      "? Store 1 value? Values are never shown. (y/N)",
    ])
    t.keys("y")
    expect(await done).toBe(0)
    await t.ui.close()
    expect(t.lines().slice(-2)).toEqual([
      "✔ Stored 1 value for web on dev. It takes effect on the next deploy.",
      "  .env still holds it in plain text. Delete it, or keep it out of git.",
    ])

    // The value is nowhere but sealed; the link and its file are as they were.
    for (const where of [m.out, m.err, [t.raw()]])
      expect(where.filter((line) => line.includes(SENTINEL))).toEqual([])
    expect(holding(m.home)).toEqual([])
    expect(lstatSync(join(m.project, ".env")).isSymbolicLink()).toBe(true)
    expect(readFileSync(target, "utf8")).toBe(text)
    expect(
      (await listed(m)).filter((line) => line.startsWith("OTHER_PROJECT_TOKEN"))
    ).toEqual(["OTHER_PROJECT_TOKEN\tversion 2"])
  }, 60_000)

  test("a link in a folder of the path (security review S5): config/.env, config a link to a folder elsewhere, is named, in plain output and at a terminal", async () => {
    const m = await ready()
    const outside = join(tempDir("outside"), "configs")
    mkdirSync(outside)
    const text = `OTHER_TOKEN=${secret("other")}\n`
    writeFileSync(join(outside, ".env"), text)
    symlinkSync(outside, join(m.project, "config"))
    const real = realpathSync(join(outside, ".env"))
    const [out, err] = [m.out.length, m.err.length]
    expect(
      await m.zekno(
        "secret",
        "import",
        "config/.env",
        "--app",
        "web",
        "--server",
        "dev",
        "--yes"
      )
    ).toBe(0)
    expect(m.out.slice(out)).toEqual([
      `config/.env (a link to ${real}), for web on dev`,
      "new\tOTHER_TOKEN",
      "Stored 1 value for web on dev. It takes effect on the next deploy.",
      "config/.env still holds it in plain text. Delete it, or keep it out of git.",
    ])
    expect(m.err.slice(err)).toEqual([])

    const plain = m.deps.ui
    const t = terminal(300)
    m.deps.ui = t.ui
    const done = m
      .zekno(
        "secret",
        "import",
        "config/.env",
        "--app",
        "web",
        "--server",
        "dev"
      )
      .finally(() => (m.deps.ui = plain))
    await shows(t, "? Store 1 value? Values are never shown. (y/N)", 20_000)
    expect(t.screen().slice(0, 3)).toEqual([
      `  config/.env (a link to ${real}), for web on dev`,
      "",
      "  replaces    OTHER_TOKEN",
    ])
    t.keys("y")
    expect(await done).toBe(0)
    await t.ui.close()
    expect(t.lines().at(-1)).toBe(
      "  config/.env still holds it in plain text. Delete it, or keep it out of git."
    )
    for (const where of [m.out, m.err, [t.raw()]])
      expect(where.filter((line) => line.includes(SENTINEL))).toEqual([])
    expect(holding(m.home)).toEqual([])
    expect(readFileSync(join(outside, ".env"), "utf8")).toBe(text)
  }, 60_000)

  test("a regular file in a regular folder names nothing, also when the project folder is under a link the system keeps (macOS's /var)", async () => {
    const m = await ready()
    mkdirSync(join(m.project, "env"))
    writeFileSync(join(m.project, "env", "dev.env"), `ONE=${secret("one")}\n`)
    const out = m.out.length
    expect(
      await m.zekno(
        "secret",
        "import",
        "env/dev.env",
        "--app",
        "web",
        "--server",
        "dev",
        "--yes"
      )
    ).toBe(0)
    expect(m.out[out]).toBe("env/dev.env, for web on dev")
  }, 60_000)

  test("the real path is cleaned as every shown path is: a folder named with an escape sequence draws none", async () => {
    const { m, real } = await linked("ev\x1b]52;c;ZXZpbA==\x07il\x1b[2J")
    expect(real).toContain("\x1b")
    const out = m.out.length
    expect(
      await m.zekno(
        "secret",
        "import",
        ".env",
        "--app",
        "web",
        "--server",
        "dev",
        "--yes"
      )
    ).toBe(0)
    const first = m.out[out]!
    expect(first).toBe(`.env (a link to ${sanitize(real)}), for web on dev`)
    expect(first).not.toMatch(/[\x00-\x1f\x7f-\x9f]/)
  }, 60_000)

  test("a link to a folder, a pipe or nothing is refused as before, naming the path as typed, and nothing is stored", async () => {
    const m = await ready()
    const outside = tempDir("outside")
    const pipe = join(outside, "a-pipe")
    expect(Bun.spawnSync(["mkfifo", pipe]).exitCode).toBe(0)
    for (const [name, to, said] of [
      ["to-folder.env", outside, "to-folder.env is not a file."],
      ["to-pipe.env", pipe, "to-pipe.env is not a file."],
      [
        "to-nothing.env",
        join(outside, "nothing-here"),
        "No file at to-nothing.env.",
      ],
    ] as const) {
      symlinkSync(to, join(m.project, name))
      const [out, err] = [m.out.length, m.err.length]
      expect(
        await m.zekno(
          "secret",
          "import",
          name,
          "--app",
          "web",
          "--server",
          "dev",
          "--yes"
        )
      ).toBe(1)
      expect(m.out.slice(out)).toEqual([])
      expect(m.err.slice(err)).toEqual([said])
    }
    expect(existsSync(storeOf(m).path)).toBe(false)
  }, 60_000)
})
