/**
 * A deploy built with Railpack, against the real runner program in a
 * session and the stand-in for Docker (specs/016-build-from-source, step 2,
 * T233; contracts/runner.md RB3, RB4 Railpack bullet, RB5 "The image
 * store", RB8 and "Tests" step 2 bullet; core.md CO7, CO17; FR-046 to
 * FR-050):
 *
 * - a Railpack build answers `started`, Docker's calls in order, its code
 *   and plan in the work folder at the build's start and gone after, its
 *   record naming the frontend's digest and Railpack's version, nothing of
 *   the code under `<home>`; nothing changed sends and builds nothing;
 * - a failed step leaves the running app untouched and the folder gone;
 * - a plan whose images differ from the signed ones, or that core cannot
 *   read, is `pack_mismatch` before the number, no folder written;
 * - CO7's step 2 column: a Railpack build with secrets, a fresh one or one
 *   with no network is `unsupported_version` with no number;
 * - pick 7 of 2026-12-01: on a server whose Docker does not use the
 *   containerd image store, a Railpack build not kept is
 *   `no_containerd_store` before the number, no folder written, while a
 *   Dockerfile build builds there and a kept Railpack build is reused.
 *
 * Real Docker: R1, R4, R5 and the proof job's Railpack scenarios (T246,
 * T247). On the overlay2 store every Railpack build of R1 to R10 failed at
 * once (the floor, the Mac's ARM64 stand-in, 2026-12-01).
 */
import { describe, expect, test } from "bun:test"
import { builtImageName } from "@workspace/core"
import { basename, join } from "node:path"

import {
  APP,
  FACTS_AND_DISK,
  ready,
  refusedWith,
  STORE_CALL,
  stateOf,
  type Ready,
} from "../support/build-checks"
import {
  deployWith,
  holding,
  linesOf,
  recording,
  sendThrough,
  statesOf,
} from "../support/build-deploys"
import { file } from "../support/code-packs"
import { strayTags, type ScriptedDocker } from "../support/docker/model"
import { filesUnder, session } from "../support/helpers"
import { nodeApp, railpackWith } from "../support/railpack-deploys"
import {
  byDigest,
  FRONTEND,
  imagesOf,
  planBytes,
  signedPlanValue,
  type Json,
} from "../support/railpack-packs"

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
const TEST_MS = 90_000
const MISMATCH = { outcome: "refused", reason: "pack_mismatch" }
const UNSUPPORTED = { outcome: "refused", reason: "unsupported_version" }
const NO_STORE = { outcome: "refused", reason: "no_containerd_store" }
/** K14b's facts, before the disk: FACTS_AND_DISK without its last call. */
const FACTS = FACTS_AND_DISK.slice(0, -1)
const DISK = FACTS_AND_DISK.at(-1)!
const VAR = { name: "API_URL", value: "https://api.example.com/zekno-var" }

type Entry = Record<string, unknown>
const webOf = (state: Record<string, unknown>) =>
  (state.builds as Record<string, Entry>)[APP]!

/** The Docker calls `send` makes, its events and its result. */
async function sent(w: Ready, input: unknown, docker = w.docker.path) {
  const from = w.docker.calls().length
  const { events, result } = await sendThrough(w, docker, input)
  const made = w.docker
    .calls()
    .slice(from)
    .map((call) => call.args)
  return { events, result, made }
}

/** What `builds` says of `web`. */
async function buildsOf(w: Ready) {
  const s = session(w.home, w.docker.path)
  const { result } = await s.request({
    command: "builds",
    input: { apps: [APP] },
  })
  await s.close()
  return (result.apps as Record<string, Entry>)[APP]!
}

