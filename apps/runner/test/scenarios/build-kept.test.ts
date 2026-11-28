/**
 * Kept and leftover images (specs/016-build-from-source, T098;
 * contracts/runner.md, "Tests" sixth and seventh bullets; RB4 first bullet,
 * RB11, RB14; FR-064, FR-067, SC-012; quickstart.md US8, US9), against the
 * real runner program and the stand-in for Docker:
 *
 * - a deploy of two builds whose second fails, and a fresh build that shows
 *   a cached step (`cache_used`): the images they tagged removed, nothing
 *   recorded;
 * - a tag left before a build: removed before the build, never by `-f`;
 * - five builds that each change the code keep the images of three deploys;
 * - a removal refused while a container uses the image keeps its `drop`
 *   entry and each later deploy tries again, until one removes it once
 *   nothing uses it; a rollback while it is there reuses it, back in
 *   `images`;
 * - a rollback to a build whose image is gone, or retagged, gets
 *   `pack_missing` with `missing.images` `gone` or `changed`;
 * - a session closed right after the answer leaves the state and `kept/` in
 *   step, the cache pruned within its bound.
 *
 * Each ends with no `zekno.invalid/*` tag the state does not name.
 */
import { describe, expect, test } from "bun:test"
import { LIMITS } from "@workspace/core"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import {
  answerOf,
  APP,
  ready,
  stateOf,
  type Ready,
} from "../support/build-checks"
import {
  builtTags,
  callsSince,
  changeDocker,
  code,
  deployOf,
  imageOf,
  keptKeys,
  keysOf,
  sendDeploy,
  strays,
  tagOf,
  webOf,
} from "../support/build-kept-restart"
import { session } from "../support/helpers"

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
/** What `buildx prune` was given at each deploy (RB14 step 3): the stand-in's buildx has `--max-used-space`. */
const PRUNE = ["--builder", "default", "--force", "--max-used-space", "10gb"]
/** A build's client, not the help text K14b reads. */
const BUILD = "buildx build --builder "

/** Deploys of `web` against 1, 2, 3 and on, one for each version of the code given, each answered `started`; gives their keys. */
async function deployVersions<const Versions extends readonly number[]>(
  w: Ready,
  versions: Versions,
  first = 1
): Promise<{ [Each in keyof Versions]: string }> {
  const keys: string[] = []
  for (const [index, version] of versions.entries()) {
    const d = await deployOf(w, {
      previous: first + index,
      files: code(version),
    })
    const { result } = await sendDeploy(w, d.input)
    expect(result).toEqual({
      outcome: "started",
      app: APP,
      sequence: first + index + 1,
    })
    keys.push(d.keys[0]!)
  }
  return keys as { [Each in keyof Versions]: string }
}

/** The state, `kept/` and Docker agree: every image the state records is Docker's under its tag, has its record, and no tag is left that it does not name. */
function inStep(w: Ready) {
  const entry = webOf(w.home)!
  const named = [...entry.images, ...entry.drop]
  expect(keptKeys(w.home)).toEqual(keysOf(named))
  for (const image of named) expect(imageOf(w, image.key)).toEqual(image)
  expect(builtTags(w)).toEqual(keysOf(named).map(tagOf))
  expect(strays(w)).toEqual([])
}

