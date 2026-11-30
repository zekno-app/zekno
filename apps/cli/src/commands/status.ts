import { appsOf, latestFirst, type RunState } from "../shared/views"
import { remoteThroughUi, type Deps } from "../cli/context"
import { runnerRelation, runnerWarning } from "../ops/server"
import { locateServer, readStatus, stateOf } from "../ops/status"
import { appBuildLines, type AppBuildLines } from "../ops/status-builds"
import { sanitize } from "../server/sanitize"
import { lineText, type BuildLine, type LineOf } from "../shared/build-lines"
import { G30Parts, G48Parts } from "../shared/build-status-words"
import { RUNNER_RELEASE } from "../version/runner-release"
import { domainPlain, E2 } from "../domains/words"
import {
  cellText,
  plainCell,
  quiet,
  strong,
  type Cell,
  type MarkedCell,
  type StyledCell,
} from "../ui/types"

const TONES: Record<RunState, MarkedCell["tone"]> = {
  running: "success",
  stopped: "danger",
  "partly running": "warning",
  unknown: "quiet",
}

/**
 * Whether an app is running, as `status` shows it (board "Status, lists,
 * errors and piped output"): `● running` at a terminal, in its colour, and
 * the word alone in plain output.
 */
export const stateCell = (state: RunState): MarkedCell => ({
  text: state,
  mark: "●",
  tone: TONES[state],
})

/** A line of feature 016 as `zekno status` shows it: its row's words, or its id where its row has none yet, cleaned. */
const shown = (line: BuildLine): string => sanitize(lineText(line))

/** The columns the lines under a built app are set in by (board `BuildStatus`). */
const SET_IN = 2

/**
 * G30 at a terminal: the deploy in the text colour, then how its build ended
 * after a red `✖`, never colour alone (board `BuildStatus`).
 */
function endedCells(ended: LineOf<"G30">): Cell[] {
  const parts = G30Parts(ended)
  return [
    plainCell(`${parts.deploy} `),
    { text: sanitize(parts.ended), mark: "✖", tone: "danger" },
  ]
}

/**
 * G48 at a terminal: the deploy in the text colour, then its phase after a
 * `●` in the colour of a state not settled yet, as 015's `● waiting` of a
 * domain is drawn, then the time it has built.
 */
function buildingCells(building: LineOf<"G48">): Cell[] {
  const { deploy, phase, time } = G48Parts(building)
  return [
    plainCell(`${deploy} `),
    { text: phase, mark: "●", tone: "warning" },
    ...(time === undefined ? [] : [plainCell(` ${time}`)]),
  ]
}

/**
 * The lines under one built app (specs/016-build-from-source, contracts/cli.md
 * CL9; board `BuildStatus`; tasks T147): at a terminal, each build of the
 * deploy that runs, G28 for each service it serves and then G29 dim, the
 * server's word, then G30 when the latest build failed, then G48 while a
 * deploy of the app still builds (2026-12-01), each set in by two,
 * G29 going on under its first word when it is wider than the window; with
 * no terminal, the G32 lines.
 */
function buildLines(deps: Deps, lines: AppBuildLines): void {
  for (const build of lines.builds) {
    for (const service of build.services)
      deps.ui.line(undefined, [plainCell(shown(service))], SET_IN)
    deps.ui.line(undefined, [quiet(shown(build.record))], SET_IN)
  }
  if (lines.ended !== null)
    deps.ui.line(undefined, endedCells(lines.ended), SET_IN)
  if (lines.building !== null)
    deps.ui.line(undefined, buildingCells(lines.building), SET_IN)
  for (const plain of lines.plain) deps.ui.line(plain)
}

/**
 * The apps of a server that holds domains (specs/015-domains-https,
 * contracts/cli.md, CL6; board `DomainsList`, "Changed · zekno status"):
 * each app's line, then a line a domain the server holds for it, E2 at a
 * terminal, `domain<TAB>app<TAB>domain` with no terminal. Each app's line is
 * a table of its own, so each domain's line comes right after it; at a
 * terminal the columns are padded to the widest of every app, so the lines
 * stay lined up as one table's. Plain output prints each line as one table
 * would. A built app's lines come right after its line too, before its
 * domains (`buildLines`).
 */
