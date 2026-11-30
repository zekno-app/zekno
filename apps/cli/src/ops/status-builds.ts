/**
 * What `zekno status` reads of a server's builds (specs/016-build-from-source,
 * contracts/cli.md CL9; FR-066, FR-080; tasks T136). Only from a runner that
 * speaks protocol 6 or more, on the session that already read `status`:
 * `builds` with no input names the apps that have builds, then `builds` is
 * asked for those apps in batches of 8, so each answer stays within its
 * frame (core.md CO12). A runner below protocol 6 is asked nothing more, and
 * a server with no built app prints exactly today's lines.
 *
 * Under each built app's line (G27, today's), the server's word, never
 * signed: for each build of the deploy that runs, G28 for each service this
 * machine's history says it serves, then G29, its record; then G30 when the
 * app's latest build failed, with its reason, `runner_restarted` among them;
 * then G48 while a deploy of the app still builds (approved on 2026-12-01).
 * After a dropped connection (D16) the runner's own record says how the
 * build ends, so G30, G28 and G29, or G48 say that: a dropped connection
 * never ends a build. A deploy that ended `build_failed` keeps its
 * number on the app's line, as one that did not start does (CL7, "The
 * answer"). With no terminal, one line a build (G32); `--json` carries the
 * runner's answers, merged.
 *
 * Each line is said by its row of design/lines.md, in the words of
 * shared/build-status-words.ts (tasks T147).
 */
import {
  type AppBuildsAnswer,
  type BuildRecord,
  LIMITS,
  RunnerBuildsSchema,
} from "@workspace/core"

import type { Team } from "../cli/context"
import { CliError, RunnerRefused } from "../cli/errors"
import type { Server } from "../profile/profile"
import { sanitize } from "../server/sanitize"
import { type Session, UNEXPECTED } from "../server/session"
import type { LineOf } from "../shared/build-lines"
import { G32Building, G32Built, G32Failed } from "../shared/build-status-words"
import { verifiedDeploys } from "../shared/views"
import { BUILD_PROTOCOL } from "./deploy-format"

/** What the runner keeps of each app that has builds, by app: its `builds` answers, merged. */
export type ServerBuilds = Readonly<Record<string, AppBuildsAnswer>>

/** Whether a runner answers `builds`: it speaks sessions and protocol 6 or more. */
export const answersBuilds = (
  session: Pick<Session, "mode" | "runner">
): boolean =>
  session.mode === "session" &&
  session.runner !== undefined &&
  session.runner.protocol >= BUILD_PROTOCOL

/** The apps of `names` in batches of `LIMITS.buildsAppsPerRequest`, in order. */
function batchesOf(names: readonly string[]): string[][] {
  const batches: string[][] = []
  for (let at = 0; at < names.length; at += LIMITS.buildsAppsPerRequest)
    batches.push(names.slice(at, at + LIMITS.buildsAppsPerRequest))
  return batches
}

/**
 * Asks `builds` with no input, then for the apps it names in batches of 8.
 * Empty when no app has builds. Undefined for a runner that does not answer
 * `builds`, and, as `status`'s own reads of what runs, for a refusal, or an
 * answer that is not one unless `whole` (ops/status.ts `readStates`): what
 * the runner holds was already read and checked, so it still counts. An
 * answer that does not name exactly the apps of its batch is not one.
 */
export async function readBuilds(
  session: Pick<Session, "mode" | "runner" | "request">,
  whole: boolean
): Promise<ServerBuilds | undefined> {
  if (!answersBuilds(session)) return undefined
  try {
    const named = await session.request("builds", RunnerBuildsSchema, {
      input: {},
    })
    if (!("built" in named)) throw new CliError(UNEXPECTED)
    const merged: Record<string, AppBuildsAnswer> = {}
    for (const batch of batchesOf(named.built)) {
      const answer = await session.request("builds", RunnerBuildsSchema, {
        input: { apps: batch },
      })
      const apps = "apps" in answer ? Object.keys(answer.apps).sort() : []
      if (!("apps" in answer) || apps.join("\n") !== batch.join("\n"))
        throw new CliError(UNEXPECTED)
      for (const app of batch) merged[app] = answer.apps[app]!
    }
    return merged
  } catch (error) {
    if (error instanceof RunnerRefused || (error instanceof CliError && !whole))
      return undefined
    throw error
  }
}

/** One build of the deploy that runs: G28 for each service it serves, as this machine's history says, then G29. */
export type BuiltLines = {
  /** The deploy that runs, whose build it is. */
  readonly deploy: number
  readonly services: readonly LineOf<"G28">[]
  readonly record: LineOf<"G29">
}

