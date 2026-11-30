import { remoteThroughUi, type Deps } from "../cli/context"
import { railpackSay } from "../asking/railpack-say"
import {
  prepareDeploy,
  prepareRollback,
  sendDeploy,
  type DeployCallbacks,
  type DeployPlan,
  type Where,
} from "../ops/deploy"
import type { Interrupts } from "../ops/deploy-drops"
import { httpsAfter } from "../ops/deploy-https"
import type { BuildCallbacks } from "../ops/deploy-send-build"
import { shownFile } from "../project/shown"
import { sanitize } from "../server/sanitize"
import { DP3 } from "../settings/words"
import {
  BuildStop,
  lineText,
  type BuildLine,
  type LineOf,
} from "../shared/build-lines"
import { buildSummaryOf, panelRowsOf } from "../shared/build-summary"
import { plainDeployView, type DeployStart } from "../shared/deploy"

/** Kept where earlier tests and tools look for them. */
export { HELD_LINES, heldLines, leftOut } from "../shared/deploy"
/** Kept here for its callers; it lives in project/shown.ts, where settings/ can use it too. */
export { shownFile } from "../project/shown"

/**
 * `typed`: the `--app` and `--server` the person typed, as opposed to those
 * zekno.json gave, so that what a result suggests running next acts on the
 * same app and server.
 */
type Options = Where & {
  json?: boolean
  typed?: { app?: string; server?: string }
  /** The first question of this run wrote the settings file (CL6), so D9 follows a deploy that started (FR-002c). */
  wroteSettings?: boolean
}

/**
 * How a deploy at a terminal hears Ctrl-C (specs/016-build-from-source,
 * contracts/cli.md CL7, "The answer", and CL11): `onInterrupt` hears each
 * one until the function it gives back is called; `end` ends the run as a
 * Ctrl-C nothing takes ends it, by the signal, which a shell reports as
 * status 130. Tests give their own.
 */
export type Signals = {
  onInterrupt(listener: () => void): () => void
  end(): void
}

const PROCESS_SIGNALS: Signals = {
  onInterrupt(listener) {
    process.on("SIGINT", listener)
    return () => void process.off("SIGINT", listener)
  },
  end: () => void process.kill(process.pid, "SIGINT"),
}

/**
 * Ctrl-C while a deploy that builds is sent (ops/deploy-drops.ts): during
 * the upload or the wait the deploy ends with D14 by itself, exit status 1;
 * once the build began, `said` says D15 and the run then ends by the signal
 * while the build goes on (130, as today's Ctrl-C during a deploy); at any
 * other time the run ends by the signal, as today.
 */
export function interruptsOf(
  signals: Signals,
  said: (line: LineOf<"D15">) => Promise<void>
): Interrupts {
  return {
    listen(taken) {
      let heard = true
      const off = signals.onInterrupt(() => {
        const what = taken()
        if (what.kind === "stopped") return
        quiet()
        const saying =
          what.kind === "going_on" ? said(what.line) : Promise.resolve()
        void saying.catch(() => {}).finally(() => signals.end())
      })
      // Called by the listener before the run ends, and by the deploy once it answered: the first call counts.
      const quiet = () => {
        if (!heard) return
        heard = false
        off()
      }
      return quiet
    },
  }
}

/**
 * D9, after the deploy whose first question wrote the settings file
 * (FR-002c; CL7, "The answer"): each built service with a port and no
 * domain, which nothing outside the server reaches yet.
 */
export function portsUnreached(
  plan: Pick<DeployPlan, "build">,
  server: string
): LineOf<"D9">[] {
  return (plan.build?.settings.services ?? []).flatMap(([service, settings]) =>
    settings.build !== undefined &&
    settings.port !== undefined &&
    (settings.domains ?? []).length === 0
      ? [{ id: "D9" as const, service, port: settings.port, server }]
      : []
  )
}

/** The flags to type again for the same app and server: those typed, and none that zekno.json gives anyway. Both are names held to a pattern. */
export function flagsAgain(typed: Options["typed"]): string {
  return `${typed?.app === undefined ? "" : ` --app ${typed.app}`}${typed?.server === undefined ? "" : ` --server ${typed.server}`}`
}

/**
 * Signs and sends, shown by the deploy view: at a terminal the summary panel,
 * the stage row and the result (board "zekno deploy: success and failure");
 * in plain output the result line, and Docker's lines when the app did not
 * start. With `--json`, only the JSON object on standard output, and those
 * lines on standard error when the app did not start. `zekno deploy` at a
 * terminal sends through it too (asking/first-deploy.ts).
 *
 * With a domain or a health check (specs/015-domains-https,
 * contracts/cli.md, CL3): B1 before anything is signed and the runner's
 * `health` events reach the view; `routes_failed` and `unhealthy` end with
 * their sentence, exit status 1; a start with domains new to the app waits
 * for HTTPS before the view ends (B4 to B6), exit status 0 whatever it
 * found. With `--json` nothing is waited for: standard output holds the one
 * object.
 *
 * A deploy that builds (specs/016-build-from-source, CL7 steps 12 and 13):
 * at a terminal Ctrl-C is heard through `signals` (`interruptsOf`); D9
 * follows a start when the first question of this run wrote the settings
 * file, on standard error with no terminal (D10).
 */
