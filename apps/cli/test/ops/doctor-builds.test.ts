/**
 * `zekno doctor` reads the builds (specs/016-build-from-source,
 * contracts/cli.md CL9; FR-078, FR-079; tasks T136, and T139's G34a): for a
 * server whose runner speaks protocol 6 or more and holds a built app, and
 * for every server with `--builds`, `builder` with `usage`, then the rows
 * Builds, Build disk, Memory and Build records after the Runner line, and
 * the Disk line as G38 when free disk is below a build's floor; G36 for a
 * runner below protocol 6 with `--builds`. A server with no built app and
 * no `--builds` shows exactly today's lines. Each row says its row's words
 * (tasks T147; G34a's T154, G39a's T153), pinned against lines.md in
 * doctor-build-words.test.ts.
 *
 * The server is this repository's runner on this machine with the stand-in
 * for Docker (test/support/build-machine.ts), or with `builds` and
 * `builder` answered as CO12 gives them (test/support/build-session.ts). A
 * temporary `ZEKNO_HOME` and `memoryKeyStore()`.
 */
import { describe, expect, test } from "bun:test"
import type { RunnerBuilder } from "@workspace/core"

import { doctorJson } from "../../src/commands/doctor"
import { runDoctor, type CheckLine } from "../../src/ops/doctor"
import { MEMORY_WARNING_BYTES, rowsOf } from "../../src/ops/doctor-builds"
import {
  buildPluginOld,
  STALE_RECORDS_NEXT,
  staleRecords,
  updateBuildPlugin,
} from "../../src/ops/doctor-words"
import type { BuildLine } from "../../src/shared/build-lines"
import { buildingMachine, deployVersions } from "../support/build-machine"
import { builderAnswer, standInSessions } from "../support/build-session"
import { ready } from "../support/helpers"

/** A row as plain output prints it (G42): the check, the result, the detail and the next step. */
const plainOf = (row: CheckLine): string =>
  [row.check, row.result, row.detail, row.next].filter(Boolean).join("\t")

/** A build row in its words: its detail, and its next step for a warning or a problem. */
const said = (
  check: CheckLine["check"],
  result: "good" | "warning" | "problem",
  line: BuildLine,
  detail: string,
  next?: string
) => ({
  check,
  result,
  detail,
  ...(next === undefined ? {} : { next }),
  line,
})

/** G33 of the stand-in's `builder` answer: Docker 29.5.0 on ARM64. */
const CAN_BUILD = said(
  "builds",
  "good",
  { id: "G33", engine: "29.5.0", arch: "arm64" },
  "Docker 29.5.0 with its build plugin, ARM64"
)

/** The checks of the server `dev`, without their labels. */
async function devChecks(
  m: Awaited<ReturnType<typeof ready>>,
  builds = false
): Promise<Omit<CheckLine, "label">[]> {
  const report = await runDoctor(m.deps, { builds })
  return report.servers[0]!.checks.map(({ label: _label, ...check }) => check)
}

/** Today's lines of a server on this machine whose runner is this repository's. */
const TODAY = (version: string): Omit<CheckLine, "label">[] => [
  { check: "reachable", result: "good", detail: "on this machine" },
  { check: "docker", result: "not checked", detail: "" },
  { check: "runner", result: "good", detail: `${version}, on this machine` },
  { check: "disk", result: "not checked", detail: "" },
]

describe("a server with no built app (CL9, CL14; G41)", () => {
  test("no --builds: exactly today's lines; the runner is asked builds once, with no input, and never builder", async () => {
    const m = await ready()
    const stand = standInSessions(m.deps, {})
    const checks = await devChecks(m)
    const version = (checks[2]!.detail as string).split(",")[0]!
    expect(checks).toEqual(TODAY(version))
    expect(stand.commands()).toEqual(["version", "status", "builds"])
    expect(stand.inputs("builds")).toEqual([{}])
  }, 60_000)

  test.each([
    ["refuses", { outcome: "refused", reason: "malformed" }],
    ["garbles", { built: "shop" }],
  ])(
    "no --builds, a runner that %s `builds` with no input: exactly today's lines, never Builds not checked, and no builder",
    async (_how, answer) => {
      const m = await ready()
      const stand = standInSessions(m.deps, {
        answer: { builds: () => answer },
      })
      const checks = await devChecks(m)
      const version = (checks[2]!.detail as string).split(",")[0]!
      expect(checks).toEqual(TODAY(version))
      expect(stand.commands()).not.toContain("builder")
    },
    60_000
  )

  test("--builds: the rows from this runner's builder, with no builds request first; Disk stays today's above the floor", async () => {
    const m = await ready()
    const stand = standInSessions(m.deps, {
      answer: { builder: () => builderAnswer({ usage: null }) },
    })
    const checks = await devChecks(m, true)
    expect(checks.map((check) => check.check)).toEqual([
      "reachable",
      "docker",
      "runner",
      "builds",
      "build_disk",
      "memory",
      "disk",
    ])
    expect(checks[3]).toEqual(CAN_BUILD)
    expect(checks[4]).toEqual({
      check: "build_disk",
      result: "not checked",
      detail: "",
    })
    expect(checks[6]).toEqual({
      check: "disk",
      result: "not checked",
      detail: "",
    })
    expect(stand.commands()).toEqual(["version", "status", "builder"])
    expect(stand.inputs("builder")).toEqual([{ usage: true }])
  }, 60_000)
})

