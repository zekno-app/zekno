/**
 * A deploy at a terminal while it runs (`Ui.deploy`): nothing is drawn until
 * the runner has answered; then the block of deploy-view.tsx is drawn below
 * the lines and redrawn as it goes, its live line a few times a second at
 * most; once the deploy ends, its last frame becomes a line of its own.
 *
 * With a domain or a health check (specs/015-domains-https, contracts/cli.md,
 * CL3): B1 is a line of its own before the block, as nothing is drawn yet;
 * the domains and the health check it signs, the service the runner waits
 * for and each new domain's wait for HTTPS are kept in the block's deploy,
 * for the block to draw (deploy-view.tsx).
 *
 * A deploy that builds (specs/016-build-from-source, part D; tasks T144,
 * T153): its builds are known from the `checked` stage on, so the stage row
 * has the build stage; the lines said while it runs (D2 to D6, D19) are kept
 * in the block's deploy for its live line, redrawn as Docker's are; a line
 * the block does not draw, such as B30, is a warning above it. Once it
 * ended: a failed build's lead, panel and line of what to do (E1 to E13,
 * E20), D9 under the result, the stage row at `✖ Sent` for D14 and D20, and
 * for D15 the block as it stood, with D15 under it.
 */
import type { Instance } from "ink"

import { B1 } from "../../domains/words"
import { lineText, type BuildLine } from "../../shared/build-lines"
import {
  keptLines,
  type DeployEnding,
  type DeployInfo,
  type DeployProgress,
  type DeployStart,
  type DeployStage,
  type DeployView,
  type HttpsShown,
} from "../../shared/deploy"
import {
  type DeployBuildProgress,
  withBuildLine,
} from "../../shared/deploy-build"
import type { DeployShown } from "./deploy-view"
import type { Store } from "./store"

/** How often, at most, the live line under a running deploy is redrawn. */
const LIVE_LINE_MS = 100

/** The lines of a deploy that builds the block draws as its live line (D2 to D6, D19); D17, which only comes with no terminal, as D4. */
const DRAWN: ReadonlySet<string> = new Set([
  "D2",
  "D3",
  "D4",
  "D5",
  "D6",
  "D17",
  "D19",
])

/**
 * The summary's `from` row of a deploy from a settings file (DP3), and the
 * `builds` and `sends` rows of a deploy that builds (specs/016-build-from-source,
 * B28); nothing for any other deploy, whose summary is as before.
 */
const fromOf = (
  start: DeployStart
): Pick<DeployProgress, "from" | "fromDetail" | "buildRows"> => ({
  ...(start.from === undefined
    ? {}
    : { from: start.from.file, fromDetail: start.from.detail }),
  ...(start.buildRows === undefined ? {} : { buildRows: start.buildRows }),
})

/** A deploy's build progress once its stage is `stage`: how the build stage settled, once it did (D1, D7). */
function settledAt(
  build: DeployBuildProgress | undefined,
  stage: DeployStage,
  info: DeployInfo
): DeployBuildProgress | undefined {
  if (build === undefined && info.build === undefined) return undefined
  const now = build ?? { reused: [] }
  return stage === "built" || stage === "reused"
    ? { ...now, settled: stage }
    : now
}

/**
 * The stage a deploy ended at: where it was when it ended in error, the
 * build stage for a failed build, Starting for a start that failed, else
 * Started.
 */
function endedStage(
  ending: DeployEnding,
  was: DeployStage | undefined
): DeployStage | undefined {
  switch (ending.outcome) {
    case "error":
      return was
    case "build_failed":
      return "build_failed"
    case "start_failed":
      return "failed"
    default:
      return "started"
  }
}

/** A deploy's build progress as it ended: a failed build's failure, and for D14 and D20 at `sent`, its code not all sent. */
function endedBuild(
  build: DeployBuildProgress | undefined,
  ending: DeployEnding,
  stage: DeployStage | undefined
): DeployBuildProgress | undefined {
  if (build === undefined) return undefined
  if (ending.outcome === "build_failed" && ending.failure !== undefined)
    return { ...build, failure: ending.failure }
  const id = ending.outcome === "error" ? ending.line?.id : undefined
  return stage === "sent" && (id === "D14" || id === "D20")
    ? { ...build, unsent: true }
    : build
}

/**
 * The deploy `start` names, drawn on `store` as it runs. `add` writes its
 * last frame as a line; `app` is the Ink instance that line is waited on.
 */
