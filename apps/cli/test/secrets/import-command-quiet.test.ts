/**
 * `zekno secret import <file>` (specs/006-cli-small-features, User Story 3,
 * contracts/import.md, mock-up 4): how the names are grouped and the limits,
 * storing every value in one write or none (FR-019), and the command at a
 * terminal, through the stand-in terminal and with no terminal. A value from
 * the file is never anywhere but in its sealed record (FR-021): every output,
 * every file of the profile and project folders, and every argument of a
 * process started are searched for each one.
 *
 * This file: the command with no terminal, many values, and what it never
 * shows. Storing is in import.test.ts; the command at a terminal in
 * import-command.test.ts.
 */
import { describe, expect, spyOn, test } from "bun:test"
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { SAY_WHICH_FILE } from "../../src/commands/secret"
import { MISSING_APP } from "../../src/cli/errors"
import { answering, filesUnder, machine, ready } from "../support/helpers"
import { terminal } from "../support/terminal"
import {
  HELP_LINE,
  SENTINEL,
  secret,
  storeOf,
  holding,
  listed,
  manyValues,
} from "./import-helpers"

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
  test("with no terminal: --yes prints the six plain lines; without it the summary, I16 and status 1, nothing stored", async () => {
    const { m } = await mockUp4()
    const store = storeOf(m, "demo", "prod")
    const before = readFileSync(store.path)
    expect(await m.zekno("secret", "import", ".env")).toBe(1)
    expect(m.out).toEqual(SUMMARY)
    expect(m.err).toEqual([
      "There is no terminal to ask on. Add `--yes` to store the values from .env.",
    ])
    expect(readFileSync(store.path).equals(before)).toBe(true)
    m.out.length = 0
    m.err.length = 0
    expect(await m.zekno("secret", "import", ".env", "--yes")).toBe(0)
    expect(m.out).toEqual([...SUMMARY, ...STORED])
    expect(m.err).toEqual([])
  }, 30_000)

  test("with no terminal: wrong usage, a missing app, every name left out, one value", async () => {
    const m = await ready()
    expect(await m.zekno("secret", "import")).toBe(2)
    expect(m.lastErr()).toBe(SAY_WHICH_FILE + HELP_LINE)
    expect(await m.zekno("secret", "import", ".env", "extra")).toBe(2)
    expect(m.lastErr()).toBe(
      'Unexpected "extra" after `zekno secret import`.' + HELP_LINE
    )
    writeFileSync(join(m.project, ".env"), `ONE=${secret("one")}\n`)
    expect(
      await m.zekno("secret", "import", ".env", "--server", "dev", "--yes")
    ).toBe(2)
    expect(m.lastErr()).toBe(MISSING_APP + HELP_LINE)

    writeFileSync(
      join(m.project, "out.env"),
      `PATH=${secret("path")}\nmy-var=${secret("var")}\nEMPTY=\n`
    )
    m.out.length = 0
    expect(
      await m.zekno(
        "secret",
        "import",
        "out.env",
        "--app",
        "web",
        "--server",
        "dev",
        "--yes"
      )
    ).toBe(1)
    expect(m.out).toEqual([
      "out.env, for web on dev",
      "left out\tPATH (zekno keeps this name), line 2 (not a valid name), line 3 (empty)",
    ])
    expect(m.lastErr()).toBe(
      "No value in out.env can be stored, so nothing was stored."
    )
    expect(existsSync(storeOf(m).path)).toBe(false)

    m.out.length = 0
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
    expect(m.out).toEqual([
      ".env, for web on dev",
      "new\tONE",
      "Stored 1 value for web on dev. It takes effect on the next deploy.",
      ".env still holds it in plain text. Delete it, or keep it out of git.",
    ])
  }, 30_000)

  test("twenty values with one command and one answer: twenty new versions, and no value anywhere but sealed (SC-003, FR-021)", async () => {
    const { m } = await mockUp4()
    const text = manyValues(20, "VALUE_")
    writeFileSync(join(m.project, "twenty.env"), text)
    const spawned: string[] = []
    const spawn = Bun.spawn
    const spy = spyOn(Bun, "spawn").mockImplementation(((
      argv: string[],
      options: never
    ) => {
      spawned.push(JSON.stringify(argv), JSON.stringify(options ?? {}))
      return spawn(argv, options)
    }) as never)
    const drawn: string[] = []
    const plain = m.deps.ui
    m.deps.ui = {
      ...plain,
      info: (line) => (drawn.push(line), plain.info(line)),
      success: (line, detail, options) => (
        drawn.push(line),
        plain.success(line, detail, options)
      ),
      warn: (line, options) => (drawn.push(line), plain.warn(line, options)),
      error: (line) => (drawn.push(line), plain.error(line)),
      note: (line) => (drawn.push(line), plain.note(line)),
      groups: (rows) => (drawn.push(JSON.stringify(rows)), plain.groups(rows)),
    }
    const asking = answering(m, [{ yes: true }])
    try {
      expect(await m.zekno("secret", "import", "twenty.env")).toBe(0)
    } finally {
      spy.mockRestore()
    }
    expect(asking.asked).toEqual([
      { kind: "confirm", question: "Store 20 values? Values are never shown." },
    ])
    const versions = await listed(m, { app: "demo", server: "prod" })
    expect(versions.filter((line) => line.startsWith("VALUE_")).length).toBe(20)
    expect(
      versions
        .filter((line) => line.startsWith("VALUE_"))
        .every((line) => line.endsWith("\tversion 1"))
    ).toBe(true)
    // Nowhere: standard output and error, every line drawn, every file of the profile and project folders but the
    // import file itself, and every process started with its arguments and environment.
    for (const where of [m.out, m.err, drawn, spawned])
      expect(where.filter((line) => line.includes(SENTINEL))).toEqual([])
    expect(holding(m.home)).toEqual([])
    expect(
      holding(m.project)
        .map((file) => file.path.split("/").at(-1))
        .sort()
    ).toEqual([".env", "twenty.env"])
    expect(readFileSync(join(m.project, "twenty.env"), "utf8")).toBe(text)
  }, 60_000)

  test("a value wrapped onto lines of its own (security review S1): no piece of it is shown, stored as a name, or in any error", async () => {
    const m = await ready()
    // The review's file: line 2 is the last piece of GOOGLE_CREDENTIALS's value, line 4 the last piece of API_TOKEN's.
    const FIRST = "c2VydmljZS1hY2NvdW50LWtleS1hYmNkZWYxMjM0NTY3ODkw"
    const PIECES = [
      "QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo1Ng",
      "dG9wc2VjcmV0dG9rZW4xMjM0NTY3ODkwYWJj",
      "c2VjcmV0LXdyYXBwZWQ",
    ]
    const REVIEW = `GOOGLE_CREDENTIALS=${FIRST}\n${PIECES[0]}==\nAPI_TOKEN=x\n${PIECES[1]}=\n`
    const nowhere = (lines: readonly string[]) =>
      expect(
        lines.filter((line) => PIECES.some((piece) => line.includes(piece)))
      ).toEqual([])
    const plain = m.deps.ui
    const drawn: string[] = []
    const atTerminal = async (...args: string[]) => {
      const t = terminal(80)
      m.deps.ui = t.ui
      const code = await m.zekno(...args).finally(() => (m.deps.ui = plain))
      await t.ui.close()
      drawn.push(t.raw())
      return { code, lines: t.lines() }
    }
    const [out, err] = [m.out.length, m.err.length]

    // Line 2 begins with `=` after its key: the whole import stops there, by the line's number, and nothing is stored.
    writeFileSync(join(m.project, ".env"), REVIEW)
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
    ).toBe(1)
    expect(m.out.slice(out)).toEqual([])
    expect(m.err.slice(err)).toEqual([
      ".env, line 2: this is not a NAME=value line. Nothing was stored.",
    ])
    expect(
      await atTerminal(
        "secret",
        "import",
        ".env",
        "--app",
        "web",
        "--server",
        "dev",
        "--yes"
      )
    ).toEqual({
      code: 1,
      lines: [
        "✖ .env, line 2: this is not a NAME=value line.",
        "  Nothing was stored.",
      ],
    })
    expect(existsSync(storeOf(m).path)).toBe(false)

    // Without line 2, the pieces left are left out by their line only: one read as an empty value, one as a name that does not fit.
    writeFileSync(
      join(m.project, ".env"),
      `GOOGLE_CREDENTIALS=${FIRST}\n# wrapped\nAPI_TOKEN=x\n${PIECES[1]}=\nOTHER=y\n${PIECES[2]}-Zg=x\n`
    )
    const shown = m.out.length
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
    expect(m.out.slice(shown)).toEqual([
      ".env, for web on dev",
      "new\tGOOGLE_CREDENTIALS, API_TOKEN, OTHER",
      "left out\tline 4 (empty), line 6 (not a valid name)",
      "Stored 3 values for web on dev. They take effect on the next deploy.",
      ".env still holds them in plain text. Delete it, or keep it out of git.",
    ])
    const screen = await atTerminal(
      "secret",
      "import",
      ".env",
      "--app",
      "web",
      "--server",
      "dev",
      "--yes"
    )
    expect(screen.code).toBe(0)
    expect(screen.lines).toContain(
      "  left out    line 4 (empty), line 6 (not a valid name)"
    )

    // The names stored are the three real ones; no piece is a name, a line, an error or a file in plain text.
    expect((await listed(m)).sort()).toEqual([
      "API_TOKEN\tversion 2",
      "GOOGLE_CREDENTIALS\tversion 2",
      "OTHER\tversion 2",
    ])
    nowhere([...m.out, ...m.err, ...drawn])
    nowhere(filesUnder(m.home).map((file) => file.content))
  }, 60_000)

  test("no value in any error: a bad line, a limit, a failed write", async () => {
    const { m } = await mockUp4()
    const lines: string[] = []
    writeFileSync(
      join(m.project, "bad.env"),
      `GOOD=${secret("good")}\nBAD="${secret("bad")}\\q"\n`
    )
    expect(await m.zekno("secret", "import", "bad.env", "--yes")).toBe(1)
    writeFileSync(join(m.project, "many.env"), manyValues(257))
    expect(await m.zekno("secret", "import", "many.env", "--yes")).toBe(1)
    const store = storeOf(m, "demo", "prod")
    chmodSync(store.folder, 0o500)
    try {
      expect(await m.zekno("secret", "import", ".env", "--yes")).toBe(1)
    } finally {
      chmodSync(store.folder, 0o700)
    }
    lines.push(...m.out, ...m.err)
    expect(m.err).toEqual([
      'bad.env, line 2: an escape zekno does not read. Inside double quotes only \\\\ \\" \\n \\r \\t and \\$ are read. Nothing was stored.',
      "many.env has more than 256 values, more than one deploy carries. Nothing was stored.",
      `Could not write ${store.path}.`,
    ])
    expect(lines.filter((line) => line.includes(SENTINEL))).toEqual([])
    expect(holding(m.home)).toEqual([])
  }, 30_000)
})
