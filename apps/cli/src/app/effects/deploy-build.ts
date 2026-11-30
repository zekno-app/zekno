/**
 * The full-screen app's part of a deploy that builds
 * (specs/016-build-from-source, design/lines.md part J; choice J-a (a);
 * contracts/cli.md CL5 and CL7; tasks T137), split from deploys.ts, which
 * plans a deploy from the app and asks before it, and deploy-events.ts,
 * which turns it into events:
 *
 * - The plan path reads the chosen file as the single command does
 *   (`readDeploySource`), so `prepareDeploy` prepares the build there too:
 *   the same stops, packs and facts.
 * - `d` in a folder with a Dockerfile and no settings file says J10: its
 *   first deploy is the single command's, which asks the first-time
 *   questions and writes the files (choice J-a (a)); in a folder with no
 *   Dockerfile, no settings file and no Compose file, J10's step-2 form.
 * - A deploy that needs B24 or B26 asks it in the panel of "Remember this
 *   folder?" (J12), one at a time in the single command's order; a yes adds
 *   its entry to `agreed.json` as at a terminal, and the deploy is prepared
 *   again, so a file agreed to is packed.
 * - Its summary is drawn above the deploy panel (J4), its panel's `builds`
 *   and `sends` rows after `from` (J1), and the same blocks and warnings are
 *   the body of the question (J12).
 * - Step 2: Railpack's fetch and run on this machine, before signing, are
 *   said as notices, each line as plain output words it (I5, I6, I7's
 *   spinner, I7, I17 as a warning, I34), the latest in place of the one
 *   before, as the app says a line (lines.md, "Where a line shows"); a stop
 *   of Railpack's is drawn in the panel as part C's stops are (T245).
 * - While it runs, the lines of tasks T130 to T132 become the screen's
 *   state: the code sent (D2, D3), the wait for another app's build (D19),
 *   the builder's line (D4, D5, D17), a build reused (D6), and B30, a
 *   warning of the summary once the session said it. Each of the builder's
 *   lines goes to the saved output (profile/build-output.ts). A failed build
 *   ends with its lead (J6) and the failure for its panel (J7).
 *
 * No sentence is written here: a line is said by its row (FR-092).
 */
import { secretQuestion } from "../../asking/build-yes"
import { firstAskHere, firstBuildHere } from "../../asking/first-build"
import { ImageNameStop } from "../../dockerfile/images"
import { DockerfileStop } from "../../dockerfile/lex"
import type {
  DeployCallbacks,
  DeployPlan,
  DeployResult,
} from "../../ops/deploy"
import {
  agreedPath,
  readDeploySource,
  type SourceRead,
} from "../../ops/deploy-build"
import type { BuildCallbacks } from "../../ops/deploy-send-build"
import { IgnoreStop } from "../../pack/ignore"
import { RailpackStop } from "../../railpack/lines"
import type { PlanSay } from "../../railpack/prepare"
import { I17, I34, I5, I6, I7_RUNNING, I7Found } from "../../railpack/words"
import { agree, type AgreedEntry } from "../../profile/agreed"
import type { DeploySource } from "../../settings/types"
import {
  BuildStop,
  lineText,
  type BuildLine,
  type LineOf,
} from "../../shared/build-lines"
import { buildSummaryOf, panelRowsOf } from "../../shared/build-summary"
import type { BuildFailure } from "../../shared/deploy-build"
import type { AppEvent } from "../state/events"
import type { DeployBlock } from "../state/types"

/**
 * J10, when `d` is pressed in a folder that is not linked and has a
 * Dockerfile at its top and neither `zekno.app.json` nor `compose.yaml`
 * (CL6, "When"; `asking/first-build.ts`): the single command sets it up.
 * Step 2: its form for a folder with no Dockerfile either, which the single
 * command sets up with Railpack's first questions (CL10).
 */
export const buildFolderHere = (cwd: string): LineOf<"J10"> | undefined =>
  firstBuildHere(cwd)
    ? { id: "J10", dockerfile: true }
    : firstAskHere(cwd)
      ? { id: "J10", dockerfile: false }
      : undefined

/** A result line as plain output prints it: its words, then its detail two spaces after them. */
const resultText = ({ text, detail }: { text: string; detail?: string }) =>
  detail === undefined ? text : `${text}  ${detail}`

