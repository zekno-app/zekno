/**
 * In the session, a deploy that builds, up to its signature
 * (specs/016-build-from-source, contracts/cli.md CL7 steps 8 to 11; FR-021a,
 * FR-034a, SC-019). `sendDeploy` (`ops/deploy.ts`) calls it only when the
 * deploy builds, after `version`, C7 and F1 (step 6) and `status`, the
 * server's identity, the app and its domains as in 015 (step 7):
 *
 * 8. `builder` (core.md CO12): `docker_too_old` stops before signing with F4,
 *    naming the engine, or F4a when only the build plugin is below 0.34.1
 *    (plan item 11 (a), as check L2 settled it on 2026-11-28;
 *    shared/docker-floors.ts). `no_build_plugin` and `low_disk` are left to
 *    the runner (R13, R14), with no number used. Step 1b: a build that reads
 *    a secret stops with F4b when the engine or the build plugin is newer
 *    than the versions `builder` says its runner was checked with
 *    (`covered`, plan item 12 (i)); a runner that does not say them leaves
 *    it to its own refusal (R12b). Step 2: a deploy with a Railpack build,
 *    after F4 and F4a, stops with I39 when `docker.store` is `other` (pick
 *    7); `null`, or left out, is left to the runner (`no_containerd_store`,
 *    R12c). A deploy whose builds all have a Dockerfile never reads it.
 * 9. `builds` with `apps: [app]`. Each build signs, for its base key, the
 *    newer fresh generation of the one `builds` reports and the newest this
 *    machine's history holds for that server, app and base key, or null when
 *    neither has one: the runner's answer is not signed, and a generation is
 *    never taken from its word alone when this machine knows a newer one, so
 *    zekno never signs the key of an image built before a fresh one (SC-019).
 *    When the history's is signed, B30 says so. `--fresh` signs the deploy's
 *    own number instead (D12, D13). A build that reads a secret has a base
 *    key made with the secrets' listed fingerprints, which only step 10's
 *    listing gives: its generation is found then, and B30 said then.
 * 10. Once the listing is made (`deploy-send.ts`), each build secret must
 *    be listed: H13 for one whose newest item is a removal, else H12 (step
 *    1b; FR-037a). Then each build's key with
 *    core's `buildKey` and the listed fingerprints, its entry with the data
 *    model's value where the settings leave one out (`dockerfile`
 *    `Dockerfile`, `target` null for the last stage, `network` `default`,
 *    `timeout` 1,800, set before the session in `deploy-build.ts`), and the
 *    Compose text with each built service's image.
 * 11. The pieces were sealed into this run's folder by pass 2; the entry is
 *    signed with the builds and recorded `sent` as every deploy is
 *    (`deploy-send.ts`).
 */
import {
  baseKey,
  type Build,
  buildKey,
  builtImageName,
  type Envelope,
  type ListedSecret,
  type RunnerBuilder,
  RunnerBuilderSchema,
  RunnerBuildsSchema,
  verifySecretRemoval,
  verifySecretStatement,
} from "@workspace/core"

import type { Team } from "../cli/context"
import { CliError } from "../cli/errors"
import type { Server } from "../profile/profile"
import { type Session, UNEXPECTED } from "../server/session"
import { composeText } from "../settings/compose"
import { BuildStop, type BuildLine, type LineOf } from "../shared/build-lines"
import { newerThanCovered, tooOld } from "../shared/docker-floors"
import { newestFresh } from "../shared/history-builds"
import type { BuildPlan, PreparedBuild } from "./deploy-build"

/** What the session found for a deploy that builds, and how it is signed. */
export type SessionBuilds = {
  /** B30, for each build whose fresh generation is the one this machine's history holds (CL7 step 9). */
  readonly older: readonly LineOf<"B30">[]
  /** The fresh generation each build signs, in the plan's order, before `--fresh`; null for none, and for a build with secrets until it is signed. */
  readonly generations: readonly (number | null)[]
  /**
   * Step 10: the builds signed, and the Compose text that runs their images,
   * for a deploy numbered `sequence` that lists `statements` and `removals`.
   */
  sign(
    statements: readonly Envelope[],
    sequence: number,
    removals?: readonly Envelope[]
  ): { compose: string; builds: Build[] }
}

/** The fingerprint each statement the deploy lists gives its secret, as core reads it (FR-037e). */
export function listedOf(
  team: Pick<Team, "trust">,
  server: Server,
  app: string,
  statements: readonly Envelope[]
): ListedSecret[] {
  return statements.flatMap((envelope) => {
    const checked = verifySecretStatement({
      envelope,
      trust: team.trust,
      serverId: server.serverId,
      app,
    })
    return checked.ok
      ? [{ name: checked.value.name, hash: checked.value.hash }]
      : []
  })
}

/** The names whose newest item a deploy lists is a removal, as core reads it (H13). */
function removedOf(
  team: Pick<Team, "trust">,
  server: Server,
  app: string,
  removals: readonly Envelope[]
): Set<string> {
  const where = { trust: team.trust, serverId: server.serverId, app }
  return new Set(
    removals.flatMap((removal) => {
      const checked = verifySecretRemoval({ ...where, removal })
      return checked.ok ? [checked.value.name] : []
    })
  )
}

/**
 * Step 10 for each build secret (step 1b; FR-037a): a secret of the app the
 * deploy lists, even one the running service does not read. One removed
 * with `zekno secret rm` is H13; any other not listed H12. Nothing is signed.
 */
