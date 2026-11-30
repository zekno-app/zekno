/**
 * What the Railpack checks R4, R7 to R10 share in one stand-in
 * (specs/016-build-from-source, T220): the pinned `railpack` program for
 * the stand-in's processor, from the archives the pin tool kept
 * (ZEKNO_RAILPACK_ARCHIVES, checked against the committed pin by T217's
 * `kept-program.ts`; nothing is fetched here), the pinned frontend by
 * digest, buildx's facts, the plans `railpack prepare` made (each once),
 * and what was in the stand-in before the first build, so the clean-up
 * removes only what the checks made.
 *
 *   const world = await openWorld(open.inStandIn)
 *   const plan = await planOf(world, [["API_URL", standIn]])
 *   const built = await buildApp(world, made, { app, key, code, plan: plan.built! })
 *   const seen = await seenAfter(world, built)
 *   await cleanUpBuilds(world, made); await cleanUpWorld(world)
 *
 * Folders are under ROOT in the stand-in. The plans are made from one app
 * (`PLAN_APP`), and each check builds its own apps from them; the apps
 * differ from it only in `zekno-check.json`, which the build step reads.
 * That Railpack plans a Node app from its package and lockfile and not from
 * such a file is an assumption, not seen: R7's and R10's records name the
 * plan each build used, and a plan made of a check's own app would be one
 * more `railpack prepare` run.
 */
import { secretsHash } from "@workspace/core"

import {
  ARCHIVES_VARIABLE,
  archivesFolder,
  committedPin,
  keptProgram,
  linuxSystem,
} from "../../../../../cli/test/support/railpack/kept-program"
import type { Prepared } from "../../../../../cli/test/support/railpack/prepare-run"
import type {
  RailpackRelease,
  RailpackSystem,
} from "../../../../../cli/src/railpack/release"
import { buildxVersionOf, policyListed } from "../build-runs/builder-output"
import { taggedLine } from "../build-runs/build-progress"
import { cacheIds, pruneNewCache } from "../build-runs/cache-records"
import {
  builtName,
  type InStandIn,
  newRunToken,
  rb7Command,
  rb7Env,
  refOf,
  removeImages,
  removeRecords,
} from "../build-runs/rb7"
import { firstLine } from "../host/host-lists"
import {
  APP_FOLDER,
  appFiles,
  SEEN_FILE,
  SEEN_TAG,
  seenOf,
  type AppConfig,
  type Seen,
} from "./inputs-app"
import { pinnedPlan } from "./plan-form"
import { prepareWithVariables, type Variable } from "./prepare-vars"
import { rb8Build, imageFile, railpackImages, type Rb8Built } from "./rb8"
import type { Rb8Options, Read } from "./rb8-args"

export const ROOT = "/tmp/zekno-check-railpack-inputs"
export const HOME = `${ROOT}/home`

/** The app every plan is made from. */
export const PLAN_APP: AppConfig = { token: "0".repeat(32), salt: "plan" }

export type MadePlan = {
  readonly variables: readonly Variable[]
  readonly prepared: Prepared
  /** The plan as Railpack wrote it. */
  readonly raw: string | undefined
  /** As the checks build it: pinned and in one form. */
  readonly built: string | undefined
  /** Images the plan names that the pin does not hold. */
  readonly unpinned: readonly string[]
  /** Why a plan Railpack wrote could not be put in the form built. */
  readonly unreadable?: string
}

export type World = {
  readonly run: InStandIn
  readonly pin: RailpackRelease
  readonly system: RailpackSystem
  readonly program: Uint8Array
  /** `BUILDKIT_SYNTAX`: the pinned frontend's tag and digest. */
  readonly frontend: string
  readonly policyReset: boolean
  /** `buildx 0.34.1`. */
  readonly buildx: string
  readonly token: string
  readonly cacheBefore: readonly string[]
  readonly imagesBefore: readonly string[]
  readonly plans: Map<string, Promise<MadePlan>>
}

/** What a check's builds made, for its clean-up. */
export type Made = {
  readonly images: string[]
  readonly refs: (string | undefined)[]
  readonly works: string[]
}

export const newMade = (): Made => ({ images: [], refs: [], works: [] })

async function must(run: InStandIn, args: readonly string[]) {
  const answer = await run(args)
  if (answer.code !== 0)
    throw new Error(`${args.join(" ")} failed: ${firstLine(answer)}`)
  return answer
}

/**
 * The world of the checks in the stand-in `run`: the kept archives the
 * environment names (one that is not named throws, naming the variable),
 * the program for the stand-in's processor checked against the pin, an
 * empty ROOT, buildx's version and whether it lists `--policy`, and what
 * the build cache and Railpack's images held before.
 */
export async function openWorld(
  run: InStandIn,
  env: Readonly<Record<string, string | undefined>> = process.env
): Promise<World> {
  const folder = archivesFolder(env)
  if (folder === undefined)
    throw new Error(
      `the Railpack checks need the kept Railpack archives, and ${ARCHIVES_VARIABLE} is not set (the step "Railpack's release (R6)" keeps them on GitHub; on the Mac, M3's folder)`
    )
  const pin = committedPin()
  const system = linuxSystem((await must(run, ["uname", "-m"])).stdout)
  const program = (await keptProgram(folder, system, pin)).bytes
  await must(run, ["rm", "-rf", ROOT])
  await must(run, ["mkdir", "-p", HOME])
  const token = newRunToken()
  const env7 = rb7Env({ home: HOME, run: token })
  const version = await run(rb7Command(["docker", "buildx", "version"], env7))
  if (version.code !== 0)
    throw new Error(`the stand-in has no buildx: ${firstLine(version)}`)
  const help = await run(
    rb7Command(["docker", "buildx", "build", "--help"], env7)
  )
  return {
    run,
    pin,
    system,
    program,
    frontend: `${pin.frontend.tag}@${pin.frontend.digest}`,
    policyReset: help.code === 0 && policyListed(help.stdout),
    buildx: `buildx ${buildxVersionOf(version.stdout) ?? firstLine(version)}`,
    token,
    cacheBefore: await cacheIds(run, HOME),
    imagesBefore: await railpackImages(run),
    plans: new Map(),
  }
}

