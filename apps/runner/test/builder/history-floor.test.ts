/**
 * Docker's build history is asked for only with the build plugin at or
 * above its floor (specs/016-build-from-source, contracts/runner.md RB12,
 * RB15; history.ts). On 2026-11-29, in the Linux stand-in, Ubuntu's own
 * Docker package (docker.io 29.1.3 with docker-buildx 0.30.1) lost its
 * daemon to `docker buildx history ls`. A runner folder can hold a ref an
 * earlier build left on a newer Docker; on a Docker whose plugin is older
 * or gone, the next deploy's `removeLeftRefs` and RB15's restart make no
 * `buildx history` call: the record's state is not known, nothing is
 * removed, and the ref file stays. RB15 still ends by its bound and by
 * item 28 (b). Docker is the stand-in (`test/support/docker/`), its build
 * clients real processes; its buildx is made older or removed after the
 * build, as a server whose Docker was replaced.
 */
import { afterEach, beforeAll, describe, expect, test } from "bun:test"
import {
  createSigner,
  createTeam,
  generateMemberKeyPair,
  generateServerKeyPair,
  newRunnerState,
  readRunnerState,
  type Building,
  type StoredRunnerState,
  type TeamTrust,
} from "@workspace/core"
import { existsSync, mkdirSync } from "node:fs"
import { join } from "node:path"

import { dockerFacts, forgetBuildx } from "../../src/builder/facts"
import {
  recordState,
  refFile,
  refsNow,
  removeLeftRefs,
  removeRecord,
  type BuildRef,
} from "../../src/builder/history"
import { boundedRestart, restart } from "../../src/builder/restart"
import { readState, writeState } from "../../src/home/home"
import { clients, procEntry, startBuild } from "../support/docker/build-client"
import { fakeDocker, tempDir, waitFor } from "../support/helpers"

const RUN = "ef".repeat(16)
const KEY = "3".repeat(64)
/** Ubuntu's own build plugin, below the floor (0.34.1). */
const OLD = "0.30.1"
/** Long enough for a build client to start on a loaded machine. */
const START_MS = 30_000

const NAMES = ["ZEKNO_DOCKER", "ZEKNO_RUNNER_UNPACKED"]
const saved = Object.fromEntries(NAMES.map((name) => [name, process.env[name]]))
afterEach(() => {
  for (const name of NAMES)
    if (saved[name] === undefined) delete process.env[name]
    else process.env[name] = saved[name]
  for (const child of clients.splice(0))
    if (child.exitCode === null) child.kill("SIGKILL")
})

let team: TeamTrust
beforeAll(async () => {
  const signer = createSigner(generateMemberKeyPair().secretKey)
  team = (await createTeam({ founderName: "Ada", signer })).trust
})

/** A runner's folder, a folder for work folders, and a fresh stand-in for Docker that the calls use. */
function place() {
  const docker = fakeDocker()
  const home = tempDir("floor-home")
  const unpacked = tempDir("floor-unpacked")
  mkdirSync(join(home, "buildx"), { mode: 0o700 })
  process.env.ZEKNO_DOCKER = docker.path
  process.env.ZEKNO_RUNNER_UNPACKED = unpacked
  return { docker, home, unpacked }
}
type Place = ReturnType<typeof place>

/** Starts a stand-in build client as the runner does (RB7), carrying the run's token, with buildx's private folder in `home`. */
function startClient(p: Place, hang: boolean) {
  p.docker.script({ nextBuilds: [{ hang }] })
  const child = startBuild({
    docker: p.docker,
    home: p.home,
    work: tempDir("floor-work"),
    env: {
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      HOME: p.home,
      BUILDX_CONFIG: join(p.home, "buildx"),
      BUILDX_GIT_INFO: "0",
      BUILDX_GIT_LABELS: "0",
      ZEKNO_BUILD_RUN: RUN,
    },
  })
  void new Response(child.stdout).text()
  void new Response(child.stderr).text()
  return child
}

/** One build run to its end on a Docker that can build: its record ended, its ref file left, as when its removal failed. */
async function built(p: Place): Promise<BuildRef> {
  expect(await startClient(p, false).exited).toBe(0)
  const refs = refsNow(p.home)
  expect(refs).toHaveLength(1)
  return refs[0]!
}

/** A build that still runs, its proc entry and its ref file there. */
async function running(p: Place) {
  const child = startClient(p, true)
  await waitFor(
    () =>
      Bun.file(procEntry(p.docker, child.pid)).size > 0 &&
      refsNow(p.home).length === 1,
    "the client's proc entry and its ref file",
    START_MS
  )
  return { child, ref: refsNow(p.home)[0]! }
}

