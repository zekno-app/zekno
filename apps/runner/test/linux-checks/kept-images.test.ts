/**
 * The check of US9 in job `checks`, kept images through the runner
 * (specs/016-build-from-source, T167; SC-012; FR-067, FR-068;
 * contracts/runner.md RB11 and RB14; quickstart.md US9, "Linux stand-in,
 * GitHub (job checks)"). It runs only in the Linux stand-in `gate.ts`
 * names; without ZEKNO_LINUX_SERVER it prints its one skip line. It is
 * L7's kept images part in `modes.ts` (quickstart.md's table has no row of
 * its own for it), so it runs where L7 runs: `checks` at the floor, on both
 * stores.
 *
 * Through the runner itself (`through-runner/`), with a runner of its own
 * set up for a team made in the run, every deploy signed in the test
 * (`kept-runner.ts`), on one app:
 *
 * - five deploys that each change the code; after the first, the test tags
 *   its image outside `zekno.invalid/` too;
 * - a deploy of two builds whose second fails (its key sorts after the
 *   first's, so the first is built and tagged before the second fails):
 *   `build_failed`, `step_failed`, the first build's image removed, none
 *   recorded, and nothing kept pushed out;
 * - a fresh deploy of the code just built. T167 asks for one whose record
 *   shows a cached step (`cache_used`), but the real builder, given
 *   `--no-cache`, shows none (the real-build set, T102, saw none on
 *   2026-11-28), so it builds and counts as a deploy that succeeded; the
 *   removal after `cache_used` stays the stand-in for Docker's to show
 *   (quickstart.md US3, "Mac, tests").
 *
 * After each deploy, with its answer, so after RB14 ran: no build under
 * way; only the images of the last three deploys that succeeded, as the
 * state names them, nothing waiting in `drop`; no `zekno.invalid/*` tag in
 * the stand-in that the state does not name; Docker's record of each build
 * gone; `docker buildx du` within 10 GiB (`LIMITS.buildCacheBytes`). At the
 * end: each image the runner dropped is gone by its tag, and the image the
 * test tagged outside `zekno.invalid/` is there with the same `.Id`.
 *
 * It prints its record line, `L7 (kept images part) <engine> <store>:
 * ...`, then asserts. Every command runs in the stand-in; it removes what
 * it and the runner made there, by name, also after a failure.
 */
import { describe, expect, test } from "bun:test"
import { LIMITS } from "@workspace/core"

import { BASE, cachedStageSteps, strayOf } from "../support/real-build"
import { inventoryOf, must } from "../support/real-build-calls"
import { digestIn } from "../support/linux-server/build-runs/check-images"
import {
  newRunToken,
  removeImages,
  type InStandIn,
} from "../support/linux-server/build-runs/rb7"
import { bytesWords } from "../support/linux-server/checks/disk-use"
import {
  duTotalBytes,
  failingAfter,
  keptAfter,
  keyOf,
  OUTSIDE_TAG,
  reservedTags,
  versionFiles,
} from "../support/linux-server/checks/kept-runner"
import { gate } from "../support/linux-server/gate"
import { runsHere } from "../support/linux-server/jobs/jobs"
import { record } from "../support/linux-server/jobs/record"
import {
  builtTags,
  readsEnv,
  recordCount,
  refFiles,
  stateNow,
} from "../support/linux-server/through-runner/calls"
import { tagOf } from "../support/linux-server/through-runner/places"
import {
  throughRunner,
  type RunnerWorld,
} from "../support/linux-server/through-runner/world"

const PART = "L7 (kept images part)"
const open = gate(PART)
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
const ROOT = "/tmp/zekno-check-kept-images"
const APP = "check-kept"

/** An image's `.Id` in the stand-in, or undefined when there is none by that name. */
const idOf = async (run: InStandIn, name: string) => {
  const answer = await run([
    ...["docker", "image", "inspect", "--format", "{{.Id}}"],
    name,
  ])
  return answer.code === 0 ? digestIn(answer.stdout) : undefined
}

