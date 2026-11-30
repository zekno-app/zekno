/**
 * A deploy as both the app's deploy screen (app/screens/deploy.tsx) and
 * `zekno deploy` at a terminal (ui/ink/deploy-view.tsx) draw it: the summary
 * panel, the stages of the stage row, and whether its number is used, so the
 * single command and the app look the same.
 */
import { Box, Text } from "ink"
import type { ReactNode } from "react"

import { B2_LABEL, B3, C1_STAGE, PANEL_DOMAINS } from "../../domains/words"
import type { DeployProgress, DeployStage } from "../../shared/deploy"
import { BUILD_STAGES } from "../../shared/deploy-build"
import { Fields } from "./fields"
import { Panel, type PanelTone } from "./panel"
import type { Stage, StageState } from "./stages"

const LABELS = ["Checked", "Signed", "Sent", "Starting"] as const
/** How many stages are done once each stage has been reached, for a deploy that does not build. */
const DONE: Record<DeployStage, number> = {
  checked: 1,
  signed: 2,
  sent: 3,
  building: 3,
  built: 3,
  reused: 3,
  build_failed: 3,
  starting: 3,
  started: 4,
  failed: 3,
}

/**
 * The build stage's labels (specs/016-build-from-source, D1, D7; choices
 * D-a (a), D-e (B)): `Building` while it runs, when it failed and before it
 * is reached; `Built` once done, as Starting becomes Started; `Reused` when
 * every build of the deploy was reused.
 */
export const BUILD_LABELS = {
  building: "Building",
  built: "Built",
  reused: "Reused",
} as const

/**
 * How many stages of a deploy that builds are done once each stage has been
 * reached: Checked, Signed, Sent, the build stage, Starting (D1). While the
 * code is sent, the stage is `sent` and Sent is in progress (D2, D3).
 */
const BUILD_DONE: Record<DeployStage, number> = {
  checked: 1,
  signed: 2,
  sent: 2,
  building: 3,
  built: 4,
  reused: 4,
  build_failed: 3,
  starting: 4,
  started: 5,
  failed: 4,
}

/**
 * Whether a deploy builds, and so draws the build stage: it signed builds
 * (`build`), reached a stage of the build, or failed its build. A deploy that
 * does not build draws the four stages it always drew.
 */
export const buildsHere = (deploy: DeployProgress): boolean =>
  deploy.build !== undefined ||
  deploy.outcome === "build_failed" ||
  (deploy.stage !== undefined &&
    (BUILD_STAGES as readonly string[]).includes(deploy.stage))

/**
 * Whether the app of a deploy that ended started: `started`, and protocol
 * 4's `routes_failed` and `unhealthy`, whose app started all the same
 * (specs/015-domains-https, contracts/cli.md, CL3: their stage row ends
 * `✔ Started`).
 */
const appStarted = (deploy: DeployProgress): boolean =>
  deploy.outcome === "started" ||
  deploy.outcome === "routes_failed" ||
  deploy.outcome === "unhealthy"

/**
 * The stage row: done, the one in progress, and those not reached yet. A
 * deploy that started ends with ✔ Started; one that did not start, or was
 * refused, marks the stage it stopped at with ✖ (data-model.md, "Stages of
 * a deploy"). A deploy with a health check has a fifth stage
 * (`healthStagesOf`); one without draws the four stages it always drew. A
 * deploy that builds has the build stage between Sent and Starting
 * (`buildStagesOf`).
 */
export function stagesOf(deploy: DeployProgress): Stage[] {
  if (buildsHere(deploy)) return buildStagesOf(deploy)
  if (deploy.health !== undefined) return healthStagesOf(deploy)
  const done = deploy.stage === undefined ? 0 : DONE[deploy.stage]
  return LABELS.map((label, index): Stage => {
    let state: StageState = "pending"
    if (index < done) state = "done"
    else if (index === done)
      state = deploy.running ? "active" : appStarted(deploy) ? "done" : "failed"
    return {
      // Started once the runner said so, also while the new domains are waited for (board `DomainsDeploy`).
      label:
        index === 3 && (appStarted(deploy) || deploy.stage === "started")
          ? "Started"
          : label,
      state,
    }
  })
}

