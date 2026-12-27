/**
 * One runner in the Linux stand-in, for a check that goes through it
 * (specs/016-build-from-source, T158 to T160), as the gated real-Docker set
 * holds its own (`test/support/real-build-world.ts`), for the check's folder
 * and apps: set up for a team made in the run, deploys signed in the test
 * and sent as zekno sends them, pieces by `pack` first, and the removal by
 * name of what the check and the runner made.
 *
 *   const seen = await throughRunner(open.inStandIn, { root, apps }, async (world) => {
 *     const first = await world.deploy("check-x", files)
 *     return { outcome: first.result.outcome }
 *   })
 *   expect(seen).toEqual(...)
 *
 * `deployWith` signs several builds in one deploy, or none with a Compose
 * text of its own (T164, T167); `signDeploy` gives the sealed pieces too,
 * for a check that stages them on a session of their own (L7). Since step
 * 1b a deploy sets the secrets it is given, or lists again records the
 * runner holds, and a build may read them (T205): each key takes the
 * deploy's listing (CO4), and what was sent and what came back are given
 * whole, for a check that reads what a relay reads.
 *
 * `setUp` refuses, before it makes anything, a stand-in that holds already
 * what the check would make; `cleanUp` then removes nothing. Every call is
 * `calls.ts`'s, in the stand-in. Since step 2 a build may be a Railpack
 * build of its files and a plan, signed as a zekno of step 2 signs it, its
 * plan sealed as a piece of its own (T246), and a deploy's session may be
 * started under a command given before the runner's (strace, for R5).
 */
import { expect } from "bun:test"
import {
  buildKey,
  createSigner,
  createTeam,
  generateMemberKeyPair,
  proposeRoster,
  type Envelope,
  type ListedSecret,
  type SecretRecord,
  type ServerPublicKey,
  type Signer,
  type TeamTrust,
} from "@workspace/core"

import {
  dockerfileBuild,
  packOf,
  sealAll,
  type PackFile,
} from "../../code-packs"
import {
  buildDeployV2,
  payloadOf,
  type BuildRecipeInput,
} from "../../deploy-v2"
import { railpackBuild, sealPlan } from "../../railpack-packs"
import { BASE, buildLines, deployText, type Inventory } from "../../real-build"
import { inventoryOf, must } from "../../real-build-calls"
import { cacheRecords, removeCacheMade } from "../build-runs/build-cache"
import { legOf } from "../jobs/record"
import type { InStandIn } from "../build-runs/rb7"
import { firstLine } from "../host/host-lists"
import { builtTags, recordCount, runnerJson, sessionOf } from "./calls"
import {
  appsOf,
  inventoryChanges,
  leftoverWhy,
  placesOf,
  prepareScript,
  removalCalls,
  removeScript,
} from "./places"

const MINUTE = 60_000

export type Team = { signer: Signer; trust: TeamTrust; rosters: Envelope[] }

export type WorldInput = {
  /** The check's folder in the stand-in, `/tmp/zekno-check-<name>`. */
  readonly root: string
  /** The apps the check deploys, each `check-...`. */
  readonly apps: readonly string[]
}

/** The engines whose Docker has no build plugin, or one too old to read its history and cache: nothing of them is counted. */
const NO_BUILD_READS = new Set([
  "distro",
  "distro-no-buildx",
  "floor-no-buildx",
])

/**
 * Whether a check may ask this leg's Docker for its build history and
 * cache. Below the buildx floor it may not: with no plugin the commands do
 * not exist, and Ubuntu's buildx 0.30.1 answered `history ls` with an rpc
 * error after which the daemon was gone (the Mac's stand-in, 2026-11-29).
 * The checks that run there build nothing, so nothing is lost.
 */
export const readsBuilds = (engine: string): boolean =>
  !NO_BUILD_READS.has(engine)

/** A Dockerfile build's change from `dockerfileBuild`'s defaults: its time limit, network, variables, fresh. */
export type Change = Parameters<typeof dockerfileBuild>[2]