/** The state of a deploy 3 of `web` building `KEY` under the run `RUN`, as K17 wrote it. */
function building(p: Place, change: Partial<Building> = {}) {
  const { serverId } = generateServerKeyPair()
  writeState(
    p.home,
    readRunnerState({
      ...newRunnerState({ serverId, team }),
      lastSequence: { web: 3 },
      formats: { web: 2 },
      building: {
        app: "web",
        sequence: 3,
        keys: [KEY],
        since: new Date(Date.now() - 60_000).toISOString(),
        limit: 1800,
        phase: "building",
        run: RUN,
        stopped: null,
        ...change,
      },
    })
  )
}

const stateOf = (p: Place): StoredRunnerState =>
  readRunnerState(readState(p.home))

/** Moves the stop the state holds 11 minutes back: item 28 (b) counts its 10 minutes from there. */
function stoppedLongAgo(p: Place) {
  const state = stateOf(p)
  writeState(p.home, {
    ...state,
    building: {
      ...state.building!,
      stopped: new Date(Date.now() - 11 * 60_000).toISOString(),
    },
  })
}

/** The Docker calls made since `from`, each as its words. */
const callsSince = (p: Place, from: number) =>
  p.docker
    .calls()
    .slice(from)
    .map((call) => call.args)

const historyCalls = (calls: readonly string[]) =>
  calls.filter((args) => args.startsWith("buildx history"))

/** Whether Docker's record of `ref` is still there, not removed. */
const recordKept = (p: Place, ref: BuildRef) =>
  p.docker.records().find((each) => each.ref === ref.id)?.deleted !== true

describe("removeLeftRefs on the next deploy, by the build plugin's version", () => {
  test("buildx 0.30.1: one `buildx version`, no `buildx history` call, the ref file kept and named as left; no second reading in this process", async () => {
    const p = place()
    const ref = await built(p)
    p.docker.script({ docker: { buildx: OLD } })
    const from = p.docker.calls().length
    expect(await removeLeftRefs(p.home)).toEqual([ref])
    expect(callsSince(p, from)).toEqual(["buildx version"])
    expect(existsSync(refFile(ref))).toBe(true)
    expect(recordKept(p, ref)).toBe(true)
    // The same runner process asks no more.
    expect(await removeLeftRefs(p.home)).toEqual([ref])
    expect(callsSince(p, from)).toEqual(["buildx version"])
  }, 60_000)

  test("no build plugin: one `buildx version`, no `buildx history` call, the ref file kept", async () => {
    const p = place()
    const ref = await built(p)
    p.docker.script({ docker: { buildx: null } })
    const from = p.docker.calls().length
    expect(await removeLeftRefs(p.home)).toEqual([ref])
    expect(callsSince(p, from)).toEqual(["buildx version"])
    expect(existsSync(refFile(ref))).toBe(true)
    expect(recordKept(p, ref)).toBe(true)
  }, 60_000)

  test("buildx 0.34.1, the floor: the record removed as before, after one `buildx version`", async () => {
    const p = place()
    const ref = await built(p)
    const from = p.docker.calls().length
    expect(await removeLeftRefs(p.home)).toEqual([])
    expect(callsSince(p, from)).toEqual([
      "buildx version",
      `buildx history rm --builder default ${ref.id}`,
    ])
    expect(existsSync(refFile(ref))).toBe(false)
    expect(recordKept(p, ref)).toBe(false)
  }, 60_000)

  test("Docker's facts already read in this process are used: no second `buildx version`", async () => {
    const p = place()
    const ref = await built(p)
    p.docker.script({ docker: { buildx: OLD } })
    await dockerFacts(p.home)
    let from = p.docker.calls().length
    expect(await removeLeftRefs(p.home)).toEqual([ref])
    expect(callsSince(p, from)).toEqual([])

    // Docker updated, and its facts read again: the record goes.
    p.docker.script({ docker: { buildx: "v0.34.1" } })
    await dockerFacts(p.home)
    from = p.docker.calls().length
    expect(await removeLeftRefs(p.home)).toEqual([])
    expect(callsSince(p, from)).toEqual([
      `buildx history rm --builder default ${ref.id}`,
    ])
  }, 60_000)

  test("recordState answers unknown and removeRecord that nothing was removed, with no `buildx history` call", async () => {
    const p = place()
    const ref = await built(p)
    p.docker.script({ docker: { buildx: OLD } })
    const from = p.docker.calls().length
    expect(await recordState(ref, 10_000)).toBe("unknown")
    expect(await removeRecord(ref)).toBe(false)
    expect(callsSince(p, from)).toEqual(["buildx version"])
    expect(existsSync(refFile(ref))).toBe(true)
  }, 60_000)
})

