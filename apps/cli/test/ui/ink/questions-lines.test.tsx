/**
 * The questions single commands ask at a terminal (specs/006-cli-small-features,
 * contracts/questions.md, mock-ups 1 to 3): each drawn on a stand-in terminal,
 * driven by keys written to its input, and read back from what Ink wrote. Also
 * what the plain interface does with each: it never asks. Colour is checked in
 * the pseudo-terminal walkthrough, not here.
 *
 * This file: lines between questions, leaving, the plain interface, which
 * never asks, and mock-ups 1 and 2 through the commands.
 */
import { describe, expect, test } from "bun:test"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { PassThrough, Writable } from "node:stream"

import runnerPackage from "../../../../runner/package.json"
import { tempDir } from "../../../../runner/test/support/helpers"
import { run } from "../../../src/cli/cli"
import { Left, NOTHING_DONE } from "../../../src/cli/errors"
import { inkUi } from "../../../src/ui/ink/ink"
import { plainUi } from "../../../src/ui/plain/plain"
import { COMPOSE_V1, machine, screenOf } from "../../support/helpers"
import {
  realRunner,
  sshStandIn,
  standInServer,
  withSsh,
} from "../../support/stand-in-server"
import { shows, terminal } from "../../support/terminal"
import {
  DOWN,
  ENTER,
  ESC,
  settle,
  MOCK_UP_1,
  missing,
  whichServer,
} from "./questions-helpers"

describe("lines between questions: note, code, groups, gap", () => {
  test("a note from column 2; a code at column 15 with what it is for under it; groups in a column from 14; a gap is one empty line", async () => {
    let raw = ""
    const output = Object.assign(
      new Writable({
        write(chunk, _encoding, done) {
          raw += String(chunk)
          done()
        },
      }),
      { columns: 100, rows: 30 }
    )
    const ui = inkUi({
      stdout: output as unknown as NodeJS.WriteStream,
      stdin: new PassThrough() as unknown as NodeJS.ReadStream,
    })
    ui.note("Using prod, your only server.")
    ui.gap()
    ui.code(
      "Team code",
      "J4QF-AM29",
      "Identifies your team. A server checks it before it agrees to obey your team."
    )
    ui.code(
      "Server code",
      "MM4G-GPD7",
      "Identifies this server's key. Teammates compare it before they trust the server."
    )
    ui.groups([
      ["new", "A, B"],
      ["left out", "PATH (zekno keeps this name)"],
    ])
    await settle()
    await ui.close()
    const lines = screenOf(raw)
    const start = lines.indexOf("  Using prod, your only server.")
    expect(lines.slice(start, start + 8)).toEqual([
      "  Using prod, your only server.",
      "",
      "  Team code    J4QF-AM29",
      "  Identifies your team. A server checks it before it agrees to obey your team.",
      "  Server code  MM4G-GPD7",
      "  Identifies this server's key. Teammates compare it before they trust the server.",
      "  new         A, B",
      "  left out    PATH (zekno keeps this name)",
    ])
    expect(lines[start + 2]!.indexOf("J4QF")).toBe(15)
    expect(lines[start + 4]!.indexOf("MM4G")).toBe(15)
    expect(lines[start + 6]!.indexOf("A, B")).toBe(14)
  })

  test("what a code is for wraps under itself, never at the left edge", async () => {
    let raw = ""
    const output = Object.assign(
      new Writable({
        write(chunk, _encoding, done) {
          raw += String(chunk)
          done()
        },
      }),
      { columns: 40, rows: 30 }
    )
    const ui = inkUi({
      stdout: output as unknown as NodeJS.WriteStream,
      stdin: new PassThrough() as unknown as NodeJS.ReadStream,
    })
    ui.code(
      "Server code",
      "MM4G-GPD7",
      "Identifies this server's key. Teammates compare it before they trust the server."
    )
    await settle()
    await ui.close()
    const lines = screenOf(raw).filter(Boolean)
    expect(lines.length).toBeGreaterThan(2)
    for (const line of lines.slice(1)) expect(line.startsWith("  ")).toBe(true)
    for (const line of lines) expect([...line].length).toBeLessThanOrEqual(40)
  })
})

describe("leaving (research R4)", () => {
  test("Left is a failure that says Nothing was done.: run prints it as any other and ends with status 1", async () => {
    expect(new Left().message).toBe(NOTHING_DONE)
    expect(NOTHING_DONE).toBe("Nothing was done.")
    const m = machine()
    m.deps.home = tempDir("no-profile")
    // Left thrown where a command would ask: here, as the help is printed.
    m.deps.ui = {
      ...m.deps.ui,
      info: () => {
        throw new Left()
      },
    }
    expect(await run(["--help"], m.deps)).toBe(1)
    expect(m.err).toEqual(["Nothing was done."])
  })
})

describe("the plain interface never asks (contracts/questions.md, 'The plain interface')", () => {
  test("asks is false; each question throws what it was given, or the sentence it has today; the lines are plain", async () => {
    const out: string[] = []
    const err: string[] = []
    const plain = plainUi(
      (line) => out.push(line),
      (line) => err.push(line)
    )
    expect(plain.asks).toBe(false)
    expect(plain.choose(whichServer())).rejects.toBe(missing)
    expect(
      plain.ask({ question: "Your name", check: () => undefined, missing })
    ).rejects.toBe(missing)
    expect(plain.askValue("Value for A (demo on prod): ", "A")).rejects.toThrow(
      "There is no terminal to ask on. Pipe the value in and add `--stdin`."
    )
    expect(
      plain.confirm("Remember this folder?", "the refusal", { leave: true })
    ).rejects.toThrow("the refusal")
    plain.note("Using prod, your only server.")
    plain.code("Team code", "J4QF-AM29", "Identifies your team.")
    plain.groups([
      ["new", "A, B"],
      ["left out", "PATH (zekno keeps this name)"],
    ])
    plain.gap()
    expect(out).toEqual([
      "Using prod, your only server.",
      "Team code: J4QF-AM29",
      "Identifies your team.",
      "new\tA, B",
      "left out\tPATH (zekno keeps this name)",
    ])
    expect(err).toEqual([])
  })
})

