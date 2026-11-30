/**
 * `zekno doctor` on a server with no Docker at all (specs/016-build-from-source,
 * design/lines.md, "Written on 2026-11-28": G34, approved by the maintainer
 * on 2026-11-30; `builder`'s answer `no_docker`, core.md CO12): the Builds
 * row says `no Docker found`, and its next step names the engine's floor.
 * Until then it said G34 with no version, `Docker older than the 29.5
 * building needs`. Drawn at a terminal by `DoctorBlock` and in plain output
 * as today's rows, each pinned word for word against its row of that
 * section (test/support/build-rows-sections.ts); a server whose Docker is
 * too old keeps the approved G34.
 */
import { describe, expect, test } from "bun:test"
import { renderToString } from "ink"

import type { CheckLine, DoctorReport } from "../../src/ops/doctor"
import { rowsOf } from "../../src/ops/doctor-builds"
import {
  dockerOld,
  installDockerEngine,
  NO_DOCKER,
  updateDocker,
} from "../../src/ops/doctor-words"
import { DoctorBlock } from "../../src/ui/ink/doctor-report"
import { plainUi } from "../../src/ui/plain/plain"
import { pins } from "../support/build-rows"
import { ON_28, pinsIn } from "../support/build-rows-sections"
import { builderAnswer } from "../support/build-session"

/** A row as lines.md writes it: its mark, its label padded to the detail's column, then its detail. */
const drawnRow = (mark: "✔" | "!" | "✖", label: string, detail: string) =>
  `${mark} ${label.padEnd(15)}${detail}`

const report = (checks: CheckLine[]): DoctorReport => ({
  zekno: "0.1.2-dev.1",
  runner: "0.1.2-dev.1",
  latest: { state: "not_checked" },
  machine: [],
  servers: [{ name: "prod-1", where: "deploy@203.0.113.7", checks }],
  serversSkipped: false,
  problems: 1,
  warnings: 0,
})

const noDocker = () =>
  rowsOf(
    "prod-1",
    builderAnswer({
      can: "no_docker",
      docker: { engine: null, buildx: null, buildkit: null, driver: null },
    })
  ).rows[0]!

describe("G34: a server with no Docker found", () => {
  test("its words and its next step, word for word", () => {
    pinsIn(ON_28, "G34", drawnRow("✖", "Builds", NO_DOCKER))
    pinsIn(ON_28, "G34", installDockerEngine("prod-1"))
    // Docker too old, as approved.
    pins("G34", drawnRow("✖", "Builds", dockerOld("28.5")))
    pins("G34", updateDocker("prod-1"))
  })

  test("the Builds row from builder's `no_docker`: a problem, with its line", () => {
    const row = noDocker()
    expect(row).toMatchObject({
      check: "builds",
      result: "problem",
      detail: "no Docker found",
      next: "Install Docker Engine 29.5 or later on prod-1",
      line: { id: "G34", server: "prod-1", none: true },
    })
  })

  test("at a terminal: the row as lines.md draws it, its next step under the detail", () => {
    const lines = renderToString(
      <DoctorBlock report={report([noDocker()])} columns={100} />,
      { columns: 100 }
    )
      .replace(/\x1b\[[0-9;]*m/g, "")
      .split("\n")
      .map((line) => line.trimEnd())
    const at = lines.findIndex((line) => line.includes("✖ Builds"))
    expect(lines[at]!.trim()).toBe("✖ Builds         no Docker found")
    expect(lines[at + 1]!.trim()).toBe(
      "Install Docker Engine 29.5 or later on prod-1"
    )
  })

  test("in plain output, as today's rows: where, the check, the result, the detail, the next step", () => {
    const out: string[] = []
    plainUi(
      (line) => out.push(line),
      () => {}
    ).doctorReport(report([noDocker()]))
    expect(out[0]).toBe(
      "prod-1\tbuilds\tproblem\tno Docker found\tInstall Docker Engine 29.5 or later on prod-1"
    )
  })
})