describe("a server that holds a built app (G33, G37, G39)", () => {
  test("shows the rows without --builds, from this runner's own builder and the stand-in for Docker", async () => {
    const m = await buildingMachine()
    await deployVersions(m, [1])
    const from = m.stand.sent.length
    const checks = await devChecks(m)
    expect(m.stand.commands().slice(from)).toEqual([
      "version",
      "status",
      "builds",
      "builder",
    ])
    // The deploy asked `builder` with no usage; doctor asks it with.
    expect(m.stand.inputs("builder").at(-1)).toEqual({ usage: true })
    const rows = checks.slice(3, 6)
    expect(rows.map((row) => [row.check, row.result])).toEqual([
      ["builds", "good"],
      ["build_disk", "good"],
      ["memory", "good"],
    ])
    expect(rows[0]!.line).toEqual({
      id: "G33",
      engine: "29.6.1",
      arch: "amd64",
    })
    // What its one kept image and the build cache take, as the stand-in says them.
    expect(rows[1]!.line).toMatchObject({ id: "G37" })
    expect((rows[1]!.line as { bytes: number }).bytes).toBeGreaterThan(0)
    expect(rows[2]!.line).toEqual({
      id: "G39",
      server: "dev",
      memory: 8_324_206_592,
    })
  }, 120_000)
})

describe("each row's state (rowsOf)", () => {
  const rows = (change: Partial<RunnerBuilder>) =>
    rowsOf(
      "prod-1",
      builderAnswer({ usage: { images: 5e9, cache: 1e9 }, ...change })
    )
  const only = (change: Partial<RunnerBuilder>) =>
    rows(change).rows.map(({ label: _label, ...row }) => row)

  test("Builds: it can build (G33); Docker too old (G34); the build plugin below 0.34.1 (G34a); no build plugin (G35); no Docker, said as G34 with no engine", () => {
    expect(only({})[0]).toEqual(CAN_BUILD)
    const engine = {
      engine: "28.5.0",
      buildx: "0.30.1",
      buildkit: null,
      driver: null,
    }
    expect(only({ can: "docker_too_old", docker: engine })[0]).toEqual(
      said(
        "builds",
        "problem",
        { id: "G34", server: "prod-1", engine: "28.5.0" },
        "Docker 28.5.0, older than the 29.5 building needs",
        "Update Docker on prod-1"
      )
    )
    const plugin = { ...engine, engine: "29.8.2" }
    expect(only({ can: "docker_too_old", docker: plugin })[0]).toEqual({
      check: "builds",
      result: "problem",
      detail: buildPluginOld("0.30.1"),
      next: updateBuildPlugin("prod-1"),
      line: { id: "G34a", server: "prod-1", buildx: "0.30.1" },
    })
    expect(only({ can: "no_build_plugin" })[0]).toEqual(
      said(
        "builds",
        "problem",
        { id: "G35", server: "prod-1" },
        "Docker has no build plugin",
        "Install Docker's build plugin (docker-buildx-plugin) on prod-1"
      )
    )
    // No Docker at all: G34's form of 2026-11-28, approved on 2026-11-30.
    expect(only({ can: "no_docker" })[0]).toEqual(
      said(
        "builds",
        "problem",
        { id: "G34", server: "prod-1", engine: "", none: true },
        "no Docker found",
        "Install Docker Engine 29.5 or later on prod-1"
      )
    )
  })

  test("Build disk: images and the build cache together (G37), not checked when Docker did not say", () => {
    expect(only({})[1]).toEqual(
      said(
        "build_disk",
        "good",
        { id: "G37", bytes: 6e9 },
        "6 GB in built images and build cache"
      )
    )
    expect(only({ usage: null })[1]).toEqual({
      check: "build_disk",
      result: "not checked",
      detail: "",
    })
  })

  test("Memory: good from 2 GB (G39), a warning below it, not checked when unknown", () => {
    expect(only({ memory: MEMORY_WARNING_BYTES })[2]).toEqual(
      said(
        "memory",
        "good",
        { id: "G39", server: "prod-1", memory: 2e9 },
        "2 GB"
      )
    )
    expect(only({ memory: 1e9 })[2]).toEqual(
      said(
        "memory",
        "warning",
        { id: "G39", server: "prod-1", memory: 1e9 },
        "1 GB, less than 2 GB",
        "Give prod-1 more memory or swap space before it builds"
      )
    )
    expect(only({ memory: null })[2]).toEqual({
      check: "memory",
      result: "not checked",
      detail: "",
    })
  })

  test("Build records: a warning when a stopped build's record still runs (G39a, in its words), no row when none does", () => {
    expect(only({ stale: 2 })[3]).toEqual({
      check: "build_records",
      result: "warning",
      detail: staleRecords(2),
      next: STALE_RECORDS_NEXT,
      line: { id: "G39a", count: 2 },
    })
    expect(only({ stale: 0 }).map((row) => row.check)).not.toContain(
      "build_records"
    )
  })

  test("Disk: G38 when the free disk the runner reports is below the floor; nothing at the floor or when unknown", () => {
    const floor = 3_221_225_472
    expect(rows({ disk: { free: 1e9, floor } }).disk).toMatchObject(
      said(
        "disk",
        "warning",
        { id: "G38", server: "prod-1", free: 1e9, floor },
        "1 GB free, below the 3 GB a build needs",
        "Free some space on prod-1 before the next build"
      )
    )
    expect(rows({ disk: { free: floor, floor } }).disk).toBeUndefined()
    expect(rows({ disk: { free: null, floor } }).disk).toBeUndefined()
  })
})

