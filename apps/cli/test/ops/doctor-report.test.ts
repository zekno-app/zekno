/**
 * `zekno doctor` (specs/006-cli-small-features, User Story 4,
 * contracts/doctor.md, mock-ups 5 and 6): each check and each result, the
 * broken setups of quickstart.md ("SC-004"), `--server`, `--json`, the plain
 * lines and the drawn report, and the newer-release check on its first line.
 *
 * Servers are stand-in servers behind stand-in `ssh`s, reached through one
 * router that sends each destination to its own, with the real runner and the
 * stand-in Docker. Every run of `doctor` here also checks that nothing
 * changed (SC-005): every file of the profile folder, the project folder and
 * each stand-in server, with its mode, is byte for byte what it was, and
 * every connection was a read in SSH's batch mode.
 *
 * This file: mock-up 5 in its forms, and the newer release on the first line.
 * The sentences and setups are in doctor.test.ts; each check in
 * doctor-checks.test.ts and doctor-checks-runner.test.ts.
 */
import { describe, expect, test } from "bun:test"
import { RUNNER_PROTOCOL } from "@workspace/core"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { type DoctorReport } from "../../src/ops/doctor"
import { SERVERS_SKIPPED } from "../../src/ui/types"
import { CLI_VERSION } from "../../src/version/version"
import { answering } from "../support/helpers"
import { reportingRunner } from "../support/stand-in-server"
import { terminal } from "../support/terminal"
import {
  OWN,
  NEWEST_ON_MAIN,
  COMPOSE,
  ROOMY,
  github,
  fleet,
  unchanged,
  doctor,
  report,
  baseline,
  BASELINE,
  type Fleet,
} from "./doctor-helpers"

/**
 * Mock-up 5's setup: prod over SSH with a runner that reports 0.1.0-dev.1,
 * Compose 5.6.0 and 133 GB free; staging over SSH where SSH would ask; the
 * folder linked to demo on prod; GitHub says this is the newest release.
 * Adding two servers makes the team list version 3 (the mock-up shows v2).
 */
let mockUp: Promise<Fleet> | undefined
function mockUp5(): Promise<Fleet> {
  mockUp ??= (async () => {
    const f = await fleet()
    const prod = await f.add("prod", "deploy@203.0.113.7")
    const staging = await f.add("staging", "deploy@198.51.100.4")
    prod.server.df(ROOMY)
    prod.server.composeVersion("5.6.0")
    writeFileSync(
      prod.server.runnerPath,
      reportingRunner(f.m.docker.path, "0.1.0-dev.1", RUNNER_PROTOCOL)
    )
    staging.stand.ask()
    f.m.compose(COMPOSE)
    expect(await f.m.zekno("link", "--app", "demo", "--server", "prod")).toBe(0)
    f.m.deps.fetch = github(NEWEST_ON_MAIN).fetch
    return f
  })()
  return mockUp
}

/** contracts/doctor.md's `--json` object for mock-up 5, with the team list at version 3. */
const MOCK_UP_5_JSON = {
  zekno: CLI_VERSION,
  runner: OWN,
  machine: [
    {
      check: "zekno",
      result: "good",
      detail: `${CLI_VERSION}, installs runner ${OWN}`,
    },
    { check: "key", result: "good", detail: "in your system keychain" },
    { check: "profile", result: "good", detail: "verified, team list v3" },
    {
      check: "folder",
      result: "good",
      detail: "linked to demo on prod, compose.yaml is readable",
    },
  ],
  servers: [
    {
      name: "prod",
      where: "deploy@203.0.113.7",
      checks: [
        { check: "reachable", result: "good", detail: "over SSH" },
        { check: "docker", result: "good", detail: "Compose 5.6.0" },
        {
          check: "runner",
          result: "warning",
          detail: `0.1.0-dev.1, older than this zekno's ${OWN}`,
          next: "Run zekno server update prod",
        },
        { check: "disk", result: "good", detail: "133 GB free" },
      ],
    },
    {
      name: "staging",
      where: "deploy@198.51.100.4",
      checks: [
        {
          check: "reachable",
          result: "problem",
          detail: "SSH needs an answer",
          next: "Open zekno and press enter on staging",
        },
        { check: "docker", result: "not_checked" },
        { check: "runner", result: "not_checked" },
        { check: "disk", result: "not_checked" },
      ],
    },
  ],
  serversSkipped: false,
  latest: { state: "newest" },
  problems: 1,
  warnings: 1,
}

