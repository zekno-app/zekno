/**
 * What a deploy that builds adds to the deploy screen's state
 * (specs/016-build-from-source, design/lines.md J1 to J4; contracts/cli.md
 * CL7 steps 9, 12 and 13; tasks T137): the lines said while it runs become
 * the build's progress (shared/deploy-build.ts `DeployBuildProgress`) and
 * the live line, and B30 joins the summary's warnings. Split from deploy.ts,
 * which keeps every deploy's stages, lines and end.
 */
import { lineText, type BuildLine } from "../../shared/build-lines"
import type { DeployStage } from "../../shared/deploy"
import {
  withBuildLine,
  type DeployBuildProgress,
} from "../../shared/deploy-build"
import type { EventOf, Step } from "./events"
import { stay } from "./steps"
import type { AppDeploy, BuildLive, DeployBlock, State } from "./types"

/** The stages after which the code is no longer sent: the live line of D2 or D3 is over. */
const PAST_SENDING = new Set<DeployStage>([
  "building",
  "built",
  "reused",
  "build_failed",
  "starting",
  "started",
  "failed",
])

/** The stages after which zekno no longer waits for another app's build (D19). */
const PAST_WAITING = new Set<DeployStage>([
  "built",
  "reused",
  "build_failed",
  "starting",
  "started",
  "failed",
])

/** The lines that are the live line while they last (J3). */
const LIVE = new Set<BuildLine["id"]>(["D2", "D3", "D4", "D5", "D6", "D19"])

const isLive = (line: BuildLine): line is BuildLive => LIVE.has(line.id)

/** The progress with `drop` taken out. */
function without(
  progress: DeployBuildProgress,
  drop: readonly ("sent" | "waiting")[]
): DeployBuildProgress {
  const kept = { ...progress }
  for (const key of drop) delete kept[key]
  return kept
}

/** B30, a warning of the summary, after the summary's own (J4): said once the session's step 9 answered. */
function summaryWith(
  summary: DeployBlock | undefined,
  line: BuildLine
): DeployBlock | undefined {
  if (line.id !== "B30") return summary
  const block = summary ?? { blocks: [], warnings: [], notes: [] }
  return { ...block, warnings: [...block.warnings, { text: lineText(line) }] }
}

/**
 * The lines of a deploy that builds (J2 to J4), in the order said: the
 * build's progress, the live line, and the summary's warnings.
 */
export function deployBuild(
  state: State,
  event: EventOf<"deploy-build">
): Step {
  if (!state.deploy) return stay(state)
  let deploy: AppDeploy = state.deploy
  const at = event.at ?? 0
  for (const line of event.lines) {
    const summary = summaryWith(deploy.summary, line)
    deploy = {
      ...deploy,
      build: withBuildLine(deploy.build, line, event.services ?? [], at),
      ...(summary === undefined ? {} : { summary }),
      ...(isLive(line) ? { live: line } : {}),
    }
  }
  return stay({ ...state, deploy })
}

/**
 * The build's progress once a stage is reached (J2, J3): past the sending,
 * the bytes sent are over (D2, D3); past the build stage, the wait for
 * another app's build too (D19); at `built` or `reused`, how the build stage
 * settled, kept once the stage row moves on (D1, D7), as the single command
 * keeps it (ui/ink/deploy-live.ts). A deploy that builds keeps its progress
 * from its first stage that says it signed builds; any other is as it was.
 */
export function buildAtStage(
  deploy: AppDeploy,
  stage: DeployStage,
  builds: boolean
): Pick<AppDeploy, "build"> {
  if (deploy.build === undefined && !builds) return {}
  const build = deploy.build ?? { reused: [] }
  const drop = [
    ...(PAST_SENDING.has(stage) ? (["sent"] as const) : []),
    ...(PAST_WAITING.has(stage) ? (["waiting"] as const) : []),
  ]
  const settled =
    stage === "built" || stage === "reused" ? { settled: stage } : {}
  return { build: { ...without(build, drop), ...settled } }
}

/**
 * The build's progress as the deploy ended (J2): a deploy stopped at `sent`
 * by D14 or D20 (`unsent`) did not send all its code, so its stage row ends
 * at `✖ Sent`, as the single command draws it.
 */
export function buildAtEnd(
  deploy: AppDeploy,
  unsent: boolean
): Pick<AppDeploy, "build"> {
  if (deploy.build === undefined || !unsent || deploy.stage !== "sent")
    return {}
  return { build: { ...deploy.build, unsent: true } }
}