/** A Railpack build's plan as zekno signs it, the images it signs when not the plan's own, and its other fields (`args`, `fresh`, `network`). */
export type RailpackInput = {
  readonly plan: Uint8Array
  readonly images?: string[]
  readonly build?: Partial<BuildRecipeInput>
}

/** One build of a deploy: its files, and its change from `dockerfileBuild`'s defaults, or its Railpack plan. */
export type BuildInput = {
  readonly files: readonly PackFile[]
  readonly change?: Change
  readonly railpack?: RailpackInput
}

/**
 * What a deploy signs: its builds, none or several, and a Compose text of
 * its own in place of the one that runs each built image (check L1's, with
 * no build); the secrets it sets, each a new record, and records the
 * runner holds already, listed again with the fingerprint they had and not
 * sent. With neither, it sets GREETING alone, as `buildDeployV2` does.
 */
export type DeployInput = {
  readonly builds: readonly BuildInput[]
  readonly compose?: string
  readonly values?: Readonly<Record<string, string>>
  readonly held?: readonly SecretRecord[]
}

/** The world of the check `input` names, in the stand-in reached by `run`. */
export function runnerWorld(run: InStandIn, input: WorldInput) {
  const places = placesOf(input.root)
  const apps = appsOf(input.apps)
  const w = {
    serverId: "",
    serverKey: "" as ServerPublicKey,
    team: undefined as Team | undefined,
    /** Each app's last number. */
    sequences: new Map<string, number>(),
    /** Docker's build records before the check: each deploy leaves as many. */
    records: 0,
    /** Whether the work folders' parent was there before: then the check leaves it. */
    unpackedThere: true,
    /** Whether the base was in the stand-in's images before: then the check leaves it. */
    basePresent: true,
    /** The build cache's records before the check; undefined until read, and then nothing is removed. */
    cacheBefore: undefined as string[] | undefined,
    /** The stand-in's lists before the check, once nothing it would make was found there. */
    before: undefined as Inventory | undefined,
  }

  const lastOf = (app: string) => w.sequences.get(app) ?? 0

  /** The check's folder made empty, what was there before, and the runner set up and synced. */
  async function setUp(): Promise<void> {
    const before = await inventoryOf(run)
    const why = leftoverWhy(before, apps)
    if (why !== undefined) throw new Error(why)
    w.before = before
    const prepared = await must(run, ["sh", "-c", prepareScript(places)])
    w.unpackedThere = prepared.stdout.trim().endsWith("there")
    const base = ["docker", "image", "inspect", "--format", "{{.Id}}", BASE]
    w.basePresent = (await run(base)).code === 0
    if (readsBuilds(legOf(process.env).engine)) {
      w.cacheBefore = (await cacheRecords(run, places.reads)).map(
        (record) => record.id
      )
      w.records = await recordCount(run, places)
    }

    const signer = createSigner(generateMemberKeyPair().secretKey)
    const team = await createTeam({ founderName: "Ada", signer })
    const setup = await runnerJson(run, places, "setup", {
      founding: team.envelope,
      teamCode: team.confirmationCode,
    })
    if (typeof setup.serverPublicKey !== "string")
      throw new Error(`setup was refused: ${JSON.stringify(setup)}`)
    w.serverId = String(setup.serverId)
    w.serverKey = setup.serverPublicKey as ServerPublicKey
    const added = await proposeRoster({
      trust: team.trust,
      servers: [{ name: "stand-in", publicKey: w.serverKey }],
      signer,
    })
    w.team = {
      signer,
      trust: added.trust,
      rosters: [team.envelope, added.envelope],
    }
    const synced = await runnerJson(run, places, "sync", {
      rosters: w.team.rosters,
    })
    if (synced.outcome !== "ok")
      throw new Error(`sync was refused: ${JSON.stringify(synced)}`)
  }

  /** Removes by name what the check and the runner made; gives what it could not remove, and what changed in the stand-in's lists. */
  async function cleanUp(): Promise<string[]> {
    if (w.before === undefined) return []
    const left: string[] = []
    const tags: string[] = []
    for (const app of apps)
      tags.push(...(await builtTags(run, app).catch(() => [] as string[])))
    for (const call of removalCalls(apps, tags)) {
      const answer = await run(call, { timeoutMs: 2 * MINUTE })
      // A project the runner never started is no fault; an image left is.
      if (answer.code !== 0 && call[1] === "image")
        left.push(`${call.join(" ")}: ${firstLine(answer)}`)
    }
    const base = ["docker", "image", "inspect", "--format", "{{.Id}}", BASE]
    if (!w.basePresent && (await run(base)).code === 0) {
      const removed = await run(["docker", "image", "rm", BASE])
      if (removed.code !== 0) left.push(`${BASE}: ${firstLine(removed)}`)
    }
    if (w.cacheBefore !== undefined)
      left.push(...(await removeCacheMade(run, places.reads, w.cacheBefore)))
    const removed = await run([
      ...["sh", "-c"],
      removeScript(places, w.unpackedThere),
    ])
    if (removed.code !== 0)
      left.push(`the check's folder: ${firstLine(removed)}`)
    left.push(...inventoryChanges(w.before, await inventoryOf(run)))
    return left
  }

  /**
   * A deploy of `app` with the Dockerfile builds `deploy` names and no
   * route, signed by the team's signer against the app's last number (or
   * `previous`): each build's key in the order given, what zekno sends, the
   * sealed pieces each once, and its session's text, with its pieces first
   * unless `send` is false.
   */
  async function signDeploy(
    app: string,
    deploy: DeployInput,
    options: { previous?: number } = {}
  ) {
    if (!apps.includes(app))
      throw new Error(`${app} is not an app of the check`)
    const team = w.team!
    const made = deploy.builds.map((build) => {
      const pack = packOf(build.files)
      const pieces = sealAll(pack.tar, w.serverKey)
      const signed = { hash: pack.hash, size: pack.tar.length }
      const railpack = build.railpack
      if (railpack === undefined)
        return {
          pieces,
          recipe: dockerfileBuild(signed, pieces, build.change ?? {}),
        }
      // The plan is a piece of its own, sealed for this server (CO5).
      const plan = sealPlan(railpack.plan, w.serverKey)
      const recipe = railpackBuild(signed, pieces, plan, {
        ...(railpack.images === undefined ? {} : { images: railpack.images }),
        ...railpack.build,
      })
      return { pieces: [...pieces, plan.piece], recipe }
    })
    const { envelope, records } = await buildDeployV2({
      trust: team.trust,
      serverId: w.serverId,
      signer: team.signer,
      previous: options.previous ?? lastOf(app),
      app,
      builds: made.map((each) => each.recipe),
      ...(deploy.compose === undefined ? {} : { compose: deploy.compose }),
      // GREETING alone, `buildDeployV2`'s default, only when neither is given.
      ...(deploy.values === undefined && deploy.held === undefined
        ? {}
        : { values: { ...deploy.values } }),
      statements: (deploy.held ?? []).map((record) => record.envelope),
    })
    // Each key takes what the deploy lists of the secrets its build reads (CO4).
    const payload = payloadOf(envelope)
    const listed = (payload.secrets ?? []) as ListedSecret[]
    const keys = made.map((each) => buildKey(each.recipe, listed))
    const signed = (payload.builds ?? []) as { key: string }[]
    if (
      JSON.stringify(signed.map((build) => build.key)) !==
      JSON.stringify([...keys].sort())
    )
      throw new Error("the keys signed are not the builds' keys")
    const sealed: Uint8Array[] = []
    const seen = new Set<string>()
    for (const piece of made.flatMap((each) => each.pieces))
      if (!seen.has(piece.fingerprint)) {
        seen.add(piece.fingerprint)
        sealed.push(piece.sealed)
      }
    const input = { rosters: team.rosters, envelope, records }
    return {
      keys,
      input,
      sealed,
      /** The records this deploy set, which a later one lists again as `held`. */
      records,
      listed,
      text: (send = true) => deployText(input, send ? sealed : []),
    }
  }

  /** `signDeploy` of one Dockerfile build of `files`: its one key first. */
  async function sign(
    app: string,
    files: readonly PackFile[],
    change: Change = {},
    options: { previous?: number } = {}
  ) {
    const signed = await signDeploy(
      app,
      { builds: [{ files, change }] },
      options
    )
    return { ...signed, key: signed.keys[0]! }
  }

  /** `signDeploy`'s deploy sent on a session of its own, read to its end, under `prefix` when given; the app's last number follows its answer. */
  async function deployWith(
    app: string,
    deploy: DeployInput,
    options: {
      send?: boolean
      previous?: number
      prefix?: readonly string[]
    } = {}
  ) {
    const signed = await signDeploy(app, deploy, options)
    const sent = signed.text(options.send !== false)
    const frames = await sessionOf(run, places, sent, undefined, options.prefix)
    expect(frames.unreadable).toEqual([])
    // To place a failure: ZEKNO_CHECK_SHOW=1 prints what each deploy sent back.
    if (process.env.ZEKNO_CHECK_SHOW === "1")
      console.log(JSON.stringify([frames.results, frames.events]))
    const result = frames.results.at(-1)!
    if (typeof result.sequence === "number")
      w.sequences.set(app, result.sequence)
    return {
      ...frames,
      result,
      keys: signed.keys,
      records: signed.records,
      listed: signed.listed,
      /** What the session was given, as a relay passes it on. */
      sent,
      staged: frames.results.slice(0, -1),
      states: frames.events.filter((event) => event.event === "build"),
      lines: buildLines(frames.events),
    }
  }

  /** `deployWith` of one Dockerfile build of `files`, with the secrets `options` sets or lists again: its one key first. */
  async function deploy(
    app: string,
    files: readonly PackFile[],
    change: Change = {},
    options: {
      send?: boolean
      previous?: number
      values?: DeployInput["values"]
      held?: DeployInput["held"]
    } = {}
  ) {
    const { values, held, ...rest } = options
    const sent = await deployWith(
      app,
      {
        builds: [{ files, change }],
        ...(values === undefined ? {} : { values }),
        ...(held === undefined ? {} : { held }),
      },
      rest
    )
    return { ...sent, key: sent.keys[0]! }
  }

  /** Notes a number the runner used for `app` without answering it, as when it was killed. */
  function used(app: string, sequence: number): void {
    if (sequence > lastOf(app)) w.sequences.set(app, sequence)
  }

  return {
    places,
    w,
    setUp,
    cleanUp,
    signDeploy,
    sign,
    deployWith,
    deploy,
    used,
  }
}