/** What one deploy left, read with its answer. */
async function leftAfter(run: InStandIn, world: RunnerWorld) {
  const state = await stateNow(run, world.places)
  const entry = (
    (state.builds ?? {}) as Record<string, Record<string, unknown>>
  )[APP]
  const du = await must(run, [
    ...readsEnv(world.places),
    ...["docker", "buildx", "du"],
  ])
  const tags = await builtTags(run, APP)
  return {
    building: state.building ?? null,
    tags,
    stray: strayOf(tags, state, APP),
    images: ((entry?.images ?? []) as { key: string }[])
      .map((image) => image.key)
      .sort(),
    drop: entry?.drop ?? [],
    reserved: reservedTags((await inventoryOf(run)).images),
    records: await recordCount(run, world.places),
    refs: await refFiles(run, world.places),
    du: duTotalBytes(du.stdout),
  }
}

type Step = {
  readonly name: string
  readonly result: Record<string, unknown>
  readonly keys: readonly string[]
  readonly states: readonly Record<string, unknown>[]
  /** The keys the runner must keep after it (FR-067). */
  readonly kept: readonly string[]
  readonly left: Awaited<ReturnType<typeof leftAfter>>
}

/** The seven deploys, what each left, and the image tagged outside `zekno.invalid/`. */
async function keptImages(run: InStandIn, world: RunnerWorld) {
  const token = newRunToken().slice(0, 12)
  const successes: string[][] = []
  const steps: Step[] = []
  const ids = new Map<string, string | undefined>()
  const step = async (
    name: string,
    sent: Awaited<ReturnType<RunnerWorld["deployWith"]>>
  ) => {
    if (sent.result.outcome === "started") successes.push([...sent.keys])
    for (const key of sent.keys) ids.set(key, await idOf(run, tagOf(APP, key)))
    steps.push({
      name,
      result: sent.result,
      keys: sent.keys,
      states: sent.states,
      kept: keptAfter(successes),
      left: await leftAfter(run, world),
    })
    return sent
  }
  let outside: { key: string; id: string | undefined } | undefined
  try {
    for (const version of ["v1", "v2", "v3", "v4", "v5"]) {
      const sent = await step(
        `deploy ${version}`,
        await world.deployWith(APP, {
          builds: [{ files: versionFiles(BASE, token, version) }],
        })
      )
      if (version === "v1") {
        const key = sent.keys[0]!
        await must(run, ["docker", "tag", tagOf(APP, key), OUTSIDE_TAG])
        outside = { key, id: await idOf(run, OUTSIDE_TAG) }
      }
    }
    const okFiles = versionFiles(BASE, token, "v6")
    const failing = failingAfter(keyOf(okFiles), BASE)
    await step(
      "a deploy of two builds whose second fails",
      await world.deployWith(APP, {
        builds: [{ files: okFiles }, { files: failing.files }],
      })
    )
    const fresh = await step(
      "a fresh deploy of v5",
      await world.deployWith(APP, {
        builds: [
          {
            files: versionFiles(BASE, token, "v5"),
            change: { fresh: (world.w.sequences.get(APP) ?? 0) + 1 },
          },
        ],
      })
    )
    // Each image the runner dropped is gone, but the one the test also tagged outside zekno.invalid/.
    const kept = new Set(keptAfter(successes))
    const droppedThere: string[] = []
    for (const [key, id] of ids)
      if (!kept.has(key) && key !== outside!.key && id !== undefined)
        if ((await idOf(run, id)) !== undefined) droppedThere.push(key)
    return {
      steps,
      failingKey: failing.key,
      freshCached: cachedStageSteps(fresh.lines),
      droppedThere,
      outside: outside!,
      outsideNow: await idOf(run, OUTSIDE_TAG),
      recordsBefore: world.w.records,
      before: reservedTags(world.w.before?.images ?? []),
    }
  } finally {
    // Removed by its name, so the world finds the stand-in's lists as they were.
    const left = await removeImages(run, [OUTSIDE_TAG])
    if (left.length > 0)
      console.log(`${PART} could not remove ${left.join(", ")}`)
  }
}

