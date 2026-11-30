/**
 * The deploy view of the single commands `zekno deploy` and `zekno rollback`
 * (board "zekno deploy: success and failure", contracts/commands.md): what
 * it is told as a deploy happens, the words it says, and how plain output
 * shows it. The terminal draws it in ink.tsx with deploy-view.tsx. Nothing
 * here loads Ink, so plain output never does.
 *
 * The stages of a deploy and what it is once its number is known are here
 * too: ops/deploy.ts reports them, and both this view and the app's deploy
 * screen show them (`DeployProgress`).
 */
import { dnsPlain, httpsLivePlain, httpsWaitingPlain } from "../domains/words"
import type { Ui } from "../ui/types"
import {
  ERROR_LABEL,
  failedPlain,
  panelRow,
  STEP_LABEL,
} from "./build-failed-words"
import { type BuildLine, type LineOf, lineText } from "./build-lines"
import type {
  BuildFailure,
  BuildStage,
  DeployBuildInfo,
  DeployBuildProgress,
} from "./deploy-build"
import {
  HELD_LINES,
  heldLines,
  keptLines,
  LAST_LINES_MS,
  quietly,
} from "./held-lines"
import type { Notice } from "./notice"
import { stoppedWaitingPlain } from "./start-limit"

/** Kept where callers look for them; they live in held-lines.ts. */
export { HELD_LINES, heldLines, keptLines, LAST_LINES_MS }

/**
 * data-model.md, "Stages of a deploy". A refusal ends a deploy at whatever
 * stage it had reached. A deploy that builds reaches the build stage's
 * states between `sent` and `starting` (specs/016-build-from-source, D1, D7;
 * shared/deploy-build.ts); one that does not build never does.
 */
export type DeployStage =
  "checked" | "signed" | "sent" | BuildStage | "starting" | "started" | "failed"

/**
 * How a deploy the runner answered ended. `routes_failed` and `unhealthy`
 * (specs/015-domains-https, contracts/cli.md, CL3): it was accepted, its app
 * started and it is the app's current one, but its routes are not in force,
 * or it was not healthy in time. `build_failed` (specs/016-build-from-source,
 * CL7, "The answer"): its number is used, and nothing of the app changed.
 */
export type DeployOutcome =
  "started" | "start_failed" | "routes_failed" | "unhealthy" | "build_failed"

/**
 * The health check a deploy signed, as it is shown (specs/015-domains-https,
 * C1, C2): the limit, and each service it waits for, with its path when it
 * has one.
 */
export type DeployHealth = {
  timeout: number
  services: { service: string; path?: string }[]
}

/**
 * A new domain during the wait for HTTPS after a start (CL3; B4 to B6):
 * waited for since a time, live with its certificate's last day, or not
 * ready when the wait was over.
 */
export type HttpsShown =
  | { domain: string; state: "waiting"; since: number }
  | { domain: string; state: "live"; until: Date }
  | { domain: string; state: "not_ready" }

/** What a deploy is, from the moment its number is known. */
export type DeployInfo = {
  app: string
  server: string
  sequence: number
  /** How many secrets the deploy lists, a secret only the server holds included. */
  secrets: number
  /** The names of the secrets it lists, in the order listed (specs/014-deploy-v2, research R20). */
  secretNames: string[]
  /** The message format it is signed in: 2 for a runner that carries out version 2, 1 for an older one (contracts/cli.md, "The format"). */
  format: 1 | 2
  /**
   * The domains it signs, in domain order, for the panel's `domains` row
   * (specs/015-domains-https, B2, B3): a rollback's are the server's (R29).
   * Left out for a deploy with none.
   */
  domains?: string[]
  /** The health check it signs, for the fifth stage (C1, C2). Left out for a deploy with none. */
  health?: DeployHealth
  /**
   * The builds it signs (specs/016-build-from-source, CL7), and on the
   * result of a build that failed, the failure (shared/deploy-build.ts).
   * Left out for a deploy that does not build.
   */
  build?: DeployBuildInfo
}