export async function send(
  deps: Deps,
  plan: DeployPlan,
  options: Options,
  start: DeployStart,
  signals: Signals = PROCESS_SIGNALS
): Promise<number> {
  const view = options.json
    ? plainDeployView(deps.ui, false)
    : deps.ui.deploy(start)
  const began = Date.now()
  const terminal = deps.ui.asks && options.json !== true
  // D15 is said under the stage row, which is then kept as it stands, before the run ends.
  const said = async (line: LineOf<"D15">) => {
    await view.end({ outcome: "error", line })
  }
  // specs/016-build-from-source, part D: the lines said while it runs are the view's (D2 to D6, D17, D19), any other a warning.
  const say = (line: BuildLine) => {
    if (view.build !== undefined) view.build(line)
    else deps.ui.warn(lineText(line))
  }
  let result
  try {
    result = await sendDeploy(remoteThroughUi(deps), plan, {
      stage: (stage, info) => view.stage(stage, info),
      progress: (line) => view.progress(line),
      warning: (text) => deps.ui.warn(text),
      // Only a deploy with a domain or a health check calls these (CL7): a view without them is every other deploy's.
      pointed: (domain, address) => view.pointed?.(domain, address),
      health: (service) => view.health?.(service),
      line: say,
      // specs/016-build-from-source, CL7 step 13: at a terminal the builder's lines are kept for `zekno logs --build`
      // (CL9); with no terminal, and with `--json`, each goes to standard error as it comes (D17) and nothing is saved.
      // Ctrl-C is the deploy's at a terminal only (CL7, "The answer"); with no terminal it ends the run as today. At a
      // terminal the live line says what is sent and what zekno waits for (D2, D3, D19).
      ...(terminal
        ? {
            savedOutput: { home: deps.home },
            interrupts: interruptsOf(signals, said),
            live: say,
          }
        : {}),
    } satisfies DeployCallbacks & BuildCallbacks)
  } catch (error) {
    // The stage it stopped at stays on the screen, and the reason is said below it (D14 and D20 at `✖ Sent`).
    await view.end({
      outcome: "error",
      ...(error instanceof BuildStop ? { line: error.line } : {}),
    })
    throw error
  }
  if (options.json) deps.ui.json({ ...result.report, server: result.server })
  const ms = Date.now() - began
  const https = options.json
    ? undefined
    : await httpsAfter(deps, result, (shown) => view.https?.(shown))
  const failure =
    result.outcome === "build_failed" ? result.build?.failure : undefined
  await view.end({
    outcome: result.outcome,
    sequence: result.sequence,
    app: result.app,
    server: result.server,
    secrets: result.secrets,
    ms,
    ...(result.problem === undefined ? {} : { problem: result.problem }),
    ...(https === undefined ? {} : { https }),
    // B20: the runner stopped waiting for the start at its limit (protocol 5).
    ...(result.report.startLimit === undefined
      ? {}
      : { startLimit: result.report.startLimit }),
    // A failed build's lead, panel and line of what to do (E1 to E13, E20); D9 under the result (D10 with no terminal).
    ...(failure === undefined ? {} : { failure }),
    ...(result.outcome === "started" && options.wroteSettings === true
      ? { unreached: portsUnreached(plan, result.server) }
      : {}),
  })
  return result.outcome === "started" ? 0 : 1
}

/**
 * The summary's `from` row of a deploy from a settings file (specs/010-app-settings,
 * contracts/deploy.md, DP3): the file as the deploy names it, and its
 * services, `2 services: web, worker`. Nothing for a Compose file. Service
 * names passed their rule when the file was read; they are cleaned all the
 * same.
 */
export function fromRow(
  cwd: string,
  plan: { from: string; services?: readonly string[] }
): Pick<DeployStart, "from"> {
  if (plan.services === undefined) return {}
  return {
    from: {
      file: shownFile(cwd, plan.from),
      detail: sanitize(DP3.detail(plan.services)),
    },
  }
}

/**
 * A deploy that builds (specs/016-build-from-source, contracts/cli.md CL5):
 * its summary said before anything is signed, at a terminal as the block
 * above the panel and with no terminal or with `--json` as sentences on
 * standard error (B29); and the panel's `builds` and `sends` rows (B28, D12).
 * Nothing for a deploy that does not build.
 */
export function buildSummary(
  ui: Deps["ui"],
  plan: Pick<DeployPlan, "build">
): Pick<DeployStart, "buildRows"> {
  if (plan.build === undefined) return {}
  ui.buildSummary(buildSummaryOf(plan.build.facts))
  return { buildRows: panelRowsOf(plan.build.facts) }
}

/**
 * `fresh`: `--fresh`, a fresh build of every built service
 * (specs/016-build-from-source, contracts/cli.md CL7 and CL12), handed to
 * the deploy's plan for the operation to sign (tasks T126, T129).
 */
export async function deploy(
  deps: Deps,
  options: Options & { file?: string; skipDnsCheck?: boolean; fresh?: boolean }
): Promise<number> {
  const plan = {
    // Step 2: Railpack's fetch and run are said as they happen (I5 to I7, I34).
    ...(await prepareDeploy(deps, {
      ...options,
      railpack: railpackSay(deps.ui),
    })),
    skipDnsCheck: options.skipDnsCheck === true,
    fresh: options.fresh === true,
  }
  const rows = buildSummary(deps.ui, plan)
  const start: DeployStart = {
    app: plan.app,
    server: plan.server.name,
    file: shownFile(deps.cwd, plan.from),
    flags: flagsAgain(options.typed),
    ...fromRow(deps.cwd, plan),
    ...rows,
  }
  return send(deps, plan, options, start)
}

/** Deploys an earlier service definition again, under the next number, with the current secrets. */
export async function rollback(
  deps: Deps,
  options: Options & { to?: string }
): Promise<number> {
  const plan = await prepareRollback(deps, options, {
    warning: (text) => deps.ui.warn(text),
  })
  if (!options.json)
    deps.ui.info(`Rolling back ${plan.app} to what deploy ${plan.from} ran.`)
  return send(deps, plan, options, {
    app: plan.app,
    server: plan.server.name,
    flags: flagsAgain(options.typed),
  })
}