/** What `zekno status` says under one built app's line. */
export type AppBuildLines = {
  /** Each build of the deploy that runs, by key. */
  readonly builds: readonly BuiltLines[]
  /** G30: how the app's latest build ended, when it failed; null when it did not. */
  readonly ended: LineOf<"G30"> | null
  /** G48: a deploy of the app that still builds, after the one that runs; null when none does. */
  readonly building: LineOf<"G48"> | null
  /**
   * G32, with no terminal: a line for each service of each build of the
   * deploy that runs, then, when the latest build failed, a line for each
   * service that deploy built, then, while a deploy builds, a line for each
   * service that deploy builds, as this machine's history signed them. A
   * build or a deploy this machine's history names no service of has one
   * line with an empty service field. Every field is cleaned.
   */
  readonly plain: readonly string[]
}

/**
 * The services of each build key, and of each deploy's builds, from this
 * machine's history of the app: for a key, the newest deploy that signed
 * it. A key or a deploy this machine never signed, such as one deployed
 * from another machine, serves no service it knows of.
 */
function servicesOf(
  team: Pick<Team, "store" | "trust">,
  server: Server,
  app: string
): {
  byKey: Map<string, readonly string[]>
  byDeploy: Map<number, readonly string[]>
} {
  const byKey = new Map<string, readonly string[]>()
  const byDeploy = new Map<number, readonly string[]>()
  for (const { deploy } of verifiedDeploys(team, server, app)) {
    const builds = deploy.builds ?? []
    for (const { build, services } of builds) byKey.set(build.key, services)
    byDeploy.set(deploy.sequence, [
      ...new Set(builds.flatMap(({ services }) => services)),
    ])
  }
  return { byKey, byDeploy }
}

/** The services of a G32 line: those named, or one empty field when none is (a form with no row). */
const eachService = (services: readonly string[]): readonly string[] =>
  services.length === 0 ? [""] : services

/**
 * The lines under one built app (G28 to G30, G48), from the runner's answer
 * and this machine's history. Only Dockerfile records are said in step 1
 * (G31, Railpack's, is step 2's). G30 only when the latest build failed
 * after the deploy that runs: an older failure is not the latest. G48 only
 * for a deploy after the one that runs, or with none running.
 */
export function appBuildLines(input: {
  team: Pick<Team, "store" | "trust">
  server: Server
  app: string
  answer: AppBuildsAnswer
}): AppBuildLines {
  const { server, app, answer } = input
  const served = servicesOf(input.team, server, app)
  const dockerfile = answer.records.filter(
    (record): record is BuildRecord & { builder: "dockerfile" } =>
      record.builder === "dockerfile"
  )
  const deploy = answer.running ?? 0
  const builds = dockerfile.map((record): BuiltLines => ({
    deploy,
    services: (served.byKey.get(record.key) ?? []).map((service) => ({
      id: "G28",
      service,
      built: record.built,
      builder: record.builder,
    })),
    record: { id: "G29", server: server.name, record },
  }))
  const last = answer.last
  const failed =
    last !== null &&
    last.outcome === "build_failed" &&
    last.reason !== null &&
    (answer.running === null || last.sequence > answer.running)
  const ended: LineOf<"G30"> | null = failed
    ? { id: "G30", deploy: last.sequence, ended: last.reason! }
    : null
  const under = answer.building
  const building: LineOf<"G48"> | null =
    under !== null &&
    (answer.running === null || under.sequence > answer.running)
      ? {
          id: "G48",
          deploy: under.sequence,
          seconds: under.seconds,
          limit: under.limit,
          phase: under.phase,
        }
      : null
  const clean = sanitize(app)
  const plain = [
    ...dockerfile.flatMap((record) =>
      eachService(served.byKey.get(record.key) ?? []).map((service) =>
        G32Built({
          app: clean,
          service: sanitize(service),
          deploy,
          record: cleanRecord(record),
        })
      )
    ),
    ...(ended === null
      ? []
      : eachService(served.byDeploy.get(ended.deploy) ?? []).map((service) =>
          G32Failed({
            app: clean,
            service: sanitize(service),
            deploy: ended.deploy,
            reason: ended.ended,
          })
        )),
    ...(building === null
      ? []
      : eachService(served.byDeploy.get(building.deploy) ?? []).map((service) =>
          G32Building({ app: clean, service: sanitize(service), ...building })
        )),
  ]
  return { builds, ended, building, plain }
}

/**
 * A record's fields that G32 prints, cleaned. Core holds each to a pattern
 * (CO14), so cleaning changes nothing a runner may send; it is done because
 * every text from a server is.
 */
const cleanRecord = (record: BuildRecord): BuildRecord => ({
  ...record,
  config: sanitize(record.config),
  built: sanitize(record.built),
  docker: { ...record.docker, engine: sanitize(record.docker.engine) },
})
