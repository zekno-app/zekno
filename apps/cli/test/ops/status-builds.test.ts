/**
 * `zekno status` reads the builds (specs/016-build-from-source,
 * contracts/cli.md CL9; FR-066, FR-080; tasks T136): `builds` with no input,
 * then for the apps it names in batches of 8; under each built app's line,
 * G28 and G29 for each build of the deploy that runs and G30 for a latest
 * build that failed, a deploy that ended `build_failed` keeping its number
 * on the app's line as one that did not start; one G32 line a build with no
 * terminal; `--json` with the runner's answers, merged. A server with no
 * built app prints exactly today's lines. Each line says its row's words
 * (`lineText`, tasks T147), pinned against lines.md in
 * test/shared/build-status-words.test.ts. G48, a build of the app still
 * under way (approved on 2026-12-01), after them.
 *
 * The server is this repository's runner on this machine with the stand-in
 * for Docker, which builds and keeps images (test/support/build-machine.ts),
 * or, for the batches, with `builds` answered as CO12 gives it
 * (test/support/build-session.ts). A temporary `ZEKNO_HOME` and
 * `memoryKeyStore()`.
 */
import { describe, expect, test } from "bun:test"
import type { AppBuildsAnswer } from "@workspace/core"

import { openTeam } from "../../src/cli/context"
import { locateServer, readStatus } from "../../src/ops/status"
import { appBuildLines } from "../../src/ops/status-builds"
import { lineText } from "../../src/shared/build-lines"
import { imageShown } from "../../src/shared/build-status-words"
import type { Cell } from "../../src/ui/types"
import {
  APP,
  buildingMachine,
  codeAt,
  deployVersions,
  WHERE,
} from "../support/build-machine"
import { standInSessions } from "../support/build-session"
import { ready } from "../support/helpers"

/** What a runner keeps of an app with nothing kept, for the batches. */
const NOTHING: AppBuildsAnswer = {
  running: null,
  deploys: [],
  fresh: [],
  records: [],
  last: null,
  building: null,
}

/** The text of a cell, as the stand-in terminal would draw it. */
const textOf = (cell: Cell): string =>
  typeof cell === "string"
    ? cell
    : "terminal" in cell
      ? (cell.terminal ?? cell.text)
      : cell.text

describe("zekno status asks builds in batches of 8 (CO12)", () => {
  test("20 built apps are asked in three batches after the request with no input; --json merges the answers", async () => {
    const m = await ready()
    const names = Array.from(
      { length: 20 },
      (_, at) => `app-${String(at).padStart(2, "0")}`
    )
    const stand = standInSessions(m.deps, {
      answer: {
        builds: (input) => {
          const apps = (input as { apps?: string[] }).apps
          return apps === undefined
            ? { built: names }
            : { apps: Object.fromEntries(apps.map((app) => [app, NOTHING])) }
        },
      },
    })
    expect(await m.zekno("status", "--server", "dev", "--json")).toBe(0)
    expect(stand.inputs("builds")).toEqual([
      {},
      { apps: names.slice(0, 8) },
      { apps: names.slice(8, 16) },
      { apps: names.slice(16) },
    ])
    const json = JSON.parse(m.lastOut()) as {
      builds: Record<string, AppBuildsAnswer>
    }
    expect(Object.keys(json.builds)).toEqual(names)
    expect(json.builds["app-19"]).toEqual(NOTHING)
  }, 60_000)

  test("an answer that names other apps than its batch is not one: status prints as for a server with none", async () => {
    const m = await ready()
    standInSessions(m.deps, {
      answer: {
        builds: (input) =>
          (input as { apps?: string[] }).apps === undefined
            ? { built: ["shop"] }
            : { apps: { blog: NOTHING } },
      },
    })
    expect(await m.zekno("status", "--server", "dev", "--json")).toBe(0)
    expect(JSON.parse(m.lastOut())).not.toHaveProperty("builds")
  }, 60_000)
})