describe("images of a deploy that ends build_failed (RB11)", () => {
  test("two builds whose second fails: the first's image removed, nothing recorded, the running app untouched", async () => {
    const w = await ready()
    const d = await deployOf(w, {
      builds: [
        { args: [{ name: "VARIANT", value: "one" }] },
        { args: [{ name: "VARIANT", value: "two" }] },
      ],
    })
    const [first, second] = d.keys as [string, string]
    w.docker.script({ nextBuilds: [{}, { fail: "step" }] })
    const from = w.docker.calls().length

    const { result, events } = await sendDeploy(w, d.input)
    expect(result).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: { key: second, reason: "step_failed" },
    })
    expect(events.filter((each) => each.event === "build")).toEqual([
      { event: "build", key: first, state: "building" },
      { event: "build", key: first, state: "built" },
      { event: "build", key: second, state: "building" },
      { event: "build", key: second, state: "failed" },
    ])
    const errors = events.filter((each) => each.event === "build_error")
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatchObject({ key: second })

    // The first build's image went once the second failed, never by force; no `up`.
    const asked = callsSince(w, from)
    const built = asked.filter((args) => args.startsWith(BUILD))
    expect(built).toHaveLength(2)
    const removal = asked.indexOf(`image rm ${tagOf(first)}`)
    expect(removal).toBeGreaterThan(asked.lastIndexOf(built[1]!))
    expect(asked.some((args) => args.startsWith("image rm -f"))).toBe(false)
    expect(asked.some((args) => args.startsWith("compose "))).toBe(false)

    const state = stateOf(w.home)
    expect(state.lastSequence).toEqual({ [APP]: 2 })
    expect(state.building).toBeNull()
    expect(webOf(w.home)).toEqual({
      running: null,
      images: [],
      deploys: [],
      drop: [],
      fresh: [],
      last: {
        sequence: 2,
        outcome: "build_failed",
        reason: "step_failed",
        at: expect.stringMatching(ISO),
      },
    })
    expect(keptKeys(w.home)).toEqual([])
    expect(builtTags(w)).toEqual([])
    expect(strays(w)).toEqual([])
  }, 60_000)

  test("a fresh build that shows a cached step: cache_used, its image removed, no generation recorded", async () => {
    const w = await ready()
    const d = await deployOf(w, { builds: [{ fresh: 2 }] })
    const [key] = d.keys as [string]
    w.docker.script({ nextBuilds: [{ cachedStep: true }] })
    const from = w.docker.calls().length

    const { result, events } = await sendDeploy(w, d.input)
    expect(result).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: { key, reason: "cache_used" },
    })
    expect(events.filter((each) => each.event === "build")).toEqual([
      { event: "build", key, state: "building" },
      { event: "build", key, state: "failed" },
    ])
    expect(events.some((each) => each.event === "build_error")).toBe(false)
    const [build] = w.docker.model().builds
    expect(build!.args).toContain("--no-cache")
    expect(build!.ended).toBe("built")

    const asked = callsSince(w, from)
    expect(asked).toContain(`image rm ${tagOf(key)}`)
    expect(asked.some((args) => args.startsWith("compose "))).toBe(false)
    expect(webOf(w.home)).toMatchObject({
      images: [],
      deploys: [],
      fresh: [],
      last: { sequence: 2, outcome: "build_failed", reason: "cache_used" },
    })
    expect(keptKeys(w.home)).toEqual([])
    expect(builtTags(w)).toEqual([])
    expect(strays(w)).toEqual([])
  }, 60_000)
})

describe("a tag left before a build (RB11 last bullet)", () => {
  test("an image no record names under the key's tag is removed before the build, and the build's own image recorded", async () => {
    const w = await ready()
    const d = await deployOf(w)
    const [key] = d.keys as [string]
    // Left by a deploy that failed, or a runner that died: the state records nothing of it.
    const left = w.docker.image(tagOf(key))
    const from = w.docker.calls().length

    const { result } = await sendDeploy(w, d.input)
    expect(result).toEqual({ outcome: "started", app: APP, sequence: 2 })
    const asked = callsSince(w, from)
    const removal = asked.indexOf(`image rm ${tagOf(key)}`)
    expect(removal).toBeGreaterThan(-1)
    expect(removal).toBeLessThan(
      asked.findIndex((args) => args.startsWith(BUILD))
    )
    expect(asked.some((args) => args.startsWith("image rm -f"))).toBe(false)

    const now = imageOf(w, key)!
    expect(now.manifest).not.toBe(left.manifest)
    expect(webOf(w.home)!.images).toEqual([now])
    inStep(w)
  }, 60_000)
})