describe("mock-ups 1 and 2 through the commands", () => {
  const RUNNING =
    '{"Service":"web","State":"running","ExitCode":0,"Health":""}\n'

  /** A team with prod, a server over the stand-in `ssh` at deploy@203.0.113.7, and, unless `only`, staging on this machine. */
  async function servers(options: { only?: boolean } = {}) {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    const server = standInServer()
    m.deps.release = {
      version: runnerPackage.version,
      files: {
        "linux-x64": { sha256: server.release(realRunner(m.docker.path)) },
        "linux-arm64": { sha256: null },
      },
    }
    const ssh = sshStandIn(server)
    await withSsh(ssh, async () =>
      expect(
        await m.zekno("server", "add", "prod", "--ssh", "deploy@203.0.113.7")
      ).toBe(0)
    )
    if (!options.only)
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
    const plain = m.deps.ui
    return {
      m,
      ssh,
      /** Runs `zekno <args>` on the stand-in terminal, with `ssh` meaning the stand-in. */
      start(t: ReturnType<typeof terminal>, ...args: string[]) {
        m.deps.ui = t.ui
        return withSsh(ssh, () => m.zekno(...args)).finally(
          () => (m.deps.ui = plain)
        )
      },
    }
  }

  test("zekno status with two servers: mock-up 1; Enter collapses it to ✔ Server  prod and the status follows; Esc ends with ✖ Nothing was done.", async () => {
    const s = await servers()
    const t = terminal()
    const done = s.start(t, "status")
    await shows(t, "? Which server?", 20_000)
    expect(t.lines()).toEqual(MOCK_UP_1)
    t.keys(ENTER)
    expect(await done).toBe(0)
    await t.ui.close()
    const after = t.lines()
    expect(after[0]).toBe("✔ Server  prod")
    // prod's runner holds the list from before staging was added: status says so, as it always does.
    expect(after[1]).toMatch(/^prod ● reachable team list v\d+/)
    expect(after).not.toContain("? Which server?")

    const left = terminal()
    const leaving = s.start(left, "status")
    await shows(left, "? Which server?", 20_000)
    left.keys(ESC)
    expect(await leaving).toBe(1)
    await left.ui.close()
    expect(left.lines()).toEqual(["? Which server?", "✖ Nothing was done."])
  }, 60_000)

  test("zekno status with one server: it is used and said, and no list is drawn", async () => {
    const s = await servers({ only: true })
    const t = terminal()
    expect(await s.start(t, "status")).toBe(0)
    await t.ui.close()
    expect(t.lines()[0]).toBe("  Using prod, your only server.")
    expect(t.raw()).not.toContain("Which server?")
  }, 60_000)

  test("zekno logs and zekno deploy with --server prod: mock-up 2's rows, + a new app for deploy only, its name with the folder's filled in", async () => {
    const s = await servers()
    s.m.compose(COMPOSE_V1)
    // api first and demo last, so this machine's latest deploy, demo, comes first, as in mock-up 2.
    await withSsh(s.ssh, async () => {
      for (let deploy = 0; deploy < 12; deploy++)
        expect(
          await s.m.zekno("deploy", "--app", "api", "--server", "prod")
        ).toBe(0)
      for (let deploy = 0; deploy < 4; deploy++)
        expect(
          await s.m.zekno("deploy", "--app", "demo", "--server", "prod")
        ).toBe(0)
    })
    s.m.docker.ps("demo", RUNNING)
    s.m.docker.ps("api", RUNNING)
    const rows = [
      "  ❯ demo       deploy 4, running",
      "    api        deploy 12, running",
    ]

    const logs = terminal()
    const following = s.start(logs, "logs", "--server", "prod", "--no-follow")
    await shows(logs, "? Which app on prod?", 20_000)
    expect(logs.lines()).toEqual([
      "? Which app on prod?",
      ...rows,
      "  ↑↓ move   enter choose   esc leave",
    ])
    logs.keys(ENTER)
    expect(await following).toBe(0)
    await logs.ui.close()
    expect(logs.lines()[0]).toBe("✔ App  demo")

    const folder = join(tempDir("folders"), "my-folder")
    mkdirSync(folder)
    writeFileSync(join(folder, "compose.yaml"), COMPOSE_V1)
    s.m.deps.cwd = folder
    const deploy = terminal()
    const deploying = s.start(deploy, "deploy", "--server", "prod")
    await shows(deploy, "? Which app on prod?", 20_000)
    expect(deploy.lines()).toEqual([
      "? Which app on prod?",
      ...rows,
      "    + a new app",
      "  ↑↓ move   enter choose   esc leave",
    ])
    deploy.keys(DOWN)
    await shows(deploy, "    api        deploy 12, running")
    deploy.keys(DOWN)
    await shows(deploy, "  ❯ + a new app")
    deploy.keys(ENTER)
    await shows(deploy, "? Name for the new app › my-folder")
    // Choosing + a new app leaves no line of its own: the typed question follows the list straight away (mock-up 2).
    expect(deploy.lines()).toEqual(["? Name for the new app › my-folder"])
    deploy.keys(ESC)
    expect(await deploying).toBe(1)
    await deploy.ui.close()
    expect(deploy.lines()).toEqual([
      "? Name for the new app › my-folder",
      "✖ Nothing was done.",
    ])
  }, 60_000)
})
