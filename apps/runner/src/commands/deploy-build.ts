/**
 * The steps of a deploy that builds (specs/016-build-from-source,
 * contracts/runner.md RB3), called from `deploy.ts` in the order of RB3's
 * table: K1 to K14 (`deploy.ts`), K14a, K14b, K14c (`planBuilds`), K15 and
 * K16 (`deploy.ts`), K14d (`checkCode`), K17 (`deploy.ts`). So a deploy
 * whose Docker, disk, limits or secrets fail says so before zekno uploads
 * up to 512 MiB, and nothing can refuse a deploy between the check of its
 * pieces and the number but K17's second look at the team lists.
 *
 * Every step here holds the deploy lock and never the state lock, but
 * K14d's move (RB1: no Docker call and no piece read under the state lock).
 * A refusal before K17 changes nothing but the team lists of K3, uses no
 * number, and leaves no piece in `building/<app>/` (`dropBuilding` for a
 * refusal after K14d moved them there).
 *
 * B1 and B2 come here (T086, `runBuilds`), after K17, for the builds
 * `planBuilds` gave as not kept: each built in key order under the watches,
 * its state and lines said as events, the first failure ending the deploy;
 * then Docker's records, the pieces and the work folders removed, and on a
 * failure every image the deploy tagged. How a failed deploy ended is
 * written in `deploy-after.ts`, beside B3, U and R (T087, T088, T090), so
 * each file stays under 500 lines.
 */
import {
  LIMITS,
  type Arch,
  type Build,
  type BuildErrorEvent,
  type BuildEvent,
  type Building,
  type BuildLineEvent,
  type Envelope,
  type RunnerReport,
  type ServerSecretKey,
  type StoredRunnerState,
  type VerifiedDeployV2,
} from "@workspace/core"

import { canBuild, dockerFacts, type DockerFacts } from "../builder/facts"
import {
  newRef,
  refsNow,
  removeRecord,
  type BuildRef,
} from "../builder/history"
import { builtDigests, checkBuiltImage, readMeta } from "../builder/metadata"
import { reasonOf, type DeployReason } from "../builder/reasons"
import { dockerStore } from "../builder/store"
import {
  clearUnpacked,
  startClient,
  type Client,
  type ClientEnded,
} from "../builder/run"
import { teamAllows, watchBuild, type WatchBounds } from "../builder/watch"
import {
  belowFloor,
  buildPlaces,
  dockerRoot,
  leastFree,
  type StatFs,
} from "../disk/free"
import {
  removeDeployImages,
  removeLeftover,
  type ImageDigests,
  type MadeImage,
} from "../kept/leftovers"
import { keptBuilds, missingImages, type Reuse } from "../kept/reuse"
import {
  checkBuild,
  dropBuilding,
  moveToBuilding,
  stagedDeployOf,
} from "../pack/open"

/** What K14a to K14c found for a deploy, and what the steps after the number build. */
export type BuildPlan = {
  /** K14a for each build of the deploy, in key order. */
  readonly reuse: readonly Reuse[]
  /** The builds not kept, in key order: the ones K14d checks and B1 builds. */
  readonly toBuild: readonly Build[]
  /** What Docker said of itself at K14b; undefined when every build is kept, or there is none. */
  readonly facts: DockerFacts | undefined
  /** The places a build writes to, as K14c read them once for the deploy (RB6); the watch reads them again. */
  readonly places?: readonly (string | undefined)[]
}

const NONE: BuildPlan = { reuse: [], toBuild: [], facts: undefined }

/**
 * K14b's answer for a deploy (RB5): `docker_too_old` with the versions, or
 * `no_build_plugin`; with `secrets`, a build not kept that reads named
 * secrets, also `docker_unchecked` with the versions, on a Docker newer than
 * the check covered (item 12 (i)); undefined when Docker can build. A
 * Docker whose engine does not answer is `no_build_plugin`: the builder's
 * driver cannot be read as `docker`, which RB5 refuses so, and the deploy's
 * refusals have no `no_docker` (CO10; only `builder` names it, RB17).
 */
function dockerRefusal(
  facts: DockerFacts,
  secrets: boolean
): RunnerReport | undefined {
  const can = canBuild(facts, { secrets })
  if (can.can === "yes") return undefined
  if (can.can === "docker_too_old" || can.can === "docker_unchecked")
    return { outcome: "refused", reason: can.can, docker: can.docker }
  return { outcome: "refused", reason: "no_build_plugin" }
}