describe("the rows in the report (CL9, G42)", () => {
  test("placed after the Runner line, G38 in place of Disk; plain rows and --json carry them; a problem fails the command", async () => {
    const m = await ready()
    standInSessions(m.deps, {
      answer: {
        builds: () => ({ built: ["shop"] }),
        builder: () =>
          builderAnswer({
            can: "no_build_plugin",
            stale: 1,
            disk: { free: 1e9, floor: 3_221_225_472 },
            usage: { images: 1e9, cache: 0 },
          }),
      },
    })
    const checks = await devChecks(m)
    expect(checks.map((check) => [check.check, check.result])).toEqual([
      ["reachable", "good"],
      ["docker", "not checked"],
      ["runner", "good"],
      ["builds", "problem"],
      ["build_disk", "good"],
      ["memory", "good"],
      ["build_records", "warning"],
      ["disk", "warning"],
    ])
    expect(checks[7]!.line).toEqual({
      id: "G38",
      server: "dev",
      free: 1e9,
      floor: 3_221_225_472,
    })

    const from = m.out.length
    expect(await m.zekno("doctor")).toBe(1)
    const shown = m.out.slice(from).filter((line) => line.startsWith("dev\t"))
    expect(shown.slice(3)).toEqual(
      checks.slice(3).map((check) => `dev\t${plainOf(check as CheckLine)}`)
    )

    const report = await runDoctor(m.deps)
    const json = doctorJson(report)
    expect(json.servers[0]!.checks[3]).toEqual({
      check: "builds",
      result: "problem",
      detail: "Docker has no build plugin",
      next: "Install Docker's build plugin (docker-buildx-plugin) on dev",
    })
  }, 60_000)

  test("a runner below protocol 6 with --builds: G36, and no build request; without --builds, today's lines", async () => {
    const m = await ready()
    const stand = standInSessions(m.deps, {
      rewrite: {
        version: (result) => ({
          ...(result as object),
          version: "0.1.1",
          protocol: 5,
        }),
      },
    })
    const checks = await devChecks(m, true)
    expect(checks[3]).toEqual(
      said(
        "builds",
        "problem",
        { id: "G36", server: "dev", version: "0.1.1" },
        "runner 0.1.1 does not build",
        "Run zekno server update dev"
      )
    )
    expect(checks.map((check) => check.check)).toEqual([
      "reachable",
      "docker",
      "runner",
      "builds",
      "disk",
    ])
    expect(await devChecks(m)).toEqual(TODAY("0.1.1"))
    expect(stand.commands()).not.toContain("builds")
    expect(stand.commands()).not.toContain("builder")
  }, 60_000)

  test("a builder answer that is not one leaves the Runner line good and Builds not checked", async () => {
    const m = await ready()
    standInSessions(m.deps, {
      answer: {
        builds: () => ({ built: ["shop"] }),
        builder: () => ({ can: "maybe" }),
      },
    })
    const checks = await devChecks(m)
    expect(checks[2]).toMatchObject({ check: "runner", result: "good" })
    expect(checks.slice(3)).toEqual([
      { check: "builds", result: "not checked", detail: "" },
      { check: "disk", result: "not checked", detail: "" },
    ])
  }, 60_000)
})