/** How the app says Railpack's steps before signing (step 2): each as a notice, I17 a warning, the rest information. */
export const railpackNotices = (
  notice: (tone: "info" | "warning", text: string) => void
): PlanSay => ({
  step: async (line, work) => {
    notice("info", I5(line))
    return await work()
  },
  line: (line) =>
    line.id === "I17"
      ? notice("warning", I17(line))
      : notice("info", resultText(I6(line))),
  running: async (work) => {
    notice("info", I7_RUNNING)
    return await work()
  },
  waiting: () => notice("info", I34({ id: "I34", terminal: false })),
  found: (info) => notice("info", resultText(I7Found(info))),
})

/**
 * Reads the file `d` deploys, once, as `zekno deploy` reads it: a settings
 * file with a built service kept whole, so its build is prepared before the
 * session (CL7 steps 1 to 4); any other as before.
 */
export const readForApp = (
  chosen: DeploySource & { kind: "compose" | "settings" },
  cwd: string
): SourceRead => readDeploySource(chosen, cwd)

/**
 * One first-time question of a deploy that builds (CL5, "The questions";
 * FR-015a, FR-015b, FR-037f), by its line, and the entry a yes keeps in
 * `agreed.json`: B24 for a folder sent no one agreed to here, B26 for a
 * secret-looking entry `source.include` names, H4 for a build secret (step
 * 1b), once for each secret, service, app and server.
 */
export type BuildQuestion =
  | {
      line: LineOf<"B24">
      agreed: { kind: "folders"; entry: AgreedEntry<"folders"> }
    }
  | {
      line: LineOf<"B26">
      agreed: { kind: "files"; entry: AgreedEntry<"files"> }
    }
  | {
      line: LineOf<"H4">
      agreed: { kind: "secrets"; entry: AgreedEntry<"secrets"> }
    }

/**
 * The next question a planned deploy needs, in the single command's order
 * (`asking/build-yes.ts`): each folder first, then each file, then each
 * build secret. Undefined for a deploy that builds nothing or needs no yes.
 * Each yes is kept, so the next plan of the same deploy asks the next one.
 */
export function nextBuildQuestion(
  plan: Pick<DeployPlan, "server" | "app" | "build">
): BuildQuestion | undefined {
  const { build } = plan
  if (build === undefined) return undefined
  const server = plan.server.name
  const folder = build.folders[0]
  if (folder !== undefined)
    return {
      line: { id: "B24", server },
      agreed: { kind: "folders", entry: folder },
    }
  const file = build.unagreed[0]
  if (file !== undefined) {
    const path = agreedPath(file.entry)
    return {
      line: {
        id: "B26",
        server,
        file: build.file,
        path,
        kind: file.entry.kind,
      },
      agreed: { kind: "files", entry: { folder: file.folder, path } },
    }
  }
  const secret = build.secrets[0]
  if (secret === undefined) return undefined
  return {
    line: secretQuestion(secret),
    agreed: {
      kind: "secrets",
      entry: {
        server: plan.server.serverId,
        app: plan.app,
        service: secret.service,
        name: secret.secret,
      },
    },
  }
}

/** A yes to `question`, kept in `agreed.json` under the profile folder `home`, as at a terminal. Only a yes writes it. */
export function agreeTo(home: string, question: BuildQuestion): void {
  const { agreed } = question
  if (agreed.kind === "folders") agree(home, "folders", agreed.entry)
  else if (agreed.kind === "files") agree(home, "files", agreed.entry)
  else agree(home, "secrets", agreed.entry)
}

/**
 * The summary of a planned deploy that builds, as the app draws it (J4,
 * J12): the blocks, warnings and notes of shared/build-summary.ts, with the
 * panel's `builds` and `sends` rows (J1, B28, D12). Nothing for a deploy
 * that does not build, whose screen is as before.
 */
export function summaryOf(plan: Pick<DeployPlan, "build">): {
  summary?: DeployBlock
  buildRows?: { label: string; value: string }[]
} {
  if (plan.build === undefined) return {}
  const { blocks, warnings, notes } = buildSummaryOf(plan.build.facts)
  return {
    summary: { blocks, warnings, notes },
    buildRows: panelRowsOf(plan.build.facts),
  }
}

