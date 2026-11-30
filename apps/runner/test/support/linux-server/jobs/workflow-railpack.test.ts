/**
 * The proof of step 2 in `.github/workflows/linux-checks.yml`
 * (specs/016-build-from-source, T247), read as workflow.test.ts reads the
 * file, which holds the rest of the workflow; this file stands beside it so
 * that one stays under 500 lines. Jobs `proof` and `arm64` run
 * `linux-proof-railpack.test.ts` (B4's proof part, B1's Railpack part):
 * each keeps the pinned Railpack and mise first, as R6 does in `checks`,
 * and hands the folder to its checks, so zekno in the proof fetches nothing;
 * the proofs that need no Railpack run whatever that step found. Nothing
 * here runs Docker.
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
const PROOF = "apps/cli/test/scenarios/linux-proof-railpack.test.ts"
const RUN_CHECKS = "apps/runner/test/support/linux-server/run-checks.ts"
const PIN_STEP = {
  name: "The pinned Railpack",
  run: 'bun --no-env-file apps/cli/test/support/railpack/pin.ts --against apps/cli/src/railpack/railpack-release.json --keep "$RUNNER_TEMP/railpack-archives"',
}
const KEPT = "${{ runner.temp }}/railpack-archives"

describe("linux checks: the proof of step 2 (T247)", () => {
  test("B1's Railpack part and part of B4's proof part are the proof's file; proof and arm64 run it with no skip line", () => {
    expect(unitsOf("B1", ["Railpack"])[0]!.place).toBe(PROOF)
    expect(unitsOf("B4", ["proof"])[0]!.place).toContain(PROOF)
    expect(unitsOf("B4", ["ARM64"])[0]!.place).not.toContain(PROOF)
    const proof = `./${PROOF.slice("apps/cli/".length)}`
    for (const engine of ["floor", "newest"]) {
      const plan = planChecks("proof", engine, "containerd")
      expect(plan.files.get("apps/cli")).toContain(proof)
      expect(plan.skips).toEqual([])
    }
    expect(
      planChecks("arm64", "floor", "containerd").files.get("apps/cli")
    ).toContain(proof)
    for (const store of ["containerd", "overlay2"])
      expect(
        planChecks("checks", "floor", store).files.get("apps/cli") ?? []
      ).not.toContain(proof)
  })

  test("proof and arm64 keep the pinned Railpack after up and before their checks, which run whatever it found and are handed the kept folder", () => {
    for (const name of ["proof", "arm64"]) {
      const steps = workflow.jobs[name]!.steps
      const up = steps.findIndex((step) => step.id === "up")
      const pin = steps.findIndex((step) => step.name === PIN_STEP.name)
      const run = steps.findIndex((step) => step.run?.includes(RUN_CHECKS))
      expect({ name, step: steps[pin] }).toEqual({ name, step: PIN_STEP })
      expect([up < pin, pin === run - 1]).toEqual([true, true])
      expect(steps[run]!.if).toBe(
        "${{ !cancelled() && steps.up.outcome == 'success' }}"
      )
      expect(steps[run]!.env).toMatchObject({ ZEKNO_RAILPACK_ARCHIVES: KEPT })
    }
  })
})
