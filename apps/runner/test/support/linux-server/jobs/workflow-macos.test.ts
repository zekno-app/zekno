/**
 * The macos job's step for check R16 in `.github/workflows/linux-checks.yml`
 * (specs/016-build-from-source, T218), read as workflow.test.ts reads the
 * file, which holds the rest of the workflow; this file stands beside it so
 * that one stays under 500 lines. R16's macOS side watches `railpack
 * prepare` with fs_usage and nettop, which macOS carries: the step checks
 * both and that sudo needs no password, installs nothing, and hands the
 * checks ZEKNO_R16_SUDO=1. Nothing here runs Docker or sudo.
 */
import { describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { unitsOf } from "./modes"
import { planChecks } from "../run-checks"
import type { Workflow } from "./workflow-reading"

const ROOT = join(import.meta.dir, "../../../../../..")
const FILE = join(ROOT, ".github/workflows/linux-checks.yml")
const text = existsSync(FILE) ? readFileSync(FILE, "utf8") : ""
const workflow = (text === "" ? { jobs: {} } : Bun.YAML.parse(text)) as Workflow
const runs = Object.values(workflow.jobs ?? {}).flatMap((job) =>
  (job.steps ?? []).flatMap((step) => (step.run ? [step.run] : []))
)
const CHECK = "apps/cli/test/linux-checks/railpack-prepare.test.ts"
const STEP = "The tracing tools of R16"

describe("linux checks: R16's macOS side (T218)", () => {
  test("R16 names its file, which the floor legs of checks and macos run, and not the newest", () => {
    expect(unitsOf("R16")[0]!.place).toBe(CHECK)
    const check = `./${CHECK.slice("apps/cli/".length)}`
    expect(planChecks("macos").files.get("apps/cli")).toContain(check)
    for (const store of ["containerd", "overlay2"]) {
      expect(
        planChecks("checks", "floor", store).files.get("apps/cli")
      ).toContain(check)
      expect(
        planChecks("checks", "newest", store).files.get("apps/cli") ?? []
      ).not.toContain(check)
    }
  })

  test("macos checks fs_usage, nettop and sudo with no password after the install and before its checks, and hands the checks ZEKNO_R16_SUDO=1", () => {
    const steps = workflow.jobs.macos!.steps
    const tools = steps.findIndex((step) => step.name === STEP)
    expect(steps[tools]).toEqual({
      name: STEP,
      run: [
        "set -euo pipefail",
        "test -x /usr/bin/fs_usage",
        "test -x /usr/bin/nettop",
        "sudo -n true",
        'echo "ZEKNO_R16_SUDO=1" >> "$GITHUB_ENV"',
        "",
      ].join("\n"),
    })
    const install = steps.findIndex((step) =>
      step.run?.startsWith("bun install ")
    )
    expect(tools).toBeGreaterThan(install)
    expect(tools).toBeLessThan(steps.findIndex((step) => step.id === "checks"))
    const source = readFileSync(join(ROOT, CHECK), "utf8")
    for (const word of ["ZEKNO_R16_SUDO", "sudo -n", "fs_usage", "nettop"])
      expect({
        word,
        written: (
          source +
          readFileSync(
            join(ROOT, "apps/cli/test/support/railpack/traced-macos.ts"),
            "utf8"
          )
        ).includes(word),
      }).toEqual({ word, written: true })
  })

  test("nothing is installed on the macOS machine, and sudo is used in that step alone", () => {
    for (const step of workflow.jobs.macos!.steps)
      expect({
        run: step.run,
        installs:
          /\b(?:brew|port|pip3?|npm|apt-get|curl|wget|softwareupdate|installer)\s/.test(
            step.run ?? ""
          ),
      }).toEqual({ run: step.run, installs: false })
    const step = workflow.jobs.macos!.steps.find((one) => one.name === STEP)!
    expect(runs.filter((run) => run.includes("sudo"))).toEqual([step.run!])
  })
})
