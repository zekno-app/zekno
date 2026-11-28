/**
 * The team list during a deploy that builds (specs/016-build-from-source,
 * T096; contracts/runner.md, "Tests" fourth bullet, RB10, RB3 B3, RB16
 * `team_changed`; FR-044), against the real runner program in a session,
 * with the stand-in for Docker and RB10's own bounds (a look every 5
 * seconds, 2 seconds' grace):
 *
 * - a `sync` from a second process during a build that removes the signer
 *   stops the client within 10 seconds: `team_changed` with the team list's
 *   version, no `up`, the running app's containers and route as they were,
 *   no image of the deploy left;
 * - a `sync` that removes the member who set a secret the deploy lists ends
 *   the same way, during a build, and after the last build, before U;
 * - a `sync` that changes nothing the deploy used lets the build go on.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { builtImageName } from "@workspace/core"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { answerOf, stateOf } from "../support/build-checks"
import { strayTags } from "../support/docker/model"
import { runner, waitFor } from "../support/helpers"
import { configText } from "../support/routes"
import {
  APP,
  buildUnderWay,
  cleanUp,
  deployThatBuilds,
  heldDocker,
  heldNow,
  startDeploy,
  teamWorld,
  withoutMember,
  type Team,
  type TeamWorld,
} from "../support/team-locks"

afterEach(cleanUp)

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

/** What a deploy that never reaches U must leave of the running app: its containers, its route, the proxy's file, its Compose text. */
const runningApp = (w: TeamWorld) => ({
  containers: w.docker.model().containers,
  routes: stateOf(w.home).routes,
  proxy: configText(w.home),
  compose: readFileSync(join(w.home, "apps", APP, "compose.yaml"), "utf8"),
})

/** A `sync` of `team` through the real runner program, one-shot, as a second process; its answer and when it came. */
async function syncTo(w: TeamWorld, team: Team) {
  const { json } = await runner(w.home, w.docker.path, "sync", {
    rosters: team.rosters,
  })
  return { json, at: Date.now() }
}

/** The `build` events, without the builder's lines. */
const buildStates = (events: Record<string, unknown>[]) =>
  events.filter((each) => each.event === "build")

/**
 * What every deploy refused by a team list change after its number leaves:
 * the number used, `building` cleared, `last` `build_failed` with
 * `team_changed`, nothing recorded, no `up` and nothing of the proxy among
 * the calls it made, the running app as it was, no image of the deploy.
 */
function endedByTheTeam(
  w: TeamWorld,
  key: string,
  calls: number,
  before: ReturnType<typeof runningApp>
) {
  const state = stateOf(w.home)
  expect(state.lastSequence).toEqual({ [APP]: 2 })
  expect(state.building).toBeNull()
  expect((state.builds as Record<string, unknown>)[APP]).toEqual({
    running: null,
    images: [],
    deploys: [],
    drop: [],
    fresh: [],
    last: {
      sequence: 2,
      outcome: "build_failed",
      reason: "team_changed",
      at: expect.stringMatching(ISO),
    },
  })
  const kept = join(w.home, "kept", APP)
  expect(existsSync(kept) ? readdirSync(kept) : []).toEqual([])
  const made = w.docker
    .calls()
    .slice(calls)
    .map((call) => call.args)
  for (const args of made) {
    expect(args.startsWith("compose ")).toBe(false)
    expect(args.startsWith("network ")).toBe(false)
    expect(args.startsWith("run ")).toBe(false)
    expect(args.startsWith("exec ")).toBe(false)
  }
  expect(runningApp(w)).toEqual(before)
  expect(
    w.docker.model().images.filter((each) => each.tag.includes(key))
  ).toEqual([])
  expect(strayTags(w.docker.model(), state as never)).toEqual([])
  return made
}

