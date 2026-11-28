/**
 * The two locks under a deploy that builds (specs/016-build-from-source,
 * T097; contracts/runner.md, "Tests" third bullet, RB1, RB3; plan.md,
 * "Risks", a team list update that waits for the state lock), against the
 * real runner program in a session, with the stand-in for Docker behind a
 * wrapper that holds one call until the test lets it go:
 *
 * - `sync` and `pack` are answered during a build, each with the state
 *   lock's own 120-second wait; a deploy of another app is told `busy` with
 *   the build and its phase;
 * - with Docker held at each call in turn (its facts, the disk, an image's
 *   inspect, the build, the image's removal, the build's record, `up`, the
 *   cache prune), `<home>/state.lock` is absent during every call but
 *   version 1 `apply`'s, and a `sync` from another process lands at each,
 *   its wait for the state lock passed in short;
 * - a deploy sent again after `pack_mismatch` finds its pieces gone and is
 *   `pack_missing`, while a `sync` sent meanwhile lands.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { builtImageName, generateServerKeyPair } from "@workspace/core"
import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"

import { sync } from "../../src/commands/commands"
import {
  answerOf,
  buildingFolder,
  ready,
  stage,
  stateOf,
  withBuild,
} from "../support/build-checks"
import { packOf, project, sealAll } from "../support/code-packs"
import { strayTags } from "../support/docker/model"
import { buildDeployV2, deployV2, olderState } from "../support/deploy-v2"
import {
  buildDeploy,
  runner,
  session,
  tempDir,
  world,
} from "../support/helpers"
import { buildingDeploy, packRequest } from "../support/pack-staging"
import {
  APP,
  cleanUp,
  deployThatBuilds,
  heldDocker,
  heldNow,
  nextTeam,
  startDeploy,
  tracked,
  type HeldCall,
  type Team,
} from "../support/team-locks"

afterEach(cleanUp)

/** The state lock's wait, passed in short: a held lock answers `busy` in seconds, not after 120. */
const SHORT = { waitMs: 5000 }

const stateLockIn = (home: string) => join(home, "state.lock")

/** A `sync` of `team` from this process, which is not the runner's, its wait for the state lock passed in short. */
const syncShort = (home: string, team: Team) =>
  sync(home, JSON.stringify({ rosters: team.rosters }), SHORT)

describe("requests answered during a build (RB1)", () => {
  test("`pack` and `sync` are answered while the client runs, each with the state lock's own wait; a deploy of another app is busy with the build, in phase building, then starting", async () => {
    const w = await ready()
    tracked(w.docker)
    const docker = heldDocker(w.docker.path)
    const built = await withBuild(w)
    stage(w, built.envelope, 1, built.pieces)
    // The client is started and held before it reaches the stand-in: the runner is in B1, under its watches.
    docker.hold("buildx build --builder ")
    const s = startDeploy(w, docker.path, built.input)
    expect((await heldNow(docker)).stateLock).toBe(false)
    expect(existsSync(stateLockIn(w.home))).toBe(false)
    expect(stateOf(w.home).building).toMatchObject({
      app: APP,
      sequence: 2,
      phase: "building",
    })

    // `pack`, in a session of its own: a piece of the first deploy of `api`, made under the team list in force.
    let team: Team = { trust: w.newer.trust, rosters: w.newer.rosters }
    const api = await buildingDeploy(
      { ...w, trust: team.trust },
      { app: "api" }
    )
    const packing = session(w.home, w.docker.path)
    const piece = api.pieces[0]!
    expect(
      (await packing.request(packRequest(api.envelope, piece.sealed))).result
    ).toEqual({ staged: piece.fingerprint })
    expect((await packing.close()).code).toBe(0)
    expect(readdirSync(join(w.home, "packs", "api"))).toContain(
      piece.fingerprint
    )

    // `sync`, one-shot: lands, though the build goes on.
    team = await nextTeam(team, w.signer)
    expect(
      (
        await runner(w.home, w.docker.path, "sync", {
          rosters: team.rosters,
        })
      ).json
    ).toEqual({ outcome: "ok" })
    expect(stateOf(w.home).team).toEqual(team.trust)

    // A deploy of `api`: busy at once, with web's build.
    const forApi = {
      rosters: team.rosters,
      ...(await buildDeployV2({
        trust: team.trust,
        serverId: w.serverId,
        signer: w.signer,
        previous: 0,
        app: "api",
      })),
    }
    const busyIn = (phase: string) => ({
      events: [],
      result: {
        outcome: "refused",
        reason: "busy",
        building: { app: APP, seconds: expect.any(Number), limit: 600, phase },
      },
    })
    expect(await deployV2(w, forApi)).toEqual(busyIn("building"))

    // Held again at `up`: B3 has recorded the build, the phase is starting.
    docker.hold("compose -p zekno-web ")
    await docker.go()
    expect((await heldNow(docker)).stateLock).toBe(false)
    expect(await deployV2(w, forApi)).toEqual(busyIn("starting"))
    await docker.go()

    const { result } = await answerOf(s)
    expect((await s.close()).code).toBe(0)
    expect(result).toEqual({ outcome: "started", app: APP, sequence: 2 })
    const state = stateOf(w.home)
    expect(state.team).toEqual(team.trust)
    expect(state.lastSequence).toEqual({ [APP]: 2 })
    expect(state.building).toBeNull()
    expect(w.docker.calls().every((call) => !call.stateLock)).toBe(true)
    // If either lock were held through the build, `sync` and `pack` would wait 120 seconds and answer `busy`.
  }, 300_000)
})