describe("a deploy built with Railpack", () => {
  test(
    "answers started: Docker's calls in order, the code and plan in the work folder at the build's start, gone after; the record names the frontend; nothing of the code under <home>",
    async () => {
      const w = await ready()
      const rec = recording(w)
      const marker = `zekno-railpack-marker-${crypto.randomUUID()}`
      const deploy = await railpackWith(w, {
        files: nodeApp(marker),
        build: { args: [VAR] },
      })
      const tag = builtImageName(APP, deploy.key)
      const { result, events } = await sendThrough(w, rec.path, deploy.input)
      expect(result).toEqual({ outcome: "started", app: APP, sequence: 2 })
      const [build] = w.docker.model().builds
      const [record] = w.docker.model().records
      const work = basename(build!.cwd)

      // K14b's facts, the store (a Railpack build only), K14c's disk, the leftover look, the build, the image,
      // Docker's record removed, `up --no-build`, R's prune.
      expect(rec.seen().map((call) => call.args)).toEqual([
        ...FACTS,
        STORE_CALL,
        DISK,
        `image inspect --format {{.Id}} ${tag}`,
        build!.args.join(" "),
        expect.stringMatching(new RegExp(`^image inspect .*${tag}$`)),
        `buildx history rm --builder default ${record!.ref}`,
        expect.stringMatching(/^compose -p zekno-web -f .* up .*--no-build/),
        expect.stringMatching(/^buildx prune --builder default --force /),
      ])
      // RB8: the plan named by --file outside the code, the frontend by digest, the variable a build secret.
      const workPath = join(w.unpacked, work)
      expect(build!.context).toBe(`${workPath}/code`)
      expect(build!.args).toContain(`${workPath}/plan/plan.json`)
      expect(build!.args).toContain(`BUILDKIT_SYNTAX=${FRONTEND}`)
      expect(build!.args).toContain("cache-key=zekno-web_")
      expect(build!.args).toContain("id=API_URL,env=ZEKNO_BUILD_VAR_0")
      expect(build!.args.some((arg) => arg.includes(VAR.value))).toBe(false)
      expect(build!.env.ZEKNO_BUILD_VAR_0).toBe(VAR.value)
      expect(build!.env.API_URL).toBeUndefined()
      expect(build!.input.bytes).toBe(0)
      expect(build!.entries.map((entry) => entry.name)).toEqual([
        "package.json",
        "public.txt",
        "server.js",
      ])
      expect(build!.file).toEqual({
        sha256: new Bun.CryptoHasher("sha256")
          .update(deploy.plan.bytes)
          .digest("hex"),
        ignore: "",
      })

      // At the build's start: the pieces in building/, the work folder with the code, the plan and the policy.
      const started = rec
        .seen()
        .find((call) => call.args.startsWith("buildx build --builder"))!
      expect(started.files).toEqual(
        [
          ...deploy.pieces.map(
            (piece) => `<home>/building/${APP}/${piece.fingerprint}`
          ),
          `<home>/packs/${APP}/deploy.json`,
          `<unpacked>/${work}/code/package.json`,
          `<unpacked>/${work}/code/public.txt`,
          `<unpacked>/${work}/code/server.js`,
          `<unpacked>/${work}/plan/plan.json`,
          `<unpacked>/${work}/plan/plan.json.dockerignore`,
          `<unpacked>/${work}/source-policy.json`,
        ].sort()
      )
      expect(started.state.building).toMatchObject({
        app: APP,
        sequence: 2,
        phase: "building",
      })

      // After: the work folder, the pieces and the ref gone; the image recorded; nothing of the code under <home>.
      for (const place of ["packs", "building", "buildx"])
        expect(filesUnder(join(w.home, place))).toEqual([])
      expect(filesUnder(w.unpacked)).toEqual([])
      expect(holding(w.home, marker)).toEqual([])
      expect(statesOf(events)).toEqual([
        { event: "build", key: deploy.key, state: "building" },
        { event: "build", key: deploy.key, state: "built" },
      ])
      expect(linesOf(events).length).toBeGreaterThan(0)
      const after = stateOf(w.home)
      expect(webOf(after)).toMatchObject({
        running: 2,
        deploys: [{ sequence: 2, keys: [deploy.key] }],
        last: {
          sequence: 2,
          outcome: "built",
          reason: null,
          at: expect.stringMatching(ISO),
        },
      })
      expect(strayTags(w.docker.model(), after as never)).toEqual([])
      expect((await buildsOf(w)).records).toEqual([
        expect.objectContaining({
          key: deploy.key,
          builder: "railpack",
          railpack: "0.44.0",
          reader: {
            kind: "railpack",
            frontend: FRONTEND.slice(FRONTEND.indexOf("@") + 1),
          },
        }),
      ])

      // Nothing changed: no piece sent, the build reused, no build, the store not asked.
      const again = await railpackWith(w, {
        previous: 2,
        files: nodeApp(marker),
        build: { args: [VAR] },
        staged: false,
      })
      expect(again.key).toBe(deploy.key)
      const reused = await sent(w, again.input)
      expect(reused.result).toEqual({
        outcome: "started",
        app: APP,
        sequence: 3,
      })
      expect(reused.events).toEqual([
        { event: "build", key: deploy.key, state: "reused" },
      ])
      expect(
        reused.made.some((args) => args.startsWith("buildx build --builder"))
      ).toBe(false)
      expect(reused.made).not.toContain(STORE_CALL)
      expect(w.docker.model().builds).toHaveLength(1)
    },
    TEST_MS
  )

  test(
    "a failed step: build_failed with step_failed, the running app untouched, the work folder gone, nothing recorded",
    async () => {
      const w = await ready()
      w.docker.script({ build: { fail: "step" } })
      const deploy = await railpackWith(w)
      const { result, events, made } = await sent(w, deploy.input)
      expect(result).toEqual({
        outcome: "build_failed",
        app: APP,
        sequence: 2,
        build: { key: deploy.key, reason: "step_failed" },
      })
      expect(events.some((event) => event.event === "build_error")).toBe(true)
      expect(made.some((args) => args.startsWith("compose "))).toBe(false)
      expect(filesUnder(w.unpacked)).toEqual([])
      expect(filesUnder(join(w.home, "building"))).toEqual([])
      const state = stateOf(w.home)
      expect(state.lastSequence).toEqual({ [APP]: 2 })
      expect(state.building).toBeNull()
      expect(webOf(state)).toMatchObject({
        images: [],
        last: { sequence: 2, outcome: "build_failed", reason: "step_failed" },
      })
      expect(strayTags(w.docker.model(), state as never)).toEqual([])
    },
    TEST_MS
  )
})

