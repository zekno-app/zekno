/**
 * `zekno doctor`'s build rows at a terminal (specs/016-build-from-source,
 * contracts/cli.md CL9; board `BuildStatus`; tasks T147): the rows made
 * from `builder`'s answer with lines.md's example values, drawn by
 * `DoctorBlock` as the board draws them, each label as today's and padded
 * to the detail's column, after the Runner line and before Disk, a next
 * step under its detail. Drawn in this process, with no colour; the marks
 * say each state.
 */
import { describe, expect, test } from "bun:test"
import type { RunnerBuilder, RunnerVersion } from "@workspace/core"
import { renderToString } from "ink"

import type { CheckLine, DoctorReport } from "../../../src/ops/doctor"
import { buildRows, rowsOf } from "../../../src/ops/doctor-builds"
import { composeDetail, good } from "../../../src/ops/doctor-words"
import { DoctorBlock } from "../../../src/ui/ink/doctor-report"
import { builderAnswer } from "../../support/build-session"

/** lines.md's example server: Docker 29.8.2, x86-64, 4 GB of memory, 6 GB of builds, 133 GB free. */
const EXAMPLE: Partial<RunnerBuilder> = {
  docker: {
    engine: "29.8.2",
    buildx: "0.34.1",
    buildkit: "0.31.1",
    driver: "docker",
  },
  arch: "amd64",
  memory: 4e9,
  usage: { images: 5e9, cache: 1e9 },
}

/** The floor a build needs, 3 GiB. */
const FLOOR = 3_221_225_472

/** The board's lines of `prod-1` before the build rows. */
const BEFORE = [
  good("reachable", "over SSH"),
  good("docker", composeDetail("2.40.3")),
  good("runner", "0.1.2-dev.1"),
]

/** The report's lines as a terminal 100 columns wide shows them, each with its trailing spaces cut, empty ones left out. */
function drawn(checks: CheckLine[], problems = 0, warnings = 0): string[] {
  const report: DoctorReport = {
    zekno: "0.1.2-dev.1",
    runner: "0.1.2-dev.1",
    latest: { state: "not_checked" },
    machine: [],
    servers: [{ name: "prod-1", where: "deploy@203.0.113.7", checks }],
    serversSkipped: false,
    problems,
    warnings,
  }
  return renderToString(<DoctorBlock report={report} columns={100} />, {
    columns: 100,
  })
    .replace(/\x1b\[[0-9;]*m/g, "")
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line !== "")
}

describe("zekno doctor, a server that holds a built app (board BuildStatus)", () => {
  test("it can build: Builds, Build disk and Memory after Runner and before Disk (G33, G37, G39)", () => {
    const { rows } = rowsOf("prod-1", builderAnswer(EXAMPLE))
    expect(drawn([...BEFORE, ...rows, good("disk", "133 GB free")])).toEqual([
      "  This machine",
      "  prod-1  deploy@203.0.113.7",
      "✔ Reachable      over SSH",
      "✔ Docker         Compose 2.40.3",
      "✔ Runner         0.1.2-dev.1",
      "✔ Builds         Docker 29.8.2 with its build plugin, x86-64",
      "✔ Build disk     6 GB in built images and build cache",
      "✔ Memory         4 GB",
      "✔ Disk           133 GB free",
      "  No problems, no warnings.",
    ])
  })

  test("a small server: Memory and Disk below a build's needs, each next step dim under its detail (G38, G39)", () => {
    const built = rowsOf(
      "prod-1",
      builderAnswer({
        ...EXAMPLE,
        memory: 1e9,
        disk: { free: 1e9, floor: FLOOR },
      })
    )
    expect(drawn([...built.rows, built.disk!], 0, 2)).toEqual([
      "  This machine",
      "  prod-1  deploy@203.0.113.7",
      "✔ Builds         Docker 29.8.2 with its build plugin, x86-64",
      "✔ Build disk     6 GB in built images and build cache",
      "! Memory         1 GB, less than 2 GB",
      "                 Give prod-1 more memory or swap space before it builds",
      "! Disk           1 GB free, below the 3 GB a build needs",
      "                 Free some space on prod-1 before the next build",
      "  No problems, 2 warnings.",
    ])
  })

  test("a stopped build's record that still runs (G39a)", () => {
    const { rows } = rowsOf("prod-1", builderAnswer({ ...EXAMPLE, stale: 1 }))
    expect(drawn([rows[3]!], 0, 1).slice(2, 4)).toEqual([
      "! Build records  1 still runs in Docker after its build was stopped",
      "                 The runner tries again to remove it at each deploy",
    ])
  })

  test("when prod-1 cannot build: the Builds line and its next step (G34, G34a, G35, G36)", async () => {
    const builds = (change: Partial<RunnerBuilder>) =>
      rowsOf("prod-1", builderAnswer({ ...EXAMPLE, ...change })).rows[0]!
    // An engine the runner reads as below 29.5, shown as it reports it.
    const old = { ...EXAMPLE.docker!, engine: "28.5.0", buildx: "0.30.1" }
    // A runner below protocol 6, asked with `--builds`: no request is made of it.
    const older = await buildRows(
      {
        mode: "session",
        runner: { version: "0.1.1", protocol: 5 } as RunnerVersion,
        request: () => Promise.reject(new Error("never asked")),
      },
      { name: "prod-1" },
      { builds: true }
    )
    const checks = [
      builds({ can: "docker_too_old", docker: old }),
      builds({
        can: "docker_too_old",
        docker: { ...old, engine: "29.8.2" },
      }),
      builds({ can: "no_build_plugin" }),
      older!.rows[0]!,
    ]
    expect(drawn(checks, 4).slice(2, -1)).toEqual([
      "✖ Builds         Docker 28.5.0, older than the 29.5 building needs",
      "                 Update Docker on prod-1",
      "✖ Builds         build plugin 0.30.1, older than the 0.34.1 building needs",
      "                 Update Docker's build plugin (docker-buildx-plugin) on prod-1",
      "✖ Builds         Docker has no build plugin",
      "                 Install Docker's build plugin (docker-buildx-plugin) on prod-1",
      "✖ Builds         runner 0.1.1 does not build",
      "                 Run zekno server update prod-1",
    ])
  })
})
