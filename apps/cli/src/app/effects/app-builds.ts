/**
 * The app screen's deploys of an app that builds (specs/016-build-from-source,
 * design/lines.md J13 and J14; board `BuildAppScreens`; tasks T137, T149):
 * the history as shared/views.ts `appDetails` reads it, with what a deploy
 * that built adds. A deploy whose build failed says so in the list (J13),
 * where `appDetails` shows it as one that did not start (CL7, "The answer");
 * and the services of a deploy that built are named with the Dockerfile each
 * build was made with (J14), or with `Railpack`, as G12 words a Railpack
 * build's source (security review S3-17), in place of the reserved image
 * names its Compose text holds. A deploy that built nothing reads as before.
 *
 * Everything is read from under each deploy's signature, as `appDetails`
 * reads it; only the outcome is the history file's word. Only the profile's
 * files and the team list are needed, never the keychain or the server.
 */
import type { Team } from "../../cli/context"
import type { Server } from "../../profile/profile"
import { sanitize } from "../../server/sanitize"
import { builderShown } from "../../settings/build-words"
import type { HistoryBuild, HistoryDeploy } from "../../shared/history"
import {
  appDetails,
  composeServices,
  verifiedDeploys,
  type SecretRow,
} from "../../shared/views"
import { builtWith } from "../build-words"
import type { AppDeployRow } from "../state/types"

/** A service's name in `composeServices`' form, `web (caddy:2)` or `web`: the part before its image. */
const nameIn = (shown: string): string => shown.split(" (")[0]!

/**
 * J14: each service of a deploy that built, in its Compose text's order: a
 * built service named once with the other services of its build, `web,
 * worker (built with Dockerfile)`, or `(built with Railpack)`; any other as
 * `composeServices` names it. Undefined for a deploy that built nothing.
 */
export function servicesBuilt(
  deploy: Pick<HistoryDeploy, "compose" | "builds">
): string[] | undefined {
  const builds = deploy.builds ?? []
  if (builds.length === 0) return undefined
  const by = new Map<string, HistoryBuild>()
  for (const build of builds)
    for (const service of build.services) by.set(service, build)
  const named = new Set<HistoryBuild>()
  const shown: string[] = []
  for (const each of composeServices(deploy.compose)) {
    const build = by.get(nameIn(each))
    const { builder } = build?.build ?? {}
    if (
      build === undefined ||
      (builder?.name !== "dockerfile" && builder?.name !== "railpack")
    ) {
      shown.push(each)
      continue
    }
    if (named.has(build)) continue
    named.add(build)
    shown.push(
      builtWith(
        build.services.map(sanitize),
        builder.name === "railpack"
          ? builderShown("railpack")
          : sanitize(builder.dockerfile)
      )
    )
  }
  return shown
}

/**
 * An app's deploy history, newest first, and its secrets, as `appDetails`
 * gives them, each deploy that built marked as J13 and J14 draw it.
 */
export function appDetailsWithBuilds(
  team: Team,
  server: Server,
  app: string
): { deploys: AppDeployRow[]; secrets: SecretRow[] } {
  const details = appDetails(team, server, app)
  const entries = new Map(
    verifiedDeploys(team, server, app).map((entry) => [
      entry.deploy.sequence,
      entry,
    ])
  )
  return {
    ...details,
    deploys: details.deploys.map((row): AppDeployRow => {
      const entry = entries.get(row.sequence)
      if (entry === undefined) return row
      const services = servicesBuilt(entry.deploy)
      return {
        ...row,
        ...(services === undefined ? {} : { services }),
        ...(entry.outcome === "build_failed" ? { buildFailed: true } : {}),
      }
    }),
  }
}
