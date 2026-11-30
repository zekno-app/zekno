/**
 * What the drawing tests of a deploy that builds share
 * (deploy-build-view.test.tsx, deploy-build-failed.test.tsx;
 * specs/016-build-from-source, boards `BuildDeploy`, `BuildFailed` and
 * `BuildFailedWhy`): a deploy of shop to prod-1 that builds web and worker
 * from one Dockerfile, its block drawn at 100 columns from the stage row on,
 * its stage row as the boards write it, the build progress once lines were
 * said, and a failed build.
 */
import { renderToString } from "ink"

import type { BuildLine } from "../../../src/shared/build-lines"
import type { DeployProgress } from "../../../src/shared/deploy"
import type {
  BuildFailure,
  DeployBuildProgress,
  FailedLead,
} from "../../../src/shared/deploy-build"
import { withBuildLine } from "../../../src/shared/deploy-build"
import { DeployBlock, type DeployShown } from "../../../src/ui/ink/deploy-view"
import { stagesOf } from "../../../src/ui/parts/deploy-summary"

export const START = { app: "shop", server: "prod-1", flags: "" }

/** A deploy of shop to prod-1 that builds web and worker from one Dockerfile, as the boards draw it. */
export const DEPLOY: DeployProgress = {
  server: "prod-1",
  app: "shop",
  sequence: 7,
  secrets: 2,
  format: 2,
  lines: [],
  running: true,
  since: 0,
  from: "zekno.app.json",
  fromDetail: "2 services: web, worker",
  buildRows: [
    { label: "builds", value: "web and worker, one build with Dockerfile" },
    { label: "sends", value: "1,204 files, 18 MB" },
  ],
  build: { reused: [] },
}

/** The spinner's frame drawn depends on the time; the boards draw ⠹. */
const SPINNER = /[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/g

/** The block at 100 columns, from its stage row on, empty lines left out. */
export function draw(shown: Partial<DeployShown> & { deploy: DeployProgress }) {
  const lines = renderToString(
    <DeployBlock
      shown={{ start: START, dropped: 0, ...shown }}
      columns={100}
    />,
    { columns: 100 }
  )
    .split("\n")
    .map((line) => line.trimEnd().replace(SPINNER, "⠹"))
    .filter(Boolean)
  return lines.slice(lines.findIndex((line) => line.startsWith("✔ Checked")))
}

/** The build progress once `lines` were said, as the views keep it. */
export const said = (
  lines: BuildLine[],
  services = ["web", "worker"]
): DeployBuildProgress =>
  lines.reduce<DeployBuildProgress>(
    (build, line) => withBuildLine(build, line, services, 0),
    { reused: [] }
  )

/** A stage row as the boards write it. */
export const row = (deploy: DeployProgress) =>
  stagesOf(deploy)
    .map(({ label, state }) => {
      const mark = { done: "✔", active: "⠹", failed: "✖", pending: "○" }[state]
      return `${mark} ${label}`
    })
    .join("  ")

export const FAILED = {
  service: "web",
  server: "prod-1",
  app: "shop",
  running: 6,
}

/** A failure with nothing from the builder, as BuildFailedWhy draws each reason without the panel. */
export const failureOf = (
  lead: FailedLead,
  more: Partial<BuildFailure> = {}
) => ({
  key: "3f9a1c2b7d4e".padEnd(64, "0"),
  reason: "step_failed" as const,
  lead,
  step: null,
  error: null,
  lines: [],
  total: 0,
  ...more,
})

/** The block of a deploy whose build failed with `failure`. */
export const failedWith = (failure: BuildFailure, sequence = 7) =>
  draw({
    deploy: {
      ...DEPLOY,
      sequence,
      stage: "build_failed",
      running: false,
      outcome: "build_failed",
      build: { reused: [], failure },
    },
  })