export function liveDeploy(
  start: DeployStart,
  store: Store,
  add: (item: Record<string, unknown>) => void,
  app: Pick<Instance, "waitUntilRenderFlush">
): DeployView {
  const kept = keptLines()
  // Nothing is drawn until the runner has answered: until then SSH may be asking for a password on this terminal.
  let shown: DeployShown | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let ended = false
  // The services of the deploy's first build, for D4's service; known from the `checked` stage on.
  let services: readonly string[] = []
  const latest = (): string[] =>
    kept.lines.length > 0 ? [kept.lines.at(-1)!] : []
  const show = (deploy: DeployProgress) => {
    // How long it took is known once the wait for HTTPS began, and kept while the block is redrawn.
    shown = {
      start,
      deploy,
      dropped: 0,
      ...(shown?.ms === undefined ? {} : { ms: shown.ms }),
    }
    store.set({ deploy: shown })
  }
  /** Redraws the live line soon, a few times a second at most, however fast the lines come. */
  const later = () => {
    if (shown && !ended && timer === undefined) {
      timer = setTimeout(() => {
        timer = undefined
        if (shown && !ended) show({ ...shown.deploy, lines: latest() })
      }, LIVE_LINE_MS)
    }
  }
  return {
    stage(stage, info) {
      if (ended) return
      const deploy = shown?.deploy ?? {
        server: start.server,
        app: start.app,
        lines: [],
        running: true,
        since: Date.now(),
        ...fromOf(start),
      }
      services = info.build?.builds[0]?.services ?? services
      const build = settledAt(deploy.build, stage, info)
      // The format is kept for how the deploy ended (research R19); the names are not drawn here (R20).
      show({
        ...deploy,
        stage,
        sequence: info.sequence,
        secrets: info.secrets,
        format: info.format,
        ...(info.domains === undefined ? {} : { domains: info.domains }),
        ...(info.health === undefined ? {} : { health: info.health }),
        ...(build === undefined ? {} : { build }),
        lines: latest(),
      })
    },
    // B1, before anything is signed, and so before the block is drawn: a line of its own above it.
    pointed(domain, address) {
      const said = B1(domain, start.server, address)
      add({ kind: "success", text: said.text, detail: said.detail })
    },
    health(service) {
      if (!shown || ended) return
      const path = shown.deploy.health?.services.find(
        (entry) => entry.service === service
      )?.path
      show({
        ...shown.deploy,
        waitingFor: {
          service,
          ...(path === undefined ? {} : { path }),
          since: Date.now(),
        },
      })
    },
    // The block stays live while the new domains are waited for; it is drawn as started from the first.
    https(state) {
      if (!shown || ended) return
      const was = shown.deploy.https ?? []
      const https: HttpsShown[] = was.some(
        (each) => each.domain === state.domain
      )
        ? was.map((each) => (each.domain === state.domain ? state : each))
        : [...was, state]
      shown = {
        ...shown,
        deploy: { ...shown.deploy, https },
        ms: shown.ms ?? Date.now() - shown.deploy.since,
      }
      store.set({ deploy: shown })
    },
    progress(line) {
      kept.push(line)
      later()
    },
    build(line: BuildLine) {
      if (ended) return
      // A line the block does not draw, or one said before it is drawn, is a warning above it.
      if (!shown || !DRAWN.has(line.id)) {
        add({ kind: "warn", text: lineText(line) })
        return
      }
      const said: BuildLine =
        line.id === "D17" ? { id: "D4", line: line.line } : line
      // Kept at once, drawn with the next redraw.
      shown = {
        ...shown,
        deploy: {
          ...shown.deploy,
          build: withBuildLine(shown.deploy.build, said, services),
        },
      }
      later()
    },
    async end(ending) {
      if (ended) return
      ended = true
      clearTimeout(timer)
      const was = shown?.deploy
      store.set({ deploy: undefined })
      // A deploy that ended before the runner answered was never drawn: the error says it all.
      if (!was && ending.outcome === "error") return
      const outcome = ending.outcome === "error" ? undefined : ending
      // D15: said at a terminal while the build goes on; the block stays as it stood, with D15 under it.
      const goingOn =
        ending.outcome === "error" && ending.line?.id === "D15"
          ? lineText(ending.line)
          : undefined
      const stage = endedStage(ending, was?.stage)
      const build = endedBuild(was?.build, ending, stage)
      const deploy: DeployProgress = {
        ...(was ?? {
          server: start.server,
          app: start.app,
          since: Date.now(),
          ...fromOf(start),
        }),
        sequence: outcome?.sequence ?? was?.sequence,
        secrets: outcome?.secrets ?? was?.secrets,
        stage,
        running: goingOn !== undefined,
        lines: goingOn === undefined ? [...kept.lines] : latest(),
        ...(goingOn === undefined ? { outcome: ending.outcome } : {}),
        ...(outcome?.https === undefined ? {} : { https: outcome.https }),
        ...(build === undefined ? {} : { build }),
      }
      // The last frame becomes a line of its own, so whatever comes next is said below it.
      add({
        kind: "deploy",
        shown: {
          start,
          deploy,
          dropped: kept.dropped,
          ms: outcome?.ms,
          ...(outcome?.problem === undefined
            ? {}
            : { problem: outcome.problem }),
          ...(outcome?.startLimit === undefined
            ? {}
            : { startLimit: outcome.startLimit }),
          ...(outcome?.unreached === undefined || outcome.unreached.length === 0
            ? {}
            : { unreached: outcome.unreached.map((line) => lineText(line)) }),
          ...(goingOn === undefined ? {} : { goingOn }),
        },
      })
      await app.waitUntilRenderFlush()
    },
  }
}