/** `Railpack 0.44.0 (linux-x64)`. */
export const railpackWords = (world: World): string =>
  `Railpack ${world.pin.version} (${world.system})`

/** The plan `railpack prepare` makes of PLAN_APP with `variables`, made once for each list. */
export function planOf(
  world: World,
  variables: readonly Variable[]
): Promise<MadePlan> {
  const key = JSON.stringify(variables)
  const known = world.plans.get(key)
  if (known !== undefined) return known
  const made = (async (): Promise<MadePlan> => {
    const prepared = await prepareWithVariables(
      world.run,
      world.program,
      appFiles(PLAN_APP),
      variables
    )
    const raw =
      prepared.plan === undefined
        ? undefined
        : new TextDecoder().decode(prepared.plan)
    let form: ReturnType<typeof pinnedPlan> | undefined
    let unreadable: string | undefined
    try {
      form = raw === undefined ? undefined : pinnedPlan(raw, world.pin.images)
    } catch (error) {
      unreadable = (error as Error).message
    }
    return {
      variables,
      prepared,
      raw,
      built: form?.text,
      unpinned: form?.unpinned ?? [],
      ...(unreadable === undefined ? {} : { unreadable }),
    }
  })()
  world.plans.set(key, made)
  return made
}

/** core's `secretsHash` of plain variables only, as RB8 passes it for a build with no secret. */
export const plainSecretsHash = (args: readonly Variable[]): string =>
  secretsHash(
    { args: args.map(([name, value]) => ({ name, value })), secrets: [] },
    []
  )

export type AppBuild = {
  readonly app: string
  readonly key: string
  readonly code: AppConfig
  readonly plan: string
  readonly reads?: readonly Read[]
  readonly values?: readonly string[]
  readonly buildArgs?: readonly Variable[]
  readonly secretsHash?: string
  readonly network?: "default" | "none"
  readonly fresh?: boolean
}

/** One build of an app with RB8's list, in a work folder of its own; what it made goes into `made`. */
export async function buildApp(
  world: World,
  made: Made,
  build: AppBuild
): Promise<{ built: Rb8Built; options: Rb8Options }> {
  const options: Rb8Options = {
    app: build.app,
    key: build.key,
    work: `${ROOT}/${build.app}-${build.key}`,
    frontend: world.frontend,
    secretsHash: build.secretsHash ?? plainSecretsHash([]),
    reads: build.reads ?? [],
    buildArgs: build.buildArgs ?? [],
    network: build.network ?? "default",
    fresh: build.fresh ?? false,
    policyReset: world.policyReset,
  }
  made.images.push(builtName(options))
  made.works.push(options.work)
  const built = await rb8Build(world.run, {
    options,
    home: HOME,
    code: appFiles(build.code),
    plan: build.plan,
    values: build.values ?? [],
    run: world.token,
  })
  made.refs.push(refOf(built.metadata))
  return { built, options }
}

/** What the build step said: `ran` from its output in this build, `held` from the image's file. */
export type SeenAfter = {
  readonly ran: Seen | undefined
  readonly held: Seen | undefined
}

export async function seenAfter(
  world: World,
  done: { built: Rb8Built; options: Rb8Options }
): Promise<SeenAfter> {
  const ran = seenOf(taggedLine(done.built.progress, SEEN_TAG))
  const held = done.built.built
    ? seenOf(
        await imageFile(
          world.run,
          builtName(done.options),
          `${APP_FOLDER}/${SEEN_FILE}`
        )
      )
    : undefined
  return { ran, held }
}

/** Removes a check's images, build records and work folders; gives what it could not. */
export async function cleanUpBuilds(
  world: World,
  made: Made
): Promise<string[]> {
  const left = await removeImages(world.run, made.images)
  const records = await removeRecords(world.run, HOME, made.refs)
  if (records.length > 0) left.push(`build records ${records.join(", ")}`)
  if (made.works.length > 0) {
    const removed = await world.run(["rm", "-rf", "--", ...made.works])
    if (removed.code !== 0) left.push(`work folders (${firstLine(removed)})`)
  }
  return left
}

/**
 * Removes what the checks made and the stand-in did not hold before: the
 * build cache's new records (Railpack's frontend and images among them, on
 * both stores), Railpack's images Docker lists that were not there, and
 * ROOT. Gives what it could not.
 */
export async function cleanUpWorld(world: World): Promise<string[]> {
  const left: string[] = []
  const records = await removeRecords(world.run, HOME)
  if (records.length > 0) left.push(`build records ${records.join(", ")}`)
  try {
    const cache = await pruneNewCache(world.run, HOME, world.cacheBefore)
    if (cache.length > 0) left.push(`build cache ${cache.join(", ")}`)
  } catch (error) {
    left.push(`the build cache (${(error as Error).message})`)
  }
  try {
    const now = await railpackImages(world.run)
    const pulled = now.filter((ref) => !world.imagesBefore.includes(ref))
    left.push(...(await removeImages(world.run, pulled)))
  } catch (error) {
    left.push(`Railpack's images (${(error as Error).message})`)
  }
  const folder = await world.run(["rm", "-rf", ROOT])
  if (folder.code !== 0) left.push(`${ROOT} (${firstLine(folder)})`)
  return left
}
