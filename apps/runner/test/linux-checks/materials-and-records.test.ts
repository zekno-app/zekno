/**
 * Checks L9 and L10, asserting through the runner (specs/016-build-from-
 * source, T162; FR-031a, FR-031b; plan item 17, (c) with (a) beside it, as
 * check L9 settled it on 2026-11-28; contracts/runner.md RB7 "The source
 * policy", RB11, RB12 and RB16). They run only in the Linux stand-in
 * `gate.ts` names; without ZEKNO_LINUX_SERVER the file prints its one skip
 * line. Each asks `jobs.ts` whether it runs on this leg: L9 in `checks` at
 * the floor and the newest, L10 at the floor, both on both stores.
 *
 * Through the runner itself (`through-runner/`), each check with a runner
 * of its own, set up for a team made in the run, every deploy signed in the
 * test (`policy-runner.ts`):
 *
 * - L9: a local image tagged `zekno.invalid/check-other:k1`, and a base
 *   whose `ONBUILD` line names it. The ticking app deployed first; then a
 *   deploy FROM the local image, and one FROM that base, each with a step
 *   that would print a marker made in the run. The runner's own source
 *   policy (`EXPERIMENTAL_BUILDKIT_SOURCE_POLICY`) stops each before any
 *   step runs: the marker is in none of the builder's lines, the deploy
 *   ends `build_failed` with its number used and the reason RB16 reads for
 *   it, `reserved_image` (the reading the open notes ask to confirm), no
 *   image of it is left, and the running app writes on in the same
 *   container. Item 17 (a) beside it: the builder itself, with the list
 *   `args.ts` builds and no policy, builds FROM the local image, and the
 *   runner's own reader of its metadata (`readMeta`, `reasonOf`) gives
 *   `reserved_image`.
 * - L10: a deploy whose step prints a marker made in the run (the
 *   Dockerfile never holds it). After its answer Docker's record of the
 *   build is gone, and `grep -r -a -l` for the marker over Docker's root,
 *   `/var/lib/containerd` and the runner's folder finds it in neither of
 *   the last two, and under Docker's root only in its content store's
 *   blobs. That is what phase 0 recorded on both stores with the bare
 *   builder (results/phase-0-github.md, one blob each): FR-031b in full,
 *   the marker nowhere, does not hold yet, so K14's second form waits
 *   (T177). The record line says which held on this leg.
 *
 * Each prints its record line, `<id> <engine> <store>: ...`, never a
 * marker, then asserts. Every command runs in the stand-in. Each check
 * removes, by name, also after a failure, the images, build records and
 * folders it and the runner made; never another.
 */
import { describe, expect, test } from "bun:test"

import { BASE } from "../support/real-build"
import { gate } from "../support/linux-server/gate"
import { runsHere } from "../support/linux-server/jobs/jobs"
import { record } from "../support/linux-server/jobs/record"
import {
  CONTAINERD_ROOT,
  dockerRoot,
  foundWords,
  isUnder,
  newMarker,
  searchStandIn,
} from "../support/linux-server/build-runs/marker-search"
import { hide } from "../support/linux-server/build-runs/rawjson-logs"
import {
  committedImage,
  type Committed,
  materialsOf,
  materialWords,
} from "../support/linux-server/checks/materials"
import {
  anyHolds,
  printedFiles,
  reservedByRunner,
  reservedFiles,
  saysDenied,
  whereFound,
} from "../support/linux-server/checks/policy-runner"
import {
  builtName,
  type Built,
  type InStandIn,
  newRunToken,
  outcomeWords,
  rb7Build,
  type Rb7Options,
  refOf,
  removeImages,
  removeRecords,
} from "../support/linux-server/build-runs/rb7"
import {
  type SmallImage,
  smallImage,
} from "../support/linux-server/build-runs/registry"
import {
  builtTags,
  recordCount,
  refFiles,
  stateNow,
} from "../support/linux-server/through-runner/calls"
import {
  lastBuildOf,
  tagOf,
} from "../support/linux-server/through-runner/places"
import {
  runningNow,
  stillRunning,
  stillWords,
  tickingFiles,
} from "../support/linux-server/through-runner/ticking"
import {
  throughRunner,
  type RunnerWorld,
} from "../support/linux-server/through-runner/world"

