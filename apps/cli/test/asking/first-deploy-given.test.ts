/**
 * `zekno deploy` at a terminal, from nothing (specs/006-cli-small-features,
 * User Story 1, contracts/first-deploy.md, mock-up 3): end to end against the
 * stand-in server and the stand-in `ssh`, with the real runner as the release
 * and the stand-in Docker, an in-memory key store, and a person's answers
 * given by `answering`. Each case also looks at what is on disk and on the
 * stand-in server.
 *
 * This file: what is asked depends on what is given and what exists, a name
 * typed as new that the server already holds, a profile already there, and
 * piped output, which never asks.
 */
import { describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { acceptedLinks } from "../../src/project/accepted"
import { appTaken } from "../../src/shared/app-names"
import {
  DESTINATION_RULE,
  expectsValues,
  KEPT_SO_FAR,
  MEMBER_NAME_RULE,
  NOTHING_MORE,
  rememberFolder,
  SERVER_NAME_RULE,
} from "../../src/asking/first-deploy"
import { MISSING_APP, MISSING_SERVER } from "../../src/cli/errors"
import {
  answering,
  COMPOSE_V1,
  machine,
  ready,
  twin,
  type Answer,
  type Asked,
} from "../support/helpers"
import { snapshot, withSsh } from "../support/stand-in-server"
import {
  COMPOSE_DB,
  DESTINATION,
  VALUE,
  ALL,
  VALUE_QUESTION,
  QUESTIONS,
  RUNNING,
  journal,
  fromNothing,
  type Machine,
} from "./first-deploy-helpers"

describe("what is asked depends on what is given and what exists", () => {
  test("a value skipped: no secret for it, the deploy goes on, and the next run asks for it again", async () => {
    const s = fromNothing()
    const skipped = await s.deploy([...ALL.slice(0, 5), "skip"])
    expect(skipped.code).toBe(0)
    expect(s.records()).toEqual([])
    expect(skipped.out.at(-1)).toBe(
      "Deploy 1 of demo is running on prod with no secrets."
    )
    const again = await s.deploy([{ value: VALUE }])
    expect(again.questions).toEqual([VALUE_QUESTION])
    expect(again.code).toBe(0)
    expect(s.records()).toHaveLength(1)
  }, 60_000)

  test('"n" to remember this folder: no zekno.json, and the next run asks the app again from the server\'s list', async () => {
    const s = fromNothing()
    const first = await s.deploy([
      ...ALL.slice(0, 4),
      { yes: false },
      { value: VALUE },
    ])
    expect(first.code).toBe(0)
    expect(s.linked()).toBe(false)
    s.m.docker.ps("demo", RUNNING)
    const again = await s.deploy([{ choose: "demo" }, { yes: false }])
    expect(again.code).toBe(0)
    expect(again.events[0]).toBe("  Using prod, your only server.")
    expect(again.asked[0]).toEqual({
      kind: "choose",
      question: "Which app on prod?",
      rows: ["demo\tdeploy 1, running", "+ a new app"],
    })
    expect(again.questions).toEqual([
      "Which app on prod?",
      rememberFolder("demo", "prod"),
    ])
    expect(again.out.at(-1)).toBe(
      "Deploy 2 of demo is running on prod with 1 secret."
    )
  }, 60_000)

  test("with --server prod: the server is not asked a name; with --app api: no app is asked, and the opening line counts two things", async () => {
    const named = fromNothing()
    const server = await named.deploy(
      [ALL[0]!, ALL[1]!, ALL[3]!, ALL[4]!, ALL[5]!],
      "--server",
      "prod"
    )
    expect(server.code).toBe(0)
    expect(server.questions).toEqual(
      QUESTIONS.filter((question) => question !== "A name for it")
    )
    expect(named.profile()?.servers.map((entry) => entry.name)).toEqual([
      "prod",
    ])

    const app = fromNothing()
    const given = await app.deploy(
      [ALL[0]!, ALL[1]!, ALL[2]!, { yes: true }, { value: VALUE }],
      "--app",
      "api"
    )
    expect(given.code).toBe(0)
    expect(given.events[0]).toBe(
      "  Nothing is set up on this machine yet. Two things first: your key, a server."
    )
    expect(given.questions).toEqual([
      "Your name",
      "Where is the server?",
      "A name for it",
      rememberFolder("api", "prod"),
      "Value for DATABASE_URL (api on prod): ",
    ])
    expect(given.out.at(-1)).toBe(
      "Deploy 1 of api is running on prod with 1 secret."
    )
  }, 60_000)

  test("with -f: remember this folder is not asked, and that file is deployed", async () => {
    const s = fromNothing({ compose: null })
    writeFileSync(join(s.project, "other.yaml"), COMPOSE_DB)
    const run = await s.deploy(
      [...ALL.slice(0, 4), { value: VALUE }],
      "-f",
      "other.yaml"
    )
    expect(run.code).toBe(0)
    expect(run.questions).toEqual(
      QUESTIONS.filter((question) => !question.startsWith("Remember"))
    )
    expect(run.events).toContain(
      "! other.yaml expects 1 value that has no secret yet."
    )
    expect(s.linked()).toBe(false)
  }, 60_000)

  test("a --server or --app that is not a name stops before anything is asked or made", async () => {
    const s = fromNothing()
    const server = await s.deploy([], "--server", "Prod")
    expect(server.code).toBe(2)
    expect(server.err).toEqual([
      `${SERVER_NAME_RULE}\nRun \`zekno --help\` for the list of commands.`,
    ])
    const app = await s.deploy([], "--app", "My App")
    expect(app.code).toBe(2)
    expect(app.err).toEqual([
      "Say which app with `--app <name>`: lowercase letters, digits and hyphens.\nRun `zekno --help` for the list of commands.",
    ])
    expect(server.asked).toEqual([])
    expect(app.asked).toEqual([])
    expect(s.profile()).toBeUndefined()
  })

  test("the name refused: A6, and the next answer is used; the destination refused: A7", async () => {
    const s = fromNothing()
    const name = await s.deploy([{ type: " ada" }, "leave"])
    expect(name.refused).toEqual([{ answer: " ada", reason: MEMBER_NAME_RULE }])
    expect(name.err).toEqual(["Nothing was done."])
    const destination = await s.deploy([
      { type: "ada" },
      { type: "-oProxyCommand=x" },
      "leave",
    ])
    expect(destination.refused).toEqual([
      { answer: "-oProxyCommand=x", reason: DESTINATION_RULE },
    ])
    expect(destination.err).toEqual([NOTHING_MORE])
    expect(s.ssh.calls()).toEqual([])
  })
})

describe("a name typed as new that the server already holds (security review S3)", () => {
  const COMPOSE_A = "services:\n  web:\n    image: example/web:1\n"

  /**
   * Machine A deploys api to prod, from nothing, over the stand-in `ssh`; machine B has the same team and
   * server and no history of api, in another folder named api with a Compose file of its own. SSH would ask
   * from now on: a read in batch mode fails as SSH does then, and the deploy's own connection goes ahead.
   */
  async function taken(compose: string) {
    const s = fromNothing({ folder: "api", compose: COMPOSE_A })
    const first = await s.deploy([
      { type: "ada" },
      { type: DESTINATION },
      { type: "prod" },
      { type: "api" },
      { yes: false },
    ])
    expect(first.code).toBe(0)
    const serverId = s.profile()!.servers[0]!.serverId
    const b = await twin(s.m)
    const folder = join(tempDir("elsewhere"), "api")
    mkdirSync(folder)
    writeFileSync(join(folder, "compose.yaml"), compose)
    b.deps.cwd = folder
    s.ssh.ask()
    const before = snapshot(s.server.root)
    const started = s.m.docker.calls().length
    const plain = b.deps.ui
    return {
      s,
      b,
      folder,
      serverId,
      /** `zekno deploy` on B at a terminal, answered by `answers`: its status, the questions, and what it said went wrong. */
      async deploy(answers: Answer[]) {
        b.deps.ui = plain
        const asking = answering(b, answers)
        const err = b.err.length
        const code = await withSsh(s.ssh, () => b.zekno("deploy"))
        return { code, asked: asking.asked, err: b.err.slice(err) }
      },
      /** Nothing signed or recorded on B, nothing sent: the server and its runner byte for byte as they were, and nothing started. */
      nothingSent() {
        expect(existsSync(join(b.home, "history", serverId, "api.json"))).toBe(
          false
        )
        expect(snapshot(s.server.root)).toEqual(before)
        expect(s.m.docker.calls().length).toBe(started)
      },
    }
  }

  const A12 = appTaken("prod", "api")
  const NAME: Asked = {
    kind: "ask",
    question: "Name for this app",
    fill: "api",
  }
  const REMEMBER: Asked = {
    kind: "confirm",
    question: rememberFolder("api", "prod"),
  }

  test("its apps not read: A12 from the deploy's own connection, before anything is signed, stored or sent; a zekno.json this run wrote is taken back, and the next run asks the name again", async () => {
    const t = await taken("services:\n  other:\n    image: example/other:1\n")
    // Not remembered: A12 alone, as nothing was made in this run.
    let run = await t.deploy([{ type: "api" }, { yes: false }])
    expect(run).toEqual({ code: 1, asked: [NAME, REMEMBER], err: [A12] })
    t.nothingSent()

    // Remembered: zekno.json was written and recorded in this run, then taken back once the runner said it holds api.
    const records = acceptedLinks(t.b.home)
    run = await t.deploy([{ type: "api" }, { yes: true }])
    // Nothing else was made in this run, so nothing is said to be kept: A12 alone.
    expect(run).toEqual({ code: 1, asked: [NAME, REMEMBER], err: [A12] })
    expect(existsSync(join(t.folder, "zekno.json"))).toBe(false)
    expect(acceptedLinks(t.b.home)).toEqual(records)
    t.nothingSent()

    // The next run asks the name again, and sends nothing for api unless the person names it, and then stops with A12 again.
    run = await t.deploy(["leave"])
    expect(run).toEqual({ code: 1, asked: [NAME], err: ["Nothing was done."] })
    run = await t.deploy([{ type: "api" }, { yes: false }])
    expect(run).toEqual({ code: 1, asked: [NAME, REMEMBER], err: [A12] })
    t.nothingSent()
    // The deploy's own connection read the runner, without batch mode.
    expect(
      t.s.ssh
        .calls()
        .some((call) =>
          /^-o ServerAliveInterval=30 -- deploy@example\.test \S+ session$/.test(
            call
          )
        )
    ).toBe(true)
  }, 120_000)

  test("a value stored in the same run is kept, and F9 says so; zekno.json is taken back; one that changed since is left, and A12 is said alone", async () => {
    const t = await taken(COMPOSE_DB)
    const run = await t.deploy([
      { type: "api" },
      { yes: true },
      { value: VALUE },
    ])
    expect(run).toEqual({
      code: 1,
      asked: [
        NAME,
        REMEMBER,
        {
          kind: "askValue",
          question: "Value for DATABASE_URL (api on prod): ",
        },
      ],
      err: [expectsValues("compose.yaml", 1), `${A12} ${KEPT_SO_FAR}`],
    })
    expect(existsSync(join(t.folder, "zekno.json"))).toBe(false)
    const secrets = join(t.b.home, "secrets", t.serverId, "api.json")
    expect(JSON.parse(readFileSync(secrets, "utf8")).records).toHaveLength(1)
    t.nothingSent()

    // A zekno.json changed after this run wrote it is not this run's any more: it is left as it is, and F9 is not said,
    // since running again would deploy the app it names.
    const b = t.b
    const plain = b.deps.ui
    const asking = answering(b, [{ type: "api" }, { yes: true }])
    b.deps.ui = {
      ...b.deps.ui,
      deploy: (start) => {
        // The moment the deploy starts, after zekno.json was written: something else changes it.
        writeFileSync(
          join(t.folder, "zekno.json"),
          `${readFileSync(join(t.folder, "zekno.json"), "utf8")}\n`
        )
        return plain.deploy(start)
      },
    }
    const err = b.err.length
    expect(await withSsh(t.s.ssh, () => b.zekno("deploy"))).toBe(1)
    expect(asking.asked).toEqual([NAME, REMEMBER])
    expect(b.err.slice(err)).toEqual([A12])
    expect(existsSync(join(t.folder, "zekno.json"))).toBe(true)
    t.nothingSent()
  }, 120_000)
})

describe("with a profile already (a server on this machine)", () => {
  /** A ready machine, as `answering` drives it, recording what the interface is told. */
  function drive(m: Machine, answers: Answer[]) {
    const plain = m.deps.ui
    const asking = answering(m, answers)
    const events = journal(m)
    return {
      ...asking,
      events,
      async deploy(...args: string[]) {
        const [out, err] = [m.out.length, m.err.length]
        try {
          return {
            code: await m.zekno("deploy", ...args),
            out: m.out.slice(out),
            err: m.err.slice(err),
          }
        } finally {
          m.deps.ui = plain
        }
      },
    }
  }

  test("a server and an unlinked folder: no opening line, the one server said, then the app", async () => {
    const m = await ready()
    const d = drive(m, [{ type: "web" }, { yes: false }, { value: "hello" }])
    const run = await d.deploy()
    expect(run.code).toBe(0)
    expect(d.events.slice(0, 2)).toEqual([
      "  Using dev, your only server.",
      "? Name for this app",
    ])
    expect(d.asked.map((question) => question.question)).toEqual([
      "Name for this app",
      rememberFolder("web", "dev"),
      "Value for GREETING (web on dev): ",
    ])
    expect(d.events.some((event) => event.includes("things first"))).toBe(false)
  })

  test("a zekno.json not signed by the team: named (A14), the questions asked as if it were not there, and remember this folder is not asked", async () => {
    const m = await ready()
    writeFileSync(
      join(m.project, "zekno.json"),
      JSON.stringify({ app: "other", server: "dev" })
    )
    const d = drive(m, [{ type: "web" }, { value: "hello" }])
    const run = await d.deploy()
    expect(run.code).toBe(0)
    expect(d.events[0]).toBe(
      "! zekno.json here is not signed by your team, so zekno does not use it. It names other on dev."
    )
    expect(d.asked.map((question) => question.question)).toEqual([
      "Name for this app",
      "Value for GREETING (web on dev): ",
    ])
    expect(readFileSync(join(m.project, "zekno.json"), "utf8")).toBe(
      JSON.stringify({ app: "other", server: "dev" })
    )
  })

  test("no profile and a zekno.json: F7 before the first question", async () => {
    const s = fromNothing()
    writeFileSync(
      join(s.project, "zekno.json"),
      JSON.stringify({ app: "other", server: "dev" })
    )
    const run = await s.deploy(["leave"])
    expect(run.events.slice(0, 2)).toEqual([
      "! zekno.json here is not signed by your team, so zekno does not use it. It names other on dev.",
      "  Nothing is set up on this machine yet. Three things first: your key, a server, this app.",
    ])
    expect(run.questions).toEqual(["Your name"])
    expect(run.errors).toEqual(["Nothing was done."])
  })

  test("a zekno.json signed by the team and not used here: the first-use question first, and no ends with Nothing was done., nothing connected", async () => {
    const m = await ready()
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    const other = await twin(m)
    other.deps.cwd = m.project
    let connections = 0
    const connect = other.deps.connect
    other.deps.connect = (...args) => (connections++, connect(...args))
    const d = drive(other, [{ yes: false }])
    const run = await d.deploy()
    expect(run.code).toBe(1)
    expect(d.asked).toEqual([
      {
        kind: "confirm",
        question: "Ada linked this folder to web on dev. Use it here?",
      },
    ])
    expect(run.err).toEqual(["Nothing was done."])
    expect(connections).toBe(0)
  })
})

describe("piped: zekno deploy never asks (FR-002, FR-028)", () => {
  test("no team, two servers, no app: today's sentences and statuses, nothing asked or made", async () => {
    const bare = machine()
    bare.compose(COMPOSE_V1)
    expect(await bare.zekno("deploy")).toBe(1)
    expect(bare.err).toEqual([
      "No team on this machine yet. Run `zekno init --name <you>` first.",
    ])
    expect(existsSync(join(bare.home, "profile.json"))).toBe(false)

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
    m.err.length = 0
    expect(await m.zekno("deploy")).toBe(2)
    expect(m.err).toEqual([
      `${MISSING_SERVER}\nRun \`zekno --help\` for the list of commands.`,
    ])
    m.err.length = 0
    expect(await m.zekno("deploy", "--server", "dev")).toBe(2)
    expect(m.err).toEqual([
      `${MISSING_APP}\nRun \`zekno --help\` for the list of commands.`,
    ])
    expect(existsSync(join(m.project, "zekno.json"))).toBe(false)
  })
})