describe.skipIf(!open.ready || !runsHere("L7"))(
  "US9: the images of the last three successful deploys kept, the rest removed by their tags, the cache within its bound, through the runner (asserts)",
  () => {
    test(
      "after five deploys, a deploy of two builds whose second fails, and a fresh deploy",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const seen = await throughRunner(
          run,
          { root: ROOT, apps: [APP] },
          (world) => keptImages(run, world)
        )
        // Docker's records before the check: each deploy leaves as many (RB12).
        const records = seen.recordsBefore
        record(
          PART,
          [
            ...seen.steps.map(
              (each) =>
                `${each.name}: ${String(each.result.outcome)} ${String((each.result.build as Record<string, unknown> | undefined)?.reason ?? "")}, ${each.left.tags.length} images kept, ${each.left.stray.length} stray, the cache ${each.left.du === undefined ? "unread" : bytesWords(each.left.du)}`
            ),
            `the fresh build's cached steps: ${seen.freshCached.join(", ") || "none"}`,
            `the image tagged ${OUTSIDE_TAG}: ${seen.outsideNow === seen.outside.id ? "untouched" : `now ${seen.outsideNow ?? "gone"}`}`,
          ].join("; ")
        )
        const [v1, v2, v3, v4, v5, two, fresh] = seen.steps
        for (const [at, each] of [v1, v2, v3, v4, v5].entries())
          expect({ name: each!.name, result: each!.result }).toEqual({
            name: each!.name,
            result: { outcome: "started", app: APP, sequence: at + 1 },
          })
        expect(two!.result).toEqual({
          outcome: "build_failed",
          app: APP,
          sequence: 6,
          build: { key: seen.failingKey, reason: "step_failed" },
        })
        // Its first build was built and tagged before the second failed; then removed.
        expect(two!.states).toContainEqual({
          event: "build",
          key: two!.keys[0],
          state: "built",
        })
        expect(two!.left.tags).not.toContain(tagOf(APP, two!.keys[0]!))
        expect(fresh!.result).toEqual({
          outcome: "started",
          app: APP,
          sequence: 7,
        })
        expect(fresh!.keys[0]).not.toBe(v5!.keys[0])
        expect(seen.freshCached).toEqual([])

        for (const each of seen.steps) {
          const left = each.left
          expect({ name: each.name, building: left.building }).toEqual({
            name: each.name,
            building: null,
          })
          expect({
            name: each.name,
            tags: left.tags,
            images: left.images,
          }).toEqual({
            name: each.name,
            tags: each.kept.map((key) => tagOf(APP, key)).sort(),
            images: [...each.kept],
          })
          expect({
            name: each.name,
            drop: left.drop,
            stray: left.stray,
          }).toEqual({
            name: each.name,
            drop: [],
            stray: [],
          })
          // No zekno.invalid/* tag in the stand-in but those the state names, and those there before.
          expect({
            name: each.name,
            reserved: left.reserved.filter((tag) => !seen.before.includes(tag)),
          }).toEqual({ name: each.name, reserved: left.tags })
          expect({
            name: each.name,
            records: left.records,
            refs: left.refs,
          }).toEqual({
            name: each.name,
            records,
            refs: [],
          })
          expect(left.du).toBeDefined()
          expect(left.du!).toBeLessThanOrEqual(LIMITS.buildCacheBytes)
        }

        expect(seen.droppedThere).toEqual([])
        expect(fresh!.left.tags).not.toContain(tagOf(APP, seen.outside.key))
        expect(seen.outside.id).toBeDefined()
        expect(seen.outsideNow).toBe(seen.outside.id!)
      },
      30 * MINUTE
    )
  }
)
