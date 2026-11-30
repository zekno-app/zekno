/**
 * The doctor's build rows (specs/016-build-from-source, design/lines.md G33
 * to G39a and G42; boards `BuildStatus` and `BuildNewLines`; tasks T147, and
 * T153's G39a): each row's line, its label padded to the detail's column as
 * today's are, and its next step, written with lines.md's example values
 * (`prod-1`, Docker 29.8.2, 28.5 as a stand-in for an old engine, runner
 * 0.1.1) and pinned word for word against its row
 * (test/support/build-rows.ts); then the Builds row in plain output, as
 * today's rows. The rows in `zekno doctor`: test/ops/doctor-builds.test.ts.
 */
import { describe, expect, test } from "bun:test"

import type { RunnerBuilder } from "@workspace/core"

import { MEMORY_WARNING_BYTES, rowsOf } from "../../src/ops/doctor-builds"
import type { CheckLine, DoctorReport } from "../../src/ops/doctor"
import {
  buildDisk,
  canBuild,
  diskBelowFloor,
  dockerOld,
  freeSpaceToBuild,
  installBuildPlugin,
  LABELS,
  memoryLow,
  memoryShown,
  moreMemory,
  NO_BUILD_PLUGIN,
  runnerDoesNotBuild,
  STALE_RECORDS_NEXT,
  staleRecords,
  updateDocker,
  updateRunner,
} from "../../src/ops/doctor-words"
import { plainUi } from "../../src/ui/plain/plain"
import { pins } from "../support/build-rows"
import { builderAnswer } from "../support/build-session"
import { keepsTheHabits } from "../support/line-rules"

/** A row as lines.md writes it: its mark, its label padded to the detail's column, then its detail. */
const drawn = (mark: "✔" | "!" | "✖", label: string, detail: string) =>
  `${mark} ${label.padEnd(15)}${detail}`

/** The floor a build needs, 3 GiB, which lines.md writes `3 GB`. */
const FLOOR = 3_221_225_472

describe("the Builds row (G33 to G36)", () => {
  test("G33: it can build, with Docker's version and the server's processor", () => {
    pins("G33", drawn("✔", "Builds", canBuild("29.8.2", "amd64")))
    expect(canBuild("29.8.2", "arm64")).toBe(
      "Docker 29.8.2 with its build plugin, ARM64"
    )
    // Forms with no row: a processor with no word, an engine not read.
    expect(canBuild("29.8.2", "other")).toBe(
      "Docker 29.8.2 with its build plugin"
    )
    expect(canBuild("", "amd64")).toBe("Docker with its build plugin, x86-64")
  })

  test("G34: Docker too old, and its next step; with no version read, the version and its comma left out", () => {
    pins("G34", drawn("✖", "Builds", dockerOld("28.5")))
    pins("G34", updateDocker("prod-1"))
    expect(dockerOld("")).toBe("Docker older than the 29.5 building needs")
  })

  test("G35: no build plugin, and its next step", () => {
    pins("G35", drawn("✖", "Builds", NO_BUILD_PLUGIN))
    pins("G35", installBuildPlugin("prod-1"))
  })

  test("G36: a runner that does not build, and its next step, the Runner line's", () => {
    pins("G36", drawn("✖", "Builds", runnerDoesNotBuild("0.1.1")))
    pins("G36", updateRunner("prod-1"))
    expect(runnerDoesNotBuild(undefined)).toBe("runner does not build")
  })
})