describe("kept images and the drop list (RB14)", () => {
  test("five builds that each change the code keep the images of three deploys; a rollback to one dropped needs its pieces again", async () => {
    const w = await ready()
    const keys = await deployVersions(w, [1, 2, 3, 4, 5])
    expect(new Set(keys).size).toBe(5)

    const entry = webOf(w.home)!
    expect(entry.running).toBe(6)
    expect(entry.deploys).toEqual([
      { sequence: 6, keys: [keys[4]] },
      { sequence: 5, keys: [keys[3]] },
      { sequence: 4, keys: [keys[2]] },
    ])
    expect(keysOf(entry.images)).toEqual(keys.slice(2).sort())
    expect(entry.drop).toEqual([])
    inStep(w)
    // The cache pruned at each deploy, before its answer.
    expect(w.docker.model().prunes).toEqual(Array(5).fill(PRUNE))

    // The first build is no longer recorded: its rollback sends no piece, and is told which it needs.
    const back = await deployOf(w, {
      previous: 6,
      files: code(1),
      staged: false,
    })
    expect(back.keys).toEqual([keys[0]])
    const before = readFileSync(join(w.home, "state.json"), "utf8")
    const { result, events } = await sendDeploy(w, back.input)
    expect(result).toEqual({
      outcome: "refused",
      reason: "pack_missing",
      missing: { pieces: back.fingerprints, images: [] },
    })
    expect(events).toEqual([])
    expect(stateOf(w.home)).toEqual({
      ...JSON.parse(before),
      team: w.newer.trust,
    })
    inStep(w)
  }, 120_000)

  test("a removal refused while a container uses the image keeps its drop entry; each later deploy tries again, and one removes it once nothing uses it", async () => {
    const w = await ready()
    const [a, b, c] = await deployVersions(w, [1, 2, 3])
    const recordedA = imageOf(w, a)!
    // The image of deploy 2 is still used by a container, as one left stopped would.
    w.docker.container({ name: "zekno-web-old-1", image: tagOf(a) })

    const [d] = await deployVersions(w, [4], 4)
    let entry = webOf(w.home)!
    expect(keysOf(entry.images)).toEqual([b, c, d].sort())
    expect(entry.drop).toEqual([recordedA])
    expect(imageOf(w, a)).toEqual(recordedA)
    expect(keptKeys(w.home)).toContain(a)
    inStep(w)

    // Still used: the next deploy tries again, and the entry stays.
    let from = w.docker.calls().length
    const [e] = await deployVersions(w, [5], 5)
    expect(callsSince(w, from)).toContain(`image rm ${tagOf(a)}`)
    entry = webOf(w.home)!
    expect(entry.drop).toEqual([recordedA])
    expect(keysOf(entry.images)).toEqual([c, d, e].sort())
    inStep(w)

    // Nothing uses it any more: the next deploy removes it, its entry and its record.
    w.docker.change("zekno-web-old-1", { image: "example/web:1" })
    from = w.docker.calls().length
    const [f] = await deployVersions(w, [6], 6)
    const asked = callsSince(w, from)
    expect(asked).toContain(`image rm ${tagOf(a)}`)
    expect(asked.some((args) => args.startsWith("image rm -f"))).toBe(false)
    entry = webOf(w.home)!
    expect(entry.drop).toEqual([])
    expect(keysOf(entry.images)).toEqual([d, e, f].sort())
    expect(imageOf(w, a)).toBeUndefined()
    expect(keptKeys(w.home)).not.toContain(a)
    inStep(w)
  }, 120_000)

  test("a rollback while the image waits in drop reuses it, sends and builds nothing, and moves it back to images", async () => {
    const w = await ready()
    const [a] = await deployVersions(w, [1, 2, 3])
    const recordedA = imageOf(w, a)!
    w.docker.container({ name: "zekno-web-old-1", image: tagOf(a) })
    await deployVersions(w, [4], 4)
    expect(webOf(w.home)!.drop).toEqual([recordedA])

    const builds = w.docker.model().builds.length
    const back = await deployOf(w, {
      previous: 5,
      files: code(1),
      staged: false,
    })
    expect(back.keys).toEqual([a])
    const { result, events } = await sendDeploy(w, back.input)
    expect(result).toEqual({ outcome: "started", app: APP, sequence: 6 })
    expect(events).toEqual([{ event: "build", key: a, state: "reused" }])
    expect(w.docker.model().builds).toHaveLength(builds)

    const entry = webOf(w.home)!
    expect(entry.running).toBe(6)
    expect(entry.images).toContainEqual(recordedA)
    expect(entry.drop).toEqual([])
    expect(entry.deploys[0]).toEqual({ sequence: 6, keys: [a] })
    expect(entry.last).toMatchObject({ sequence: 6, outcome: "reused" })
    expect(imageOf(w, a)).toEqual(recordedA)
    expect(keptKeys(w.home)).toContain(a)
    inStep(w)
  }, 120_000)

  test("a rollback to a build whose image is gone gets pack_missing with gone, and to a retagged one changed; no number used", async () => {
    const w = await ready()
    const [a, b] = await deployVersions(w, [1, 2])
    expect(keysOf(webOf(w.home)!.images)).toEqual([a, b].sort())

    // Removed by hand: the state still records it.
    changeDocker(w, (model) => {
      model.images = model.images.filter((image) => image.tag !== tagOf(a))
    })
    const toA = await deployOf(w, {
      previous: 3,
      files: code(1),
      staged: false,
    })
    const before = readFileSync(join(w.home, "state.json"), "utf8")
    expect((await sendDeploy(w, toA.input)).result).toEqual({
      outcome: "refused",
      reason: "pack_missing",
      missing: {
        pieces: toA.fingerprints,
        images: [{ key: a, state: "gone" }],
      },
    })

    // Retagged by hand: the tag now leads to another image.
    w.docker.image(tagOf(b))
    const toB = await deployOf(w, {
      previous: 3,
      files: code(2),
      staged: false,
    })
    expect((await sendDeploy(w, toB.input)).result).toEqual({
      outcome: "refused",
      reason: "pack_missing",
      missing: {
        pieces: toB.fingerprints,
        images: [{ key: b, state: "changed" }],
      },
    })
    expect(stateOf(w.home)).toEqual({
      ...JSON.parse(before),
      team: w.newer.trust,
    })
    expect(existsSync(join(w.home, "building", APP))).toBe(false)
    expect(strays(w)).toEqual([])
  }, 120_000)
})

