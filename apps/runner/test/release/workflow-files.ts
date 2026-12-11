/**
 * The two workflows as the tests of this folder read them (workflow.test.ts,
 * workflow-both.test.ts, workflow-publish.test.ts): their files parsed once,
 * the shapes the tests read of them, the names both workflows share, and
 * the way a step's own script is run here.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { RELEASE_FILES } from "../../scripts/release-lib"
import { tempDir } from "../support/helpers"

export type Step = {
  name?: string
  uses?: string
  run?: string
  with?: Record<string, unknown>
  env?: Record<string, string>
  id?: string
  "working-directory"?: string
}
export type Job = {
  needs?: string | string[]
  if?: string
  environment?: unknown
  permissions?: Record<string, string>
  outputs?: Record<string, string>
  env?: unknown
  steps: Step[]
}
export type Workflow = {
  name: string
  on: Record<string, unknown>
  permissions: unknown
  concurrency?: unknown
  jobs: Record<string, Job>
}

export const WORKFLOWS = join(import.meta.dir, "../../../../.github/workflows")
export const read = (name: string) => {
  const text = readFileSync(join(WORKFLOWS, name), "utf8")
  return { text, workflow: Bun.YAML.parse(text) as Workflow }
}

export const release = read("runner-release.yml")
export const versions = read("main-versions.yml")
export const steps = (workflow: Workflow) =>
  Object.values(workflow.jobs).flatMap((job) => job.steps)
export const runs = (job: Job) =>
  job.steps.map((step) => step.run ?? "").join("\n")
export const checksOut = (job: Job) =>
  job.steps.some((step) => step.uses?.startsWith("actions/checkout@"))

/** Every action either workflow uses, pinned to the full commit of the release named beside it. */
export const PINS = {
  checkout: "actions/checkout@11d5960a326750d5838078e36cf38b85af677262",
  setupBun: "oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6",
  upload: "actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9",
  download:
    "actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333",
}

export const ENVIRONMENTS = ["dev", "prod"] as const
export const BUILD = { dev: "build-dev", prod: "build-prod" } as const
export const PUBLISH = { dev: "publish-dev", prod: "publish-prod" } as const
/** The artifact the build job hands on and the publish job takes: one name, and how long it is kept. */
export const ARTIFACT = "runner-release"
export const RETENTION = { dev: 1, prod: 30 } as const
export const FILES = [...RELEASE_FILES]

/** The commands GitHub's machine has that a step here may use, wherever this test runs (macOS keeps `sha256sum` in /sbin). */
export const STEP_PATH = "/usr/bin:/bin:/usr/sbin:/sbin"

/**
 * Runs a step's script as GitHub runs it on Linux (`bash --noprofile --norc -eo pipefail`), with
 * the step's own environment and in `cwd`. Values GitHub would fill in are given by `env`.
 */
export function runStep(
  step: Step,
  env: Record<string, string>,
  cwd?: string
): { code: number; output: string; stdout: string; stderr: string } {
  const dir = tempDir("step")
  const script = join(dir, "step.sh")
  const output = join(dir, "output")
  writeFileSync(script, step.run!)
  writeFileSync(output, "")
  const stepEnv = Object.fromEntries(
    Object.entries(step.env ?? {}).filter(([, value]) => !value.includes("${{"))
  )
  const result = Bun.spawnSync(
    ["bash", "--noprofile", "--norc", "-eo", "pipefail", script],
    {
      cwd,
      env: {
        PATH: STEP_PATH,
        TMPDIR: dir,
        ...stepEnv,
        ...env,
        GITHUB_OUTPUT: output,
      },
      stdout: "pipe",
      stderr: "pipe",
    }
  )
  return {
    code: result.exitCode,
    output: readFileSync(output, "utf8"),
    stdout: result.stdout.toString(),
    stderr: result.stderr.toString(),
  }
}