/**
 * K14a, K14b and K14c for a verified deploy, under the deploy lock alone.
 * K14a: each build is kept when the state K4 to K14 read (`state`) records
 * its key for the app and Docker still has its image (`keptBuilds`). Only
 * when a build is not kept: K14b, Docker's facts held to RB5
 * (`docker_too_old`, `no_build_plugin`, and `docker_unchecked` when a build
 * not kept reads named secrets), and for a Railpack build not kept the
 * image store, `no_containerd_store` on any but containerd's (step 2, pick
 * 7; `store.ts`); then K14c, the least free space of
 * the places a build writes to against `LIMITS.diskFloorBytes`, `low_disk`
 * with `disk` below it (RB6; a place that cannot be read is free 0). A work
 * folders' parent that is not private throws (`unpackedDir`), as a runner's
 * folder that is not private is `invalid_state`. A deploy with no build asks
 * Docker nothing. `statfs` is given only by tests.
 */
export async function planBuilds(
  dir: string,
  state: Pick<StoredRunnerState, "builds">,
  verified: VerifiedDeployV2,
  statfs?: StatFs
): Promise<BuildPlan | RunnerReport> {
  const { app, builds } = verified.deploy
  if (builds.length === 0) return NONE
  // K14a.
  const reuse = await keptBuilds(dir, state, app, builds)
  const toBuild = builds.filter(
    (_, index) => reuse[index]!.reuse === "not_kept"
  )
  if (toBuild.length === 0) return { reuse, toBuild, facts: undefined }
  // K14b.
  const facts = await dockerFacts(dir)
  const secrets = toBuild.some((build) => build.secrets.length > 0)
  const refusal = dockerRefusal(facts, secrets)
  if (refusal !== undefined) return refusal
  const railpack = toBuild.some((build) => build.builder.name === "railpack")
  if (railpack && (await dockerStore(dir)) !== "containerd")
    return { outcome: "refused", reason: "no_containerd_store" }
  // K14c, once per deploy, before the number.
  const places = buildPlaces(dir, await dockerRoot(dir))
  const free = leastFree(places, statfs)
  if (belowFloor(free))
    return {
      outcome: "refused",
      reason: "low_disk",
      disk: { free, floor: LIMITS.diskFloorBytes },
    }
  return { reuse, toBuild, facts, places }
}

/** What K14d gives each build it checked: its Dockerfile, by key, for the `# syntax=` rules (T074, T195). */
export type CheckedCode = {
  readonly dockerfiles: ReadonlyMap<string, Uint8Array | null>
}

/**
 * K14d (RB4), for the builds `plan` gave as not kept, after K15 and K16:
 * under the state lock, every piece they list must be staged for this
 * deploy (named by `envelope`'s payload and `previous`), and is moved to
 * `building/<app>/`; else `pack_missing`, naming K14a's recorded builds
 * whose image is gone or changed, and nothing moves. Then each build's
 * pieces are checked under the deploy lock alone, in key order, with the
 * server's secret key; the first `pack_mismatch` is the answer, and
 * `building/<app>/` is then deleted, as it is when anything throws. A
 * deploy with nothing to build takes no lock and reads nothing.
 */
export async function checkCode(
  dir: string,
  envelope: Pick<Envelope, "payload">,
  verified: VerifiedDeployV2,
  plan: BuildPlan,
  serverSecretKey: ServerSecretKey
): Promise<CheckedCode | RunnerReport> {
  const dockerfiles = new Map<string, Uint8Array | null>()
  if (plan.toBuild.length === 0) return { dockerfiles }
  const { app, previous } = verified.deploy
  try {
    const moved = await moveToBuilding(
      dir,
      app,
      stagedDeployOf(envelope, previous),
      plan.toBuild,
      missingImages(plan.reuse)
    )
    if ("outcome" in moved) return moved
    for (const build of plan.toBuild) {
      const checked = checkBuild(dir, app, verified, build, serverSecretKey)
      if ("outcome" in checked) return checked
      dockerfiles.set(build.key, checked.dockerfile)
    }
  } catch (error) {
    // A move cut short, or a check that threw: no piece stays for a deploy that used no number.
    dropBuilding(dir, app)
    throw error
  }
  return { dockerfiles }
}

/** A build event of CO11, as the session writes it. */
export type BuildFrame = BuildEvent | BuildLineEvent | BuildErrorEvent

/** Takes each build event of a deploy (CO11); `deploy.ts` lets none through once the answer is given. */
export type BuildSink = (event: BuildFrame) => void

/** Seams for in-process tests; each is left out in the runner. */
export type BuildSeams = {
  /** Stands for `fs.statfsSync` on each place a build writes to (RB6). */
  readonly statfs?: StatFs
  /** RB10's bounds, in milliseconds. */
  readonly bounds?: WatchBounds
  /** The program that holds the time limit; null starts the client alone (RB7). */
  readonly timeoutProgram?: string | null
}