describe("Docker held at each call in turn (RB1: no Docker call under the state lock)", () => {
  test("`<home>/state.lock` is absent during every call but version 1 `apply`'s, and a `sync` from another process lands while each is held", async () => {
    const w = await world()
    tracked(w.docker)
    // `old`, an app runner 0.1.0 left: it still takes version 1 deploys.
    olderState(w.home, { old: 1 })
    let team: Team = { trust: w.trust, rosters: w.rosters }
    const first = await buildDeployV2({
      trust: team.trust,
      serverId: w.serverId,
      signer: w.signer,
      previous: 0,
    })
    expect(
      (await deployV2(w, { rosters: team.rosters, ...first })).result
    ).toEqual({ outcome: "started", app: APP, sequence: 1 })
    w.docker.script({ docker: { dockerRootDir: tempDir("docker-root") } })
    const where = { home: w.home, unpacked: tempDir("unpacked") }
    const docker = heldDocker(w.docker.path)
    const seen: HeldCall[] = []

    /** Waits for the held call, then lands a newer team list from this process while it is held. */
    const syncWhileHeld = async () => {
      seen.push(await heldNow(docker))
      expect(existsSync(stateLockIn(w.home))).toBe(false)
      team = await nextTeam(team, w.signer)
      expect(await syncShort(w.home, team)).toEqual({ outcome: "ok" })
      expect(stateOf(w.home).team).toEqual(team.trust)
    }

    // Before the number: Docker's facts (K14b), then the disk (K14c). The team lists that landed are newer
    // than the one the deploy was made under, so K17 refuses it, and no number is used.
    const early = await deployThatBuilds(w, team, {
      signer: w.signer,
      setter: w.signer,
      routes: [],
    })
    docker.hold("version --format json")
    const refusedAt17 = startDeploy(where, docker.path, early.input)
    await syncWhileHeld()
    docker.hold("info --format {{.DockerRootDir}}")
    await docker.go()
    await syncWhileHeld()
    await docker.go()
    expect((await answerOf(refusedAt17)).result).toEqual({
      outcome: "refused",
      reason: "stale_team",
    })
    expect((await refusedAt17.close()).code).toBe(0)
    expect(stateOf(w.home).lastSequence).toEqual({ old: 1, [APP]: 1 })
    expect(existsSync(join(w.home, "building", APP))).toBe(false)

    // After the number, made under the newest team list, with a tag left under its key: each call held in turn.
    const late = await deployThatBuilds(w, team, {
      signer: w.signer,
      setter: w.signer,
      routes: [],
    })
    const tag = builtImageName(APP, late.key)
    const leftover = w.docker.image(tag)
    const holds = [
      "image inspect --format {{.Id}} zekno.invalid/",
      "image rm zekno.invalid/",
      "buildx build --builder ",
      "image inspect --format {{.Id}} {{.Architecture}} zekno.invalid/",
      "buildx history rm ",
      "compose -p zekno-web ",
      "buildx prune --builder ",
    ]
    docker.hold(holds[0]!)
    const built = startDeploy(where, docker.path, late.input)
    for (const next of [...holds.slice(1), undefined]) {
      await syncWhileHeld()
      if (next !== undefined) docker.hold(next)
      await docker.go()
    }
    expect((await answerOf(built)).result).toEqual({
      outcome: "started",
      app: APP,
      sequence: 2,
    })
    expect((await built.close()).code).toBe(0)

    // K14a's inspect, for the same build sent again under the newest team list: kept, so it is Docker's one
    // call before the number. A team list lands while it is held, and K17 refuses the deploy.
    const again = await deployThatBuilds(w, team, {
      signer: w.signer,
      setter: w.signer,
      previous: 2,
      routes: [],
      secret: late.secret,
    })
    expect(again.key).toBe(late.key)
    docker.hold(`image inspect --format {{.Id}} ${tag}`)
    const kept = startDeploy(where, docker.path, again.input)
    await syncWhileHeld()
    await docker.go()
    expect((await answerOf(kept)).result).toEqual({
      outcome: "refused",
      reason: "stale_team",
    })
    expect((await kept.close()).code).toBe(0)
    expect(stateOf(w.home).lastSequence).toEqual({ old: 1, [APP]: 2 })

    // Each call was held, in this order, and found no state lock.
    const order = [
      "version --format json",
      "info --format {{.DockerRootDir}}",
      ...holds,
      `image inspect --format {{.Id}} ${tag}`,
    ]
    expect(seen).toHaveLength(order.length)
    for (const [index, call] of seen.entries()) {
      expect(call.args.startsWith(order[index]!)).toBe(true)
      expect(call.stateLock).toBe(false)
    }
    // The leftover went before the build; the new image is recorded.
    const image = w.docker.model().images.find((each) => each.tag === tag)!
    expect(image.id).not.toBe(leftover.id)
    const state = stateOf(w.home)
    expect(state.team).toEqual(team.trust)
    expect(strayTags(w.docker.model(), state as never)).toEqual([])

    // A version 1 `apply` of `old`: the one request that calls Docker under the state lock.
    const v1 = await buildDeploy({
      trust: team.trust,
      serverId: w.serverId,
      signer: w.signer,
      sequence: 2,
      app: "old",
    })
    expect(
      (
        await runner(w.home, w.docker.path, "apply", {
          rosters: team.rosters,
          deploy: v1,
        })
      ).json
    ).toEqual({ outcome: "started", app: "old", sequence: 2 })

    const calls = w.docker.calls()
    expect(calls.length).toBeGreaterThan(seen.length)
    const underTheLock = calls.filter((call) => call.stateLock)
    expect(underTheLock).toHaveLength(1)
    expect(underTheLock[0]!.args).toStartWith("compose -p zekno-old -f ")
    expect(underTheLock[0]!.args).toEndWith(
      " up -d --remove-orphans --no-build"
    )
  }, 300_000)
})