/** What a deploy view is told before anything is sent. */
export type DeployStart = {
  app: string
  server: string
  /**
   * The Compose file, as the person knows it (`compose.yaml`), said when the
   * app did not start. Undefined for a rollback, which deploys an earlier
   * deploy's definition.
   */
  file?: string
  /**
   * The `--app` and `--server` flags the person typed, as they would type
   * them again, such as ` --app demo --server prod`; empty when both came
   * from zekno.json. The commands a result suggests carry them, so they act
   * on the same app and server.
   */
  flags: string
  /**
   * A deploy from a settings file (specs/010-app-settings, contracts/deploy.md,
   * DP3): the summary's `from` row, the file as the deploy names it and its
   * services, `2 services: web, worker`, drawn dim. Undefined for a Compose
   * file and a rollback, whose summary has no `from` row.
   */
  from?: { file: string; detail: string }
  /**
   * A deploy that builds (specs/016-build-from-source, B28, D12; choices B-b
   * (a) and B-c (A)): the panel's `builds` and `sends` rows, drawn after
   * `from`. Undefined for a deploy that does not build, whose panel is as
   * before.
   */
  buildRows?: readonly { label: string; value: string }[]
}

/**
 * How a deploy ended. `error`: refused, or failed before the runner
 * answered; the error itself is said by whoever catches it. `problem`: for
 * `routes_failed` and `unhealthy`, its sentence (B16 to B19, C3, C4;
 * domains/outcome.ts). `https`: after a start with domains new to the app,
 * each one's end of the wait (B5, B6), in domain order; left out when there
 * was no wait. `startLimit`: for `start_failed`, the limit in whole seconds
 * at which the runner stopped waiting for the start, as its report gave it
 * (B20; shared/start-limit.ts); left out for a start that failed otherwise.
 *
 * A deploy that builds (specs/016-build-from-source): `failure`, for
 * `build_failed`, its lead, step, error and last lines (E1 to E13, E20);
 * `unreached`, after a start, D9 for each built service nothing outside the
 * server reaches yet; and for `error`, `line`, the line of feature 016 that
 * ended it: D14 or D20 end the stage row at `✖ Sent`, and D15, said at a
 * terminal while the build goes on, keeps the deploy drawn as it stood.
 */
export type DeployEnding =
  | {
      outcome: DeployOutcome
      sequence: number
      app: string
      server: string
      secrets: number
      ms: number
      problem?: string
      https?: HttpsShown[]
      startLimit?: number
      failure?: BuildFailure
      unreached?: readonly LineOf<"D9">[]
    }
  | { outcome: "error"; line?: BuildLine }

/**
 * A deploy as it happens, shown by a `Ui`. The three optional methods are
 * feature 015's (specs/015-domains-https, contracts/cli.md, CL3), and are
 * never called for a deploy without a domain or a health check (CL7), so a
 * view without them is the view of every deploy before it.
 */
export type DeployView = {
  /** A stage was reached. From `checked` on, the number and the count of secrets are known. */
  stage(stage: DeployStage, deploy: DeployInfo): void
  /** One of Docker's lines, already cleaned. Never waited for: the deploy is not held back by how it is shown. */
  progress(line: string): void
  /** The deploy ended. Resolves once the view has said so. Called once. */
  end(ending: DeployEnding): Promise<void>
  /** B1, before anything is signed: a new domain points to the server, at `address`. */
  pointed?(domain: string, address: string): void
  /** The runner began to wait for `service` to be healthy (C2). */
  health?(service: string): void
  /** The wait for HTTPS after the start: a domain is waited for (B4), or its wait is over (B5, B6). */
  https?(shown: HttpsShown): void
  /**
   * A line of specs/016-build-from-source said while the deploy runs: at a
   * terminal the live line under the stage row (D2 to D6, D19); with no
   * terminal D17 as a line from the server and D6 and D19 on standard
   * error; any other line, such as B30, as a warning. Never called for a
   * deploy that does not build.
   */
  build?(line: BuildLine): void
}

/**
 * A deploy as it is drawn: by the app, which keeps the one it started until
 * it closes (app/state/), and by `zekno deploy` and `zekno rollback` at a
 * terminal (ui/ink/deploy-view.tsx), with the same panel and stage row
 * (ui/parts/deploy-summary.tsx).
 */