describe("RB15 on a Docker whose build plugin is below its floor", () => {
  test("restart: the client stopped, no `buildx history` call, the wait kept to its bound, building stays stopping; ten minutes past the stop, the next request ends it by item 28 (b), the ref file kept", async () => {
    const p = place()
    building(p)
    const { child, ref } = await running(p)
    p.docker.script({ docker: { buildx: OLD } })
    const bounds = {
      procRoot: p.docker.procRoot,
      waitMs: 1500,
      everyMs: 250,
    }

    let from = p.docker.calls().length
    let started = Date.now()
    expect(await restart(p.home, stateOf(p), bounds)).toEqual({
      cleared: false,
      stale: 0,
    })
    // Not known to have ended, the record counts as running: the whole wait, and no more.
    expect(Date.now() - started).toBeGreaterThanOrEqual(1500)
    expect(Date.now() - started).toBeLessThan(20_000)
    expect(await child.exited).toBe(130)
    expect(callsSince(p, from)).toEqual(["buildx version"])
    expect(stateOf(p).building).toMatchObject({
      phase: "stopping",
      run: RUN,
      stopped: expect.any(String),
    })
    expect(existsSync(refFile(ref))).toBe(true)

    // The next request is a new runner process; ten minutes have passed since the stop.
    stoppedLongAgo(p)
    forgetBuildx()
    from = p.docker.calls().length
    started = Date.now()
    expect(await restart(p.home, stateOf(p), bounds)).toEqual({
      cleared: true,
      stale: 1,
    })
    expect(Date.now() - started).toBeLessThan(10_000)
    const made = callsSince(p, from)
    expect(historyCalls(made)).toEqual([])
    expect(made.filter((args) => args === "buildx version")).toHaveLength(1)
    const state = stateOf(p)
    expect(state.building).toBeNull()
    expect(state.builds.web!.last).toMatchObject({
      sequence: 3,
      outcome: "build_failed",
      reason: "runner_restarted",
    })
    // The ref file stays for a later request on a Docker that can read it, and `builder` counts it.
    expect(refsNow(p.home)).toEqual([ref])
    expect(recordKept(p, ref)).toBe(true)
  }, 60_000)

  test("the bounded part: one `buildx version` and no `buildx history` call, within seconds, building stays stopping; ten minutes past the stop, item 28 (b) ends it", async () => {
    const p = place()
    building(p)
    const { child, ref } = await running(p)
    p.docker.script({ docker: { buildx: OLD } })
    const bounds = { procRoot: p.docker.procRoot }

    let from = p.docker.calls().length
    let started = Date.now()
    expect(await boundedRestart(p.home, stateOf(p), bounds)).toEqual({
      cleared: false,
      stale: 0,
    })
    expect(Date.now() - started).toBeLessThan(10_000)
    expect(await child.exited).toBe(130)
    expect(callsSince(p, from)).toEqual(["buildx version"])
    expect(stateOf(p).building).toMatchObject({ phase: "stopping" })

    stoppedLongAgo(p)
    forgetBuildx()
    from = p.docker.calls().length
    started = Date.now()
    expect(await boundedRestart(p.home, stateOf(p), bounds)).toEqual({
      cleared: true,
      stale: 1,
    })
    expect(Date.now() - started).toBeLessThan(10_000)
    expect(historyCalls(callsSince(p, from))).toEqual([])
    expect(stateOf(p).building).toBeNull()
    expect(refsNow(p.home)).toEqual([ref])
  }, 60_000)

  test("no build plugin, no live process, a stop 11 minutes ago: restart ends by item 28 (b) at the first look, with no `buildx history` call", async () => {
    const p = place()
    const ref = await built(p)
    building(p, {
      phase: "stopping",
      stopped: new Date(Date.now() - 11 * 60_000).toISOString(),
    })
    p.docker.script({ docker: { buildx: null } })
    const from = p.docker.calls().length
    const started = Date.now()
    expect(
      await restart(p.home, stateOf(p), { procRoot: p.docker.procRoot })
    ).toEqual({ cleared: true, stale: 1 })
    expect(Date.now() - started).toBeLessThan(10_000)
    expect(historyCalls(callsSince(p, from))).toEqual([])
    expect(stateOf(p).building).toBeNull()
    expect(refsNow(p.home)).toEqual([ref])
  }, 60_000)
})
