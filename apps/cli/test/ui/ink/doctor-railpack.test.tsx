/**
 * `zekno doctor`'s rows of step 2 at a terminal and piped
 * (specs/016-build-from-source, design/lines.md G40 and G50, and their rows
 * of 2026-12-01, step 2; board `BuildStatus`; tasks T243): this machine's
 * Railpack and mise, verified, changed and, with `--builds`, not fetched,
 * drawn dim as a row not checked with its own words and its next step
 * under them; a server's image store with `--builds`. Plain output prints
 * each as today's rows: where, the check, the result word, the detail, the
 * next step. Drawn in this process, with no colour.
 */
import { describe, expect, test } from "bun:test"
import { renderToString } from "ink"

import type { CheckLine, DoctorReport } from "../../../src/ops/doctor"
import {
  FETCHED_AGAIN,
  FETCHED_FIRST,
  good,
  keptChanged,
  keptVerified,
  notChecked,
  NOT_FETCHED,
  STORE_OTHER,
  turnOnContainerd,
  warning,
} from "../../../src/ops/doctor-words"
import { DoctorBlock } from "../../../src/ui/ink/doctor-report"
import { plainUi } from "../../../src/ui/plain/plain"

/** The rows G40 makes with lines.md's example versions, in each state. */
const VERIFIED = [
  good("railpack", keptVerified("0.43.1")),
  good("mise", keptVerified("2026.11.12")),
]
const CHANGED = [
  good("railpack", keptVerified("0.43.1")),
  warning("mise", keptChanged("2026.11.12"), FETCHED_AGAIN),
]
const MISSING: CheckLine[] = (["railpack", "mise"] as const).map((check) => ({
  ...notChecked(check),
  detail: NOT_FETCHED,
  next: FETCHED_FIRST,
}))

function report(machine: CheckLine[], servers: CheckLine[] = []): DoctorReport {
  return {
    zekno: "0.1.2-dev.2",
    runner: "0.1.2-dev.2",
    latest: { state: "not_checked" },
    machine,
    servers:
      servers.length === 0
        ? []
        : [{ name: "prod-1", where: "deploy@203.0.113.7", checks: servers }],
    serversSkipped: false,
    problems: 0,
    warnings: 0,
  }
}

/** The report as a terminal 100 columns wide shows it, trailing spaces cut, empty lines left out. */
const drawn = (made: DoctorReport): string[] =>
  renderToString(<DoctorBlock report={made} columns={100} />, { columns: 100 })
    .replace(/\x1b\[[0-9;]*m/g, "")
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line !== "")

/** The report as plain output prints it. */
function piped(made: DoctorReport): string[] {
  const out: string[] = []
  plainUi(
    (line) => out.push(line),
    () => {}
  ).doctorReport(made)
  return out
}

describe("G40 at a terminal (T243)", () => {
  test("verified, and changed with its next step under it", () => {
    expect(drawn(report(VERIFIED)).slice(1, 3)).toEqual([
      "✔ Railpack       0.43.1, checksum verified",
      "✔ mise           2026.11.12, checksum verified",
    ])
    expect(drawn(report(CHANGED)).slice(2, 4)).toEqual([
      "! mise           2026.11.12 changed since it was fetched",
      "                 zekno fetches it again at the next deploy that needs it",
    ])
  })

  test("not fetched, with --builds: dim as a row not checked, its words in place of `not checked`, its next step under them", () => {
    expect(drawn(report(MISSING)).slice(1, 5)).toEqual([
      "–  Railpack      not fetched on this machine",
      "                 zekno fetches it at the first deploy that needs it",
      "–  mise          not fetched on this machine",
      "                 zekno fetches it at the first deploy that needs it",
    ])
  })

  test("a row not checked with no words of its own is drawn as today", () => {
    expect(drawn(report([notChecked("memory")])).slice(1, 2)).toEqual([
      "–  Memory        not checked",
    ])
  })
})

describe("G40 and G50 piped, as today's rows", () => {
  test("each: where, the check, the result word, the detail and the next step", () => {
    expect(
      piped(
        report(MISSING, [
          warning("image_store", STORE_OTHER, turnOnContainerd("prod-1")),
        ])
      ).slice(0, 3)
    ).toEqual([
      [
        "this machine",
        "railpack",
        "not checked",
        NOT_FETCHED,
        FETCHED_FIRST,
      ].join("\t"),
      ["this machine", "mise", "not checked", NOT_FETCHED, FETCHED_FIRST].join(
        "\t"
      ),
      [
        "prod-1",
        "image_store",
        "warning",
        STORE_OTHER,
        "Turn on the containerd image store in prod-1's Docker to build with Railpack",
      ].join("\t"),
    ])
    expect(piped(report([notChecked("memory")]))[0]).toBe(
      "this machine\tmemory\tnot checked"
    )
  })
})
