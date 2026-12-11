/**
 * `zekno deploy` at a terminal, from nothing (specs/006-cli-small-features,
 * User Story 1, contracts/first-deploy.md, mock-up 3): end to end against the
 * stand-in server and the stand-in `ssh`, with the real runner as the release
 * and the stand-in Docker, an in-memory key store, and a person's answers
 * given by `answering`. Each case also looks at what is on disk and on the
 * stand-in server.
 *
 * This file: the drawn look of a deploy from nothing, and zekno deploy at a
 * terminal from zekno.app.json.
 */
import { describe, expect, test } from "bun:test"
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { expectsValues, rememberFolder } from "../../src/asking/first-deploy"
import type { ListQuestion } from "../../src/ui/types"
import {
  answering,
  filesUnder,
  ready,
  twin,
  type Answer,
} from "../support/helpers"
import { withSsh } from "../support/stand-in-server"
import { DESIGN_COMPOSE, DESIGN_FILE } from "../support/settings-files"
import { shows, terminal } from "../support/terminal"
import {
  COMPOSE_DB,
  VALUE,
  journal,
  fromNothing,
  type Machine,
} from "./first-deploy-helpers"

describe("the drawn look of a deploy from nothing (mock-up 3, board 'zekno deploy from nothing')", () => {
  test("through the terminal's interface at 100 by 30, keys typed for each answer: every line of mock-up 3, in order, with the empty lines where it has them", async () => {
    const s = fromNothing()
    const t = terminal(100, 30)
    s.m.deps.ui = t.ui
    const answer = async (question: string, keys: string) => {
      await shows(t, question, 30_000)
      t.keys(keys)
    }
    const deployed = withSsh(s.ssh, () => s.m.zekno("deploy"))
    await answer("? Your name ›", "ada\r")
    await answer("? Where is the server? ›", "deploy@203.0.113.7\r")
    await answer("? A name for it ›", "prod\r")
    // The folder's name is filled in; Enter keeps it.
    await answer("? Name for this app › demo", "\r")
    await answer(
      "? Remember this folder? It writes zekno.json, so it always deploys demo to prod. (y/N)",
      "y"
    )
    await answer(
      "? Value for DATABASE_URL (demo on prod): (hidden)   esc skips it",
      `${VALUE}\r`
    )
    expect(await deployed).toBe(0)
    await t.ui.close()

    const screen = t.screen()
    const from = screen.indexOf(
      "  Nothing is set up on this machine yet. Three things first: your key, a server, this app."
    )
    expect(from).toBeGreaterThanOrEqual(0)
    const drawn = screen.slice(from)
    const before = drawn.slice(0, 23)
    const pattern = (line: string) =>
      line
        .replace(/[0-9A-Z]{4}(-[0-9A-Z]{4}){4}/, "<code>")
        .replace(/\d+ MB/, "<n> MB")
    expect(before.map(pattern)).toEqual([
      "  Nothing is set up on this machine yet. Three things first: your key, a server, this app.",
      "",
      "? Your name › ada",
      "✔ Key created. It is in your system keychain.",
      "  Team code    <code>",
      "  Identifies your team. A server checks it before it agrees to obey your team.",
      "",
      "? Where is the server? › deploy@203.0.113.7",
      "? A name for it › prod",
      "✔ Connected over SSH",
      "✔ Docker with Compose found",
      "✔ Runner installed  <n> MB, checksum verified",
      "✔ Added prod to the signed team list",
      "  Server code  <code>",
      "  Identifies this server's key. Teammates compare it before they trust the server.",
      "  You reached this server over SSH, so its identity rests on SSH's host verification.",
      "",
      "? Name for this app › demo",
      "? Remember this folder? It writes zekno.json, so it always deploys demo to prod. (y/N) yes",
      "",
      "! compose.yaml expects 1 value that has no secret yet.",
      "? Value for DATABASE_URL (demo on prod): (hidden)",
      "",
    ])
    // The codes in the same column, 15, as the mock-up draws them.
    expect(before[4]!.search(/[0-9A-Z]{4}-/)).toBe(15)
    expect(before[13]!.search(/[0-9A-Z]{4}-/)).toBe(15)
    // Then the deploy panel and stages, as today, and the result line.
    const rest = drawn.slice(23)
    expect(rest[0]).toMatch(/Deploy 1/)
    expect(
      rest.some((line) =>
        /^✔ demo is live on prod in [0-9]+\.[0-9]s$/.test(line)
      )
    ).toBe(true)
    // The value was never drawn, not even its length.
    expect(t.raw()).not.toContain(VALUE)
    for (const line of screen) expect([...line].length).toBeLessThanOrEqual(100)
  }, 60_000)

  test("a value refused at the hidden prompt (A9, A10) is drawn as a refused typed answer's reason; Ctrl-C after it keeps the prompt's line above Nothing was done. (specs/008-cli-decisions)", async () => {
    const m = await ready()
    m.compose(COMPOSE_DB)
    const t = terminal(200, 30)
    m.deps.ui = t.ui
    const open =
      "? Value for DATABASE_URL (web on dev): (hidden)   esc skips it"
    const deploying = m.zekno("deploy", "--app", "web", "--server", "dev")
    await shows(t, open, 30_000)
    t.keys("\r")
    await shows(t, "  A value cannot be empty. Press esc to skip it.")
    expect(t.lines()).toEqual([
      `! ${expectsValues("compose.yaml", 1)}`,
      open,
      "  A value cannot be empty. Press esc to skip it.",
    ])
    t.keys("zk_first_9f3a\nzk_second_9f3a\n")
    const a10 =
      "  That value has more than one line. Press esc to skip it, and set it later with zekno secret set DATABASE_URL --stdin."
    await shows(t, a10)
    expect(t.lines()).toEqual([
      `! ${expectsValues("compose.yaml", 1)}`,
      open,
      a10,
    ])
    t.keys("\x03")
    expect(await deploying).toBe(1)
    await t.ui.close()
    // The reason goes; the prompt's line stays as it was drawn, with nothing of the value; nothing was made in this run.
    expect(t.lines()).toEqual([
      `! ${expectsValues("compose.yaml", 1)}`,
      open,
      "✖ Nothing was done.",
    ])
    expect(t.raw()).not.toContain("9f3a")
    expect(t.raw()).not.toContain("! A value")
    expect(t.raw()).not.toContain("! That value")
    expect(
      filesUnder(m.home).filter((file) => file.content.includes("9f3a"))
    ).toEqual([])
  }, 60_000)
})