describe("Build disk, Disk, Memory and Build records (G37 to G39a)", () => {
  test("G37: what Zekno's builds take, in GB; under 1 GB in MB, as the Disk line says a size", () => {
    pins("G37", drawn("✔", "Build disk", buildDisk(6e9)))
    expect(buildDisk(412_000_000)).toBe(
      "412 MB in built images and build cache"
    )
    expect(buildDisk(0)).toBe("0 MB in built images and build cache")
  })

  test("G38: free disk below the floor, the free disk always reading below it, and its next step naming the next build", () => {
    pins("G38", drawn("!", "Disk", diskBelowFloor(1e9, FLOOR)))
    pins("G38", freeSpaceToBuild("prod-1"))
    expect(diskBelowFloor(1_460_000_000, FLOOR)).toBe(
      "1.4 GB free, below the 3 GB a build needs"
    )
    // 3.0 GB up to a floor of 3.22 GB: both to one place, as R14 says them.
    expect(diskBelowFloor(3_050_000_000, FLOOR)).toBe(
      "3.0 GB free, below the 3.3 GB a build needs"
    )
  })

  test("G39: the memory; below 2 GB a warning, to one place rounded down, and its next step", () => {
    pins("G39", drawn("✔", "Memory", memoryShown(4e9)))
    pins("G39", drawn("!", "Memory", memoryLow(1e9, MEMORY_WARNING_BYTES)))
    pins("G39", moreMemory("prod-1"))
    expect(memoryLow(1_990_000_000, MEMORY_WARNING_BYTES)).toBe(
      "1.9 GB, less than 2 GB"
    )
  })

  test("G39a: a stopped build's record that still runs, one and more, and its next step (T153)", () => {
    pins("G39a", drawn("!", "Build records", staleRecords(1)))
    pins("G39a", STALE_RECORDS_NEXT)
    expect(staleRecords(2)).toBe(
      "2 still run in Docker after its build was stopped"
    )
    keepsTheHabits(`${staleRecords(1)} ${STALE_RECORDS_NEXT}`)
  })

  test("each label is today's, and fits the detail's column", () => {
    for (const check of [
      "builds",
      "build_disk",
      "memory",
      "build_records",
    ] as const)
      expect(LABELS[check].length).toBeLessThanOrEqual(15)
  })
})

describe("the rows from builder's answer (rowsOf), in plain output (G42)", () => {
  /** lines.md's example server: Docker 29.8.2, x86-64, 4 GB of memory, 6 GB of builds. */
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

  /** The plain output of a report whose server `prod-1` has `checks`. */
  function plainOf(checks: CheckLine[]): string[] {
    const out: string[] = []
    const report: DoctorReport = {
      zekno: "0.1.2-dev.1",
      runner: "0.1.2-dev.1",
      latest: { state: "not_checked" },
      machine: [],
      servers: [{ name: "prod-1", where: "deploy@203.0.113.7", checks }],
      serversSkipped: false,
      problems: 0,
      warnings: 0,
    }
    plainUi(
      (line) => out.push(line),
      () => {}
    ).doctorReport(report)
    return out.slice(0, -1)
  }

  test("G42: the Builds row as today's rows, where, the check, the result, the detail; the others in the same form", () => {
    const { rows } = rowsOf("prod-1", builderAnswer(EXAMPLE))
    const plain = plainOf([...rows])
    pins("G42", plain[0]!.replaceAll("\t", "<TAB>"))
    expect(plain).toEqual([
      "prod-1\tbuilds\tgood\tDocker 29.8.2 with its build plugin, x86-64",
      "prod-1\tbuild_disk\tgood\t6 GB in built images and build cache",
      "prod-1\tmemory\tgood\t4 GB",
    ])
  })

  test("a small server: Memory and Disk as warnings, each with its next step", () => {
    const answer = builderAnswer({
      ...EXAMPLE,
      memory: 1e9,
      disk: { free: 1e9, floor: FLOOR },
    })
    const built = rowsOf("prod-1", answer)
    expect(plainOf([built.rows[2]!, built.disk!])).toEqual([
      "prod-1\tmemory\twarning\t1 GB, less than 2 GB\tGive prod-1 more memory or swap space before it builds",
      "prod-1\tdisk\twarning\t1 GB free, below the 3 GB a build needs\tFree some space on prod-1 before the next build",
    ])
  })
})
