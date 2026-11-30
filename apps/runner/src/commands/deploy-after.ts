/**
 * The steps of a version-2 deploy once its number is used (specs/016-build-
 * from-source, contracts/runner.md RB3 B1 to R and the bullets under its
 * table, RB10, RB13, RB14; core.md CO9, CO11, CO13; data-model.md, "Kept
 * images, after each deploy"; FR-021a, FR-043, FR-044, FR-061, FR-066 to
 * FR-069), called from `deploy.ts` after K17, under the deploy lock. Each
 * state write takes the state lock, reads the state again and changes only
 * its own part; no Docker call is made under it (RB1).
 *
 * Events start after the number: a `build` event `reused` for each kept
 * build, then B1 and B2 for the builds not kept (`runBuilds` in
 * `deploy-build.ts`).
 *
 * B3 (`recordBuilt`), once every build succeeded: under the state lock,
 * `stillAllowed` against the team lists now in the state; allowed, each
 * build's record, then its image with this deploy's entry, each fresh
 * build's generation, `last` `built` and phase `starting`; not allowed,
 * nothing recorded, and the new images removed once the lock is released.
 *
 * A deploy whose build failed, in B1 to B3, never reaches U: the running app
 * is not stopped, replaced or re-routed (FR-043). `last` is written and
 * `building` cleared, or kept with phase `stopping` while a stopped build's
 * record still runs (RB10); then R; then the answer `build_failed`.
 *
 * U: when every build of the deploy was kept (K14a), its first state write
 * makes the deploy the app's running entry (`keepAfter`) with `last`
 * `reused`. Then the Compose text is written and `up --no-build` runs
 * (RB13), then routes and health as in feature 015 (RN3, RN11, RN12); then
 * `building` is cleared while it is still this deploy's, by its run token.
 * A build that succeeded stays recorded and kept when `up`, routes or
 * health fail.
 *
 * R (RB14, `tidyAfterDeploy`): kept images and the drop list with the
 * `running` U left, the cache prune and the cleaning of `packs/`, after U
 * and before the answer, since zekno closes the session once it has the
 * answer. A deploy of an app with no builds that built nothing makes
 * exactly today's calls.
 */
import {
  baseKey,
  keepAfter,
  stillAllowed,
  withAppBuilds,
  withBuilding,
  withFresh,
  type AppBuilds,
  type Building,
  type RunnerReport,
  type ServerSecretKey,
  type VerifiedDeployV2,
} from "@workspace/core"

import { waitHealthy } from "../health/wait"
import { writeState } from "../home/home"
import { removeDeployImages } from "../kept/leftovers"
import { tidyAfterDeploy } from "../kept/prune"
import { recordOf, writeRecord as writeBuildRecord } from "../kept/records"
import { putRoutesInForce } from "../routes/apply"
import { retryReleased } from "../routes/released"
import { composeStart, isReport, load, withState } from "./commands"
import {
  runBuilds,
  type BuildFailure,
  type BuildPlan,
  type BuildSeams,
  type BuildSink,
  type BuiltImage,
} from "./deploy-build"

/** What B1 to R are given of a deploy whose number K17 used. */
export type AfterNumber = {
  readonly verified: VerifiedDeployV2
  /** The secrets K16 opened, by name. */
  readonly secrets: Record<string, string>
  /** What K14a to K14c found. */
  readonly plan: BuildPlan
  /** The `building` K17 wrote with the number; null when nothing is built. */
  readonly building: Building | null
  /** The server's secret key: the pieces open again for the build (RB7). */
  readonly serverSecretKey: ServerSecretKey
  readonly onProgress?: (line: string) => void
  readonly onHealth: (service: string) => void
  /** Each build event (CO11). */
  readonly onBuild: BuildSink
  /** How long `up` may run: the runner's own limit when left out (docker/compose.ts). */
  readonly limitMs?: number
  /** For in-process tests: the disk figure, RB10's bounds, the program that holds the limit. */
  readonly seams?: BuildSeams
}

/** An app's entry with nothing kept, for an app whose first build failed. */
const NOTHING_KEPT: AppBuilds = {
  running: null,
  images: [],
  deploys: [],
  drop: [],
  fresh: [],
  last: null,
}

/** The deploy's build keys, sorted, as `keepAfter` takes them (CO13). */
const keysOf = (verified: VerifiedDeployV2): string[] =>
  verified.deploy.builds.map((build) => build.key).sort()

/**
 * U's first state write when every build was kept (RB3, second bullet under
 * its table; CO13): under the state lock, the state read again, the app's
 * entry after `keepAfter` with this deploy running, a key found in `drop`
 * back in `images`, and `last` `reused`. Not written when the lock stays
 * held past its wait or the entry does not take the deploy: R's
 * `keepAfter` still makes it the running deploy, and only `last` is lost.
 */