describe("zekno deploy at a terminal from zekno.app.json (specs/010-app-settings, contracts/deploy.md; T029)", () => {
  const DB = "zk_db_first_7e21"
  const SESSION = "zk_session_first_7e21"

  /** A ready machine whose folder holds only `files`. */
  async function folder(files: Record<string, string>) {
    const m = await ready()
    rmSync(join(m.project, "compose.yaml"))
    for (const [name, text] of Object.entries(files))
      writeFileSync(join(m.project, name), text)
    return m
  }

  /** Runs `zekno deploy <args>` answered by `answers`, recording each list's word left behind too. */
  async function deployed(m: Machine, answers: Answer[], ...args: string[]) {
    const plain = m.deps.ui
    const asking = answering(m, answers)
    const events = journal(m)
    const collapsed: string[] = []
    const choose = m.deps.ui.choose
    m.deps.ui = {
      ...m.deps.ui,
      choose: <T>(question: ListQuestion<T>) => (
        collapsed.push(question.collapsed),
        choose(question)
      ),
    }
    const [out, err] = [m.out.length, m.err.length]
    try {
      return {
        code: await m.zekno("deploy", ...args),
        ...asking,
        events,
        collapsed,
        questions: asking.asked.map((question) => question.question),
        out: m.out.slice(out),
        err: m.err.slice(err),
      }
    } finally {
      m.deps.ui = plain
    }
  }

  /** The Compose file the runner handed the stand-in Docker on its last `up`. */
  const lastUp = (m: Machine): string => {
    const args = m.docker.calls().at(-1)!.args.split(" ")
    return readFileSync(args[args.indexOf("-f") + 1]!, "utf8")
  }

  const DP1_ROWS = [
    "zekno.app.json\tyour settings",
    "compose.yaml\ta Compose file written by hand",
  ]

  test("only zekno.app.json: the app, remember this folder, then a value for each secret it names; the Compose text of the settings deployed, and zekno.json naming zekno.app.json", async () => {
    const m = await folder({ "zekno.app.json": DESIGN_FILE })
    const run = await deployed(m, [
      { type: "demo" },
      { yes: true },
      { value: DB },
      { value: SESSION },
    ])
    expect(run.events.filter((event) => event.startsWith("✖"))).toEqual([])
    expect(run.code).toBe(0)
    expect(run.questions).toEqual([
      "Name for this app",
      rememberFolder("demo", "dev"),
      "Value for DATABASE_URL (demo on dev): ",
      "Value for SESSION_KEY (demo on dev): ",
    ])
    expect(run.events).toContain(
      "! zekno.app.json expects 2 values that have no secret yet."
    )
    expect(run.out.at(-1)).toBe(
      "Deploy 1 of demo is running on dev with 2 secrets."
    )
    expect(lastUp(m)).toBe(DESIGN_COMPOSE)
    expect(m.docker.calls().at(-1)!.env.DATABASE_URL).toBe(DB)
    const link = JSON.parse(readFileSync(join(m.project, "zekno.json"), "utf8"))
    expect([link.app, link.server, link.compose]).toEqual([
      "demo",
      "dev",
      "zekno.app.json",
    ])
    // The next run reads the link: no question, the settings deployed again.
    const again = await deployed(m, [])
    expect(again.code).toBe(0)
    expect(again.asked).toEqual([])
    expect(lastUp(m)).toBe(DESIGN_COMPOSE)
    expect([...run.events, ...again.events].join("\n")).not.toContain(DB)
  }, 60_000)

  test("both files: DP1 is the first question, with its rows and the word From; each answer deploys its file, and zekno.json names it", async () => {
    for (const [choice, text] of [
      ["zekno.app.json", DESIGN_COMPOSE],
      ["compose.yaml", COMPOSE_DB],
    ] as const) {
      const m = await folder({
        "zekno.app.json": DESIGN_FILE,
        "compose.yaml": COMPOSE_DB,
      })
      const values: Answer[] =
        choice === "zekno.app.json"
          ? [{ value: DB }, { value: SESSION }]
          : [{ value: DB }]
      const run = await deployed(m, [
        { choose: choice },
        { type: "demo" },
        { yes: true },
        ...values,
      ])
      expect(run.code).toBe(0)
      expect(run.asked[0]).toEqual({
        kind: "choose",
        question: "Deploy from which file?",
        rows: DP1_ROWS,
      })
      expect(run.collapsed[0]).toBe("From")
      expect(lastUp(m)).toBe(text)
      expect(
        JSON.parse(readFileSync(join(m.project, "zekno.json"), "utf8")).compose
      ).toBe(choice)
    }
  }, 60_000)

  test("both files with no profile: DP1 before Your name; leaving it says Nothing was done., status 1, and nothing is made", async () => {
    const s = fromNothing()
    writeFileSync(join(s.project, "zekno.app.json"), DESIGN_FILE)
    const run = await s.deploy(["leave"])
    expect(run.code).toBe(1)
    expect(run.questions).toEqual(["Deploy from which file?"])
    expect(run.errors).toEqual(["Nothing was done."])
    expect(existsSync(join(s.m.home, "profile.json"))).toBe(false)
    expect(s.m.keyStore.size()).toBe(0)
    expect(s.linked()).toBe(false)
  }, 60_000)

  test("both files and a zekno.json signed by the team and not used here, for another app: the first-use question first, then DP1", async () => {
    const m = await folder({ "compose.yaml": COMPOSE_DB })
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    writeFileSync(join(m.project, "zekno.app.json"), DESIGN_FILE)
    const other = await twin(m)
    other.deps.cwd = m.project
    const run = await deployed(other, [{ yes: true }, "leave"], "--app", "demo")
    expect(run.code).toBe(1)
    expect(run.questions).toEqual([
      "Ada linked this folder to web on dev. This command uses demo on dev. Use it here?",
      "Deploy from which file?",
    ])
    expect(run.err).toEqual(["Nothing was done."])
  }, 60_000)

  test("-f, or a zekno.json signed and in use naming either file: no DP1", async () => {
    const m = await folder({
      "zekno.app.json": DESIGN_FILE,
      "compose.yaml": COMPOSE_DB,
    })
    const given = await deployed(
      m,
      [{ type: "demo" }, { value: DB }, { value: SESSION }],
      "-f",
      "zekno.app.json"
    )
    expect(given.code).toBe(0)
    expect(given.questions).toEqual([
      "Name for this app",
      "Value for DATABASE_URL (demo on dev): ",
      "Value for SESSION_KEY (demo on dev): ",
    ])
    expect(lastUp(m)).toBe(DESIGN_COMPOSE)

    for (const file of ["zekno.app.json", "compose.yaml"]) {
      rmSync(join(m.project, "zekno.json"), { force: true })
      expect(
        await m.zekno("link", "--app", "demo", "--server", "dev", "-f", file)
      ).toBe(0)
      const run = await deployed(m, [])
      expect(run.code).toBe(0)
      expect(run.asked).toEqual([])
      expect(lastUp(m)).toBe(
        file === "compose.yaml" ? COMPOSE_DB : DESIGN_COMPOSE
      )
    }
  }, 60_000)

  test("a fault in the settings file: its sentence before any question, status 1, nothing made", async () => {
    const m = await folder({
      "zekno.app.json": DESIGN_FILE.replace('"1g"', '"lots"'),
    })
    const run = await deployed(m, [])
    expect(run.code).toBe(1)
    expect(run.asked).toEqual([])
    expect(run.err).toEqual([
      "zekno.app.json could not be read as settings. web, deploy.memory: use a size such as 512m or 1g.",
    ])
    expect(m.docker.calls()).toEqual([])
    expect(existsSync(join(m.project, "zekno.json"))).toBe(false)
  }, 60_000)
})