export type DeployProgress = {
  server: string
  app: string
  /** Known from the "checked" stage on. */
  sequence?: number
  secrets?: number
  /** The message format, known from the "checked" stage on. On version 2 a deploy that ended in error used no number (research R19). */
  format?: 1 | 2
  stage?: DeployStage
  /** Docker's output, cleaned, the last `DEPLOY_LINES` in the app (app/state/types.ts). */
  lines: string[]
  running: boolean
  /** How it ended. `error` is a refusal or a failure before the runner answered. */
  outcome?: DeployOutcome | "error"
  /** The domains it signs, from the "checked" stage on (B2, B3). Left out for a deploy with none. */
  domains?: readonly string[]
  /** The health check it signs, from the "checked" stage on (C1). Left out for a deploy with none. */
  health?: DeployHealth
  /** The service the runner waits for, its path when it has one, and since when (C2): from each `health` event. */
  waitingFor?: { service: string; path?: string; since: number }
  /** The wait for HTTPS after the start, each new domain as far as it got (B4 to B6). Left out when there is none. */
  https?: HttpsShown[]
  /** B1 in the app: each domain new to the app that points to the server, and the address, before anything was signed. */
  pointed?: { domain: string; address: string }[]
  /** When it began, in milliseconds, for the time shown beside it. */
  since: number
  /** When it ended, in milliseconds. */
  endedAt?: number
  /** Where the service definition comes from: a file, or an earlier deploy. */
  from?: string
  /** Drawn dim after `from`, two spaces apart: a settings file's services (DP3). The app leaves it out. */
  fromDetail?: string
  /** A deploy that builds: the panel's `builds` and `sends` rows after `from` (B28, D12). */
  buildRows?: readonly { label: string; value: string }[]
  /** The deploy it takes over from, when there was one. */
  replaces?: number
  /** The names of the secrets it carries. */
  secretNames?: string[]
  /** The line that says how it ended. */
  result?: Notice
  /**
   * A deploy that builds (specs/016-build-from-source, CL7 steps 12 and 13):
   * the bytes sent, the service building and its line, the builds reused,
   * the wait for another app's build and a failed build
   * (shared/deploy-build.ts). Left out for a deploy that does not build.
   */
  build?: DeployBuildProgress
}

const plural = (count: number, one: string) =>
  `${count} ${one}${count === 1 ? "" : "s"}`

/** Said when Docker's lines could not all be written in time. */
export const leftOut = (count: number) =>
  `Left out ${plural(count, "line")} of Docker's output that came faster than they could be shown.`

/** Said when Docker wrote more lines than are kept: the first ones are not shown. */
export const earlierLeftOut = (count: number) =>
  `Left out Docker's first ${plural(count, "line")}. The last ${HELD_LINES} are kept.`

/** How many secrets a deploy carries, as every sentence about it says it (contracts/commands.md): `2 secrets`, `1 secret`, `no secrets`. */
export const secretsWords = (count: number): string =>
  count === 0 ? "no secrets" : plural(count, "secret")

/** The plain line of a deploy that started. Stable: scripts read it (contracts/commands.md). */
export const startedSentence = (ending: {
  sequence: number
  app: string
  server: string
  secrets: number
}): string =>
  `Deploy ${ending.sequence} of ${ending.app} is running on ${ending.server} with ${secretsWords(ending.secrets)}.`

/**
 * The plain line of a deploy the runner accepted but whose app did not start;
 * B20 when the runner stopped waiting for the start at its limit
 * (`startLimit`).
 */
export const failedSentence = (ending: {
  sequence: number
  app: string
  server: string
  startLimit?: number
}): string =>
  ending.startLimit === undefined
    ? `Deploy ${ending.sequence} of ${ending.app} was accepted by ${ending.server}, but the app did not start. Check Docker on the server.`
    : stoppedWaitingPlain(
        ending.server,
        ending.sequence,
        ending.app,
        ending.startLimit
      )

/** What to run after a deploy that started, under the result line (board "zekno deploy: success and failure"). */
export const startedNext = (flags: string): string =>
  `zekno logs${flags} to watch it, zekno rollback${flags} to undo`

/**
 * What to do after a deploy whose app did not start. A rollback deployed an
 * earlier definition, so there is no file of the person's to fix.
 */
export const failedNext = (
  start: Pick<DeployStart, "file" | "flags">
): string =>
  start.file === undefined
    ? `Deploy a fixed Compose file with zekno deploy${start.flags}, or go back further with zekno rollback${start.flags} --to <number>.`
    : `Fix ${start.file} and run zekno deploy again, or go back with zekno rollback${start.flags}.`

