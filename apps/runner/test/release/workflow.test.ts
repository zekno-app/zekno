/**
 * The shape of the two workflows (contracts/release.md, "The workflow" and
 * "main-versions.yml"), read from their files (workflow-files.ts). What they
 * check lives in apps/runner/scripts/release.ts and is tested in
 * release.test.ts; these tests hold what only the YAML can get wrong: when
 * they run, what they may do, how values reach a shell, and what the job
 * that can write trusts of what the build handed it (security review RV1).
 * This file: runner-release.yml's jobs. What both workflows share and
 * main-versions.yml are in workflow-both.test.ts; the publish job's steps
 * that hold logic of their own, run with bash as GitHub runs them, in
 * workflow-publish.test.ts.
 */
import { describe, expect, test } from "bun:test"

import {
  ORDERED_VERSIONS,
  REFUSED_VERSIONS,
} from "../../../../packages/core/test/fixtures/versions"
import { parseTag } from "../../scripts/release-lib"
import {
  ARTIFACT,
  BUILD,
  ENVIRONMENTS,
  FILES,
  PINS,
  PUBLISH,
  release,
  RETENTION,
  runs,
  runStep,
} from "./workflow-files"

describe("runner-release.yml", () => {
  const { workflow, text } = release
  const jobs = workflow.jobs

  test("runs on a runner-v* tag, and on nothing else", () => {
    expect(workflow.on).toEqual({ push: { tags: ["runner-v*"] } })
  })

  test("five jobs: check, then for the kind check found a build job, then a publish job that needs it", () => {
    expect(Object.keys(jobs)).toEqual([
      "check",
      "build-dev",
      "publish-dev",
      "build-prod",
      "publish-prod",
    ])
    expect(jobs["check"]!.needs).toBeUndefined()
    expect(jobs["check"]!.if).toBeUndefined()
    for (const environment of ENVIRONMENTS) {
      expect([jobs[BUILD[environment]]!.needs].flat()).toEqual(["check"])
      expect(jobs[BUILD[environment]]!.if).toBe(
        `needs.check.outputs.environment == '${environment}'`
      )
      // A job whose needs were skipped is skipped too ("Workflow syntax", jobs.<job_id>.needs): a publish job never runs without its build.
      expect([jobs[PUBLISH[environment]]!.needs].flat()).toEqual([
        BUILD[environment],
      ])
      expect(jobs[PUBLISH[environment]]!.if).toBeUndefined()
    }
    expect(jobs["check"]!.outputs).toEqual({
      environment: "${{ steps.check.outputs.environment }}",
      version: "${{ steps.check.outputs.version }}",
      commit: "${{ steps.check.outputs.commit }}",
      bun: "${{ steps.check.outputs.bun }}",
    })
  })

  test("only the two publish jobs may write; only publish-prod waits in the prod environment, so the approval guards the token", () => {
    const writers = Object.entries(jobs).flatMap(([name, job]) =>
      job.permissions?.["contents"] === "write" ? [name] : []
    )
    expect(writers).toEqual(["publish-dev", "publish-prod"])
    for (const name of ["check", "build-dev", "build-prod"])
      expect(jobs[name]!.permissions).toEqual({ contents: "read" })
    for (const name of ["publish-dev", "publish-prod"])
      expect(jobs[name]!.permissions).toEqual({ contents: "write" })
    const waiting = Object.entries(jobs).flatMap(([name, job]) =>
      job.environment === undefined ? [] : [name]
    )
    expect(waiting).toEqual(["publish-prod"])
    expect(jobs["publish-prod"]!.environment).toBe("prod")
    expect(text.match(/environment: prod/g)).toHaveLength(1)
  })

  test("check sees every branch, and its four lines become the job's outputs; each build job checks out one commit", () => {
    const checkout = jobs["check"]!.steps.find((step) =>
      step.uses?.startsWith("actions/checkout@")
    )!
    expect(checkout.with).toEqual({
      "fetch-depth": 0,
      "persist-credentials": false,
    })
    const check = jobs["check"]!.steps.find((step) => step.id === "check")!
    expect(check.run!.trim()).toBe(
      'bun apps/runner/scripts/release.ts check --tag "$TAG" >> "$GITHUB_OUTPUT"'
    )
    expect(check.env).toEqual({ TAG: "${{ github.ref_name }}" })
    for (const environment of ENVIRONMENTS) {
      const theirs = jobs[BUILD[environment]]!.steps.find((step) =>
        step.uses?.startsWith("actions/checkout@")
      )!
      expect(theirs.with).toEqual({ "persist-credentials": false })
    }
  })

  test("both build jobs build and check the same way, and hand on exactly the four files as one artifact, last", () => {
    for (const environment of ENVIRONMENTS) {
      const job = jobs[BUILD[environment]]!
      const all = runs(job)
      expect(all).toContain("bun run compile:linux-x64")
      expect(all).toContain("bun run compile:linux-arm64")
      expect(all).toContain(
        'bun apps/runner/scripts/release.ts files --tag "$TAG" --commit "$COMMIT" --bun "$BUN"'
      )
      expect(all).not.toContain("gh ")
      // The Bun the job sets up is read from the commit in the job itself, as `check` reads it.
      const pin = job.steps.findIndex((step) => step.id === "pin")
      const setup = job.steps.findIndex((step) =>
        step.uses?.startsWith("oven-sh/setup-bun@")
      )
      expect(pin).toBeGreaterThan(-1)
      expect(setup).toBeGreaterThan(pin)
      expect(job.steps[pin]!.run).toBe(
        jobs["check"]!.steps.find((step) => step.id === "pin")!.run
      )
      expect(job.steps[setup]!.with).toEqual({
        "bun-version": "${{ steps.pin.outputs.bun }}",
      })
      // The upload: the four files by name, from where `release.ts files` wrote them, at the artifact's top
      // level (the least common ancestor of the paths, actions/upload-artifact's README); none found is an error.
      const upload = job.steps.at(-1)!
      expect(upload.uses).toBe(PINS.upload)
      expect(upload.with).toEqual({
        name: ARTIFACT,
        path: `${FILES.map((file) => `apps/runner/dist/${file}`).join("\n")}\n`,
        "if-no-files-found": "error",
        "retention-days": RETENTION[environment],
        "compression-level": 0,
      })
      expect(
        job.steps.filter((step) =>
          step.uses?.startsWith("actions/upload-artifact@")
        )
      ).toHaveLength(1)
      expect(
        job.steps.findIndex((step) => step.run?.includes("release.ts files"))
      ).toBe(job.steps.length - 2)
    }
  })

  test("each publish job checks out nothing, sets up nothing, installs nothing and runs no bun: it takes the artifact, checks it, and runs gh", () => {
    for (const environment of ENVIRONMENTS) {
      const job = jobs[PUBLISH[environment]]!
      expect(job.steps.map((step) => step.uses ?? step.name)).toEqual([
        `Check that the tag is a ${environment} release's`,
        PINS.download,
        "Check the four files",
        environment === "dev"
          ? "Publish the pre-release"
          : "Publish the release",
      ])
      expect(job.steps[1]!.with).toEqual({ name: ARTIFACT, path: "release" })
      expect(JSON.stringify(job)).not.toMatch(
        /actions\/checkout|setup-bun|\bbun\b|\bnpm\b|\bnpx\b|node /
      )
      // The two steps that read the files work in the folder the artifact went to, and nowhere else.
      for (const step of job.steps.slice(2))
        expect(step["working-directory"]).toBe("release")
      // Nothing it was handed is run, sourced, evaluated, made executable or handed to another shell.
      for (const step of job.steps) {
        const script = step.run ?? ""
        expect({
          step: step.name,
          runs: /(^|[\s;|&(])(\.\/|\.\s|source\s|eval\s|exec\s|bash\s|sh\s|chmod\s|xargs\s|env\s)|`|\$\(\s*(cat|<)|sha256sum\s+-c/m.test(
            script
          ),
        }).toEqual({
          step: step.name,
          runs: false,
        })
      }
      // The same checks and the same publishing for both kinds; only dev is a pre-release, never latest.
      const check = job.steps[2]!
      expect(check.run).toBe(jobs[PUBLISH.dev]!.steps[2]!.run)
      expect(check.env).toEqual({ LC_ALL: "C" })
      const publish = job.steps[3]!.run!
      const view = publish.indexOf('gh release view "$TAG"')
      const create = publish.indexOf('gh release create "$TAG"')
      expect(view).toBeGreaterThan(-1)
      expect(create).toBeGreaterThan(view)
      expect(publish).toContain("--verify-tag")
      expect(publish).toContain("--notes-file RELEASE-NOTES.md")
      expect(publish).toContain(FILES.join(" "))
      expect(publish.includes("--prerelease --latest=false")).toBe(
        environment === "dev"
      )
      expect(publish.replace(" \\\n  --prerelease --latest=false", "")).toBe(
        jobs[PUBLISH.prod]!.steps[3]!.run!
      )
    }
    expect(text.match(/--prerelease/g)).toHaveLength(1)
  })

  test("each job after check works out from the tag itself, in its first step, that it is of its kind, before anything is checked out, set up, installed or downloaded (security review RV1)", () => {
    for (const [name, environment, refusal] of [
      [
        "build-dev",
        "dev",
        "This tag is not runner-v<x.y.z>-dev.<n>. This job publishes development releases only.\n",
      ],
      [
        "publish-dev",
        "dev",
        "This tag is not runner-v<x.y.z>-dev.<n>. This job publishes development releases only.\n",
      ],
      [
        "build-prod",
        "prod",
        "This tag is not runner-v<x.y.z>. This job publishes prod releases only.\n",
      ],
      [
        "publish-prod",
        "prod",
        "This tag is not runner-v<x.y.z>. This job publishes prod releases only.\n",
      ],
    ] as const) {
      const first = jobs[name]!.steps[0]!
      expect(first.uses).toBeUndefined()
      expect(first.id).toBe("tag")
      expect(first.run).toBe(jobs[BUILD[environment]]!.steps[0]!.run)
      // The tag comes from GitHub, never from another job; bash compares it in the C locale.
      expect(first.env).toEqual({ TAG: "${{ github.ref_name }}", LC_ALL: "C" })
      // The same grammar as the scripts: every tag the tests know, valid and refused, and some hostile ones.
      const tags = [
        ...ORDERED_VERSIONS.map((version) => `runner-v${version}`),
        ...REFUSED_VERSIONS.map((version) => `runner-v${version}`),
        "runner-v",
        "runner-0.1.0",
        "xrunner-v0.1.0",
        "runner-v0.1.0-dev.1\nrunner-v0.1.0",
        "runner-v0.1.0\n",
        "runner-v٣.1.0",
        "runner-v0.1.0-dev.١",
        "runner-v１.0.0",
      ]
      for (const tag of tags) {
        const parsed = parseTag(tag)
        const run = runStep(first, { TAG: tag })
        const passes = parsed?.environment === environment
        // A refusal is one fixed sentence: it never repeats the tag.
        expect({
          name,
          tag,
          code: run.code,
          output: run.output,
          stderr: run.stderr,
        }).toEqual({
          name,
          tag,
          code: passes ? 0 : 1,
          output: passes ? `version=${parsed!.version}\n` : "",
          stderr: passes ? "" : refusal,
        })
      }
    }
  })

  test("a build job takes from `check` only the commit, which `files` checks against the checkout; a publish job takes nothing from another job", () => {
    for (const environment of ENVIRONMENTS) {
      const build = jobs[BUILD[environment]]!
      const used = new Set(
        build.steps.flatMap((step) =>
          [
            ...JSON.stringify(step).matchAll(
              /needs\.check\.outputs\.([a-z]+)/g
            ),
          ].map(([, output]) => output)
        )
      )
      expect([...used]).toEqual(["commit"])
      const files = build.steps.find((step) =>
        step.run?.includes("release.ts files")
      )!
      expect(files.env).toEqual({
        TAG: "${{ github.ref_name }}",
        COMMIT: "${{ needs.check.outputs.commit }}",
        BUN: "${{ steps.pin.outputs.bun }}",
      })
      expect(build.outputs).toBeUndefined()
      const publish = jobs[PUBLISH[environment]]!
      expect(JSON.stringify(publish.steps)).not.toContain("needs.")
      expect(publish.steps.at(-1)!.env).toEqual({
        GH_TOKEN: "${{ github.token }}",
        TAG: "${{ github.ref_name }}",
        VERSION: "${{ steps.tag.outputs.version }}",
      })
    }
  })

  test("the token is named only in the publishing step's environment; actions/checkout gets it by default, to read, and keeps none of it", () => {
    for (const job of Object.values(jobs)) {
      for (const step of job.steps) {
        const holds = Object.values(step.env ?? {}).some((value) =>
          value.includes("github.token")
        )
        expect({ step: step.name, holds }).toEqual({
          step: step.name,
          holds: (step.run ?? "").includes("gh release create"),
        })
        // No step is handed the token as an input; checkout's own default is the one it reads with.
        expect(Object.keys(step.with ?? {})).not.toContain("token")
        expect(Object.keys(step.with ?? {})).not.toContain("github-token")
        if (step.uses?.startsWith("actions/checkout@"))
          expect(step.with?.["persist-credentials"]).toBe(false)
      }
    }
    expect(text.match(/github\.token/g)).toHaveLength(2)
  })
})