async function recordReuse(
  dir: string,
  verified: VerifiedDeployV2
): Promise<void> {
  const { app, sequence } = verified.deploy
  try {
    await withState(dir, (fresh) => {
      const next = keepAfter(
        fresh.state.builds[app],
        { sequence, keys: keysOf(verified), outcome: "reused", images: [] },
        sequence
      )
      const last = {
        sequence,
        outcome: "reused" as const,
        reason: null,
        at: new Date().toISOString(),
      }
      writeState(dir, withAppBuilds(fresh.state, app, { ...next, last }))
    })
  } catch {
    // Not written: see above.
  }
}

/**
 * U's last state write (RB3 U; data-model.md, `building` "cleared once U
 * has run"): under the state lock, the state read again, `building`
 * cleared while it holds this deploy's run token. Not written when the lock
 * stays held past its wait: the next request that takes the deploy lock
 * then finds it and runs RB15.
 */
async function clearBuilding(dir: string, run: string): Promise<void> {
  try {
    await withState(dir, (fresh) => {
      if (fresh.state.building?.run === run)
        writeState(dir, withBuilding(fresh.state, null))
    })
  } catch {
    // Not written: see above.
  }
}

/**
 * What follows `up` (RN3, RN11, RN12): for an app with no route and no
 * health check that held none, only the certificates of released domains
 * still to delete, tried again; else the routes put in force, carried out
 * as far as they go even when `up` failed, so that a domain this deploy
 * releases is released; then, only when both went well, the wait for health.
 * A start stopped at its time limit is reported with its `startLimit`.
 */
async function afterUp(
  dir: string,
  verified: VerifiedDeployV2,
  started: Pick<RunnerReport, "outcome" | "startLimit">,
  onHealth: (service: string) => void
): Promise<RunnerReport> {
  const { app, sequence, routes, health } = verified.deploy
  const done = { app, sequence }
  if (
    routes.length === 0 &&
    health === null &&
    !Object.hasOwn(verified.nextState.routes, app)
  ) {
    // RN10's first step, for each released domain still to delete; with none, no Docker call. Not reported.
    await retryReleased(dir, verified.nextState)
    return { ...started, ...done }
  }

  const inForce = await putRoutesInForce({ dir, app, routes, health })
  // Their own failure is not reported over start_failed.
  if (started.outcome === "start_failed") return { ...started, ...done }
  if (!inForce.ok)
    return { outcome: "routes_failed", ...done, routes: inForce.failure }
  if (health !== null) {
    const waited = await waitHealthy({
      dir,
      app,
      health,
      names: inForce.names,
      // The limit is the app's: the time the routes took, such as a first fetch of the proxy's image, is not counted.
      deadline: Date.now() + health.timeout * 1000,
      onHealth,
    })
    if (!waited.ok)
      return {
        outcome: "unhealthy",
        ...done,
        health: { service: waited.service, http: waited.http },
      }
  }
  return { outcome: "started", ...done }
}

/**
 * B3 (RB3 B3; CO9, CO13, CO14; FR-021a, FR-044, FR-061, FR-066), once
 * every build succeeded: under the state lock, the state read again, and
 * `stillAllowed` (the signer, and every secret record K13 verified for the
 * deploy, supplied or held) against the team lists now in it. Allowed: each
 * build's record written first (`kept/<app>/<key>.json`; none for a build
 * whose versions of Docker were not read, `recordOf`), then one state write:
 * the new images with this deploy's entry (`keepAfter` with the running
 * deploy as it was, a key found in `drop` back in `images`), each fresh
 * build's generation (`withFresh` of its base key), `last` `built`, and
 * `building.phase` `starting` while it is this run's. False when the team
 * lists no longer allow the deploy: nothing is written. Throws when the
 * state lock stays held past its wait or the state does not read:
 * `building` stays, so RB15 removes the images nothing records at the next
 * request that takes the deploy lock.
 */
async function recordBuilt(
  dir: string,
  input: AfterNumber,
  run: string,
  images: readonly BuiltImage[]
): Promise<boolean> {
  const { verified, plan } = input
  const { app, sequence, secrets } = verified.deploy
  const answer = await withState(dir, (fresh) => {
    if (!stillAllowed(fresh.state, verified)) return { allowed: false }
    for (const image of images) {
      const record = recordOf({
        key: image.key,
        digests: image,
        reader: { kind: "dockerfile" },
        railpack: null,
        facts: plan.facts!,
        cache: image.cache,
        bases: image.bases,
        arch: image.arch,
        built: image.built,
      })
      if (record !== undefined) writeBuildRecord(dir, app, record)
    }
    const before = fresh.state.builds[app]
    let entry = keepAfter(
      before,
      {
        sequence,
        keys: keysOf(verified),
        outcome: "built",
        images: images.map(({ key, manifest, config }) => ({
          key,
          manifest,
          config,
        })),
      },
      before?.running ?? null
    )
    for (const image of images)
      if (image.build.fresh === sequence)
        entry = withFresh(entry, baseKey(image.build, secrets), sequence)
    const at = new Date().toISOString()
    let next = withAppBuilds(fresh.state, app, {
      ...entry,
      last: { sequence, outcome: "built", reason: null, at },
    })
    if (next.building !== null && next.building.run === run)
      next = withBuilding(next, { ...next.building, phase: "starting" })
    writeState(dir, next)
    return { allowed: true }
  })
  if (isReport(answer)) throw new Error("B3 could not read or write the state.")
  return answer.allowed
}

