/**
 * A deploy that builds, against the real runner program in a session and
 * the stand-in for Docker (specs/016-build-from-source, T095;
 * contracts/runner.md RB3, RB7, RB9, RB11 to RB14 and "Tests" second
 * bullet; quickstart.md US1, US5; FR-021a, FR-031, FR-041, FR-061 to
 * FR-067, SC-004):
 *
 * - a build answers `started`, with Docker's calls in order, the files a
 *   build writes and removes, and the state before, during and after;
 * - nothing changed sends nothing and builds nothing: every build reused,
 *   no `pack_missing`, no `buildx build`;
 * - an image retagged by hand is asked for and built, its tag removed first;
 * - `up` failing after a build keeps the image recorded;
 * - a dropped connection during a build: the deploy finishes, and `builds`
 *   shows its outcome (RB10, last bullet).
 */
import { describe, expect, test } from "bun:test"
import { builtImageName } from "@workspace/core"
import { basename, join } from "node:path"

import {
  APP,
  FACTS_AND_DISK,
  ready,
  stage,
  stateOf,
} from "../support/build-checks"
import {
  deployWith,
  holding,
  linesOf,
  recording,
  sendThrough,
  statesOf,
} from "../support/build-deploys"
import { strayTags } from "../support/docker/model"
import { filesUnder, session, waitFor } from "../support/helpers"

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
/** A deploy, a build and the runner's steps around it, on a loaded machine. */
const TEST_MS = 60_000

type Entry = Record<string, unknown>
const webOf = (state: Record<string, unknown>) =>
  (state.builds as Record<string, Entry>)[APP]

