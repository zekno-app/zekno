/**
 * What the in-process tests of B1 and B2 share (specs/016-build-from-source,
 * T086; contracts/runner.md RB3 B1, B2, RB10): a runner with `web` deployed
 * once whose Docker calls go to the stand-in from this process, a deploy of
 * `web` with a Dockerfile build for each change, its pieces staged, the
 * deploy sent in this process with RB10's bounds in milliseconds and a
 * free-space figure, and what every failed build must leave.
 */
import { expect } from "bun:test"
import type { Signer } from "@workspace/core"
import { existsSync, readdirSync } from "node:fs"

import { refsNow } from "../../src/builder/history"
import type { WatchBounds } from "../../src/builder/watch"
import { deploy, type DeployOptions } from "../../src/commands/deploy"
import type { BuildFrame } from "../../src/commands/deploy-build"
import type { StatFs } from "../../src/disk/free"
import {
  APP,
  buildingFolder,
  ready,
  serverKey,
  stage,
  stateOf,
  type Ready,
} from "./build-checks"
import { dockerfileBuild, packOf, project, sealAll } from "./code-packs"
import { strayTags, type ScriptedBuild } from "./docker/model"
import { buildDeployV2, payloadOf, type BuildRecipeInput } from "./deploy-v2"

/** The variables a test of this kind sets, each put back after it with `restoreEnv`. */
const NAMES = ["ZEKNO_DOCKER", "ZEKNO_RUNNER_UNPACKED"]

/** Takes the variables as they are now; the function it gives puts them back. */
export function keepEnv(): () => void {
  const saved = Object.fromEntries(
    NAMES.map((name) => [name, process.env[name]])
  )
  return () => {
    for (const name of NAMES)
      if (saved[name] === undefined) delete process.env[name]
      else process.env[name] = saved[name]
  }
}

export const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
/** Every place a build writes to has 4 TiB free. */
export const PLENTY: StatFs = () => ({ bavail: 2 ** 30, bsize: 4096 })
/**
 * RB10's bounds: the watches look every 100 ms; the grace before SIGKILL is
 * the contract's 2 seconds and the wait for a record 5, so a loaded machine
 * still stops each client as asked and sees its record end.
 */
export const BOUNDS: WatchBounds = {
  everyMs: 100,
  graceMs: 2000,
  waitMs: 5000,
  lookEveryMs: 100,
  lookMs: 10_000,
  goneWithinMs: 10_000,
}

/** A runner with `web` deployed once, whose Docker calls go to the stand-in from this process. */
export async function world(build: ScriptedBuild = {}) {
  const w = await ready()
  process.env.ZEKNO_DOCKER = w.docker.path
  process.env.ZEKNO_RUNNER_UNPACKED = w.unpacked
  w.docker.script({ build })
  return w
}

/**
 * A deploy of `web` against `previous` with one Dockerfile build for each
 * change, its pieces staged. `values` are the secrets it lists: GREETING
 * alone when left out, as `buildDeployV2` lists it.
 */
export async function deployOf(
  w: Ready,
  changes: Partial<BuildRecipeInput>[] = [{}],
  sign: {
    signer?: Signer
    trust?: Ready["newer"]
    previous?: number
    values?: Record<string, string>
  } = {}
) {
  const previous = sign.previous ?? 1
  const newer = sign.trust ?? w.newer
  const pack = packOf(project())
  const pieces = sealAll(pack.tar, serverKey(w))
  const signed = { hash: pack.hash, size: pack.tar.length }
  const { envelope, records } = await buildDeployV2({
    trust: newer.trust,
    serverId: w.serverId,
    signer: sign.signer ?? w.signer,
    previous,
    ...(sign.values === undefined ? {} : { values: sign.values }),
    builds: changes.map((change) => dockerfileBuild(signed, pieces, change)),
  })
  const keys = (payloadOf(envelope).builds as { key: string }[]).map(
    (build) => build.key
  )
  stage(w, envelope, previous, pieces)
  return {
    input: JSON.stringify({ rosters: newer.rosters, envelope, records }),
    keys,
  }
}

/** Sends the deploy in this process with the short bounds, gathering its build events. */
export async function send(
  w: Ready,
  input: string,
  change: DeployOptions = {}
) {
  const events: BuildFrame[] = []
  const calls = w.docker.calls().length
  const answer = await deploy(w.home, input, undefined, undefined, undefined, {
    onBuild: (event) => events.push(event),
    statfs: PLENTY,
    bounds: BOUNDS,
    timeoutProgram: null,
    ...change,
  })
  const made = w.docker
    .calls()
    .slice(calls)
    .map((call) => call.args)
  return { answer, events, made }
}

/** What every failed build leaves: the number used, no `up`, `last` written, `building` cleared, nothing of the build kept. */
export function failedAndClean(
  w: Ready,
  made: readonly string[],
  reason: string,
  running: number | null = null
) {
  expect(made.some((args) => args.startsWith("compose "))).toBe(false)
  const state = stateOf(w.home)
  expect(state.lastSequence).toEqual({ [APP]: 2 })
  expect(state.building).toBeNull()
  const entry = (state.builds as Record<string, Record<string, unknown>>)[APP]!
  expect(entry.running).toBe(running)
  expect(entry.images).toEqual([])
  expect(entry.last).toEqual({
    sequence: 2,
    outcome: "build_failed",
    reason,
    at: expect.stringMatching(ISO),
  })
  expect(w.docker.model().records.every((record) => record.deleted)).toBe(true)
  expect(refsNow(w.home)).toEqual([])
  expect(existsSync(buildingFolder(w))).toBe(false)
  expect(readdirSync(w.unpacked)).toEqual([])
  expect(strayTags(w.docker.model(), state as never)).toEqual([])
}

/** The `build` events, each build's state, in order. */
export const states = (events: readonly BuildFrame[]) =>
  events.filter((event) => event.event === "build")
