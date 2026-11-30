/**
 * The disk and team list watches (specs/016-build-from-source, T083;
 * contracts/runner.md RB10, RB6; FR-040, FR-044): during a build the disk is
 * read every few seconds against the floor, and `state.json` without a lock,
 * its team lists held to those K17 checked; a deploy no longer allowed, or a
 * disk below the floor, stops the build. A team list change that keeps the
 * signer lets it go on. Before each build the team list watch runs alone.
 * Docker is the stand-in (`test/support/docker/`); the disk is a stand-in
 * `statfs`; the bounds are milliseconds.
 */
import { afterEach, beforeAll, describe, expect, test } from "bun:test"
import { LIMITS, proposeRoster } from "@workspace/core"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { teamAllows, watchBuild } from "../../src/builder/watch"
import type { StatFs } from "../../src/disk/free"
import type { BuildWorld } from "../support/docker/build-client"
import {
  changeTeam,
  disk,
  fakeClient,
  makeTeam,
  place,
  plenty,
  startClient,
  stateOf,
  stopClients,
  teamWatch,
  TOKEN,
  withNewMember,
  withoutSigner,
  type Team,
} from "./watch-world"

const FLOOR = LIMITS.diskFloorBytes

const saved = process.env.ZEKNO_DOCKER
afterEach(() => {
  if (saved === undefined) delete process.env.ZEKNO_DOCKER
  else process.env.ZEKNO_DOCKER = saved
  stopClients()
})

let team: Team
beforeAll(async () => {
  team = await makeTeam()
})

/** The watch's input for a hanging stand-in build in `w`, every 100 ms. */
const inputOf = (
  w: BuildWorld,
  client: Parameters<typeof watchBuild>[0]["client"],
  limitMs: number,
  statfs: StatFs = plenty()
) => ({
  dir: w.home,
  run: TOKEN,
  client,
  startedAt: Date.now(),
  limitMs,
  places: [w.home, join(w.home, "buildx")],
  statfs,
  team: teamWatch(team),
  bounds: { everyMs: 100, graceMs: 1000, waitMs: 5000, lookEveryMs: 100 },
})

describe("the disk watch (RB6, RB10)", () => {
  test("a disk falling below the floor stops the build: out_of_disk; until then it goes on, exactly at the floor too", async () => {
    const w = place(team, { hang: true })
    const { child, client } = await startClient(w)
    let free = FLOOR
    const statfs = disk(() => free)
    setTimeout(() => {
      free = FLOOR - 4096
    }, 500)
    const input = inputOf(w, client, 60_000, statfs)

    expect(await watchBuild(input)).toMatchObject({
      outcome: "stopped",
      reason: "out_of_disk",
      settled: true,
    })
    expect(Date.now() - input.startedAt).toBeGreaterThanOrEqual(500)
    expect(await child.exited).toBe(130)
    expect(stateOf(w).building).toMatchObject({ phase: "stopping" })
    // Every place read at each look, several looks before the fall.
    expect(statfs.readings()).toBeGreaterThanOrEqual(4)
    expect(statfs.readings() % 2).toBe(0)
  }, 60_000)

  test("with the contract's bounds the disk is read every second, not every 5 seconds (security review S1-4)", async () => {
    const w = place(team)
    const fake = fakeClient()
    const input = {
      ...inputOf(
        w,
        fake.client,
        60_000,
        disk(() => FLOOR - 4096)
      ),
      bounds: { graceMs: 100, waitMs: 1000, lookEveryMs: 100 },
    }
    const started = Date.now()
    expect(await watchBuild(input)).toMatchObject({
      outcome: "stopped",
      reason: "out_of_disk",
    })
    const took = Date.now() - started
    expect(took).toBeGreaterThanOrEqual(1000)
    expect(took).toBeLessThan(4000)
  }, 30_000)

  test("with the contract's bounds the team list is still read every 5 seconds, the disk at each second before (security review S1-4)", async () => {
    const w = place(team)
    changeTeam(w, await withoutSigner(team))
    const fake = fakeClient()
    const statfs = plenty()
    const input = {
      ...inputOf(w, fake.client, 60_000, statfs),
      bounds: { graceMs: 100, waitMs: 1000, lookEveryMs: 100 },
    }
    const started = Date.now()
    expect(await watchBuild(input)).toMatchObject({
      outcome: "stopped",
      reason: "team_changed",
    })
    expect(Date.now() - started).toBeGreaterThanOrEqual(5000)
    // Two places at each look: at least the looks of seconds 1 to 4, and the one at 5.
    expect(statfs.readings()).toBeGreaterThanOrEqual(8)
  }, 30_000)

  test("a place that cannot be read counts as no free space: out_of_disk at the first look", async () => {
    const w = place(team, { hang: true })
    const { client } = await startClient(w)
    const input = {
      ...inputOf(w, client, 60_000),
      places: [w.home, undefined],
    }
    expect(await watchBuild(input)).toMatchObject({
      outcome: "stopped",
      reason: "out_of_disk",
    })
  }, 60_000)
})