describe("R before the answer (RB14)", () => {
  test("a session closed right after the answer leaves the state and kept/ in step, the image pushed out removed and the cache pruned within its bound", async () => {
    const w = await ready()
    const [a] = await deployVersions(w, [1, 2, 3])
    const prunes = w.docker.model().prunes.length
    const d = await deployOf(w, { previous: 4, files: code(4) })
    // A build cache past its bound, as other builds on the server may leave it.
    w.docker.script({ du: LIMITS.buildCacheBytes + 2 * 2 ** 30 })

    const s = session(w.home, w.docker.path, {
      ZEKNO_RUNNER_UNPACKED: w.unpacked,
    })
    s.send({ command: "deploy", input: d.input })
    const { result } = await answerOf(s)
    // Read as the answer arrives, before the session is closed.
    const atAnswer = {
      state: readFileSync(join(w.home, "state.json"), "utf8"),
      kept: keptKeys(w.home),
      tags: builtTags(w),
      prunes: w.docker.model().prunes,
      cache: w.docker.model().script.du,
    }
    await s.goAway()
    await s.exited()

    expect(result).toEqual({ outcome: "started", app: APP, sequence: 5 })
    expect(atAnswer.prunes).toHaveLength(prunes + 1)
    expect(atAnswer.prunes.at(-1)).toEqual(PRUNE)
    expect(atAnswer.cache).toBe(LIMITS.buildCacheBytes)
    expect(atAnswer.tags).not.toContain(tagOf(a))
    expect(atAnswer.kept).not.toContain(a)
    // Nothing changed once the answer was given.
    expect(readFileSync(join(w.home, "state.json"), "utf8")).toBe(
      atAnswer.state
    )
    expect(keptKeys(w.home)).toEqual(atAnswer.kept)
    expect(builtTags(w)).toEqual(atAnswer.tags)
    expect(w.docker.model().prunes).toEqual(atAnswer.prunes)
    expect(webOf(w.home)!.drop).toEqual([])
    expect(readdirSync(w.unpacked)).toEqual([])
    inStep(w)
  }, 120_000)
})