/**
 * The lines said while a deploy that builds runs that the screen's state
 * takes in (J2 to J4): D4, D5, D6 and D17, D19 said once with no live line,
 * and B30, which joins the summary's warnings.
 */
const ON_SCREEN = new Set<BuildLine["id"]>([
  "D4",
  "D5",
  "D6",
  "D17",
  "D19",
  "B30",
])

/**
 * What a deploy from the app adds to its callbacks when it builds: each line
 * the screen's state takes in, and each change of the live line while the
 * code is sent and while zekno waits for another app's build (D2, D3, D19),
 * handed to `running`; any other line to `other`, a warning notice; and the
 * builder's lines appended to the saved output under `home`, as at a
 * terminal (CL7 steps 12 and 13).
 */
export function appBuildCallbacks(
  home: string,
  said: { running(line: BuildLine): unknown; other(line: BuildLine): void }
): Required<Pick<DeployCallbacks, "line">> &
  Required<Pick<BuildCallbacks, "live">> &
  BuildCallbacks {
  return {
    line: (line) => {
      if (ON_SCREEN.has(line.id)) said.running(line)
      else said.other(line)
    },
    live: (line) => void said.running(line),
    savedOutput: { home },
  }
}

/** The builder's text a line carries, for the panel of the builder's output (`o`, J5); undefined for any other line. */
export function builderText(line: BuildLine): string | undefined {
  return line.id === "D4" || line.id === "D5" || line.id === "D17"
    ? line.line
    : undefined
}

/** The faults of the settings file, said in today's form, as today's faults are: a notice, not the panel (lines.md part C; C31, step 1b's). */
const SETTINGS_FAULTS = new Set<BuildLine["id"]>([
  "C22",
  "C23",
  "C24",
  "C25",
  "C26",
  "C27",
  "C28",
  "C29",
  "C31",
])

/**
 * Whether `error` is a stop before signing in the panel: a row's (`BuildStop`)
 * but a fault of the settings file, or one by an id of its own of the ignore
 * file, the lexer or the images, said by its row since the approval of
 * 2026-11-30 (C32 to C38; T156). A fault of the settings file by an id of
 * its own (`OwnBuildStop`) is not one: it stays a notice, as C22 to C29.
 */
const inPanel = (error: unknown): error is Error =>
  error instanceof BuildStop
    ? !SETTINGS_FAULTS.has(error.line.id)
    : error instanceof IgnoreStop ||
      error instanceof DockerfileStop ||
      error instanceof ImageNameStop ||
      // Step 2: a stop of Railpack's fetch, run or plan on this machine (T245: "in the app's checked panel").
      error instanceof RailpackStop

/**
 * A stop before signing a deploy that builds, found while the app prepared
 * it (CL7 steps 1 to 4): the events that draw the deploy panel with
 * `✖ Checked` and the stop's sentence under the stage row, as lines.md part
 * C and 015's stops have it (tasks T152, T154, T156); `from`, the file the
 * panel names. Undefined for any other failure, a fault of the settings file
 * among them, which the app says as a notice as before.
 */
export function stoppedBeforeSigning(
  where: { server: string; app: string; from: string },
  error: unknown,
  at = Date.now()
): AppEvent[] | undefined {
  if (!inPanel(error)) return undefined
  return [
    { type: "deploy-started", ...where, at },
    {
      type: "deploy-ended",
      outcome: "error",
      notice: { tone: "error", text: error.message },
      at,
    },
  ]
}

/** Whether `error` stopped a deploy before its code was all sent: D14 or D20 (CL7 step 12; J2). */
export const unsentBy = (error: unknown): boolean =>
  error instanceof BuildStop &&
  (error.line.id === "D14" || error.line.id === "D20")

/**
 * A deploy that ended `build_failed`, as the app says it: its lead, the
 * result line in the error colour (J6), and the failure, for the panel
 * "Docker said" with its rows (J7). Undefined for any other result.
 */
export function failedBuild(
  result: Pick<DeployResult, "outcome" | "build">
): { text: string; failure: BuildFailure } | undefined {
  const failure = result.build?.failure
  if (result.outcome !== "build_failed" || failure === undefined)
    return undefined
  return { text: lineText(failure.lead), failure }
}