const open = gate("L9 and L10")
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
const OTHER = "zekno.invalid/check-other:k1"
const OTHER_NAME = "zekno.invalid/check-other"
const ONBUILD = "zekno-check-materials-onbuild:1"
const ONBUILD_CONTAINER = "zekno-check-materials-onbuild"
const L9 = {
  root: "/tmp/zekno-check-materials-runner",
  app: "check-materials",
  bare: "check-materials-bare",
}
const L10 = { root: "/tmp/zekno-check-records-runner", app: "check-records" }

/** Item 17 (a): the builder itself, no policy, FROM the local image; the runner's reader of its metadata. */
async function bareBuild(run: InStandIn, world: RunnerWorld) {
  const home = `${world.places.root}/bare`
  const options: Rb7Options = {
    app: L9.bare,
    key: "from-local",
    dockerfile: "Dockerfile",
    network: "default",
    work: `${home}/work`,
  }
  let built: Built | undefined
  try {
    built = await rb7Build(run, {
      options,
      home,
      files: [
        {
          path: "Dockerfile",
          data: `FROM ${OTHER}\nCOPY note.txt /zekno-check-note.txt\n`,
        },
        { path: "note.txt", data: "zekno check L9\n" },
      ],
    })
  } finally {
    const left = await removeImages(run, [builtName(options)])
    const records = await removeRecords(run, home, [refOf(built?.metadata)])
    if (left.length + records.length > 0)
      console.log(
        `L9 could not remove ${[...left, ...records].join(", ")}; the world says what stayed`
      )
  }
  return {
    built: built.built,
    words: `${outcomeWords(built)}, ${materialWords(materialsOf(built.metadata), OTHER_NAME)}`,
    runner: reservedByRunner(built.metadata),
  }
}

/** L9: the ticking app, then a deploy FROM each image the policy stops, then item 17 (a) beside it. */
async function stoppedByPolicy(run: InStandIn, world: RunnerWorld) {
  const first = await world.deploy(
    L9.app,
    tickingFiles(BASE, newRunToken().slice(0, 12))
  )
  const was = await runningNow(run, L9.app)
  const stopped = []
  for (const [name, from] of [
    [`FROM ${OTHER}`, OTHER],
    ["FROM a base whose ONBUILD names it", ONBUILD],
  ] as const) {
    const marker = newMarker("zekno-l9")
    const sent = await world.deploy(L9.app, reservedFiles(from, marker))
    stopped.push({
      name,
      result: sent.result,
      key: sent.key,
      states: sent.states.map((state) => String(state.state)),
      ran: anyHolds(sent.lines, marker),
      denied: saysDenied(
        sent.lines,
        sent.events.filter((event) => event.event === "build_error")
      ),
    })
  }
  return {
    first: { result: first.result, key: first.key },
    stopped,
    still: await stillRunning(run, L9.app, was),
    last: lastBuildOf(await stateNow(run, world.places), L9.app),
    tags: await builtTags(run, L9.app),
    bare: await bareBuild(run, world),
  }
}

/** L9's images made and removed around the deploys, whatever they did. */
async function withReservedImages<T>(
  run: InStandIn,
  observe: () => Promise<T>
): Promise<T> {
  let other: SmallImage | undefined
  let onbuild: Committed | undefined
  let seen: { value: T } | undefined
  let failure: { error: unknown } | undefined
  try {
    other = await smallImage(run, OTHER)
    onbuild = await committedImage(run, {
      name: ONBUILD,
      base: BASE,
      container: ONBUILD_CONTAINER,
      changes: [`ONBUILD COPY --from=${OTHER} /bin/busybox /zekno-check-other`],
    })
    seen = { value: await observe() }
  } catch (error) {
    failure = { error }
  }
  const left: string[] = []
  for (const image of [onbuild, other])
    if (image !== undefined)
      try {
        await image.remove()
      } catch (error) {
        left.push((error as Error).message)
      }
  if (failure !== undefined) throw failure.error
  if (left.length > 0) throw new Error(`L9 left ${left.join("; ")}`)
  return seen!.value
}

/** L10: a deploy whose step printed a marker; where it is found after the answer. */
async function printedMarker(run: InStandIn, world: RunnerWorld) {
  const marker = newMarker("zekno-l10")
  const sent = await world.deploy(L10.app, printedFiles(BASE, marker))
  const root = await dockerRoot(run)
  const places = [
    { path: root, name: "Docker's root" },
    { path: CONTAINERD_ROOT, name: "the containerd's data" },
    { path: world.places.home, name: "the runner's folder" },
  ]
  const found = await searchStandIn(run, marker, places)
  return {
    marker,
    result: sent.result,
    printed: anyHolds(sent.lines, marker),
    records: {
      before: world.w.records,
      after: await recordCount(run, world.places),
    },
    refs: await refFiles(run, world.places),
    found,
    words: foundWords(found, places),
    where: whereFound(found, root),
    home: world.places.home,
  }
}