describe("a deploy sent again after pack_mismatch (RB3 K14d)", () => {
  test("finds its pieces gone and is pack_missing, while a `sync` sent meanwhile lands", async () => {
    const w = await ready()
    tracked(w.docker)
    const docker = heldDocker(w.docker.path)
    const { input, envelope, pieces } = await withBuild(w)
    // The deploy lists the honest pieces; the bytes under their names were sealed for another server.
    const elsewhere = sealAll(
      packOf(project()).tar,
      generateServerKeyPair().publicKey
    )
    stage(
      w,
      envelope,
      1,
      pieces.map((piece, index) => ({
        fingerprint: piece.fingerprint,
        sealed: elsewhere[index]!.sealed,
      }))
    )
    const first = startDeploy(w, docker.path, input)
    expect((await answerOf(first)).result).toEqual({
      outcome: "refused",
      reason: "pack_mismatch",
    })
    expect((await first.close()).code).toBe(0)
    expect(readdirSync(join(w.home, "packs", APP))).toEqual(["deploy.json"])
    expect(existsSync(buildingFolder(w))).toBe(false)

    // Sent again, and held at its first Docker call, past K4 to K14: a sync from another process lands meanwhile.
    docker.hold("version --format json")
    const again = startDeploy(w, docker.path, input)
    expect((await heldNow(docker)).stateLock).toBe(false)
    const team = await nextTeam(
      { trust: w.newer.trust, rosters: w.newer.rosters },
      w.signer
    )
    expect(await syncShort(w.home, team)).toEqual({ outcome: "ok" })
    expect(stateOf(w.home).team).toEqual(team.trust)
    await docker.go()
    expect((await answerOf(again)).result).toEqual({
      outcome: "refused",
      reason: "pack_missing",
      missing: {
        pieces: pieces.map((piece) => piece.fingerprint).sort(),
        images: [],
      },
    })
    expect((await again.close()).code).toBe(0)
    expect(stateOf(w.home).lastSequence).toEqual({ [APP]: 1 })
    expect(existsSync(buildingFolder(w))).toBe(false)
    expect(w.docker.calls().every((call) => !call.stateLock)).toBe(true)
  }, 120_000)
})