function checkListed(
  builds: readonly PreparedBuild[],
  listed: readonly ListedSecret[],
  removed: ReadonlySet<string>,
  where: { server: string; app: string }
): void {
  for (const each of builds)
    for (const secret of each.secrets) {
      if (listed.some(({ name }) => name === secret)) continue
      const service = each.services[0]!
      throw new BuildStop(
        removed.has(secret)
          ? { id: "H13", service, secret, app: where.app }
          : { id: "H12", service, secret, ...where }
      )
    }
}

/**
 * Step 8 for a deploy whose build reads a secret (plan item 12 (i)): F4b
 * when `builder` says the versions its runner was checked with and the
 * server's engine or build plugin is newer. Without them the runner decides,
 * and says `docker_unchecked` (R12b).
 */
function checkCovered(
  builder: RunnerBuilder,
  builds: readonly PreparedBuild[],
  server: string
): void {
  const reading = builds.find((each) => each.secrets.length > 0)
  if (reading === undefined || builder.covered === undefined) return
  const newer = newerThanCovered(builder.docker, builder.covered)
  if (newer !== undefined)
    throw new BuildStop({
      id: "F4b",
      server,
      ...newer,
      service: reading.services[0]!,
      secrets: [...reading.secrets],
    })
}

/** Steps 8 and 9 of a deploy that builds, on its own session; step 10 is `sign`. */
export async function buildsInSession(input: {
  session: Pick<Session, "request">
  team: Pick<Team, "trust" | "store">
  server: Server
  app: string
  build: BuildPlan
  /** `--fresh`: each build signs the deploy's own number. */
  fresh: boolean
  /** Says B30 for a build with secrets, found once it is signed (step 10). */
  say?: (line: BuildLine) => void
}): Promise<SessionBuilds> {
  const { session, team, server, app, build } = input
  // Step 8 (FR-034a): F4 for the engine below 29.5.0, F4a for the build plugin below 0.34.1 (item 11 (a)).
  const builder = await session.request("builder", RunnerBuilderSchema, {
    input: {},
  })
  if (builder.can === "docker_too_old")
    throw new BuildStop(
      tooOld(builder.docker) === "buildx"
        ? { id: "F4a", server: server.name, buildx: builder.docker.buildx! }
        : { id: "F4", server: server.name, engine: builder.docker.engine ?? "" }
    )
  // Step 2 (pick 7): a Railpack build needs the containerd image store.
  const railpack = build.builds.find((each) => each.builder.name === "railpack")
  if (railpack !== undefined && builder.docker.store === "other")
    throw new BuildStop({
      id: "I39",
      server: server.name,
      service: railpack.services[0]!,
    })
  checkCovered(builder, build.builds, server.name)

  // Step 9: what the runner keeps of this app, the server's word, never signed.
  const answer = await session.request("builds", RunnerBuildsSchema, {
    input: { apps: [app] },
  })
  const named = "apps" in answer ? Object.keys(answer.apps) : []
  if (!("apps" in answer) || named.length !== 1 || named[0] !== app)
    throw new CliError(UNEXPECTED)
  const kept = answer.apps[app]!
  /** The generation signed for `base`, B30 into `older` when it is the one this machine's history holds. */
  const generationOf = (
    base: string,
    service: string,
    older: LineOf<"B30">[]
  ): number | null => {
    const reported =
      kept.fresh.find((entry) => entry.base === base)?.sequence ?? null
    const held = newestFresh(team, server, app, base)
    if (held === null) return reported
    if (!input.fresh && (reported === null || reported < held))
      older.push({
        id: "B30",
        server: server.name,
        service,
        reported,
        signed: held,
      })
    return reported === null ? held : Math.max(reported, held)
  }
  const older: LineOf<"B30">[] = []
  const generations = build.builds.map((each) =>
    each.secrets.length > 0
      ? null
      : generationOf(each.base, each.services[0]!, older)
  )

  return {
    older,
    generations,
    sign(statements, sequence, removals = []) {
      const listed = listedOf(team, server, app, statements)
      const removed = removedOf(team, server, app, removals)
      checkListed(build.builds, listed, removed, { server: server.name, app })
      const builds = build.builds.map((each, at): Build => {
        // A Dockerfile, or (step 2) Railpack with its plan, as prepared before the session.
        const { builder } = each
        const args = each.args.map(({ name, value }) => ({ name, value }))
        // Step 1b: the build secrets by name, sorted; their listed fingerprints go into the key (FR-037e).
        const secrets = [...each.secrets]
        const recipe = { builder, args, secrets, network: each.network }
        const said: LineOf<"B30">[] = []
        const generation =
          secrets.length === 0
            ? generations[at]!
            : generationOf(
                baseKey(
                  { pack: { hash: each.pack.hash }, ...recipe, fresh: null },
                  listed
                ),
                each.services[0]!,
                said
              )
        for (const line of said) input.say?.(line)
        const fresh = input.fresh ? sequence : generation
        return {
          key: buildKey(
            { pack: { hash: each.pack.hash }, ...recipe, fresh },
            listed
          ),
          pack: {
            hash: each.pack.hash,
            size: each.pack.size,
            chunks: each.pack.pieces.map((piece) => piece.fingerprint),
          },
          ...recipe,
          timeout: each.timeout,
          fresh,
        }
      })
      const images = new Map(
        build.builds.flatMap((each, at) =>
          each.services.map(
            (service) =>
              [service, builtImageName(app, builds[at]!.key)] as const
          )
        )
      )
      return { compose: composeText(build.settings, images), builds }
    },
  }
}
