/**
 * What single commands ask at a terminal, and what they never ask without
 * one (specs/006-cli-small-features, contracts/questions.md, "The lists each
 * command offers"; data-model.md, "Server row and app row").
 *
 * This file: questions in single commands (User Story 2), in the world of
 * asking-commands-helpers.ts.
 */
import { describe, expect, test } from "bun:test"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { ready, twin, type Asked } from "../support/helpers"
import {
  RUNNING,
  BOTH_SERVERS,
  twoServers,
  atTerminal,
  snapshot,
  alike,
  COMMANDS,
  answersFor,
  flagsFor,
} from "./asking-commands-helpers"

describe("questions in single commands (User Story 2)", () => {
  test("with no flags, each command asks what it lacks, server then app, and then does what it does when given them; the keychain read once", async () => {
    const m = await twoServers()
    for (const { args, asks, before } of COMMANDS) {
      await before?.(m)
      const asked = await atTerminal(m, answersFor(asks), ...args)
      const expected: Asked[] = [
        { kind: "choose", question: "Which server?", rows: BOTH_SERVERS },
        ...(asks.includes("app")
          ? [
              {
                kind: "choose" as const,
                question: "Which app on dev?",
                rows: ["web\tdeploy N, running"],
              },
            ]
          : []),
      ]
      // The deploy number grows as rollback runs; the rest is exact.
      const numbered = asked.asked.map((question) => ({
        ...question,
        ...(question.rows
          ? {
              rows: question.rows.map((row) =>
                row.replace(/deploy \d+/, "deploy N")
              ),
            }
          : {}),
      }))
      expect({ args, asked: numbered }).toEqual({ args, asked: expected })
      expect({ args, gets: asked.gets }).toEqual({ args, gets: 1 })
      const askedIn = m.deps.cwd
      await before?.(m)
      const given = await atTerminal(m, [], ...flagsFor(args, asks))
      expect({ args, asked: given.asked }).toEqual({ args, asked: [] })
      expect({
        args,
        code: asked.code,
        out: alike(asked.out, askedIn),
        err: alike(asked.err, askedIn),
      }).toEqual({
        args,
        code: given.code,
        out: alike(given.out, m.deps.cwd),
        err: alike(given.err, m.deps.cwd),
      })
    }
  }, 60_000)

  test("given --server it asks only the app; given both, or in a linked folder, it asks nothing", async () => {
    const m = await twoServers()
    for (const { args, asks, before } of COMMANDS.filter((command) =>
      command.asks.includes("app")
    )) {
      await before?.(m)
      const app = await atTerminal(
        m,
        [{ choose: "web" }],
        ...args,
        "--server",
        "dev"
      )
      expect({
        args,
        asked: app.asked.map((question) => question.question),
      }).toEqual({ args, asked: ["Which app on dev?"] })
      await before?.(m)
      const both = await atTerminal(m, [], ...flagsFor(args, asks))
      expect({ args, asked: both.asked }).toEqual({ args, asked: [] })
    }
    // A linked folder gives both: nothing is asked, and nothing is read for a list.
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    for (const { args } of COMMANDS.filter(
      (command) => command.args[0] !== "link" && command.args[0] !== "server"
    )) {
      m.typing("again")
      if (args[1] === "rm")
        expect(await m.zekno("secret", "set", "GREETING")).toBe(0)
      m.typing("again")
      const linked = await atTerminal(m, [], ...args)
      expect({
        args,
        asked: linked.asked,
        batch: linked.connections.filter((how) => how === "batch"),
      }).toEqual({ args, asked: [], batch: [] })
    }
  }, 60_000)

  test("with one server it is used and said, and no server is asked", async () => {
    const m = await ready()
    expect(await m.zekno("deploy", "--app", "web", "--server", "dev")).toBe(0)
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
    for (const { args, asks, before } of COMMANDS) {
      await before?.(m)
      const run = await atTerminal(
        m,
        asks.includes("app") ? [{ choose: "web" }] : [],
        ...args
      )
      expect({ args, first: run.events[0] }).toEqual({
        args,
        first: "  Using dev, your only server.",
      })
      expect({
        args,
        asked: run.asked.map((question) => question.question),
      }).toEqual({
        args,
        asked: asks.includes("app") ? ["Which app on dev?"] : [],
      })
    }
  }, 60_000)

  test("leaving any question: Nothing was done., status 1, no file changed, and nothing started after the question", async () => {
    const m = await twoServers()
    for (const { args, asks, before } of COMMANDS) {
      for (let at = 0; at < asks.length; at++) {
        await before?.(m)
        const files = snapshot(m)
        const left = await atTerminal(
          m,
          [...answersFor(asks).slice(0, at), "leave"],
          ...args
        )
        expect({ args, at, code: left.code, err: left.err }).toEqual({
          args,
          at,
          code: 1,
          err: ["Nothing was done."],
        })
        expect({ args, at, same: snapshot(m) }).toEqual({
          args,
          at,
          same: files,
        })
        // Only the read for the list of apps, in batch mode, which changes nothing: no runner was asked to do anything.
        expect({ args, at, connections: left.connections }).toEqual({
          args,
          at,
          connections: at === 0 ? [] : ["batch"],
        })
      }
    }
  }, 60_000)

  test("a zekno.json signed by the team and not used here: the first-use question comes first, before any question and any read", async () => {
    const m = await twoServers()
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    const other = await twin(m)
    other.deps.cwd = m.project
    other.docker.ps("web", RUNNING)
    const run = await atTerminal(other, [{ yes: true }], "secret", "ls")
    expect(run.code).toBe(0)
    expect(run.events[0]).toBe(
      "? Ada linked this folder to web on dev. Use it here?"
    )
    expect(run.asked).toEqual([
      {
        kind: "confirm",
        question: "Ada linked this folder to web on dev. Use it here?",
      },
    ])
    expect(run.events.filter((event) => event.startsWith("step "))).toEqual([])
    // No: Nothing was done., and nothing was read or asked after it.
    const another = await twin(m)
    another.deps.cwd = m.project
    const no = await atTerminal(another, [{ yes: false }], "status")
    expect({
      code: no.code,
      err: no.err,
      connections: no.connections,
      steps: no.events.filter((event) => event.startsWith("step ")),
    }).toEqual({
      code: 1,
      err: ["Nothing was done."],
      connections: [],
      steps: [],
    })
  }, 60_000)

  test("a zekno.json not signed by the team: A14 is drawn, then the questions, as if it were not there", async () => {
    const m = await twoServers()
    writeFileSync(
      join(m.project, "zekno.json"),
      JSON.stringify({ app: "other", server: "staging" })
    )
    const run = await atTerminal(
      m,
      [{ choose: "dev" }, { choose: "web" }],
      "secret",
      "ls"
    )
    expect(run.code).toBe(0)
    expect(run.events.slice(0, 2)).toEqual([
      "! zekno.json here is not signed by your team, so zekno does not use it. It names other on staging.",
      "? Which server?",
    ])
    expect(run.asked.map((question) => question.question)).toEqual([
      "Which server?",
      "Which app on dev?",
    ])
    expect(run.out).toEqual(["GREETING\tversion 1"])
  }, 60_000)
})