/**
 * The deploy view of plain output: nothing while the deploy runs. Docker's
 * lines are kept, the last `HELD_LINES`, and written only when the app did
 * not start: on standard error, marked as the server's (`Ui.remote`), after
 * the failure sentence. With `say` false the result is not said at all, for
 * `--json`, where the command prints the one JSON object itself.
 *
 * A deploy with a domain or a health check (specs/015-domains-https,
 * contracts/cli.md, CL3, "With no terminal"): B1 on standard output as
 * `dns<TAB>shop.example.com<TAB>203.0.113.7`, before anything is signed;
 * after the result line, B5 as `https<TAB>…<TAB>live<TAB>2027-02-17` and B6
 * as `https<TAB>…<TAB>waiting`; `routes_failed` and `unhealthy` say their
 * sentence on standard error, in place of the result line.
 *
 * A deploy that builds (specs/016-build-from-source, D10, D17, E18): the
 * builder's lines on standard error as they come, after the server's mark,
 * held as Docker's are when standard error is slower than they come; D6 and
 * D19 on standard error; the live lines (D2 to D5) are a terminal's. A failed
 * build says its lead on standard error, with the row's own line of what to
 * do (E7 to E13, E20), then the failing step and its error as the server's
 * lines, and nothing on standard output. D9 follows the result line on
 * standard error.
 */
export function plainDeployView(
  ui: Pick<Ui, "success" | "error" | "warn" | "remote" | "info">,
  say: boolean
): DeployView {
  const kept = keptLines()
  // The builder's lines, written as they come (D17), as fast as standard error takes them.
  const builder = heldLines(
    (line) => ui.remote(line),
    (count) => ui.warn(leftOut(count))
  )
  let ended = false
  return {
    stage: () => {},
    progress: (line) => kept.push(line),
    pointed: (domain, address) => {
      if (say) ui.info(dnsPlain(domain, address))
    },
    build(line) {
      if (ended) return
      if (line.id === "D17") builder.push(line.line)
      else if (!LIVE_ONLY.has(line.id)) ui.warn(lineText(line))
    },
    async end(ending) {
      if (ended) return
      ended = true
      // Every line the builder wrote comes before what ends the deploy, for a second at most.
      await builder.finish(LAST_LINES_MS)
      if (ending.outcome === "error") {
        // D15, said before the run ends while the build goes on (a terminal's only).
        if (ending.line?.id === "D15") ui.warn(lineText(ending.line))
        return
      }
      if (ending.outcome === "started") {
        if (say) {
          ui.success(startedSentence(ending))
          for (const shown of ending.https ?? [])
            if (shown.state === "live")
              ui.info(httpsLivePlain(shown.domain, shown.until))
            else if (shown.state === "not_ready")
              ui.info(httpsWaitingPlain(shown.domain))
        }
        // D10: D9 on standard error, after the result line.
        for (const line of ending.unreached ?? []) ui.warn(lineText(line))
        return
      }
      if (
        ending.outcome === "routes_failed" ||
        ending.outcome === "unhealthy"
      ) {
        if (say && ending.problem !== undefined) ui.error(ending.problem)
        return
      }
      if (ending.outcome === "build_failed") {
        if (ending.failure !== undefined)
          await failedBuildPlain(ui, ending.failure, say)
        return
      }
      if (ending.outcome !== "start_failed") return
      if (say) ui.error(failedSentence(ending))
      if (kept.dropped > 0) ui.warn(earlierLeftOut(kept.dropped))
      // Written as fast as standard error takes them, and for a second at most: a reader that stopped does not hold the command.
      const lines = heldLines(
        (line) => ui.remote(line),
        (count) => ui.warn(leftOut(count))
      )
      for (const line of kept.lines) lines.push(line)
      await lines.finish(LAST_LINES_MS)
    },
  }
}

/** The lines of a deploy that builds that only a terminal draws, as its live line (D2 to D5). */
const LIVE_ONLY: ReadonlySet<string> = new Set(["D2", "D3", "D4", "D5"])

/**
 * E18: a failed build with no terminal. Its lead on standard error, with the
 * row's own line of what to do (not with `--json`); then the failing step
 * and its error as lines from the server, as Docker's lines are written with
 * `--json` too. The builder's lines were written as they came (D17).
 */
async function failedBuildPlain(
  ui: Pick<Ui, "error" | "remote">,
  failure: BuildFailure,
  say: boolean
): Promise<void> {
  if (say) ui.error(failedPlain(failure.lead))
  for (const [label, value] of [
    [STEP_LABEL, failure.step],
    [ERROR_LABEL, failure.error],
  ] as const)
    if (value !== null) await quietly(() => ui.remote(panelRow(label, value)))
}