describe("a sync during a build (RB10's team list watch)", () => {
  test("that removes the signer: the client stopped within 10 seconds, team_changed with the team list's version, no `up`, the running app untouched, no image left", async () => {
    const w = await teamWorld()
    const before = runningApp(w)
    const bea = await deployThatBuilds(w, w.team, {
      signer: w.bea,
      setter: w.signer,
    })
    w.docker.script({ build: { hang: true } })
    const calls = w.docker.calls().length
    const s = startDeploy(w, w.docker.path, bea.input)
    await waitFor(() => buildUnderWay(w.docker), "the build", 30_000)

    const without = await withoutMember(w.team, w.signer, "Bea")
    const synced = await syncTo(w, without)
    expect(synced.json).toEqual({ outcome: "ok" })
    // Asked to stop at the next look, 5 seconds apart at most, and gone at once.
    await waitFor(
      () => w.docker.model().builds[0]!.ended === "stopped",
      "the client's stop",
      10_000
    )
    const [record] = w.docker.records()
    expect(Date.parse(record!.stoppedAt!) - synced.at).toBeLessThan(10_000)

    const { result, events } = await answerOf(s)
    expect((await s.close()).code).toBe(0)
    expect(result).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: {
        key: bea.key,
        reason: "team_changed",
        team: { version: without.trust.version },
      },
    })
    expect(buildStates(events)).toEqual([
      { event: "build", key: bea.key, state: "building" },
      { event: "build", key: bea.key, state: "failed" },
    ])
    expect(events.some((each) => each.event === "build_error")).toBe(false)
    const made = endedByTheTeam(w, bea.key, calls, before)
    // Docker's record of the stopped build waited for, then removed.
    expect(made.some((args) => args.startsWith("buildx history rm "))).toBe(
      true
    )
    expect(stateOf(w.home).team).toEqual(without.trust)
  }, 90_000)

  test("that removes the member who set a secret the deploy lists: the same end, though the signer stays", async () => {
    const w = await teamWorld()
    const before = runningApp(w)
    const ada = await deployThatBuilds(w, w.team, {
      signer: w.signer,
      setter: w.bea,
    })
    w.docker.script({ build: { hang: true } })
    const calls = w.docker.calls().length
    const s = startDeploy(w, w.docker.path, ada.input)
    await waitFor(() => buildUnderWay(w.docker), "the build", 30_000)

    const without = await withoutMember(w.team, w.signer, "Bea")
    const synced = await syncTo(w, without)
    expect(synced.json).toEqual({ outcome: "ok" })
    await waitFor(
      () => w.docker.model().builds[0]!.ended === "stopped",
      "the client's stop",
      10_000
    )

    const { result, events } = await answerOf(s)
    expect((await s.close()).code).toBe(0)
    expect(result).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: {
        key: ada.key,
        reason: "team_changed",
        team: { version: without.trust.version },
      },
    })
    expect(buildStates(events)).toEqual([
      { event: "build", key: ada.key, state: "building" },
      { event: "build", key: ada.key, state: "failed" },
    ])
    endedByTheTeam(w, ada.key, calls, before)
  }, 90_000)

  test("that changes nothing the deploy used (another deployer removed): the build goes on past the next look, B3 records it, the deploy starts", async () => {
    const w = await teamWorld()
    const bea = await deployThatBuilds(w, w.team, {
      signer: w.bea,
      setter: w.bea,
    })
    // Six steps 2.5 seconds apart: the build outlives more than one look after the sync.
    w.docker.script({ build: { pauseMs: 2500 } })
    const s = startDeploy(w, w.docker.path, bea.input)
    await waitFor(() => buildUnderWay(w.docker), "the build", 30_000)

    const without = await withoutMember(w.team, w.signer, "Cy")
    const synced = await syncTo(w, without)
    expect(synced.json).toEqual({ outcome: "ok" })

    const { result, events } = await answerOf(s)
    expect((await s.close()).code).toBe(0)
    expect(result).toEqual({ outcome: "started", app: APP, sequence: 2 })
    expect(buildStates(events)).toEqual([
      { event: "build", key: bea.key, state: "building" },
      { event: "build", key: bea.key, state: "built" },
    ])
    // The client ran to its end, a whole look after the team list changed.
    const [run] = w.docker.model().builds
    expect(run!.ended).toBe("built")
    const [record] = w.docker.records()
    expect(Date.parse(record!.completedAt!) - synced.at).toBeGreaterThan(5000)
    const state = stateOf(w.home)
    expect(state.team).toEqual(without.trust)
    expect(state.building).toBeNull()
    expect((state.builds as Record<string, unknown>)[APP]).toMatchObject({
      running: 2,
      images: [{ key: bea.key }],
      last: { sequence: 2, outcome: "built", reason: null },
    })
    expect(
      w.docker.calls().some((call) => call.args.startsWith("compose "))
    ).toBe(true)
  }, 120_000)
})

describe("a sync after the last build, before U (B3)", () => {
  test("that removes the member who set a secret the deploy lists: team_changed with the team list's version, no `up`, the image the build made removed, nothing recorded", async () => {
    const w = await teamWorld()
    const before = runningApp(w)
    const ada = await deployThatBuilds(w, w.team, {
      signer: w.signer,
      setter: w.bea,
    })
    const docker = heldDocker(w.docker.path)
    // B2's removal of Docker's record: the build has ended, B3 has not run.
    docker.hold("buildx history rm ")
    const calls = w.docker.calls().length
    const s = startDeploy(w, docker.path, ada.input)
    expect((await heldNow(docker)).stateLock).toBe(false)
    const tag = builtImageName(APP, ada.key)
    expect(w.docker.model().images.map((each) => each.tag)).toContain(tag)

    const without = await withoutMember(w.team, w.signer, "Bea")
    expect((await syncTo(w, without)).json).toEqual({ outcome: "ok" })
    await docker.go()

    const { result, events } = await answerOf(s)
    expect((await s.close()).code).toBe(0)
    expect(result).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: {
        key: ada.key,
        reason: "team_changed",
        team: { version: without.trust.version },
      },
    })
    // The build itself succeeded; B3 refused what it made.
    expect(buildStates(events)).toEqual([
      { event: "build", key: ada.key, state: "building" },
      { event: "build", key: ada.key, state: "built" },
    ])
    const made = endedByTheTeam(w, ada.key, calls, before)
    expect(made).toContain(`image rm ${tag}`)
  }, 90_000)
})
