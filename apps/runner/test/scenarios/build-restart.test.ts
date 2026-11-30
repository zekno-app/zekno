/**
 * A restart during a build (specs/016-build-from-source, T099;
 * contracts/runner.md, "Tests" fifth bullet; RB10 last bullets, RB12, RB15;
 * plan item 28 (b); quickstart.md US3), against the real runner program and
 * the stand-in for Docker. Deploy 2 of `web` built and runs, a container on
 * its image; deploy 3 builds another version of the code, and its runner
 * dies:
 *
 * - killed with SIGKILL during a silent step, the stand-in client running on;
 * - killed between K17 and the client's start (`building` set, no client);
 * - killed after the build finished and tagged its image;
 * - killed during a build whose record ignores the stop: the 120-second wait
 *   (passed in short, in this process, under the deploy lock) leaves
 *   `building` with phase `stopping`, a deploy meanwhile is `busy` with that
 *   phase; once the record has run 10 minutes past the stop (the stop moved
 *   back in the state), the next deploy goes on, the ref file stays and
 *   `builder` says `stale` 1, until the record ends and the deploy after it
 *   removes it.
 *
 * For each, the next request that takes the deploy lock (the same deploy
 * sent again, refused `replayed` once RB15 ran) stops every process of the
 * run, removes Docker's record, leaves no tag the state does not name,
 * deletes `building/web/` and the work folders, and `builds` shows `last`
 * `build_failed` with `runner_restarted`; deploy 2 keeps running. And a
 * removal of Docker's record scripted to fail at B2 keeps its ref file, and
 * the next deploy removes the record (RB12).
 *
 * The stand-in's proc folder stands for `/proc` on the Mac; check L5 shows
 * the real `/proc` in the Linux stand-in.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { readRunnerState } from "@workspace/core"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { refsNow } from "../../src/builder/history"
import { restart } from "../../src/builder/restart"
import { acquireLock } from "../../src/home/locks"
import { APP, ready, stateOf, type Ready } from "../support/build-checks"
import {
  askRunner,
  builtSince,
  callsSince,
  changeDocker,
  code,
  deployOf,
  envOf,
  imageOf,
  keptKeys,
  sendDeploy,
  stopClients,
  strays,
  tagOf,
  webOf,
} from "../support/build-kept-restart"
import { isAlive, session, waitFor } from "../support/helpers"
import { changeState } from "../support/kept-builds"

/** A build's client, not the help text K14b reads. */
const BUILD = "buildx build --builder "
const REPLAYED = { outcome: "refused", reason: "replayed" }
/** Long enough for a build to start on a loaded machine. */
const START_MS = 30_000

const worlds: Ready[] = []
/** What a restart run in this process reads from its environment: the stand-in, and the test's folder for work folders, never the real one. */
const NAMES = ["ZEKNO_DOCKER", "ZEKNO_RUNNER_UNPACKED"]
const saved = Object.fromEntries(NAMES.map((name) => [name, process.env[name]]))
afterEach(() => {
  for (const w of worlds.splice(0)) stopClients(w)
  for (const name of NAMES)
    if (saved[name] === undefined) delete process.env[name]
    else process.env[name] = saved[name]
})

/**
 * Deploy 2 of `web`, built from the code's first version and answered
 * `started`, a container running its image; and deploy 3, made against it,
 * of the code's second version, its pieces staged.
 */
async function earlier() {
  const w = await ready()
  worlds.push(w)
  const first = await deployOf(w)
  expect((await sendDeploy(w, first.input)).result).toEqual({
    outcome: "started",
    app: APP,
    sequence: 2,
  })
  const running = first.keys[0]!
  const [container] = w.docker.app(APP, { web: [{ image: tagOf(running) }] })
    .web as [string]
  const next = await deployOf(w, { previous: 2, files: code(2) })
  return {
    w,
    running,
    container,
    compose: readFileSync(join(w.home, "apps", APP, "compose.yaml"), "utf8"),
    next,
    key: next.keys[0]!,
    /** The Docker calls and builds before deploy 3. */
    calls: w.docker.calls().length,
    builds: w.docker.model().builds.length,
  }
}
type Earlier = Awaited<ReturnType<typeof earlier>>