/**
 * The state write of a deploy whose build failed (RB3, third bullet under
 * its table; RB10), after B2, or after B3's images were removed: under the
 * state lock, the state read again, `last` is `build_failed` with its reason
 * and the time; `building` is cleared while it is this run's, or kept with
 * phase `stopping` when a stopped build's record still runs (`settled`
 * false), so every later request runs RB15 first. Then the answer:
 * `build_failed` with the build's key and reason, `arch` exactly with
 * `wrong_processor`, and with `team_changed` the version of the team list
 * now in the state (CO10). Not written when the state lock stays held past
 * its wait or the state does not read: `building` then stays, and RB15
 * finishes it at the next request that takes the deploy lock.
 */
export async function recordFailure(
  dir: string,
  verified: VerifiedDeployV2,
  run: string,
  failure: BuildFailure,
  settled: boolean
): Promise<RunnerReport> {
  const { app, sequence } = verified.deploy
  let version: number | undefined
  try {
    const written = await withState(dir, (fresh) => {
      const at = new Date().toISOString()
      let next = withAppBuilds(fresh.state, app, {
        ...(fresh.state.builds[app] ?? NOTHING_KEPT),
        last: { sequence, outcome: "build_failed", reason: failure.reason, at },
      })
      const now = next.building
      if (now !== null && now.run === run)
        next = withBuilding(
          next,
          settled
            ? null
            : { ...now, phase: "stopping", stopped: now.stopped ?? at }
        )
      writeState(dir, next)
      return { version: fresh.state.team.version }
    })
    if (!isReport(written)) version = written.version
  } catch {
    // Not written: see above.
  }
  if (failure.reason === "team_changed" && version === undefined) {
    const loaded = load(dir)
    version = isReport(loaded)
      ? verified.nextState.team.version
      : loaded.state.team.version
  }
  return {
    outcome: "build_failed",
    app,
    sequence,
    build: {
      key: failure.key,
      reason: failure.reason,
      ...(failure.arch === undefined ? {} : { arch: failure.arch }),
      ...(failure.reason === "team_changed"
        ? { team: { version: version! } }
        : {}),
    },
  }
}

/**
 * A deploy whose build failed, after B2 (RB3, third bullet under its
 * table): `recordFailure`, then R before the answer. The deploy never
 * reached U, so the running deploy stays as it was.
 */
async function endFailed(
  dir: string,
  input: AfterNumber,
  failure: BuildFailure,
  settled: boolean
): Promise<RunnerReport> {
  const { verified, plan } = input
  const { app, sequence } = verified.deploy
  const answer = await recordFailure(
    dir,
    verified,
    input.building!.run,
    failure,
    settled
  )
  await tidyAfterDeploy(dir, app, {
    running: verified.nextState.builds[app]?.running ?? null,
    deploy: { sequence, keys: keysOf(verified), outcome: "build_failed" },
    built: true,
    facts: plan.facts,
  })
  return answer
}

/**
 * B1 to B3, then U, then R, then the answer (RB3). The deploy that reached
 * `up` is the one whose Compose text is in force, whatever `up`, routes or
 * health gave, so R keeps its images as the running ones (FR-067).
 */
export async function afterNumber(
  dir: string,
  input: AfterNumber
): Promise<RunnerReport> {
  const { verified, plan } = input
  const { app, sequence } = verified.deploy
  const built = plan.toBuild.length > 0

  // Events start after the number: each kept build first (CO11).
  for (const each of plan.reuse)
    if (each.reuse === "kept")
      input.onBuild({ event: "build", key: each.key, state: "reused" })

  if (built) {
    const run = input.building!.run
    // B1 and B2 (deploy-build.ts).
    const ended = await runBuilds({
      dir,
      verified,
      plan,
      building: input.building!,
      serverSecretKey: input.serverSecretKey,
      secrets: input.secrets,
      onBuild: input.onBuild,
      seams: input.seams,
    })
    if (!ended.ok) return endFailed(dir, input, ended.failure, ended.settled)
    // B3. Not allowed: the new images go once the state lock is released, then the deploy ends as a failed build.
    if (!(await recordBuilt(dir, input, run, ended.images))) {
      await removeDeployImages(dir, app, ended.images)
      const key = ended.images.at(-1)!.key
      return endFailed(dir, input, { key, reason: "team_changed" }, true)
    }
  }

  // U.
  if (!built && plan.reuse.length > 0) await recordReuse(dir, verified)
  const started = await composeStart(
    dir,
    verified.deploy,
    input.secrets,
    input.onProgress,
    input.limitMs
  )
  const answer = await afterUp(dir, verified, started, input.onHealth)
  if (input.building !== null) await clearBuilding(dir, input.building.run)

  // R, before the answer; it never throws.
  await tidyAfterDeploy(dir, app, {
    running: sequence,
    deploy: {
      sequence,
      keys: keysOf(verified),
      outcome: built ? "built" : "reused",
    },
    built,
    facts: plan.facts,
  })
  return answer
}