describe("a deploy that builds", () => {
  test(
    "answers started: Docker's calls in order, the files written and removed, the state before, during and after",
    async () => {
      const w = await ready()
      const rec = recording(w)
      const before = stateOf(w.home)
      const sent = await deployWith(w)
      const [key] = sent.keys as [string]
      const tag = builtImageName(APP, key)
      const fingerprint = sent.pieces[0]!.fingerprint
      expect(sent.pieces).toHaveLength(1)

      const sentAt = Math.floor(Date.now() / 1000)
      const { result, events } = await sendThrough(w, rec.path, sent.input)
      const answeredAt = Math.ceil(Date.now() / 1000)
      expect(result).toEqual({ outcome: "started", app: APP, sequence: 2 })
      const [build] = w.docker.model().builds
      const [record] = w.docker.model().records
      const work = basename(build!.cwd)
      const refFile = `<home>/buildx/refs/default/default/${record!.ref}`

      // Docker's calls, in order: K14b's facts and K14c's disk, the look for a leftover under the tag, the build,
      // the image held to its digests and processor, Docker's record removed, `up --no-build`, then R's prune.
      const seen = rec.seen()
      expect(seen.map((call) => call.args)).toEqual([
        ...FACTS_AND_DISK,
        `image inspect --format {{.Id}} ${tag}`,
        build!.args.join(" "),
        expect.stringMatching(new RegExp(`^image inspect .*${tag}$`)),
        `buildx history rm --builder default ${record!.ref}`,
        expect.stringMatching(/^compose -p zekno-web -f .* up .*--no-build/),
        expect.stringMatching(/^buildx prune --builder default --force /),
      ])
      expect(build!.args.slice(0, 4)).toEqual([
        "buildx",
        "build",
        "--builder",
        "default",
      ])
      expect(build!.args).toContain(tag)
      expect(build!.args.at(-1)).toBe("-")

      // Item 17 (c): the source policy sits outside the pack, its path in the client's environment, never an
      // argument. Item 11 (a): no BUILDKIT_SYNTAX, as an argument or in the environment.
      const policy = `${join(w.unpacked, work)}/source-policy.json`
      expect(build!.env.EXPERIMENTAL_BUILDKIT_SOURCE_POLICY).toBe(policy)
      expect(build!.args.some((arg) => arg.includes("source-policy"))).toBe(
        false
      )
      expect(build!.args.some((arg) => arg.includes("BUILDKIT_SYNTAX"))).toBe(
        false
      )
      expect(build!.env.BUILDKIT_SYNTAX).toBeUndefined()

      // Item 14 (A): every entry the client read carries one time, the build's start, its header's checksum right.
      expect(build!.entries.map((entry) => entry.name)).toEqual([
        "Dockerfile",
        "src/",
        "src/index.ts",
        "start.sh",
      ])
      const times = [...new Set(build!.entries.map((entry) => entry.mtime))]
      expect(times).toHaveLength(1)
      expect(times[0]).toBeGreaterThanOrEqual(sentAt)
      expect(times[0]).toBeLessThanOrEqual(answeredAt)
      expect(build!.entries.every((entry) => entry.checksum === true)).toBe(
        true
      )
      const at = (prefix: string) =>
        seen.find((call) => call.args.startsWith(prefix))!

      // Before the number: the pieces staged in packs/, nothing else.
      expect(at("version ").files).toEqual(
        [
          `<home>/packs/${APP}/${fingerprint}`,
          `<home>/packs/${APP}/deploy.json`,
        ].sort()
      )
      expect(at("version ").state.building).toBeNull()

      // At the build's start: the pieces moved to building/, the work folder with only its source policy, no ref yet.
      const started = at("buildx build --builder")
      expect(started.files).toEqual(
        [
          `<home>/building/${APP}/${fingerprint}`,
          `<home>/packs/${APP}/deploy.json`,
          `<unpacked>/${work}/source-policy.json`,
        ].sort()
      )
      expect(started.state.lastSequence).toEqual({ [APP]: 2 })
      expect(started.state.building).toEqual({
        app: APP,
        sequence: 2,
        keys: [key],
        since: expect.stringMatching(ISO),
        limit: 600,
        phase: "building",
        run: expect.stringMatching(/^[0-9a-f]{32}$/),
        stopped: null,
      })
      expect(build!.env.ZEKNO_BUILD_RUN).toBe(
        (started.state.building as Entry).run as string
      )
      expect(build!.args).toContain(`${join(w.unpacked, work)}/meta.json`)

      // Once the client ended: its meta.json in the work folder, and Docker's ref file.
      expect(rec.afterBuilds()).toEqual([
        [
          `<home>/building/${APP}/${fingerprint}`,
          refFile,
          `<home>/packs/${APP}/deploy.json`,
          `<unpacked>/${work}/meta.json`,
          `<unpacked>/${work}/source-policy.json`,
        ].sort(),
      ])
      // meta.json is read once, then deleted, before the image is looked at.
      expect(at("image inspect --format {{.Id}} {{").files).toEqual(
        [
          `<home>/building/${APP}/${fingerprint}`,
          refFile,
          `<home>/packs/${APP}/deploy.json`,
          `<unpacked>/${work}/source-policy.json`,
        ].sort()
      )
      expect(at("buildx history rm ").files).toContain(refFile)

      // At `up`: the pieces, the work folder and the ref file gone; the build's record kept; phase starting.
      const up = at("compose ")
      expect(up.files).toEqual(
        [
          `<home>/kept/${APP}/${key}.json`,
          `<home>/packs/${APP}/deploy.json`,
        ].sort()
      )
      expect(up.state.building).toMatchObject({ phase: "starting" })

      // After: building cleared, the image recorded with the deploy's entry, `last` built.
      const image = w.docker.model().images.find((each) => each.tag === tag)!
      const after = stateOf(w.home)
      expect(after).toEqual({
        ...before,
        team: w.newer.trust,
        lastSequence: { [APP]: 2 },
        secrets: after.secrets,
        building: null,
        builds: {
          [APP]: {
            running: 2,
            images: [{ key, manifest: image.manifest, config: image.config }],
            deploys: [{ sequence: 2, keys: [key] }],
            drop: [],
            fresh: [],
            last: {
              sequence: 2,
              outcome: "built",
              reason: null,
              at: expect.stringMatching(ISO),
            },
          },
        },
      })
      expect(before.building).toBeNull()
      expect(before.builds).toEqual({})
      // R cleaned packs/ before the answer; nothing of the build is left but its record in kept/.
      for (const place of ["packs", "building", "buildx"])
        expect(filesUnder(join(w.home, place))).toEqual([])
      expect(filesUnder(w.unpacked)).toEqual([])
      expect(
        filesUnder(join(w.home, "kept")).map((each) => basename(each.path))
      ).toEqual([`${key}.json`])
      expect(w.docker.model().records[0]!.deleted).toBe(true)

      // The events: its state, its lines, then built. The builder's lines reached zekno and stay nowhere under <home>.
      expect(statesOf(events)).toEqual([
        { event: "build", key, state: "building" },
        { event: "build", key, state: "built" },
      ])
      const lines = linesOf(events)
      expect(lines.some((line) => line.includes("added 42 packages"))).toBe(
        true
      )
      expect(holding(w.home, "added 42 packages")).toEqual([])
      expect(strayTags(w.docker.model(), after as never)).toEqual([])
    },
    TEST_MS
  )

  test(
    "up failing after a build: start_failed with the number used; the image stays recorded, kept and running, with its record",
    async () => {
      const w = await ready()
      // Every call the model does not answer exits 1: of this deploy's, only `compose … up`.
      w.docker.failWith(1)
      const sent = await deployWith(w)
      const [key] = sent.keys as [string]
      const tag = builtImageName(APP, key)
      const { result, events } = await sendThrough(w, w.docker.path, sent.input)
      expect(result).toEqual({ outcome: "start_failed", app: APP, sequence: 2 })
      expect(statesOf(events)).toEqual([
        { event: "build", key, state: "building" },
        { event: "build", key, state: "built" },
      ])
      expect(
        w.docker.calls().some((call) => call.args.startsWith("compose "))
      ).toBe(true)

      const image = w.docker.model().images.find((each) => each.tag === tag)!
      expect(image).toBeDefined()
      const state = stateOf(w.home)
      expect(state.lastSequence).toEqual({ [APP]: 2 })
      expect(state.building).toBeNull()
      expect(webOf(state)).toEqual({
        running: 2,
        images: [{ key, manifest: image.manifest, config: image.config }],
        deploys: [{ sequence: 2, keys: [key] }],
        drop: [],
        fresh: [],
        last: {
          sequence: 2,
          outcome: "built",
          reason: null,
          at: expect.stringMatching(ISO),
        },
      })
      expect(
        filesUnder(join(w.home, "kept")).map((each) => basename(each.path))
      ).toEqual([`${key}.json`])
      expect(strayTags(w.docker.model(), state as never)).toEqual([])
    },
    TEST_MS
  )
})

