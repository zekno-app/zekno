/**
 * `zekno deploy` at a terminal, from nothing (specs/006-cli-small-features,
 * User Story 1, contracts/first-deploy.md, mock-up 3): end to end against the
 * stand-in server and the stand-in `ssh`, with the real runner as the release
 * and the stand-in Docker, an in-memory key store, and a person's answers
 * given by `answering`. Each case also looks at what is on disk and on the
 * stand-in server.
 *
 * This file: the building blocks, a deploy from nothing, leaving a question
 * and running again, and a step that fails. What is asked by what is given, a
 * name the server holds, a profile already there and piped output are in
 * first-deploy-given.test.ts; the drawn look and a deploy from zekno.app.json
 * in first-deploy-drawn.test.ts.
 */
import { describe, expect, test } from "bun:test"
import { existsSync, rmSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import {
  DESTINATION_RULE,
  expectsValues,
  KEPT_SO_FAR,
  MEMBER_NAME_RULE,
  NOTHING_MORE,
  openingLine,
  rememberFolder,
  SERVER_NAME_RULE,
  serverTaken,
} from "../../src/asking/first-deploy"
import { SSH_IDENTITY } from "../../src/commands/server"
import { openTeam, reopenTeam } from "../../src/cli/context"
import { prepareServerAdd } from "../../src/ops/server"
import { filesUnder, ready } from "../support/helpers"
import {
  OWN,
  DESTINATION,
  VALUE,
  ALL,
  QUESTIONS,
  DOCKER_MISSING,
  general,
  FROM_NOTHING,
  fromNothing,
} from "./first-deploy-helpers"

describe("the building blocks of the first deploy", () => {
  test("F1 counts what is missing, and is said only when the key or a server is", () => {
    expect(openingLine({ key: true, server: true, app: true })).toBe(
      "Nothing is set up on this machine yet. Three things first: your key, a server, this app."
    )
    expect(openingLine({ key: false, server: true, app: true })).toBe(
      "Two things first: a server, this app."
    )
    expect(openingLine({ key: true, server: true, app: false })).toBe(
      "Nothing is set up on this machine yet. Two things first: your key, a server."
    )
    expect(openingLine({ key: false, server: true, app: false })).toBe(
      "One thing first: a server."
    )
    expect(
      openingLine({ key: false, server: false, app: true })
    ).toBeUndefined()
    expect(
      openingLine({ key: false, server: false, app: false })
    ).toBeUndefined()
  })

  test("the sentences of contracts/first-deploy.md, and those the server step shares with zekno server add", async () => {
    expect(rememberFolder("demo", "prod")).toBe(
      "Remember this folder? It writes zekno.json, so it always deploys demo to prod."
    )
    expect(expectsValues("compose.yaml", 1)).toBe(
      "compose.yaml expects 1 value that has no secret yet."
    )
    expect(expectsValues("compose.yaml", 3)).toBe(
      "compose.yaml expects 3 values that have no secret yet."
    )
    expect(NOTHING_MORE).toBe(
      "Nothing more was done. What was set up so far is kept: run `zekno deploy` again to carry on."
    )
    expect(KEPT_SO_FAR).toBe(
      "What was set up so far is kept: run `zekno deploy` again to carry on."
    )
    expect(MEMBER_NAME_RULE).toBe(
      "A name is 1 to 64 characters, with no control character and no space at either end."
    )
    expect(SSH_IDENTITY).toBe(
      "You reached this server over SSH, so its identity rests on SSH's host verification."
    )
    // A7 and A8 are what `zekno server add` says for the same mistakes.
    const m = await ready()
    expect(
      prepareServerAdd(m.deps, "prod", { ssh: "-oProxyCommand=x" })
    ).rejects.toThrow(DESTINATION_RULE)
    expect(
      prepareServerAdd(m.deps, "Prod", { ssh: DESTINATION })
    ).rejects.toThrow(SERVER_NAME_RULE)
    expect(
      prepareServerAdd(m.deps, "dev", { ssh: DESTINATION })
    ).rejects.toThrow(serverTaken("dev"))
  })

  test("reopenTeam reads the profile again and proves it again, without the keychain; a changed profile is refused", async () => {
    const m = await ready()
    const team = await openTeam(m.deps)
    expect(
      await m.zekno("server", "add", "two", "--local", "--home", tempDir("two"))
    ).toBe(0)
    m.deps.keyStore = {
      get: () => {
        throw new Error("the keychain was read")
      },
      set: () => {
        throw new Error("the keychain was written")
      },
      delete: () => {
        throw new Error("the keychain was written")
      },
    }
    const again = reopenTeam(team)
    expect(again.profile.servers.map((server) => server.name)).toEqual([
      "dev",
      "two",
    ])
    expect(again.trust.version).toBe(team.trust.version + 1)
    expect(again.withSigner).toBe(team.withSigner)
    m.tamper("profile.json", (json) => ({
      ...json,
      servers: [...json.servers, { ...json.servers[0], name: "evil" }],
    }))
    expect(() => reopenTeam(team)).toThrow(
      'The profile names a server "evil" that is not in the signed team list.'
    )
  })
})

describe("zekno deploy from nothing (mock-up 3)", () => {
  test("six answers: the key, the server, the app, the folder, the value, then the deploy; the keychain read once after the key was written", async () => {
    const s = fromNothing()
    const run = await s.deploy(ALL)
    expect(run.errors).toEqual([])
    expect(run.code).toBe(0)
    expect(run.questions).toEqual(QUESTIONS)
    expect(run.asked[3]).toEqual({
      kind: "ask",
      question: "Name for this app",
      fill: "demo",
    })
    expect(run.unanswered()).toBe(0)
    expect(run.refused).toEqual([])
    expect(general(run.events)).toEqual(FROM_NOTHING)
    expect(run.out.at(-1)).toBe(
      "Deploy 1 of demo is running on prod with 1 secret."
    )
    expect(s.gets()).toBe(1)

    // On this machine: the key, the profile with the server, the value sealed, zekno.json signed and recorded.
    expect(s.m.keyStore.size()).toBe(1)
    expect(s.profile()?.servers.map((server) => server.name)).toEqual(["prod"])
    expect(s.records()).toHaveLength(1)
    expect(s.linked()).toBe(true)
    expect(existsSync(join(s.m.home, "links.json"))).toBe(true)
    // The value only in its sealed record: in no file of the profile folder or the project folder in plain text, and in no line.
    for (const file of [...filesUnder(s.m.home), ...filesUnder(s.project)])
      expect({ file: file.path, has: file.content.includes(VALUE) }).toEqual({
        file: file.path,
        has: false,
      })
    expect([...s.m.out, ...s.m.err, ...run.events].join("\n")).not.toContain(
      VALUE
    )
    // On the server: the runner where the installer puts it, holding the team list with the server.
    expect(existsSync(s.server.runnerPath)).toBe(true)
    expect(await s.rosterOnServer()).toBe(2)
    // The installer ran once, as `zekno server add` runs it, and its connection became the session that set the runner up.
    const calls = s.ssh.calls()
    const install = `-o ServerAliveInterval=30 -- ${DESTINATION} sh -s -- add ${OWN} release x64 ${s.m.deps.release!.files["linux-x64"].sha256}`
    expect(calls.filter((call) => call.includes("sh -s --"))).toEqual([install])
    expect(calls[0]).toBe(install)
    // Then the apps were read in batch mode, and the deploy went to the runner where the installer put it.
    expect(calls.at(-1)).toBe(
      `-o ServerAliveInterval=30 -- ${DESTINATION} ~/.local/bin/zekno-runner session`
    )
  }, 60_000)

  test("a second run asks nothing and deploys again", async () => {
    const s = fromNothing()
    expect((await s.deploy(ALL)).code).toBe(0)
    const again = await s.deploy([])
    expect(again.code).toBe(0)
    expect(again.asked).toEqual([])
    expect(again.events).toEqual(["deploy demo prod"])
    expect(again.out.at(-1)).toBe(
      "Deploy 2 of demo is running on prod with 1 secret."
    )
    expect(s.gets()).toBe(1)
  }, 60_000)
})

describe("leaving a question, then running again (contracts/first-deploy.md, 'When it stops in the middle')", () => {
  /** What exists after leaving at each question, and what the next run then asks. */
  const cases: {
    at: number
    left: (s: ReturnType<typeof fromNothing>) => Promise<void>
    next: string[]
    opening?: string
  }[] = [
    {
      at: 0,
      left: async (s) => {
        expect(s.profile()).toBeUndefined()
        expect(s.m.keyStore.size()).toBe(0)
      },
      next: QUESTIONS,
      opening:
        "  Nothing is set up on this machine yet. Three things first: your key, a server, this app.",
    },
    {
      at: 1,
      left: async (s) => {
        expect(s.profile()?.servers).toEqual([])
        expect(s.m.keyStore.size()).toBe(1)
      },
      next: QUESTIONS.slice(1),
      opening: "  Two things first: a server, this app.",
    },
    {
      at: 2,
      left: async (s) => {
        expect(s.profile()?.servers).toEqual([])
        expect(existsSync(s.server.runnerPath)).toBe(false)
        expect(s.ssh.calls()).toEqual([])
      },
      next: QUESTIONS.slice(1),
      opening: "  Two things first: a server, this app.",
    },
    {
      at: 3,
      left: async (s) => {
        // The server is whole: in the profile, the runner installed and set up, holding the team list with it (the sync of `server add`).
        expect(s.profile()?.servers.map((server) => server.name)).toEqual([
          "prod",
        ])
        expect(existsSync(s.server.runnerPath)).toBe(true)
        expect(await s.rosterOnServer()).toBe(2)
        expect(s.linked()).toBe(false)
      },
      next: QUESTIONS.slice(3),
    },
    {
      at: 4,
      left: async (s) => {
        expect(s.linked()).toBe(false)
        expect(existsSync(join(s.m.home, "links.json"))).toBe(false)
      },
      next: QUESTIONS.slice(3),
    },
    {
      at: 5,
      left: async (s) => {
        expect(s.linked()).toBe(true)
        expect(s.records()).toEqual([])
      },
      next: QUESTIONS.slice(5),
    },
  ]

  for (const { at, left, next, opening } of cases) {
    test(`left at "${QUESTIONS[at]!.split("?")[0]}": ${at === 0 ? "Nothing was done." : "F8"}, nothing half-made, and the next run asks only what is missing`, async () => {
      const s = fromNothing()
      const leaving = await s.deploy([...ALL.slice(0, at), "leave"])
      expect(leaving.code).toBe(1)
      expect(leaving.questions).toEqual(QUESTIONS.slice(0, at + 1))
      expect(leaving.errors).toEqual([
        at === 0 ? "Nothing was done." : NOTHING_MORE,
      ])
      expect(
        leaving.events.filter((event) => event.startsWith("deploy "))
      ).toEqual([])
      await left(s)

      const carried = await s.deploy(ALL.slice(ALL.length - next.length))
      expect(carried.errors).toEqual([])
      expect(carried.code).toBe(0)
      expect(carried.questions).toEqual(next)
      const first = carried.events[0]
      if (opening === undefined)
        expect(first?.includes("things first")).toBe(false)
      else expect(first).toBe(opening)
      // After the server was made, a run finds it: the one server, used and said.
      if (at === 3 || at === 4)
        expect(first).toBe("  Using prod, your only server.")
      expect(carried.out.at(-1)).toBe(
        "Deploy 1 of demo is running on prod with 1 secret."
      )
    }, 60_000)
  }
})

describe("when a step fails, or there is nothing to deploy", () => {
  test("the installer fails: its sentence and F9, the key kept, no server, nothing left on the server; with Compose back, a run carries on from the server", async () => {
    const s = fromNothing()
    s.server.noCompose()
    const failed = await s.deploy(ALL.slice(0, 3))
    expect(failed.code).toBe(1)
    expect(failed.err).toEqual([`${DOCKER_MISSING} ${KEPT_SO_FAR}`])
    expect(s.m.keyStore.size()).toBe(1)
    expect(s.profile()?.servers).toEqual([])
    expect(s.server.leftovers()).toEqual([])
    expect(existsSync(s.server.runnerPath)).toBe(false)

    rmSync(join(s.server.root, "state", "no-compose"))
    const carried = await s.deploy(ALL.slice(1))
    expect(carried.code).toBe(0)
    expect(carried.events[0]).toBe("  Two things first: a server, this app.")
    expect(carried.questions).toEqual(QUESTIONS.slice(1))
  }, 60_000)

  test("SSH cannot connect: today's sentence and F9, the key kept, no server", async () => {
    const s = fromNothing()
    s.ssh.down()
    const failed = await s.deploy(ALL.slice(0, 3))
    expect(failed.code).toBe(1)
    expect(failed.err).toEqual([
      `${DESTINATION} could not be reached over SSH. Check that \`ssh ${DESTINATION}\` works from this machine. ${KEPT_SO_FAR}`,
    ])
    expect(s.profile()?.servers).toEqual([])
  }, 60_000)

  test("no Compose file, no Dockerfile (step 2, CL10): I1 before anything, I3 under it; no to it, and nothing is made", async () => {
    const s = fromNothing({ compose: null })
    const run = await s.deploy([{ yes: false }])
    expect(run.code).toBe(1)
    expect(JSON.stringify(run.asked)).toMatch(
      /^\[\{"kind":"confirm","question":"Fetch Railpack and mise \(\d+ MB\) to find out how to build this folder\? There is no Dockerfile here\.","under":\["\(dim\) Railpack is a program made by Railway\. zekno runs it on this machine, on the files it would send, and Railpack runs mise, a program that looks up language versions online\."\]\}\]$/
    )
    expect(run.errors).toEqual(["Nothing was done."])
    expect(s.profile()).toBeUndefined()
    expect(s.m.keyStore.size()).toBe(0)
  })

  test("an empty Compose file: the same, with its own sentence", async () => {
    const s = fromNothing({ compose: "  \n" })
    const run = await s.deploy([])
    expect(run.code).toBe(1)
    expect(run.err).toHaveLength(1)
    expect(run.err[0]).toMatch(
      /^The Compose file at .*compose\.yaml is empty\.$/
    )
    expect(run.asked).toEqual([])
    expect(s.profile()).toBeUndefined()
  })
})