export type RunnerWorld = ReturnType<typeof runnerWorld>

/**
 * Sets the world up, runs `observe` in it, removes what was made, then
 * fails with `observe`'s own error, or with what stayed; else gives what
 * `observe` gave, for the check to assert. When the removal itself fails
 * after `observe` did, the error says both, `observe`'s first.
 */
export async function throughRunner<T>(
  run: InStandIn,
  input: WorldInput,
  observe: (world: RunnerWorld) => Promise<T>
): Promise<T> {
  const world = runnerWorld(run, input)
  let seen: { value: T } | undefined
  let failure: { error: unknown } | undefined
  try {
    await world.setUp()
    seen = { value: await observe(world) }
  } catch (error) {
    failure = { error }
  }
  let left: string[]
  try {
    left = await world.cleanUp()
  } catch (error) {
    // What the check met comes first: a removal that fails after it would hide it.
    if (failure === undefined) throw error
    const said = (each: unknown) =>
      each instanceof Error ? each.message : String(each)
    throw new Error(
      `${said(failure.error)}; and what was made could not be removed: ${said(error)}`,
      { cause: error }
    )
  }
  if (failure !== undefined) throw failure.error
  if (left.length > 0)
    throw new Error(`${input.root} left in the stand-in: ${left.join("; ")}`)
  return seen!.value
}