/** Deploy 3 in a session of its own, through `docker`; the session is given back, its runner to be killed. */
function startNext(t: Earlier, docker = t.w.docker.path) {
  const s = session(t.w.home, docker, envOf(t.w))
  s.send({ command: "deploy", input: t.next.input })
  return s
}

/** Waits until deploy 3's build reached its `RUN` step, as the builder's lines say. */
const atRunStep = (s: ReturnType<typeof session>) =>
  waitFor(
    () =>
      s.frames.some(
        (frame) =>
          frame.event === "build_line" &&
          String(frame.line).includes("RUN npm ci")
      ),
    "the build's RUN step",
    START_MS
  )

/** Kills the runner program of a session as SIGKILL would on a server, and waits until it is gone. */
async function killRunner(s: ReturnType<typeof session>) {
  s.child.kill("SIGKILL")
  await s.child.exited
}

/**
 * Lets the held call go, and waits until the stand-in has logged it whole:
 * its lines are appended one by one, so a call of the next request made
 * meanwhile would mix with them in the log.
 */
async function letGo(t: Earlier, from: number, starts: string) {
  t.w.watch.go()
  await waitFor(
    () => {
      try {
        return callsSince(t.w, from).some((args) => args.startsWith(starts))
      } catch {
        return false // A call still being logged.
      }
    },
    "the held call logged",
    START_MS
  )
}

/** The state's `building`. */
const buildingOf = (t: Earlier) =>
  stateOf(t.w.home).building as Record<string, unknown> | null

/**
 * What RB15 leaves (RB15 steps 1 to 5): every client of the run gone, no
 * record left but the stale ones, no tag the state does not name, no piece
 * and no work folder, `building` cleared and deploy 3's number used, and
 * `builds` saying `runner_restarted`; deploy 2 still the one that runs, its
 * image, Compose text and container as they were, no `up` since.
 */
async function expectRestarted(t: Earlier, stale = 0) {
  const { w } = t
  for (const build of w.docker.model().builds.slice(t.builds))
    expect(isAlive(build.pid)).toBe(false)
  expect(refsNow(w.home)).toHaveLength(stale)
  expect(w.docker.records().filter((each) => !each.deleted)).toHaveLength(stale)
  expect(strays(w)).toEqual([])
  expect(imageOf(w, t.key)).toBeUndefined()
  expect(existsSync(join(w.home, "building", APP))).toBe(false)
  expect(readdirSync(w.unpacked)).toEqual([])
  const state = stateOf(w.home)
  expect(state.building).toBeNull()
  expect(state.lastSequence).toEqual({ [APP]: 3 })

  const answer = (await askRunner(w, "builds", { apps: [APP] })) as {
    apps: Record<string, Record<string, unknown>>
  }
  expect(answer.apps[APP]).toMatchObject({
    running: 2,
    building: null,
    last: { sequence: 3, outcome: "build_failed", reason: "runner_restarted" },
  })

  const entry = webOf(w.home)!
  expect(entry.running).toBe(2)
  expect(entry.images).toEqual([imageOf(w, t.running)!])
  // Nothing of the interrupted build is recorded (RB15 step 5).
  expect(keptKeys(w.home)).toEqual([t.running])
  expect(readFileSync(join(w.home, "apps", APP, "compose.yaml"), "utf8")).toBe(
    t.compose
  )
  expect(
    w.docker.model().containers.find((each) => each.id === t.container)
  ).toMatchObject({ running: true, image: tagOf(t.running) })
  expect(
    callsSince(w, t.calls).some((args) => args.startsWith("compose "))
  ).toBe(false)
}