/**
 * The stage row of a deploy with a health check (specs/015-domains-https,
 * C1; contracts/cli.md, CL3; board `DomainsHealth`): `Healthy` after
 * `Started`. The runner's first `health` event means the app started, so
 * from it on `✔ Started` and `Healthy` is in progress, with C2 under it.
 * `Healthy` is done once the deploy started (or, still running, once the
 * wait for HTTPS began, which only a deploy that started has); `✖ Healthy`
 * when it was not healthy in time, or broke off while it was waited for;
 * not reached (`○`) after `routes_failed`, which says nothing of health, and
 * after a start that failed or a deploy that stopped before.
 */
function healthStagesOf(deploy: DeployProgress): Stage[] {
  const done = healthDone(deploy, DONE, 3)
  return [...LABELS, C1_STAGE].map((label, index): Stage => {
    let state: StageState = "pending"
    if (index < done) state = "done"
    else if (index === done) state = endedAt(deploy)
    return { label: index === 3 && done >= 4 ? "Started" : label, state }
  })
}

/** The stages done of a deploy with a health check, its Starting stage at `starting`: Started once the runner waits for health, Healthy once it was healthy. */
function healthDone(
  deploy: DeployProgress,
  table: Record<DeployStage, number>,
  starting: number
): number {
  let done = deploy.stage === undefined ? 0 : table[deploy.stage]
  if (deploy.stage === "starting" && deploy.waitingFor !== undefined)
    done = starting + 1
  if (deploy.stage === "started") {
    const healthy = deploy.running
      ? deploy.https !== undefined
      : deploy.outcome === "started"
    done = healthy ? starting + 2 : starting + 1
  }
  return done
}

/** The state of the stage a deploy with a health check is at: in progress, not reached after `routes_failed`, else failed. */
const endedAt = (deploy: DeployProgress): StageState =>
  deploy.running
    ? "active"
    : deploy.outcome === "routes_failed"
      ? "pending"
      : "failed"

/** How the build stage of a deploy that builds settled: as the deploy kept it, or as its stage says. */
const settledOf = (deploy: DeployProgress): "built" | "reused" =>
  deploy.build?.settled ?? (deploy.stage === "reused" ? "reused" : "built")

/**
 * The stage row of a deploy that builds (specs/016-build-from-source, D1,
 * D7; board `BuildDeploy`): Checked, Signed, Sent, the build stage, Starting,
 * and Healthy with a health check, six stages. `⠹ Sent` while the code is
 * sent; `⠹ Building` while it builds or zekno waits for another app's build
 * (D19); `✔ Built`, or `✔ Reused` when every build was reused; `✖ Building`
 * when the build failed or the runner refused the deploy once sent (board
 * `BuildRunner`), `✖ Sent` when it stopped before its code was all sent (D14,
 * D20). A build that ended well and a team list that no longer lets the
 * signer start it end at `✔ Built  ✖ Starting` (E13).
 */
function buildStagesOf(deploy: DeployProgress): Stage[] {
  const health = deploy.health !== undefined
  let done = health
    ? healthDone(deploy, BUILD_DONE, 4)
    : deploy.stage === undefined
      ? 0
      : BUILD_DONE[deploy.stage]
  if (!deploy.running && deploy.stage === "sent" && !deploy.build?.unsent)
    done = 3
  if (
    deploy.stage === "build_failed" &&
    deploy.build?.failure?.reason === "team_changed"
  )
    done = 4
  const labels = [
    "Checked",
    "Signed",
    "Sent",
    done > 3 ? BUILD_LABELS[settledOf(deploy)] : "Building",
    done > 4 || appStarted(deploy) || deploy.stage === "started"
      ? "Started"
      : "Starting",
    ...(health ? [C1_STAGE] : []),
  ]
  return labels.map((label, index): Stage => {
    let state: StageState = "pending"
    if (index < done) state = "done"
    else if (index === done)
      state = health
        ? endedAt(deploy)
        : deploy.running
          ? "active"
          : appStarted(deploy)
            ? "done"
            : "failed"
    return { label, state }
  })
}

/**
 * The number is used once the deploy was signed, whatever happened after;
 * but a version-2 deploy that ended in error, refused or without an answer,
 * used none: the next number is the runner's, so it cannot be said
 * (specs/014-deploy-v2, research R19, C8). Kept when the app did not start,
 * and for version 1.
 */