describe("a Railpack build refused before the number", () => {
  test(
    "a plan naming an image not signed, signed images it does not name, an unknown key, an image without its digest: pack_mismatch, no number, no work folder",
    async () => {
      const w = await ready()
      const plan = signedPlanValue() as { [key: string]: Json }
      const images = imagesOf(planBytes())
      const other = byDigest("ghcr.io/railwayapp/railpack-builder:other")
      const cases = [
        { images: [images[0]!] },
        { images: [...images, other].sort() },
        {
          plan: planBytes({ ...plan, zeknoCheckUnknown: { image: other } }),
          images,
        },
        {
          plan: planBytes(
            JSON.parse(
              JSON.stringify(plan).replaceAll(/@sha256:[0-9a-f]{64}/g, "")
            ) as Json
          ),
          images,
        },
      ]
      for (const change of cases) {
        const deploy = await railpackWith(w, change)
        const made = await refusedWith(w, deploy.input, MISMATCH)
        expect(made).toEqual([...FACTS, STORE_CALL, DISK])
        expect(filesUnder(w.unpacked)).toEqual([])
      }
      expect(w.docker.model().builds).toEqual([])
    },
    TEST_MS
  )

  test(
    "CO7's step 2 column: a Railpack build with secrets, a fresh one, one with no network: unsupported_version, no number, Docker not called",
    async () => {
      const w = await ready()
      for (const build of [
        { secrets: ["GREETING"] },
        { fresh: 2 },
        { network: "none" as const },
      ]) {
        const deploy = await railpackWith(w, { build })
        expect(await refusedWith(w, deploy.input, UNSUPPORTED)).toEqual([])
      }
      // A fresh build of an earlier number is not this deploy's fresh build: it is carried out.
      const earlier = await railpackWith(w, { build: { fresh: 1 } })
      expect((await sent(w, earlier.input)).result).toEqual({
        outcome: "started",
        app: APP,
        sequence: 2,
      })
    },
    TEST_MS
  )
})

describe("a server whose Docker does not use the containerd image store (pick 7)", () => {
  test(
    "a Railpack build not kept is no_containerd_store before the number, no folder written; after no_build_plugin; a Dockerfile build builds there and a kept Railpack build is reused",
    async () => {
      const w = await ready()
      const kept = await railpackWith(w)
      expect((await sent(w, kept.input)).result).toMatchObject({
        outcome: "started",
        sequence: 2,
      })

      const changed = [...nodeApp(), file("extra.js", "x")]
      const stores: Partial<ScriptedDocker>[] = [
        { store: "overlay2" },
        { store: "null" },
        { store: "unreadable" },
      ]
      for (const docker of stores) {
        w.docker.script({ docker })
        const deploy = await railpackWith(w, { previous: 2, files: changed })
        expect(await refusedWith(w, deploy.input, NO_STORE)).toEqual([
          ...FACTS,
          STORE_CALL,
        ])
        expect(filesUnder(w.unpacked)).toEqual([])
      }
      w.docker.script({
        docker: { store: "containerd" },
        failing: [STORE_CALL],
      })
      const failing = await railpackWith(w, { previous: 2, files: changed })
      expect(await refusedWith(w, failing.input, NO_STORE)).toEqual([
        ...FACTS,
        STORE_CALL,
      ])
      w.docker.script({ failing: [] })

      // No build plugin comes first: the store is not asked.
      w.docker.script({ docker: { store: "overlay2", buildx: null } })
      const noPlugin = await railpackWith(w, { previous: 2, files: changed })
      const asked = await refusedWith(w, noPlugin.input, {
        outcome: "refused",
        reason: "no_build_plugin",
      })
      expect(asked).not.toContain(STORE_CALL)
      w.docker.script({ docker: { buildx: "v0.34.1" } })

      // On the same server a Dockerfile build builds, the store never asked; then the kept Railpack build is reused.
      const before = w.docker.model().builds.length
      const dockerfile = await deployWith(w, { previous: 2 })
      const built = await sent(w, dockerfile.input)
      expect(built.result).toEqual({
        outcome: "started",
        app: APP,
        sequence: 3,
      })
      expect(built.made).not.toContain(STORE_CALL)
      expect(w.docker.model().builds).toHaveLength(before + 1)

      const again = await railpackWith(w, { previous: 3, staged: false })
      expect(again.key).toBe(kept.key)
      const reused = await sent(w, again.input)
      expect(reused.result).toEqual({
        outcome: "started",
        app: APP,
        sequence: 4,
      })
      expect(reused.events).toEqual([
        { event: "build", key: kept.key, state: "reused" },
      ])
      expect(reused.made).not.toContain(STORE_CALL)
      expect(w.docker.model().builds).toHaveLength(before + 1)
    },
    TEST_MS
  )
})
