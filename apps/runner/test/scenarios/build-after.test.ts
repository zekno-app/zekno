/**
 * B3, after the builds succeed (specs/016-build-from-source, T087;
 * contracts/runner.md RB3 B3, RB12; core.md CO9, CO13, CO14; FR-021a,
 * FR-044, FR-061, FR-066), against the real runner program and the stand-in
 * for Docker:
 *
 * - the state after a build: the image with the deploy's entry, `last`
 *   `built`, phase `starting` when `up` runs, the build's record in
 *   `kept/`, Docker's record removed, nothing of the build left;
 * - a `sync` that lands after the last build and removes the signer:
 *   `team_changed` with the team list's version, no `up`, nothing recorded
 *   and no image left;
 * - a fresh build records its generation, and a later deploy whose key
 *   carries that number is reused.
 */
import { describe, expect, test } from "bun:test"
import {
  builtImageName,
  createSigner,
  generateMemberKeyPair,
  proposeRoster,
  type Signer,
} from "@workspace/core"
import { existsSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

import { refsNow } from "../../src/builder/history"
import {
  answerOf,
  APP,
  buildingFolder,
  ready,
  send,
  serverKey,
  stage,
  stateOf,
  type Ready,
} from "../support/build-checks"
import {
  dockerfileBuild,
  packOf,
  project,
  sealAll,
} from "../support/code-packs"
import { strayTags } from "../support/docker/model"
import { buildDeployV2, payloadOf } from "../support/deploy-v2"
import { runner, session, waitFor } from "../support/helpers"

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

type Entry = Record<string, unknown>
const webOf = (state: Record<string, unknown>) =>
  (state.builds as Record<string, Entry>)[APP]

/** A deploy of `web` against `previous` with one Dockerfile build whose `fresh` is given, signed by `signer` against `trust`. */
async function deployWith(
  w: Ready,
  previous: number,
  fresh: number | null,
  sign: { signer?: Signer; trust?: Ready["newer"] } = {}
) {
  const pack = packOf(project())
  const pieces = sealAll(pack.tar, serverKey(w))
  const newer = sign.trust ?? w.newer
  const { envelope, records } = await buildDeployV2({
    trust: newer.trust,
    serverId: w.serverId,
    signer: sign.signer ?? w.signer,
    previous,
    builds: [
      dockerfileBuild({ hash: pack.hash, size: pack.tar.length }, pieces, {
        fresh,
      }),
    ],
  })
  const key = (payloadOf(envelope).builds as { key: string }[])[0]!.key
  stage(w, envelope, previous, pieces)
  return { input: { rosters: newer.rosters, envelope, records }, key }
}

/** True once the stand-in was asked to build; a log read while a call writes it reads as not yet. */
function buildStarted(w: Ready): boolean {
  try {
    return w.docker
      .calls()
      .some((call) => call.args.startsWith("buildx build --builder "))
  } catch {
    return false
  }
}

/** The files in a folder, none when it is not there. */
const filesIn = (folder: string) =>
  existsSync(folder) ? readdirSync(folder, { recursive: true }) : []

describe("B3: what a deploy that built records", () => {
  test("the image with the deploy's entry, `last` built, phase starting at `up`, the build's record; Docker's record, the pieces and the work folder gone", async () => {
    const w = await ready()
    const built = await deployWith(w, 1, null)
    const { result, events } = await send(w, built.input)
    expect(result).toEqual({ outcome: "started", app: APP, sequence: 2 })

    const image = w.docker
      .model()
      .images.find((each) => each.tag === builtImageName(APP, built.key))!
    const state = stateOf(w.home)
    expect(webOf(state)).toEqual({
      running: 2,
      images: [
        { key: built.key, manifest: image.manifest, config: image.config },
      ],
      deploys: [{ sequence: 2, keys: [built.key] }],
      drop: [],
      fresh: [],
      last: {
        sequence: 2,
        outcome: "built",
        reason: null,
        at: expect.stringMatching(ISO),
      },
    })
    expect(state.building).toBeNull()
    const up = w.watch.seen().find((call) => call.args.startsWith("compose "))
    expect(up!.state.building).toMatchObject({ phase: "starting" })

    // The record: mode 600, the versions Docker gave, the reader built into BuildKit.
    const file = join(w.home, "kept", APP, `${built.key}.json`)
    expect(statSync(file).mode & 0o777).toBe(0o600)
    expect(JSON.parse(await Bun.file(file).text())).toMatchObject({
      key: built.key,
      manifest: image.manifest,
      config: image.config,
      builder: "dockerfile",
      railpack: null,
      docker: { engine: "29.6.1", buildx: "0.34.1", buildkit: "0.31.1" },
      reader: { kind: "dockerfile", version: "0.31.1" },
      cache: false,
      arch: "amd64",
    })

    // The events: its state, its lines, then built; nothing else.
    const states = events.filter((each) => each.event === "build")
    expect(states).toEqual([
      { event: "build", key: built.key, state: "building" },
      { event: "build", key: built.key, state: "built" },
    ])
    expect(events.some((each) => each.event === "build_line")).toBe(true)
    expect(events.some((each) => each.event === "build_error")).toBe(false)

    // B2: Docker's record removed, its ref file gone; no piece, no work folder left.
    const asked = w.docker.calls().map((call) => call.args)
    expect(asked.some((args) => args.startsWith("buildx history rm "))).toBe(
      true
    )
    const records = w.docker.model().records
    expect(records).toHaveLength(1)
    expect(records[0]!.deleted).toBe(true)
    expect(refsNow(w.home)).toEqual([])
    expect(existsSync(buildingFolder(w))).toBe(false)
    expect(readdirSync(w.unpacked)).toEqual([])
    expect(strayTags(w.docker.model(), state as never)).toEqual([])
  }, 30_000)

  test("a `sync` that lands after the last build and removes the signer: team_changed with the team list's version, no `up`, nothing recorded, no image left", async () => {
    const w = await ready()
    const bea = createSigner(generateMemberKeyPair().secretKey)
    const withBea = await proposeRoster({
      trust: w.newer.trust,
      members: [
        ...w.newer.trust.members,
        { name: "Bea", publicKey: bea.publicKey, role: "deployer" },
      ],
      signer: w.signer,
    })
    const rosters = [...w.newer.rosters, withBea.envelope]
    const hers = await deployWith(w, 1, null, {
      signer: bea,
      trust: { trust: withBea.trust, rosters },
    })
    // Slow enough to hold the call after it: the build takes about two seconds.
    w.docker.script({ build: { pauseMs: 350 } })
    const calls = w.docker.calls().length

    const s = session(w.home, w.watch.path, {
      ZEKNO_RUNNER_UNPACKED: w.unpacked,
    })
    s.send({ command: "deploy", input: hers.input })
    await waitFor(() => buildStarted(w), "the build's start")
    // The next buildx call is B2's removal of Docker's record: the build has ended, B3 has not run.
    w.watch.hold("buildx")
    await waitFor(w.watch.held, "B2's call to Docker")
    const without = await proposeRoster({
      trust: withBea.trust,
      members: w.newer.trust.members,
      signer: w.signer,
    })
    expect(
      (
        await runner(w.home, w.docker.path, "sync", {
          rosters: [...rosters, without.envelope],
        })
      ).json
    ).toEqual({ outcome: "ok" })
    w.watch.go()

    const { result, events } = await answerOf(s)
    expect((await s.close()).code).toBe(0)
    expect(result).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: {
        key: hers.key,
        reason: "team_changed",
        team: { version: without.trust.version },
      },
    })
    expect(events.filter((each) => each.event === "build")).toEqual([
      { event: "build", key: hers.key, state: "building" },
      { event: "build", key: hers.key, state: "built" },
    ])
    const asked = w.docker
      .calls()
      .slice(calls)
      .map((call) => call.args)
    expect(asked.some((args) => args.startsWith("compose "))).toBe(false)
    // The image this deploy made, removed once the state lock was released.
    expect(asked).toContain(`image rm ${builtImageName(APP, hers.key)}`)
    const state = stateOf(w.home)
    expect(state.lastSequence).toEqual({ [APP]: 2 })
    expect(state.building).toBeNull()
    expect(webOf(state)).toEqual({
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
    expect(filesIn(join(w.home, "kept", APP))).toEqual([])
    expect(
      w.docker.model().images.filter((each) => each.tag.includes(hers.key))
    ).toEqual([])
    expect(strayTags(w.docker.model(), state as never)).toEqual([])
  }, 30_000)
})

describe("B3: a fresh build's generation", () => {
  test("recorded with its base key and the deploy's number; a later deploy whose key carries that number is reused, not built", async () => {
    const w = await ready()
    // The base key: the same build with `fresh` null.
    const base = await deployWith(w, 1, null)
    const fresh = await deployWith(w, 1, 2)
    expect(fresh.key).not.toBe(base.key)
    const first = await send(w, fresh.input)
    expect(first.result).toEqual({
      outcome: "started",
      app: APP,
      sequence: 2,
    })
    const [build] = w.docker.model().builds
    expect(build!.args).toContain("--no-cache")
    expect(webOf(stateOf(w.home))!.fresh).toEqual([
      { base: base.key, sequence: 2 },
    ])

    const builds = w.docker.model().builds.length
    const again = await deployWith(w, 2, 2)
    expect(again.key).toBe(fresh.key)
    const second = await send(w, again.input)
    expect(second.result).toEqual({
      outcome: "started",
      app: APP,
      sequence: 3,
    })
    expect(second.events).toEqual([
      { event: "build", key: fresh.key, state: "reused" },
    ])
    expect(w.docker.model().builds).toHaveLength(builds)
    const entry = webOf(stateOf(w.home))!
    expect(entry.fresh).toEqual([{ base: base.key, sequence: 2 }])
    expect(entry.last).toMatchObject({ sequence: 3, outcome: "reused" })
    expect(entry.deploys).toEqual([{ sequence: 3, keys: [fresh.key] }])
  }, 30_000)
})
