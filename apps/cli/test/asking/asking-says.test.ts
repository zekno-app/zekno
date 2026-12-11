/**
 * What single commands ask at a terminal, and what they never ask without
 * one (specs/006-cli-small-features, contracts/questions.md, "The lists each
 * command offers"; data-model.md, "Server row and app row").
 *
 * This file: what a command says instead of asking (User Story 2), and that
 * nothing is asked with no terminal.
 */
import { describe, expect, test } from "bun:test"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import {
  NO_SERVER_YET as A4,
  NO_TEAM_AT_TERMINAL as A3,
  noApps as A5,
} from "../../src/asking/asking"
import { MISSING_APP, MISSING_SERVER } from "../../src/cli/errors"
import { COMPOSE_V1, machine } from "../support/helpers"
import {
  realRunner,
  sshStandIn,
  standInServer,
  withSsh,
} from "../support/stand-in-server"
import { OWN } from "./asking-helpers"
import { twoServers, atTerminal, COMMANDS } from "./asking-commands-helpers"

describe("what a command says instead of asking (User Story 2)", () => {
  test("with no team: A3, for every command that needs one, server add and server ls included; status 1", async () => {
    const m = machine()
    m.compose(COMPOSE_V1)
    const commands = [
      ...COMMANDS.map((command) => command.args),
      ["server", "add", "two", "--local"],
      ["server", "ls"],
      ["secret", "set"],
    ]
    for (const args of commands) {
      const run = await atTerminal(m, [], ...args)
      expect({ args, code: run.code, err: run.err, asked: run.asked }).toEqual({
        args,
        code: 1,
        err: [A3],
        asked: [],
      })
    }
    expect(existsSync(join(m.home, "profile.json"))).toBe(false)
  })

  test("with a team and no server: A4; a server with no apps: A5", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    m.compose(COMPOSE_V1)
    for (const { args } of COMMANDS) {
      const run = await atTerminal(m, [], ...args)
      expect({ args, code: run.code, err: run.err }).toEqual({
        args,
        code: 1,
        err: [A4],
      })
    }
    const two = await twoServers()
    const empty = await atTerminal(
      two,
      [],
      "secret",
      "ls",
      "--server",
      "staging"
    )
    expect({ code: empty.code, err: empty.err }).toEqual({
      code: 1,
      err: [A5("staging")],
    })
  }, 60_000)

  test("what needs no answer is checked before any question", async () => {
    const m = await twoServers()
    const cases: [string[], number, string][] = [
      [
        ["secret", "set"],
        2,
        "Say which secret: `zekno secret set <NAME> ...`.\nRun `zekno --help` for the list of commands.",
      ],
      [
        ["secret", "set", "A=b"],
        1,
        "A secret name uses letters, digits and underscore, and does not start with a digit.",
      ],
      [
        ["secret", "set", "PATH"],
        1,
        '"PATH" is reserved: the runner uses it to start Docker. Choose another name.',
      ],
      [
        ["secret", "rm"],
        2,
        "Say which secret: `zekno secret rm <NAME> ...`.\nRun `zekno --help` for the list of commands.",
      ],
      [
        ["rollback", "--to", "x"],
        2,
        "`--to` takes a deploy number, such as `--to 3`.\nRun `zekno --help` for the list of commands.",
      ],
      [
        ["logs", "--tail", "9999"],
        2,
        "`--tail` takes a whole number from 0 to 1000.\nRun `zekno --help` for the list of commands.",
      ],
    ]
    for (const [args, code, sentence] of cases) {
      const run = await atTerminal(m, [], ...args)
      expect({
        args,
        code: run.code,
        err: run.err,
        asked: run.asked,
        connections: run.connections,
      }).toEqual({ args, code, err: [sentence], asked: [], connections: [] })
    }
    // zekno link would have to replace a file here that is not the team's: A15, before anything is asked; with --force it asks.
    writeFileSync(
      join(m.project, "zekno.json"),
      JSON.stringify({ app: "other", server: "dev" })
    )
    const link = await atTerminal(m, [], "link")
    expect({ code: link.code, err: link.err, asked: link.asked }).toEqual({
      code: 1,
      err: [
        `There is already a zekno.json in ${m.project}. Run \`zekno link --force\` to replace it.`,
      ],
      asked: [],
    })
    const forced = await atTerminal(
      m,
      [{ choose: "dev" }, { choose: "web" }],
      "link",
      "--force"
    )
    expect(forced.code).toBe(0)
    expect(forced.events[0]).toBe(
      "! zekno.json here is not signed by your team, so zekno does not use it. It names other on dev."
    )
    expect(
      JSON.parse(readFileSync(join(m.project, "zekno.json"), "utf8"))
    ).toMatchObject({ app: "web", server: "dev" })
  }, 60_000)

  test("server update asks for the server, then asks its own question; over SSH as anywhere", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    const server = standInServer()
    m.deps.release = {
      version: OWN,
      files: {
        "linux-x64": { sha256: server.release(realRunner(m.docker.path)) },
        "linux-arm64": { sha256: null },
      },
    }
    const ssh = sshStandIn(server)
    await withSsh(ssh, async () => {
      expect(
        await m.zekno("server", "add", "prod", "--ssh", "deploy@203.0.113.7")
      ).toBe(0)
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
      const calls = ssh.calls().length
      const run = await atTerminal(
        m,
        [{ choose: "prod" }, { yes: false }],
        "server",
        "update"
      )
      expect(run.code).toBe(0)
      expect(run.asked).toEqual([
        {
          kind: "choose",
          question: "Which server?",
          rows: ["prod\tdeploy@203.0.113.7", "staging\tthis machine"],
        },
        {
          kind: "confirm",
          question: `Replace the runner on prod with version ${OWN}? The server downloads it and checks it before it replaces the old one.`,
        },
      ])
      expect(run.out).toEqual(["Nothing was changed."])
      // Nothing reached the server: the question came first, and it was answered no.
      expect(ssh.calls().length).toBe(calls)
    })
  }, 60_000)
})