describe.skipIf(!open.ready || !runsHere("L9"))(
  "L9: item 17 (c) by the runner's source policy, with (a) beside it, through the runner (asserts)",
  () => {
    test(
      "stops each build from zekno.invalid/ before any step, build_failed reserved_image, the running app untouched; the runner reads such materials as reserved_image",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const seen = await throughRunner(
          run,
          { root: L9.root, apps: [L9.app] },
          (world) => withReservedImages(run, () => stoppedByPolicy(run, world))
        )
        record(
          "L9",
          [
            `the ticking app ${String(seen.first.result.outcome)}`,
            ...seen.stopped.map(
              (each) =>
                `${each.name}: ${String(each.result.outcome)} ${String((each.result.build as Record<string, unknown> | undefined)?.reason ?? "")}, ${each.states.join(" then ") || "no build state"}, its step ${each.ran ? "ran" : "never ran"}, ${each.denied ? "the builder said denied by policy" : "no words of the policy seen"}`
            ),
            `the app: ${stillWords(seen.still)}`,
            `item 17 (a), the builder with no policy FROM ${OTHER}: ${seen.bare.words}; the runner's reader: ${seen.bare.runner.reason}`,
          ].join("; ")
        )
        expect(seen.first.result).toEqual({
          outcome: "started",
          app: L9.app,
          sequence: 1,
        })
        for (const [at, each] of seen.stopped.entries()) {
          expect({ name: each.name, result: each.result }).toEqual({
            name: each.name,
            result: {
              outcome: "build_failed",
              app: L9.app,
              sequence: at + 2,
              build: { key: each.key, reason: "reserved_image" },
            },
          })
          expect({ name: each.name, ran: each.ran }).toEqual({
            name: each.name,
            ran: false,
          })
        }
        expect(seen.last).toMatchObject({
          sequence: 3,
          outcome: "build_failed",
          reason: "reserved_image",
        })
        expect(seen.tags).toEqual([tagOf(L9.app, seen.first.key)])
        expect(seen.still.same).toBe(true)
        expect(seen.still.seconds).toBeGreaterThan(0)
        expect(seen.still.gap).toBeLessThanOrEqual(3)
        expect(seen.bare.built).toBe(true)
        expect(seen.bare.runner).toEqual({
          reserved: true,
          reason: "reserved_image",
        })
      },
      20 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !runsHere("L10"))(
  "L10: what a step printed, after the runner removed Docker's record of the build, through the runner (asserts what phase 0 recorded)",
  () => {
    test(
      "the record gone; the marker in neither the runner's folder nor /var/lib/containerd, and under Docker's root only in content blobs",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const seen = await throughRunner(
          run,
          { root: L10.root, apps: [L10.app] },
          (world) => printedMarker(run, world)
        )
        const whole =
          seen.found.files.length === 0
            ? "FR-031b in full holds here: the marker is nowhere"
            : `FR-031b in full does not hold yet: the marker is in ${seen.where.blobs.length} content blobs under Docker's root`
        record(
          "L10",
          hide(
            [
              `the deploy ${String(seen.result.outcome)}`,
              seen.printed
                ? "the step printed the marker, which reached the client"
                : "the marker was not in the builder's lines",
              `Docker's records ${seen.records.before} before and ${seen.records.after} after, ${seen.refs.length} ref files left`,
              `then the marker was ${seen.words}`,
              whole,
            ].join("; "),
            [seen.marker]
          )
        )
        expect(seen.result).toEqual({
          outcome: "started",
          app: L10.app,
          sequence: 1,
        })
        expect(seen.printed).toBe(true)
        expect(seen.records.after).toBe(seen.records.before)
        expect(seen.refs).toEqual([])
        // A search cut at its time limit says nothing of where the marker is not.
        expect(seen.found.note ?? "").not.toMatch(/time limit/)
        expect(
          seen.found.files.filter((each) => isUnder(each, CONTAINERD_ROOT))
        ).toEqual([])
        expect(
          seen.found.files.filter((each) => isUnder(each, seen.home))
        ).toEqual([])
        expect(seen.where.otherInRoot).toEqual([])
      },
      20 * MINUTE
    )
  }
)