describe("the next request that takes the deploy lock runs RB15 (RB1, RB15)", () => {
  test("a client that outlives its runner: killed with SIGKILL during a silent step, the client runs on until the next deploy stops it", async () => {
    const t = await earlier()
    const { w } = t
    w.docker.script({ nextBuilds: [{ outlivesReader: true }] })
    const s = startNext(t)
    await atRunStep(s)
    const client = w.docker.model().builds[t.builds]!
    await killRunner(s)

    // No runner watches it any more: the client runs on, carrying the run's token.
    await Bun.sleep(1000)
    expect(isAlive(client.pid)).toBe(true)
    expect(buildingOf(t)).toMatchObject({
      app: APP,
      sequence: 3,
      keys: [t.key],
      phase: "building",
      stopped: null,
      run: client.env.ZEKNO_BUILD_RUN,
    })
    expect(refsNow(w.home)).toHaveLength(1)

    expect((await sendDeploy(w, t.next.input)).result).toEqual(REPLAYED)
    expect(w.docker.model().builds[t.builds]!.ended).toBe("stopped")
    await expectRestarted(t)
  }, 120_000)

  test("a runner killed between K17 and the client's start: building set, no client; the next deploy clears it", async () => {
    const t = await earlier()
    const { w } = t
    // B1's first call to Docker, the look for a leftover under the key's tag, waits.
    w.watch.hold("image")
    const s = startNext(t, w.watch.path)
    await waitFor(w.watch.held, "B1's first call to Docker", START_MS)
    expect(stateOf(w.home).lastSequence).toEqual({ [APP]: 3 })
    expect(buildingOf(t)).toMatchObject({
      phase: "building",
      keys: [t.key],
      stopped: null,
    })
    expect(readdirSync(join(w.home, "building", APP)).sort()).toEqual(
      t.next.fingerprints
    )
    const held = w.docker.calls().length
    await killRunner(s)
    await letGo(t, held, "image inspect ")

    expect((await sendDeploy(w, t.next.input)).result).toEqual(REPLAYED)
    expect(w.docker.model().builds).toHaveLength(t.builds)
    await expectRestarted(t)
  }, 120_000)

  test("a runner killed after its build finished and tagged the image: the next deploy removes the image no record names", async () => {
    const t = await earlier()
    const { w } = t
    // Slow enough to hold the call after it.
    w.docker.script({ nextBuilds: [{ pauseMs: 300 }] })
    const s = startNext(t, w.watch.path)
    await waitFor(() => builtSince(w, t.builds), "the build's start", START_MS)
    // The next call to `image` is RB11's look at the image the build tagged.
    w.watch.hold("image")
    await waitFor(w.watch.held, "the look at the image", START_MS)
    expect(w.docker.model().builds[t.builds]!.ended).toBe("built")
    const made = imageOf(w, t.key)
    expect(made).toBeDefined()
    expect(buildingOf(t)).toMatchObject({ phase: "building", keys: [t.key] })
    const held = w.docker.calls().length
    await killRunner(s)
    await letGo(t, held, "image inspect ")

    const from = w.docker.calls().length
    expect((await sendDeploy(w, t.next.input)).result).toEqual(REPLAYED)
    const asked = callsSince(w, from)
    expect(asked).toContain(`image rm ${tagOf(t.key)}`)
    expect(asked.some((args) => args.startsWith("image rm -f"))).toBe(false)
    expect(asked.some((args) => args.startsWith(BUILD))).toBe(false)
    await expectRestarted(t)
  }, 120_000)

  test("a record that ignores the stop: busy with phase stopping through the 120-second wait; after 10 minutes the next deploy goes on, its ref file stale until the record ends", async () => {
    const t = await earlier()
    const { w } = t
    w.docker.script({
      nextBuilds: [{ outlivesReader: true, recordRuns: "forever" }],
    })
    const s = startNext(t)
    await atRunStep(s)
    const client = w.docker.model().builds[t.builds]!
    await killRunner(s)

    // The next request that takes D, in this process, its 120-second wait passed in short.
    process.env.ZEKNO_DOCKER = w.docker.path
    process.env.ZEKNO_RUNNER_UNPACKED = w.unpacked
    const release = acquireLock(w.home)!
    let busy: Record<string, unknown> | undefined
    try {
      const state = readRunnerState(
        JSON.parse(readFileSync(join(w.home, "state.json"), "utf8"))
      )
      const restarting = restart(w.home, state, {
        procRoot: w.docker.procRoot,
        waitMs: 3000,
        everyMs: 200,
      })
      await waitFor(
        () => buildingOf(t)?.phase === "stopping",
        "the stop written",
        START_MS
      )
      // A deploy sent meanwhile is told busy, with the build stopping.
      busy = (await sendDeploy(w, t.next.input)).result
      expect(await restarting).toEqual({ cleared: false, stale: 0 })
    } finally {
      release()
    }
    expect(busy).toEqual({
      outcome: "refused",
      reason: "busy",
      building: {
        app: APP,
        seconds: expect.any(Number),
        limit: 600,
        phase: "stopping",
      },
    })
    // The client stopped; its record still runs, so `building` and the ref file stay.
    expect(isAlive(client.pid)).toBe(false)
    expect(buildingOf(t)).toMatchObject({
      phase: "stopping",
      stopped: expect.any(String),
    })
    expect(refsNow(w.home)).toHaveLength(1)
    expect(
      w.docker.records().find((each) => each.ref === client.ref)!.status
    ).toBe("Running")
    expect(existsSync(join(w.home, "building", APP))).toBe(true)

    // Ten minutes later, as item 28 (b) counts them from the stop.
    changeState(w.home, (state) => {
      const building = state.building as { stopped: string }
      building.stopped = new Date(Date.now() - 11 * 60_000).toISOString()
    })
    expect((await sendDeploy(w, t.next.input)).result).toEqual(REPLAYED)
    await expectRestarted(t, 1)
    expect((await askRunner(w, "builder")).stale).toBe(1)

    // Once the record ends, the next deploy removes it: a rollback to deploy 2's build, which builds nothing.
    changeDocker(w, (model) => {
      for (const record of model.records) record.runsFor = 0
    })
    const back = await deployOf(w, { previous: 3, staged: false })
    expect(back.keys).toEqual([t.running])
    const from = w.docker.calls().length
    expect((await sendDeploy(w, back.input)).result).toEqual({
      outcome: "started",
      app: APP,
      sequence: 4,
    })
    expect(callsSince(w, from)).toContain(
      `buildx history rm --builder default ${client.ref}`
    )
    expect(refsNow(w.home)).toEqual([])
    expect(w.docker.records().every((each) => each.deleted)).toBe(true)
    expect((await askRunner(w, "builder")).stale).toBe(0)
    expect(strays(w)).toEqual([])
  }, 120_000)
})