describe("the team list watch (RB10, CO9)", () => {
  test("a team list change that removes the signer stops the build: team_changed", async () => {
    const w = place(team, { hang: true })
    const removed = await withoutSigner(team)
    const { child, client } = await startClient(w)
    setTimeout(() => changeTeam(w, removed), 500)
    const input = inputOf(w, client, 60_000)

    expect(await watchBuild(input)).toMatchObject({
      outcome: "stopped",
      reason: "team_changed",
      settled: true,
    })
    expect(Date.now() - input.startedAt).toBeGreaterThanOrEqual(500)
    expect(await child.exited).toBe(130)
    const state = stateOf(w)
    expect(state.team).toEqual(removed)
    expect(state.building).toMatchObject({ phase: "stopping", run: TOKEN })
  }, 60_000)

  test("a team list change that keeps the signer lets the build go on: it ends by itself, or at its limit", async () => {
    const w = place(team, { hang: true })
    const added = await withNewMember(team)
    const { child, client } = await startClient(w)
    setTimeout(() => changeTeam(w, added), 300)
    const input = inputOf(w, client, 1500)

    expect(await watchBuild(input)).toMatchObject({
      outcome: "stopped",
      reason: "time_limit",
    })
    // Not stopped at the change: only at its limit, well after it.
    expect(Date.now() - input.startedAt).toBeGreaterThanOrEqual(1500)
    expect(await child.exited).toBe(130)
    expect(stateOf(w).team).toEqual(added)
  }, 60_000)

  test("the time limit comes before the other watches when both hold (RB16's order)", async () => {
    const w = place(team, { hang: true })
    changeTeam(w, await withoutSigner(team))
    const { client } = await startClient(w)
    const input = {
      ...inputOf(
        w,
        client,
        0,
        disk(() => 0)
      ),
      bounds: { everyMs: 0, graceMs: 1000, waitMs: 5000, lookEveryMs: 100 },
    }
    expect(await watchBuild(input)).toMatchObject({ reason: "time_limit" })
  }, 60_000)

  test("below the floor comes before team_changed when both hold at one look", async () => {
    const w = place(team, { hang: true })
    changeTeam(w, await withoutSigner(team))
    const { client } = await startClient(w)
    expect(
      await watchBuild(
        inputOf(
          w,
          client,
          60_000,
          disk(() => 0)
        )
      )
    ).toMatchObject({ reason: "out_of_disk" })
  }, 60_000)
})

describe("teamAllows, before each build", () => {
  test("the lists K17 checked: allowed, with no check needed", () => {
    const w = place(team)
    expect(teamAllows(w.home, teamWatch(team))).toBe(true)
  })

  test("the signer removed: not allowed; a member added: allowed", async () => {
    const w = place(team)
    changeTeam(w, await withoutSigner(team))
    expect(teamAllows(w.home, teamWatch(team))).toBe(false)
    changeTeam(w, await withNewMember(team))
    expect(teamAllows(w.home, teamWatch(team))).toBe(true)
  })

  test("the signer made a deployer still deploys; the server dropped from the lists does not", async () => {
    const w = place(team)
    const demoted = await proposeRoster({
      trust: team.trust,
      members: team.trust.members.map((member) =>
        member.publicKey === team.ada.publicKey
          ? { ...member, role: "deployer" as const }
          : member
      ),
      signer: team.bea,
    })
    changeTeam(w, demoted.trust)
    expect(teamAllows(w.home, teamWatch(team))).toBe(true)
    const serverless = await proposeRoster({
      trust: team.trust,
      servers: [],
      signer: team.bea,
    })
    changeTeam(w, serverless.trust)
    expect(teamAllows(w.home, teamWatch(team))).toBe(false)
  })

  test("a state that does not read stops nothing here: B3 reads it again under S", () => {
    const w = place(team)
    writeFileSync(join(w.home, "state.json"), "{")
    expect(teamAllows(w.home, teamWatch(team))).toBe(true)
  })
})