function appsWithDomains(
  deps: Deps,
  apps: readonly string[],
  rows: readonly [string, StyledCell, MarkedCell][],
  routes: Readonly<Record<string, readonly { domain: string }[]>>,
  built: Readonly<Record<string, AppBuildLines>> = {}
): void {
  const widest = (column: 0 | 1) =>
    Math.max(...rows.map((row) => cellText(row[column]).length))
  const names = widest(0)
  const deploys = widest(1)
  rows.forEach((row, index) => {
    const app = apps[index]!
    deps.ui.table([
      [
        { text: row[0], style: "plain", terminal: row[0].padEnd(names) },
        { ...row[1], terminal: row[1].text.padEnd(deploys) },
        row[2],
      ],
    ])
    if (Object.hasOwn(built, app)) buildLines(deps, built[app]!)
    for (const { domain } of Object.hasOwn(routes, app) ? routes[app]! : [])
      deps.ui.line(domainPlain(app, domain), [
        plainCell(E2(app.padEnd(names), domain)),
      ])
  })
}

export async function status(
  deps: Deps,
  options: { server?: string; serverFrom?: string; json?: boolean }
): Promise<void> {
  const located = await locateServer(deps, options.server, options.serverFrom)
  const { server } = located
  // With the routes in force from a runner of protocol 4 (specs/015-domains-https, contracts/cli.md, CL6), and what it
  // keeps of each built app from a runner of protocol 6 (specs/016-build-from-source, CL9).
  const {
    status: answer,
    behind,
    mode,
    runner,
    states,
    held,
    builds,
  } = await deps.ui.step(
    `Asking ${server.name}`,
    () =>
      readStatus(remoteThroughUi(deps), located, {
        routes: true,
        builds: true,
      }),
    {
      quiet: server.target.kind === "ssh",
    }
  )
  const routes = held === undefined ? {} : held.routes
  // A runner older or newer than this zekno's is said once, on standard error, and changes nothing else.
  const carried = (deps.release ?? RUNNER_RELEASE).version
  const warning =
    server.target.kind === "ssh"
      ? runnerWarning(
          server.name,
          runner?.version,
          runnerRelation(mode, runner, carried),
          carried
        )
      : undefined
  if (warning) deps.ui.warn(warning)
  // In Home's order: the latest deploy from this machine's verified history first; an app it has none of last, by name.
  const at = new Map(
    appsOf(located.team, server, deps.home).map((row) => [row.name, row.at])
  )
  const apps = Object.keys(answer.lastSequence).sort((a, b) =>
    latestFirst({ name: a, at: at.get(a) }, { name: b, at: at.get(b) })
  )
  if (options.json) {
    // For each app the runner holds: its state and its services, as the runner reported them. Names and states only.
    const running = Object.fromEntries(
      apps.map((app) => [
        app,
        {
          state: stateOf(states, app),
          services:
            states && Object.hasOwn(states, app) ? states[app]!.services : [],
        },
      ])
    )
    // The runner's routes, for a server that holds any: the object of a server with none is what it always was (CL7).
    // So are its `builds` answers, merged, for a server with a built app (specs/016-build-from-source, CL9).
    return deps.ui.json({
      server: server.name,
      ...answer,
      apps: running,
      ...(Object.keys(routes).length === 0 ? {} : { routes }),
      ...(builds === undefined ? {} : { builds }),
    })
  }

  const note = behind
    ? " (behind this machine; the next deploy brings it up to date)"
    : ""
  // At a terminal, as on the board: `prod ● reachable team list v2`. It answered, so it is reachable.
  deps.ui.line(
    `${server.name}: team list version ${answer.team.version}${note}`,
    [
      strong(server.name),
      { text: "reachable", mark: "●", tone: "success" },
      quiet(`team list v${answer.team.version}${note}`),
    ]
  )
  const rows = apps.map((app): [string, StyledCell, MarkedCell] => [
    app,
    plainCell(`deploy ${answer.lastSequence[app]}`),
    stateCell(stateOf(states, app)),
  ])
  // The lines under each built app the runner named (specs/016-build-from-source, CL9): none for a server with none.
  const built = Object.fromEntries(
    apps
      .filter((app) => builds !== undefined && Object.hasOwn(builds, app))
      .map((app) => [
        app,
        appBuildLines({
          team: located.team,
          server,
          app,
          answer: builds![app]!,
        }),
      ])
  )
  if (apps.length === 0) deps.ui.info("No deploys yet.")
  else if (Object.keys(routes).length === 0 && Object.keys(built).length === 0)
    deps.ui.table(rows)
  else appsWithDomains(deps, apps, rows, routes, built)
  const secrets = Object.entries(answer.secrets)
  if (secrets.length > 0) {
    deps.ui.table(
      secrets.map(([key, known]) => [
        key,
        `version ${known.version}${known.removed ? " (removed)" : ""}`,
      ])
    )
  }
}