describe("a server with no built app (CL9, CL14)", () => {
  test("prints exactly today's lines, plain and with --json; the runner is asked builds once, with no input", async () => {
    const m = await ready()
    m.typing("hello")
    expect(await m.zekno("secret", "set", "GREETING", ...WHERE)).toBe(0)
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    const stand = standInSessions(m.deps, {})
    const from = m.out.length
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    expect(m.out.slice(from)).toEqual([
      "dev: team list version 2",
      `${APP}\tdeploy 1\tstopped`,
      `${APP}/GREETING\tversion 1`,
    ])
    expect(stand.commands()).toEqual(["version", "status", "state", "builds"])
    expect(stand.inputs("builds")).toEqual([{}])

    expect(await m.zekno("status", "--server", "dev", "--json")).toBe(0)
    const json = JSON.parse(m.lastOut()) as Record<string, unknown>
    expect(Object.keys(json)).toEqual([
      "server",
      "serverId",
      "serverPublicKey",
      "team",
      "lastSequence",
      "secrets",
      "apps",
    ])
  }, 60_000)
})

describe("a built app (G28 to G30, G32)", () => {
  test("a latest deploy that ended build_failed keeps its number on the app's line, as one that did not start; G28 and G29 for the build that runs, then G30", async () => {
    const m = await buildingMachine()
    await deployVersions(m, [1])
    m.docker.script({ nextBuilds: [{ fail: "step" }] })
    codeAt(m, 2)
    expect(await m.zekno("deploy", ...WHERE)).toBe(1)

    // The facts: the record of deploy 1's build, the service this machine's history says it serves, and how deploy 2 ended.
    const located = await locateServer(m.deps, "dev")
    const read = await readStatus(m.deps, located, { builds: true })
    const answer = read.builds![APP]!
    expect(answer.running).toBe(1)
    expect(answer.last).toMatchObject({
      sequence: 2,
      outcome: "build_failed",
      reason: "step_failed",
    })
    const team = await openTeam(m.deps)
    const lines = appBuildLines({
      team,
      server: located.server,
      app: APP,
      answer,
    })
    const record = answer.records[0]!
    const plain = [
      [
        "build",
        APP,
        "web",
        "1",
        "built",
        "dockerfile",
        record.built,
        imageShown(record),
        record.docker.engine,
        record.cache ? "cached" : "",
      ].join("\t"),
      ["build", APP, "web", "2", "failed", "step_failed"].join("\t"),
    ]
    expect(lines).toEqual({
      builds: [
        {
          deploy: 1,
          services: [
            {
              id: "G28",
              service: "web",
              built: record.built,
              builder: "dockerfile",
            },
          ],
          record: { id: "G29", server: "dev", record },
        },
      ],
      ended: { id: "G30", deploy: 2, ended: "step_failed" },
      building: null,
      plain,
    })

    // Plain: today's app line, with the number the failed deploy used; then the G32 lines, the build of deploy 1's
    // service, and the failed deploy 2's, whose service this machine's history signed.
    const from = m.out.length
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    expect(m.out.slice(from)).toEqual([
      "dev: team list version 2",
      `${APP}\tdeploy 2\tstopped`,
      ...plain,
    ])

    // At a terminal: each line set in by two under the app's line, G29 dim; G30 for `step_failed` in its row's words,
    // `  deploy 8  ✖ build failed: a step failed` (approved on 2026-11-30), the mark drawn apart from the text.
    const drawn: string[] = []
    const plainLine = m.deps.ui.line
    m.deps.ui.line = (plain, cells, setIn) => {
      if (cells !== undefined)
        drawn.push(`${" ".repeat(setIn ?? 0)}${cells.map(textOf).join(" ")}`)
      plainLine(plain, cells, setIn)
    }
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    expect(drawn.slice(1)).toEqual([
      `  ${lineText(lines.builds[0]!.services[0]!)}`,
      `  ${lineText(lines.builds[0]!.record)}`,
      "  deploy 2  build failed: a step failed",
    ])

    // --json: the runner's answers, merged.
    expect(await m.zekno("status", "--server", "dev", "--json")).toBe(0)
    const json = JSON.parse(m.lastOut()) as {
      builds: Record<string, AppBuildsAnswer>
    }
    expect(Object.keys(json.builds)).toEqual([APP])
    expect(json.builds[APP]).toMatchObject({
      running: 1,
      records: [record],
      last: { sequence: 2, outcome: "build_failed" },
    })
  }, 120_000)

  test("a build that failed before the deploy that runs is not the latest: no G30", async () => {
    const m = await buildingMachine()
    await deployVersions(m, [1])
    m.docker.script({ nextBuilds: [{ fail: "step" }] })
    codeAt(m, 2)
    expect(await m.zekno("deploy", ...WHERE)).toBe(1)
    await deployVersions(m, [3])
    const located = await locateServer(m.deps, "dev")
    const read = await readStatus(m.deps, located, { builds: true })
    const team = await openTeam(m.deps)
    const lines = appBuildLines({
      team,
      server: located.server,
      app: APP,
      answer: read.builds![APP]!,
    })
    expect(lines.ended).toBeNull()
    expect(lines.builds.map((build) => build.deploy)).toEqual([3])
  }, 120_000)
})