export function numberUsed(deploy: DeployProgress): boolean {
  return (
    !deploy.running &&
    !appStarted(deploy) &&
    !(deploy.format === 2 && deploy.outcome === "error") &&
    deploy.sequence !== undefined &&
    deploy.stage !== undefined &&
    deploy.stage !== "checked"
  )
}

/**
 * The summary panel: the number, app, server, where the definition comes
 * from, the secrets, the domains and what it replaces. The single commands
 * draw it too (ui/ink/deploy-view.tsx), with a faint border, as on the board
 * "zekno deploy: success and failure".
 */
export function Summary({
  deploy,
  width,
  tone = "focus",
  domainsRoom = PANEL_DOMAINS + 1,
}: {
  deploy: DeployProgress
  width: number
  tone?: PanelTone
  /** The most rows the `domains` rows may take: the app's deploy screen gives fewer in a short window. */
  domainsRoom?: number
}) {
  const names = deploy.secretNames ?? []
  const count = deploy.secrets ?? names.length
  const secrets = (
    <Text>
      {count === 0 ? "none" : count}
      {count > 0 && names.length > 0 ? (
        <Text dimColor> ({names.join(", ")})</Text>
      ) : null}
    </Text>
  )
  const rows: [string, ReactNode][] = [
    ["app", deploy.app],
    ["server", deploy.server],
  ]
  // A settings file's services follow its name, dim and two spaces after it (specs/010-app-settings, board `SettingsDeploy`).
  if (deploy.from)
    rows.push([
      "from",
      deploy.fromDetail === undefined ? (
        deploy.from
      ) : (
        <Text>
          {deploy.from}
          <Text dimColor>
            {"  "}
            {deploy.fromDetail}
          </Text>
        </Text>
      ),
    ])
  // specs/016-build-from-source, B28 (choices B-b (a), B-c (A)): a deploy that builds says what it builds and sends after `from`.
  for (const row of deploy.buildRows ?? []) rows.push([row.label, row.value])
  rows.push(["secrets", secrets])
  rows.push(...domainRows(deploy.domains ?? [], domainsRoom))
  if (deploy.replaces !== undefined)
    rows.push(["replaces", `deploy ${deploy.replaces}`])
  // Never pressed shorter than its rows: a short window cuts what comes after it instead.
  return (
    <Box width={width} flexShrink={0}>
      <Panel
        title={
          deploy.sequence === undefined ? "Deploy" : `Deploy ${deploy.sequence}`
        }
        tone={tone}
        flexGrow={1}
      >
        <Fields rows={rows} labelWidth={10} />
      </Panel>
    </Box>
  )
}

/**
 * The panel's `domains` rows (specs/015-domains-https, B2, B3; boards
 * `DomainsDeploy`, `DomainsApp`): one domain a row, labelled on the first
 * only; past three, the first three and `and 5 more`, dim, on a row of its
 * own. In `room` rows when there are fewer than that takes: fewer domains
 * before `and N more`, which is then labelled when it stands alone; none
 * with no room. None for a deploy without a domain, whose panel is as before.
 */
function domainRows(
  domains: readonly string[],
  room: number
): [string, ReactNode][] {
  const shown = domainsShownIn(domains.length, room)
  const rows: [string, ReactNode][] = domains
    .slice(0, shown)
    .map((domain, at) => [at === 0 ? B2_LABEL : "", domain])
  if (domains.length > shown && room > 0)
    rows.push([
      shown === 0 ? B2_LABEL : "",
      <Text dimColor>{B3(domains.length - shown)}</Text>,
    ])
  return rows
}

/** How many of `count` domains the panel names in `room` rows, the row of `and N more` counted. */
const domainsShownIn = (count: number, room: number): number =>
  count <= Math.min(PANEL_DOMAINS, room)
    ? count
    : Math.max(0, Math.min(PANEL_DOMAINS, room - 1))

/** The rows the panel's `domains` rows take in `room` rows (`domainRows`). */
export function domainRowsIn(count: number, room: number): number {
  const shown = domainsShownIn(count, room)
  return shown + (count > shown && room > 0 ? 1 : 0)
}