describe("a dropped connection during a build", () => {
  test(
    "the deploy finishes, and `builds` then shows its outcome",
    async () => {
      const w = await ready()
      // Slow enough for the connection to drop in the middle: the build takes about four seconds.
      w.docker.script({ build: { pauseMs: 500 } })
      const sent = await deployWith(w)
      const [key] = sent.keys as [string]
      const s = session(w.home, w.docker.path, {
        ZEKNO_RUNNER_UNPACKED: w.unpacked,
      })
      s.send({ command: "deploy", input: sent.input })
      await waitFor(
        () => w.docker.model().builds.length > 0,
        "the build's start",
        20_000
      )
      await s.goAway()
      expect(w.docker.model().builds[0]!.ended).toBeUndefined()
      expect(await s.exited()).toBe(0)

      // It went on as if nobody had gone: built, `up`, recorded, Docker's record removed.
      expect(w.docker.model().builds[0]!.ended).toBe("built")
      expect(
        w.docker.calls().some((call) => call.args.startsWith("compose "))
      ).toBe(true)
      expect(w.docker.model().records[0]!.deleted).toBe(true)
      expect(stateOf(w.home).building).toBeNull()

      const asked = session(w.home, w.docker.path)
      const { result } = await asked.request({
        command: "builds",
        input: { apps: [APP] },
      })
      await asked.close()
      expect(result).toEqual({
        apps: {
          [APP]: {
            running: 2,
            deploys: [{ sequence: 2, keys: [key] }],
            fresh: [],
            records: [expect.objectContaining({ key, builder: "dockerfile" })],
            last: {
              sequence: 2,
              outcome: "built",
              reason: null,
              at: expect.stringMatching(ISO),
            },
            building: null,
          },
        },
      })
    },
    TEST_MS
  )
})

