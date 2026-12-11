/**
 * What both workflows share, and main-versions.yml (contracts/release.md,
 * "The workflow" and "main-versions.yml"), read from their files
 * (workflow-files.ts). runner-release.yml's own jobs are in
 * workflow.test.ts.
 */
import { describe, expect, test } from "bun:test"

import {
  checksOut,
  PINS,
  release,
  runs,
  steps,
  versions,
} from "./workflow-files"

describe("both workflows", () => {
  for (const [name, { text, workflow }, pins] of [
    [
      "runner-release.yml",
      release,
      [PINS.checkout, PINS.download, PINS.upload, PINS.setupBun],
    ],
    ["main-versions.yml", versions, [PINS.checkout, PINS.setupBun]],
  ] as const) {
    test(`${name}: no permission by default, every action pinned to a commit, no credentials kept, no expression inside a shell, no secret`, () => {
      expect(workflow.permissions).toEqual({})
      for (const step of steps(workflow)) {
        if (step.uses !== undefined)
          expect({
            uses: step.uses,
            pinned: /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@[0-9a-f]{40}$/.test(
              step.uses
            ),
          }).toEqual({ uses: step.uses, pinned: true })
        if (step.uses?.startsWith("actions/checkout@"))
          expect(step.with?.["persist-credentials"]).toBe(false)
        if (step.run !== undefined)
          expect({
            run: step.run,
            expression: step.run.includes("${{"),
          }).toEqual({ run: step.run, expression: false })
      }
      expect(text).not.toContain("secrets.")
      for (const job of Object.values(workflow.jobs)) {
        expect(job.env).toBeUndefined()
        for (const [scope, access] of Object.entries(job.permissions ?? {}))
          expect({ scope, access }).toEqual({
            scope: "contents",
            access: access === "write" ? "write" : "read",
          })
      }
      // The commits of checkout and setup-bun are the ones the repository already used (feature 004, U5);
      // the two artifact actions are v7.0.2 and v8.0.2, read from each repository's tags (research.md, Q11).
      const used = new Set(
        steps(workflow).flatMap((step) => (step.uses ? [step.uses] : []))
      )
      expect([...used].sort()).toEqual([...pins].sort())
      // Every job that checks out the repository installs, frozen, before any script of it runs.
      for (const job of Object.values(workflow.jobs).filter(checksOut)) {
        const install = job.steps.findIndex(
          (step) =>
            step.run?.trim() ===
            "bun install --frozen-lockfile --ignore-scripts"
        )
        const script = job.steps.findIndex((step) =>
          step.run?.includes("apps/runner/scripts/release.ts")
        )
        expect(install).toBeGreaterThan(-1)
        expect(script).toBeGreaterThan(install)
      }
    })

    test(`${name}: every install runs no package's scripts, so the second build installs the same way (security review RV1)`, () => {
      const installs = steps(workflow).filter((step) =>
        /\bbun (install|i|add|ci)\b/.test(step.run ?? "")
      )
      expect(installs.length).toBe(
        Object.values(workflow.jobs).filter(checksOut).length
      )
      for (const step of installs)
        expect(step.run!.trim()).toBe(
          "bun install --frozen-lockfile --ignore-scripts"
        )
      expect(text.match(/bun install/g)).toHaveLength(installs.length)
    })
  }
})

describe("main-versions.yml", () => {
  const { workflow } = versions

  test("runs on pushes to main and pull requests into main, and checks that main carries no dev version", () => {
    expect(workflow.on).toEqual({
      push: { branches: ["main"] },
      pull_request: { branches: ["main"] },
    })
    expect(Object.keys(workflow.jobs)).toHaveLength(1)
    const job = Object.values(workflow.jobs)[0]!
    expect(job.permissions).toEqual({ contents: "read" })
    expect(job.environment).toBeUndefined()
    expect(runs(job)).toContain("bun apps/runner/scripts/release.ts check-main")
  })
})