/** What B1 and B2 are given once K17 used the number. */
export type BuildRun = {
  readonly dir: string
  /** The deploy as K17 verified it. */
  readonly verified: VerifiedDeployV2
  readonly plan: BuildPlan
  /** The `building` K17 wrote: the run token, `since` and the limit. */
  readonly building: Building
  readonly serverSecretKey: ServerSecretKey
  /** The secrets K16 opened, by name: a build's named secrets reach its client from here (RB7). */
  readonly secrets: Readonly<Record<string, string>>
  readonly onBuild: BuildSink
  readonly seams?: BuildSeams
}

/** A build that succeeded: its image's digests, and what B3 records of it (CO14). */
export type BuiltImage = MadeImage & {
  readonly build: Build
  /** A cached step other than `FROM` was used (RB9). */
  readonly cache: boolean
  readonly bases: readonly string[]
  readonly arch: Arch
  readonly built: Date
}

/** Why a deploy's builds failed: the build's key, its reason (RB16), and both processors with `wrong_processor`. */
export type BuildFailure = {
  readonly key: string
  readonly reason: DeployReason
  readonly arch?: { readonly image: Arch; readonly server: Arch }
}

/** How B1 and B2 ended: every build built, or the first that failed. */
export type BuildsEnded =
  | { readonly ok: true; readonly images: readonly BuiltImage[] }
  | {
      readonly ok: false
      readonly failure: BuildFailure
      /** False when a stopped build's record still ran after the wait: `building` stays, phase `stopping` (RB10). */
      readonly settled: boolean
    }

/** A build that failed, with the image it tagged when it tagged one. */
type OneFailed = {
  readonly ended: "failed"
  readonly failure: BuildFailure
  readonly made?: MadeImage
  readonly settled: boolean
}

/** How one build ended. */
type OneEnded =
  { readonly ended: "built"; readonly image: BuiltImage } | OneFailed

const failedWith = (
  key: string,
  reason: DeployReason,
  settled = true
): OneFailed => ({ ended: "failed", failure: { key, reason }, settled })

/** The digests the state K17 wrote records for `key`, in `images` or `drop`: what `removeLeftover` keeps. */
function recordedOf(
  verified: VerifiedDeployV2,
  key: string
): ImageDigests | undefined {
  const entry = verified.nextState.builds[verified.deploy.app]
  return [...(entry?.images ?? []), ...(entry?.drop ?? [])].find(
    (image) => image.key === key
  )
}

/** The image a build tagged before it failed or was stopped, by its `meta.json` (read once, then deleted): B2 removes it. */
function madeIn(work: string, key: string): { made?: MadeImage } {
  const { digests } = readMeta(work)
  return digests === undefined ? {} : { made: { key, ...digests } }
}

/** Why a build whose client failed, ended short of the pack, or was stopped by `timeout` failed (RB16). */
function clientReason(ended: ClientEnded, fresh: boolean): DeployReason {
  return reasonOf({
    atLimit: ended.timedOut,
    fresh,
    cached: ended.seen.cached,
    error: ended.seen.failed?.error,
    lastError: ended.seen.lastError,
  })
}

/**
 * B1 for one build not kept (RB3; RB7 or RB8, RB9 to RB11): the team list watch
 * first; a leftover under its tag removed; its `building` event; the client
 * started (`run.ts`) under the watches (`watch.ts`), its lines as
 * `build_line` events, each value of its secrets already replaced there, as
 * in the failing step (`hide.ts`, S2-2 (a)); then, for a client that ended
 * well, `meta.json` read
 * and the image checked. A build the watch stopped fails with the watch's
 * reason; one whose client failed gets its reason from `reasons.ts`, and a
 * `step_failed` that names its step says it once as `build_error` (CO11).
 * The ref of each build whose record ended goes into `refs` for B2.
 */