describe("Docker's record whose removal failed (RB12)", () => {
  test("a removal scripted to fail at B2 keeps its ref file, builder counts it, and the next deploy removes the record first", async () => {
    const w = await ready()
    worlds.push(w)
    w.docker.script({ historyRmFails: 1 })
    const first = await deployOf(w)
    expect((await sendDeploy(w, first.input)).result).toEqual({
      outcome: "started",
      app: APP,
      sequence: 2,
    })
    const [record] = w.docker.records()
    expect(record).toMatchObject({ status: "Completed" })
    expect(record!.deleted).toBeUndefined()
    expect(refsNow(w.home).map((ref) => ref.id)).toEqual([record!.ref])
    expect((await askRunner(w, "builder")).stale).toBe(1)

    const from = w.docker.calls().length
    const second = await deployOf(w, { previous: 2, files: code(2) })
    expect((await sendDeploy(w, second.input)).result).toEqual({
      outcome: "started",
      app: APP,
      sequence: 3,
    })
    const asked = callsSince(w, from)
    const removal = asked.indexOf(
      `buildx history rm --builder default ${record!.ref}`
    )
    expect(removal).toBeGreaterThan(-1)
    expect(removal).toBeLessThan(
      asked.findIndex((args) => args.startsWith(BUILD))
    )
    expect(refsNow(w.home)).toEqual([])
    expect(w.docker.records().every((each) => each.deleted)).toBe(true)
    expect((await askRunner(w, "builder")).stale).toBe(0)
    expect(strays(w)).toEqual([])
  }, 120_000)
})