describe("a build of the app still under way (G48, found beside the list, approved on 2026-12-01)", () => {
  /** `building` as the runner's `builds` answer gives it: 4 minutes of its 30, as lines.md's example. */
  const under = (
    sequence: number,
    phase: "building" | "stopping" | "starting" = "building"
  ) => ({ sequence, seconds: 240, limit: 1800, phase })

  test("G48 for a deploy after the one that runs, or with none running, its services as this machine's history signed them; none for the deploy that runs", async () => {
    const m = await buildingMachine()
    await deployVersions(m, [1])
    const located = await locateServer(m.deps, "dev")
    const team = await openTeam(m.deps)
    const linesOf = (answer: AppBuildsAnswer) =>
      appBuildLines({ team, server: located.server, app: APP, answer })
    // Deploy 1, signed here for web, still builds and none runs yet.
    expect(linesOf({ ...NOTHING, building: under(1) })).toEqual({
      builds: [],
      ended: null,
      building: {
        id: "G48",
        deploy: 1,
        seconds: 240,
        limit: 1800,
        phase: "building",
      },
      plain: [["build", APP, "web", "1", "building", "240", "1800"].join("\t")],
    })
    // A deploy this machine never signed: one line with an empty service field, as G32's other lines.
    expect(
      linesOf({ ...NOTHING, running: 1, building: under(7, "stopping") }).plain
    ).toEqual([["build", APP, "", "7", "stopping", "240", "1800"].join("\t")])
    // The deploy that runs holds the lock no more once it runs: no G48.
    expect(
      linesOf({ ...NOTHING, running: 1, building: under(1, "starting") })
    ).toMatchObject({ building: null, plain: [] })
  }, 120_000)

  test("zekno status: at a terminal set in by two after the app's line, each phase; with no terminal its G32 line", async () => {
    const m = await ready()
    m.typing("hello")
    expect(await m.zekno("secret", "set", "GREETING", ...WHERE)).toBe(0)
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    let phase: "building" | "stopping" | "starting" = "building"
    standInSessions(m.deps, {
      answer: {
        builds: (input) =>
          (input as { apps?: string[] }).apps === undefined
            ? { built: [APP] }
            : {
                apps: {
                  [APP]: { ...NOTHING, running: 1, building: under(2, phase) },
                },
              },
      },
    })
    const from = m.out.length
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    expect(m.out.slice(from + 2, from + 3)).toEqual([
      ["build", APP, "", "2", "building", "240", "1800"].join("\t"),
    ])

    // At a terminal: the cells under the app's line, set in by two.
    const under2: Cell[][] = []
    const plainLine = m.deps.ui.line
    m.deps.ui.line = (plain, cells, setIn) => {
      if (cells !== undefined && setIn === 2) under2.push([...cells])
      plainLine(plain, cells, setIn)
    }
    /** A cell as a terminal draws it: its mark before its text. */
    const drawnCell = (cell: Cell) =>
      typeof cell !== "string" && "mark" in cell
        ? `${cell.mark} ${cell.text}`
        : textOf(cell)
    for (const each of ["building", "stopping", "starting"] as const) {
      phase = each
      under2.length = 0
      expect(await m.zekno("status", "--server", "dev")).toBe(0)
      const line = { id: "G48", deploy: 2, ...under(2, each) } as const
      expect(under2.map((cells) => cells.map(drawnCell).join(" "))).toEqual([
        lineText(line),
      ])
      // The phase after a `●`, never colour alone.
      expect(under2[0]![1]).toMatchObject({ mark: "●", tone: "warning" })
    }
    expect(lineText({ id: "G48", deploy: 2, ...under(2) })).toBe(
      "deploy 2  ● building  4 of 30 minutes"
    )
  }, 60_000)
})