describe("mock-up 5: --json, plain lines, the drawn report, --server", () => {
  test("--json: contracts/doctor.md's object, on one line, and nothing else; status 1", async () => {
    const f = await mockUp5()
    expect(await doctor(f, "--json")).toEqual({
      code: 1,
      out: [JSON.stringify(MOCK_UP_5_JSON)],
      err: [],
    })
  }, 90_000)

  test("plain: one line per check, its cells separated by tabs, then the last line", async () => {
    const f = await mockUp5()
    expect(await doctor(f)).toEqual({
      code: 1,
      out: [
        `this machine\tzekno\tgood\t${CLI_VERSION}, installs runner ${OWN}`,
        "this machine\tkey\tgood\tin your system keychain",
        "this machine\tprofile\tgood\tverified, team list v3",
        "this machine\tfolder\tgood\tlinked to demo on prod, compose.yaml is readable",
        "prod\treachable\tgood\tover SSH",
        "prod\tdocker\tgood\tCompose 5.6.0",
        `prod\trunner\twarning\t0.1.0-dev.1, older than this zekno's ${OWN}\tRun zekno server update prod`,
        "prod\tdisk\tgood\t133 GB free",
        "staging\treachable\tproblem\tSSH needs an answer\tOpen zekno and press enter on staging",
        "staging\tdocker\tnot checked",
        "staging\trunner\tnot checked",
        "staging\tdisk\tnot checked",
        "1 problem, 1 warning.",
      ],
      err: [],
    })
  }, 90_000)

  test("through the stand-in terminal: mock-up 5, line for line", async () => {
    const f = await mockUp5()
    const plain = f.m.deps.ui
    const t = terminal()
    f.m.deps.ui = t.ui
    let code: number
    try {
      code = await unchanged(f, () => f.m.zekno("doctor"))
    } finally {
      f.m.deps.ui = plain
    }
    expect(code).toBe(1)
    await t.ui.close()
    const screen = t.screen()
    while (screen.at(-1) === "") screen.pop()
    expect(screen).toEqual([
      "  This machine",
      `✔ zekno          ${CLI_VERSION}, installs runner ${OWN}`,
      "✔ Key            in your system keychain",
      "✔ Profile        verified, team list v3",
      "✔ This folder    linked to demo on prod, compose.yaml is readable",
      "",
      "  prod  deploy@203.0.113.7",
      "✔ Reachable      over SSH",
      "✔ Docker         Compose 5.6.0",
      `! Runner         0.1.0-dev.1, older than this zekno's ${OWN}`,
      "                 Run zekno server update prod",
      "✔ Disk           133 GB free",
      "",
      "  staging  deploy@198.51.100.4",
      "✖ Reachable      SSH needs an answer",
      "                 Open zekno and press enter on staging",
      "–  Docker        not checked",
      "–  Runner        not checked",
      "–  Disk          not checked",
      "",
      "  1 problem, 1 warning.",
    ])
  }, 90_000)

  test("--server staging checks that one server only; --server nope says so and nothing else; doctor never asks", async () => {
    const f = await mockUp5()
    const one = await doctor(f, "--server", "staging")
    expect(one.code).toBe(1)
    expect(one.out.filter((line) => line.startsWith("prod"))).toEqual([])
    expect(one.out.filter((line) => line.startsWith("staging")).length).toBe(4)
    for (const args of [
      ["--server", "nope"],
      ["--server", "nope", "--json"],
    ]) {
      expect(await doctor(f, ...args)).toEqual({
        code: 1,
        out: [],
        err: ['No server named "nope". Connected servers: prod, staging.'],
      })
    }
    const asking = answering(f.m, [])
    const plain = f.m.deps.ui
    try {
      expect(
        await unchanged(f, () => f.m.zekno("doctor", "--server", "prod"))
      ).toBe(0)
    } finally {
      f.m.deps.ui = plain
    }
    expect(asking.asked).toEqual([])
    expect(asking.lines).toEqual([["doctorReport", "0 problems", "1 warnings"]])
  }, 90_000)

  test("a profile that does not verify: no connection at all, D31 in place of the servers; --server cannot be looked up", async () => {
    const f = await mockUp5()
    const profileJson = join(f.m.home, "profile.json")
    const text = readFileSync(profileJson, "utf8")
    writeFileSync(
      profileJson,
      JSON.stringify({
        ...JSON.parse(text),
        rosters: JSON.parse(text).rosters.slice(0, 2),
      })
    )
    const calls = f.calls().length
    try {
      for (const args of [[], ["--server", "nope"]]) {
        const done = await doctor(f, ...args)
        expect(done.code).toBe(1)
        expect(done.out.slice(-2)).toEqual([
          SERVERS_SKIPPED,
          "1 problem, no warnings.",
        ])
      }
    } finally {
      writeFileSync(profileJson, text)
    }
    expect(f.calls().length).toBe(calls)
  }, 90_000)

  test("exit statuses: 0 with warnings only, 1 with a problem, 2 for wrong usage", async () => {
    const f = await mockUp5()
    expect((await doctor(f, "--server", "prod")).code).toBe(0)
    expect((await doctor(f)).code).toBe(1)
    const wrong = await doctor(f, "extra")
    expect(wrong).toEqual({
      code: 2,
      out: [],
      err: [
        'Unexpected "extra" after `zekno doctor`.\nRun `zekno --help` for the list of commands.',
      ],
    })
  }, 90_000)
})