describe("a deploy whose builds are kept", () => {
  test(
    "nothing changed: every build reused, building never set; no pack_missing, nothing staged, no buildx build; the new secret reaches up",
    async () => {
      const w = await ready()
      const first = await deployWith(w)
      const [key] = first.keys as [string]
      const tag = builtImageName(APP, key)
      expect((await sendThrough(w, w.docker.path, first.input)).result).toEqual(
        { outcome: "started", app: APP, sequence: 2 }
      )
      const image = w.docker.model().images.find((each) => each.tag === tag)!
      const calls = w.docker.calls().length

      // The same code and build with a secret the build does not read changed; zekno stages no piece for it.
      const again = await deployWith(w, {
        previous: 2,
        values: { GREETING: "a greeting changed since" },
        staged: false,
      })
      expect(again.keys).toEqual([key])
      const { result, events } = await sendThrough(w, w.watch.path, again.input)
      expect(result).toEqual({ outcome: "started", app: APP, sequence: 3 })
      expect(events).toEqual([{ event: "build", key, state: "reused" }])

      // K14a's look at the image, then `up`: no fact and no disk before the number, no build. R reads the facts
      // it prunes with only after `up`.
      const made = w.docker.calls().slice(calls)
      expect(made.map((call) => call.args)).toEqual([
        `image inspect --format {{.Id}} ${tag}`,
        expect.stringMatching(/^compose -p zekno-web -f .* up .*--no-build/),
        ...FACTS_AND_DISK.filter((each) => !each.startsWith("info ")),
        expect.stringMatching(/^buildx prune --builder default --force /),
      ])
      expect(made[1]!.env.GREETING).toBe("a greeting changed since")
      expect(w.docker.model().builds).toHaveLength(1)
      expect(w.docker.model().images).toEqual([image])
      for (const call of w.watch.seen()) expect(call.state.building).toBeNull()

      const state = stateOf(w.home)
      expect(state.lastSequence).toEqual({ [APP]: 3 })
      expect(webOf(state)).toEqual({
        running: 3,
        images: [{ key, manifest: image.manifest, config: image.config }],
        // Deploys with the same keys are counted once (CO13): the newest stands for both.
        deploys: [{ sequence: 3, keys: [key] }],
        drop: [],
        fresh: [],
        last: {
          sequence: 3,
          outcome: "reused",
          reason: null,
          at: expect.stringMatching(ISO),
        },
      })
      expect(filesUnder(join(w.home, "packs"))).toEqual([])
      expect(strayTags(w.docker.model(), state as never)).toEqual([])
    },
    TEST_MS
  )

  test(
    "an image retagged by hand: pack_missing names it changed, no number used; sent its pieces, its tag is removed first, then it is built and recorded",
    async () => {
      const w = await ready()
      const first = await deployWith(w)
      const [key] = first.keys as [string]
      const tag = builtImageName(APP, key)
      expect(
        (await sendThrough(w, w.docker.path, first.input)).result
      ).toMatchObject({ outcome: "started", sequence: 2 })
      const built = w.docker.model().images.find((each) => each.tag === tag)!
      // Another image under the same tag, as a `docker tag` on the server would leave it.
      const hand = w.docker.image(tag)
      expect([built.manifest, built.config]).not.toContain(hand.id)

      // Sent as zekno sends a kept build: no piece. The runner asks for the code.
      const again = await deployWith(w, { previous: 2, staged: false })
      expect(again.keys).toEqual([key])
      const asked = await sendThrough(w, w.docker.path, again.input)
      expect(asked.result).toEqual({
        outcome: "refused",
        reason: "pack_missing",
        missing: {
          pieces: [again.pieces[0]!.fingerprint],
          images: [{ key, state: "changed" }],
        },
      })
      expect(asked.events).toEqual([])
      expect(stateOf(w.home).lastSequence).toEqual({ [APP]: 2 })
      expect(w.docker.model().builds).toHaveLength(1)

      // Its pieces staged, the same deploy again: built, the hand-made tag removed before the build.
      stage(w, again.envelope, 2, again.pieces)
      const calls = w.docker.calls().length
      const { result, events } = await sendThrough(
        w,
        w.docker.path,
        again.input
      )
      expect(result).toEqual({ outcome: "started", app: APP, sequence: 3 })
      expect(statesOf(events)).toEqual([
        { event: "build", key, state: "building" },
        { event: "build", key, state: "built" },
      ])
      const made = w.docker
        .calls()
        .slice(calls)
        .map((call) => call.args)
      expect(made.slice(0, 11)).toEqual([
        `image inspect --format {{.Id}} ${tag}`,
        ...FACTS_AND_DISK,
        `image inspect --format {{.Id}} ${tag}`,
        `image rm ${tag}`,
        expect.stringMatching(/^buildx build --builder default /),
      ])
      const now = w.docker.model().images.filter((each) => each.tag === tag)
      expect(now).toHaveLength(1)
      expect(now[0]!.id).not.toBe(hand.id)
      expect(now[0]!.id).not.toBe(built.id)
      const state = stateOf(w.home)
      expect(webOf(state)).toMatchObject({
        running: 3,
        images: [{ key, manifest: now[0]!.manifest, config: now[0]!.config }],
        last: { sequence: 3, outcome: "built", reason: null },
      })
      expect(strayTags(w.docker.model(), state as never)).toEqual([])
    },
    TEST_MS
  )
})
