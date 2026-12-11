/**
 * A check that is a step of the workflow and has no file
 * (specs/016-build-from-source, T214): R6 is the step of `checks` that runs
 * pin.ts, so `modes.ts` gives it that step's name as its place, and
 * run-checks.ts runs nothing for it and prints no skip line beside the
 * step. Nothing here runs Docker or a check.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { idsOf, JOBS } from "./jobs"
import { filesOf, isStep, isTask, MODES, unitsOf } from "./modes"
import { planChecks } from "../run-checks"

const ROOT = join(import.meta.dir, "../../../../../..")

describe("a check that is a step of the workflow (R6, T214)", () => {
  test("R6 names the step of `checks` that runs pin.ts: no task, no file, and that step is in the workflow", () => {
    const [unit] = unitsOf("R6")
    expect(unit!.place).toEqual({ step: "Railpack's release (R6)" })
    expect(isStep(unit!.place)).toBe(true)
    expect(isTask(unit!.place)).toBe(false)
    expect(filesOf(unit!.place)).toEqual([])
    const workflow = readFileSync(
      join(ROOT, ".github/workflows/linux-checks.yml"),
      "utf8"
    )
    expect(workflow).toContain("      - name: Railpack's release (R6)\n")
  })

  test("run-checks runs nothing for it and prints no skip line, on the legs where R6 runs", () => {
    const floors = JOBS.checks.legs.filter((leg) => leg.engine === "floor")
    expect(floors.length).toBeGreaterThan(0)
    for (const leg of floors) {
      expect(idsOf(JOBS.checks, leg)).toContain("R6")
      const plan = planChecks("checks", leg.engine, leg.store)
      expect(plan.skips.filter((line) => line.startsWith("R6 "))).toEqual([])
    }
    // A check that still names its task prints its line, as before.
    expect(
      planChecks("checks", "floor", "containerd", {
        ...MODES,
        R6: { mode: "record", at: "T214" },
      }).skips
    ).toContain("R6 skipped: not written yet")
  })
})