describe("the newer release on doctor's first line (contracts/version.md, In zekno doctor; mock-up 6)", () => {
  test("a newer release: a warning with D50 under the zekno line, counted, and not failing the command", async () => {
    const { f } = await baseline()
    const asked = github("0.2.0")
    f.m.deps.fetch = asked.fetch
    const done = await doctor(f)
    expect(done.code).toBe(0)
    expect(done.out[0]).toBe(
      `this machine\tzekno\twarning\t${CLI_VERSION}, installs runner ${OWN}\tA newer release exists: 0.2.0. Update zekno to get it.`
    )
    expect(done.out.at(-1)).toBe("No problems, 1 warning.")
    expect(asked.calls()).toBe(1)

    const plain = f.m.deps.ui
    const t = terminal()
    f.m.deps.ui = t.ui
    try {
      expect(await unchanged(f, () => f.m.zekno("doctor"))).toBe(0)
    } finally {
      f.m.deps.ui = plain
    }
    await t.ui.close()
    expect(t.screen().slice(1, 3)).toEqual([
      `! zekno          ${CLI_VERSION}, installs runner ${OWN}`,
      "                 A newer release exists: 0.2.0. Update zekno to get it.",
    ])
    expect(asked.calls()).toBe(2)
  }, 60_000)

  test("the newest, or no answer: the line stays good with no next step, and no count changes; with no fetch, not checked", async () => {
    const { f } = await baseline()
    for (const version of [OWN, "fails"]) {
      const asked = github(version)
      f.m.deps.fetch = asked.fetch
      expect(await doctor(f)).toEqual({ code: 0, out: BASELINE, err: [] })
      expect(asked.calls()).toBe(1)
    }
    f.m.deps.fetch = undefined
    const done = await report(f)
    expect(done.latest).toEqual({ state: "not_checked" })
    expect(done.machine[0]!.result).toBe("good")
  }, 60_000)

  test("--json carries latest in each of its three states", async () => {
    const { f } = await baseline()
    const states: unknown[] = []
    for (const fetch of [
      github(NEWEST_ON_MAIN).fetch,
      github("0.2.0").fetch,
      github("fails").fetch,
    ]) {
      f.m.deps.fetch = fetch
      const done = await doctor(f, "--json")
      states.push(JSON.parse(done.out[0]!).latest)
    }
    expect(states).toEqual([
      { state: "newest" },
      { state: "newer", version: "0.2.0" },
      { state: "not_checked" },
    ])
  }, 60_000)

  test("the check is asked once, beside the server checks: a slow answer does not wait for them, nor they for it", async () => {
    const { f } = await baseline()
    const asked = github(NEWEST_ON_MAIN, 300)
    f.m.deps.fetch = asked.fetch
    let connectedWhileAsking: boolean | undefined
    const connect = f.m.deps.connect
    f.m.deps.connect = (target, localRunner, options) => {
      connectedWhileAsking ??= asked.calls() === 1 && !asked.settled()
      return connect(target, localRunner, options)
    }
    const done: DoctorReport = await report(f)
    f.m.deps.connect = connect
    expect(asked.calls()).toBe(1)
    // The server was already being reached while GitHub's answer was still on its way.
    expect(connectedWhileAsking).toBe(true)
    expect(done.latest).toEqual({ state: "newest" })
  }, 60_000)
})