describe("with no terminal nothing is asked (FR-002, FR-028)", () => {
  test("each missing detail: today's sentence and status, and nothing asked or drawn", async () => {
    const m = await twoServers()
    let notes = 0
    const plain = m.deps.ui
    m.deps.ui = { ...plain, note: (text) => (notes++, plain.note(text)) }
    const help = "\nRun `zekno --help` for the list of commands."
    const cases: [string[], number, string][] = [
      [["rollback"], 2, MISSING_SERVER + help],
      [["rollback", "--server", "dev"], 2, MISSING_APP + help],
      [["status"], 2, MISSING_SERVER + help],
      [["logs", "--no-follow"], 2, MISSING_SERVER + help],
      [["logs", "--server", "dev", "--no-follow"], 2, MISSING_APP + help],
      [["secret", "set", "GREETING"], 2, MISSING_SERVER + help],
      [["secret", "set", "GREETING", "--server", "dev"], 2, MISSING_APP + help],
      [["secret", "rm", "GREETING"], 2, MISSING_SERVER + help],
      [["secret", "ls"], 2, MISSING_SERVER + help],
      [["secret", "ls", "--server", "dev"], 2, MISSING_APP + help],
      [["link"], 2, MISSING_SERVER + help],
      [["link", "--server", "dev"], 2, MISSING_APP + help],
      [
        ["server", "update"],
        2,
        "Say which server: `zekno server update <name>`." + help,
      ],
      // As before: the server and the app are found before the name or `--to` is looked at.
      [["secret", "set"], 2, MISSING_SERVER + help],
      [["rollback", "--to", "x"], 2, MISSING_SERVER + help],
    ]
    for (const [args, code, sentence] of cases) {
      const [out, err] = [m.out.length, m.err.length]
      expect({ args, code: await m.zekno(...args) }).toEqual({ args, code })
      expect({ args, out: m.out.slice(out), err: m.err.slice(err) }).toEqual({
        args,
        out: [],
        err: [sentence],
      })
    }
    // No team: today's sentence, not the terminal's.
    const bare = machine()
    for (const args of [["status"], ["secret", "ls"], ["server", "ls"]]) {
      expect(await bare.zekno(...args)).toBe(1)
      expect(bare.lastErr()).toBe(
        "No team on this machine yet. Run `zekno init --name <you>` first."
      )
    }
    expect(notes).toBe(0)
  }, 60_000)
})