async function buildOne(
  run: BuildRun,
  build: Build,
  places: readonly (string | undefined)[],
  refs: BuildRef[]
): Promise<OneEnded> {
  const { dir, verified, building, seams = {} } = run
  const { app, sequence } = verified.deploy
  const { key } = build
  const facts = run.plan.facts!
  const team = { checked: verified.nextState.team, verified }
  if (!teamAllows(dir, team)) return failedWith(key, "team_changed")
  await removeLeftover(dir, app, key, recordedOf(verified, key))
  run.onBuild({ event: "build", key, state: "building" })

  const before = refsNow(dir)
  let client: Client
  try {
    client = startClient(
      {
        dir,
        app,
        verified,
        serverSecretKey: run.serverSecretKey,
        build,
        building,
        facts,
        secrets: run.secrets,
        onLine: (line) => run.onBuild({ event: "build_line", key, line }),
      },
      seams.timeoutProgram === undefined
        ? {}
        : { timeoutProgram: seams.timeoutProgram }
    )
  } catch {
    // Nothing started; the work folder, if made, goes in B2.
    return failedWith(key, "step_failed")
  }
  const ref = newRef(dir, before, client.exited)
  const watched = await watchBuild({
    dir,
    run: building.run,
    client: { exited: client.exited, kill: client.kill, ref },
    startedAt: client.startedAt,
    limitMs: client.deadline - client.startedAt,
    places,
    statfs: seams.statfs,
    team,
    bounds: seams.bounds,
  })
  if (watched.outcome === "stopped") {
    // A record still running keeps its ref file, and `building` stays: RB15 takes it up.
    if (!watched.settled) return failedWith(key, watched.reason, false)
    await client.ended.catch(() => undefined)
    if (watched.ref !== undefined) refs.push(watched.ref)
    return { ...failedWith(key, watched.reason), ...madeIn(client.work, key) }
  }

  const ended = await client.ended.catch(() => undefined)
  const found = await ref
  if (found !== undefined) refs.push(found)
  const fresh = build.fresh === sequence
  if (ended === undefined) return failedWith(key, "step_failed")
  if (ended.code !== 0 || ended.input !== "all") {
    const reason = clientReason(ended, fresh)
    const step = ended.seen.failed
    if (reason === "step_failed" && step !== undefined)
      run.onBuild({ event: "build_error", key, ...step })
    return { ...failedWith(key, reason), ...madeIn(client.work, key) }
  }

  // RB11: the image is this build's, of the server's processor, from no
  // reserved image, by name or by the digest of a built one (S1-1).
  const meta = readMeta(
    client.work,
    builtDigests(verified.nextState.builds, app, key)
  )
  const made = meta.digests === undefined ? undefined : { key, ...meta.digests }
  const image = await checkBuiltImage(dir, app, key, meta, facts.arch)
  if (image.ok && made !== undefined && !(fresh && ended.seen.cached))
    return {
      ended: "built",
      image: {
        ...made,
        build,
        cache: ended.seen.cached,
        bases: meta.bases,
        arch: image.arch,
        built: new Date(),
      },
    }
  const reason = reasonOf({
    fresh,
    cached: ended.seen.cached,
    wrongArch: !image.ok && image.reason === "wrong_processor",
    reservedImage: !image.ok && image.reason === "reserved_image",
  })
  const arch =
    reason === "wrong_processor" && !image.ok && "arch" in image
      ? { arch: image.arch }
      : {}
  return {
    ended: "failed",
    failure: { key, reason, ...arch },
    ...(made === undefined ? {} : { made }),
    settled: true,
  }
}

/**
 * B1 and B2 (RB3; RB7 to RB12, RB16; FR-031a, FR-043), after K17, under the
 * deploy lock alone: each build not kept, in key order, until one fails,
 * the builds after it skipped; each build's state said as a `build` event
 * (`building`, then `built` or `failed`). Then B2, whatever the outcome:
 * Docker's record of each build removed (RB12; one still running is left
 * with its file for RB15), `building/<app>/` and the work folders deleted,
 * and on a failure every image this deploy tagged removed (RB11). The
 * running app is never touched here. Never throws: a fault of the runner's
 * during a build fails it as `step_failed`.
 */
export async function runBuilds(run: BuildRun): Promise<BuildsEnded> {
  const { dir, verified, plan } = run
  const { app } = verified.deploy
  const images: BuiltImage[] = []
  const made: MadeImage[] = []
  const refs: BuildRef[] = []
  let failed: OneFailed | undefined
  try {
    const places = plan.places ?? buildPlaces(dir, await dockerRoot(dir))
    for (const build of plan.toBuild) {
      const one = await buildOne(run, build, places, refs).catch(() =>
        failedWith(build.key, "step_failed")
      )
      if (one.ended === "built") {
        images.push(one.image)
        made.push(one.image)
        run.onBuild({ event: "build", key: build.key, state: "built" })
        continue
      }
      if (one.made !== undefined) made.push(one.made)
      run.onBuild({ event: "build", key: build.key, state: "failed" })
      failed = one
      break
    }
  } catch {
    // The places could not be read (a work folders' parent that is not private): no client started.
    failed = failedWith(plan.toBuild[0]!.key, "step_failed")
  }

  // B2.
  for (const ref of refs) await removeRecord(ref)
  dropBuilding(dir, app)
  try {
    clearUnpacked()
  } catch {
    // Left for the next build, which empties the folder first (FR-050).
  }
  if (failed === undefined) return { ok: true, images }
  await removeDeployImages(dir, app, made)
  return { ok: false, failure: failed.failure, settled: failed.settled }
}
