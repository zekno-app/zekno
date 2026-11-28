/**
 * Checks L3, L4 and L4b, asserting through the runner (specs/016-build-
 * from-source, T159; FR-035, FR-061, SC-004; plan item 14 (A), as check L4b
 * settled it on 2026-11-28; data-model.md, the pack's "Time"). They run
 * only in the Linux stand-in `gate.ts` names; without ZEKNO_LINUX_SERVER the
 * file prints its one skip line. `jobs.ts` says which run on the leg
 * run-checks.ts started: all three in `checks` at the floor on both stores,
 * L3 and L4 also in `older-engine`, where they are only observed.
 *
 * Through the runner itself (`through-runner/`), each check with a runner
 * of its own, set up for a team made in the run, every deploy signed in the
 * test, every pack FROM the fixtures' base by digest and holding a token of
 * the run, so no earlier build stands in for a first one:
 *
 * - L3 (FR-035): app `check-cache-a` deploys a build whose step lists the
 *   files of its cache mount this run wrote, then writes its own; app
 *   `check-cache-b` deploys the same step and sees none of them; `a`'s next
 *   build sees `a`'s first file.
 * - L4 (FR-061, SC-004): the digests the runner records in its state for
 *   the image include the image's `.Id`; the same code deployed again with
 *   no piece sent is reused: no build line, no piece asked for, `.Id` the
 *   same.
 * - L4b (item 14 (A)): the file the image holds carries the build's start
 *   as its time, never the pack's fixed time; a second build of the same
 *   content (signed `--network none`, so its key is new) keeps the cached
 *   `COPY`, and its file keeps the first build's time.
 *
 * Each prints its record line, `<id> <engine> <store>: ...`, then asserts.
 * Where a check is only observed (`observedHere`), it records instead what
 * the builder itself does (`reuse-record.ts`) and asserts nothing. Every
 * command runs in the stand-in; each check removes what it and the runner
 * made there, by name, also after a failure.
 */
import { describe, expect, test } from "bun:test"

import { BASE, cachedStageSteps } from "../support/real-build"
import { recordCheck } from "../support/linux-server/build-runs/check-made"
import { digestIn } from "../support/linux-server/build-runs/check-images"
import { newRunToken } from "../support/linux-server/build-runs/rb7"
import { BUILD_ARG } from "../support/linux-server/checks/build-reuse"
import {
  observeCacheMounts,
  observeImageIdentity,
} from "../support/linux-server/checks/reuse-record"
import {
  cachePack,
  identityFiles,
  keptDigests,
  sawIn,
  secondsIn,
  timesFiles,
} from "../support/linux-server/checks/reuse-runner"
import { gate } from "../support/linux-server/gate"
import { observedHere, runsHere } from "../support/linux-server/jobs/jobs"
import { record } from "../support/linux-server/jobs/record"
import type { InStandIn } from "../support/linux-server/build-runs/rb7"
import {
  appContainer,
  builtTags,
  standInNow,
  stateNow,
} from "../support/linux-server/through-runner/calls"
import {
  lastBuildOf,
  tagOf,
} from "../support/linux-server/through-runner/places"
import {
  throughRunner,
  type RunnerWorld,
} from "../support/linux-server/through-runner/world"
import { must } from "../support/real-build-calls"

const open = gate("L3, L4 and L4b")
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
/** The pack's one fixed time, 2000-01-01 (data-model.md, "The pack"). */
const PACK_TIME = 946684800

const L3 = {
  root: "/tmp/zekno-check-cache-runner",
  a: "check-cache-a",
  b: "check-cache-b",
}
const L4 = { root: "/tmp/zekno-check-identity-runner", app: "check-identity" }
const L4B = { root: "/tmp/zekno-check-times-runner", app: "check-file-times" }

const idOf = async (run: InStandIn, tag: string) =>
  digestIn(
    (
      await must(run, [
        "docker",
        "image",
        "inspect",
        "--format",
        "{{.Id}}",
        tag,
      ])
    ).stdout
  )

/** The time of `/a.txt` in `app`'s running container. */
const fileTime = async (run: InStandIn, app: string) =>
  secondsIn(
    (
      await must(run, [
        ...["docker", "exec", await appContainer(run, app)],
        ...["stat", "-c", "%Y", "/a.txt"],
      ])
    ).stdout
  )

/** L3: `a`, then `b`, then `a` again, each the same step under its own cache space. */
async function cacheMounts(world: RunnerWorld) {
  const token = newRunToken().slice(0, 12)
  const files = cachePack(BASE, token)
  const step = async (app: string, name: string) => {
    const sent = await world.deploy(app, files, {
      args: [{ name: BUILD_ARG, value: name }],
    })
    return { name, app, result: sent.result, saw: sawIn(sent.lines, token) }
  }
  return [
    await step(L3.a, "a1"),
    await step(L3.b, "b1"),
    await step(L3.a, "a2"),
  ]
}

/** L4: one deploy, what the runner recorded and `.Id`; the same code again with no piece. */
async function imageIdentity(run: InStandIn, world: RunnerWorld) {
  const files = identityFiles(BASE, newRunToken().slice(0, 12))
  const first = await world.deploy(L4.app, files)
  const tag = tagOf(L4.app, first.key)
  const digests = keptDigests(
    await stateNow(run, world.places),
    L4.app,
    first.key
  )
  const id = await idOf(run, tag)
  const again = await world.deploy(L4.app, files, {}, { send: false })
  return {
    first: { result: first.result, states: first.states, key: first.key },
    digests,
    id,
    again: {
      result: again.result,
      states: again.states,
      lines: again.lines,
      staged: again.staged,
      // RB3: when every build is kept, `last` says `reused` and no build ran.
      last: lastBuildOf(await stateNow(run, world.places), L4.app),
    },
    idAfter: await idOf(run, tag),
    tags: await builtTags(run, L4.app),
  }
}

/** L4b: the file's time after a first build, and a second build of the same content. */
async function fileTimes(run: InStandIn, world: RunnerWorld) {
  const files = timesFiles(BASE, newRunToken().slice(0, 12))
  const before = await standInNow(run)
  const first = await world.deploy(L4B.app, files)
  const after = await standInNow(run)
  const time = await fileTime(run, L4B.app)
  const second = await world.deploy(L4B.app, files, { network: "none" })
  return {
    before,
    after,
    first: {
      result: first.result,
      key: first.key,
      cached: cachedStageSteps(first.lines),
    },
    time,
    second: {
      result: second.result,
      key: second.key,
      cached: cachedStageSteps(second.lines),
    },
    timeAfter: await fileTime(run, L4B.app),
  }
}

const sawText = (saw: readonly string[] | undefined) =>
  saw === undefined ? "printed no list" : `saw [${saw.join(", ")}]`

describe.skipIf(!open.ready)(
  "L3, L4 and L4b: cache spaces by app, the image the runner records, file times and the cache",
  () => {
    test.skipIf(!runsHere("L3"))(
      "L3: app b never sees app a's cache folder, and a's next build does (through the runner; observed on older engines)",
      async () => {
        if (!open.ready) return
        if (observedHere("L3"))
          return recordCheck("L3", open.inStandIn, observeCacheMounts)
        const steps = await throughRunner(
          open.inStandIn,
          { root: L3.root, apps: [L3.a, L3.b] },
          cacheMounts
        )
        record(
          "L3",
          steps
            .map(
              (step) =>
                `${step.app} ${step.name}: ${String(step.result.outcome)}, ${sawText(step.saw)}`
            )
            .join("; ")
        )
        for (const step of steps)
          expect({ name: step.name, result: step.result }).toMatchObject({
            name: step.name,
            result: { outcome: "started", app: step.app },
          })
        expect(steps.map((step) => [step.name, step.saw])).toEqual([
          ["a1", []],
          ["b1", []],
          ["a2", ["a1"]],
        ])
      },
      20 * MINUTE
    )

    test.skipIf(!runsHere("L4"))(
      "L4: the digests the runner records include .Id, and the same code again is reused with no build (through the runner; observed on older engines)",
      async () => {
        if (!open.ready) return
        if (observedHere("L4"))
          return recordCheck("L4", open.inStandIn, observeImageIdentity)
        const run = open.inStandIn
        const seen = await throughRunner(
          run,
          { root: L4.root, apps: [L4.app] },
          (world) => imageIdentity(run, world)
        )
        record(
          "L4",
          [
            `the first deploy ${String(seen.first.result.outcome)}`,
            `recorded manifest ${seen.digests?.manifest ?? "none"} and config ${seen.digests?.config ?? "none"}`,
            `.Id ${seen.id ?? "unread"}`,
            `the same code again ${String(seen.again.result.outcome)}, ${seen.again.states.map((state) => String(state.state)).join(", ")}, ${seen.again.lines.length} build lines, .Id ${seen.idAfter === seen.id ? "the same" : `now ${seen.idAfter ?? "unread"}`}`,
          ].join("; ")
        )
        expect(seen.first.result).toEqual({
          outcome: "started",
          app: L4.app,
          sequence: 1,
        })
        expect(seen.digests).toBeDefined()
        expect(seen.id).toBeDefined()
        expect([seen.digests!.manifest, seen.digests!.config]).toContain(
          seen.id!
        )
        expect(seen.again.result).toEqual({
          outcome: "started",
          app: L4.app,
          sequence: 2,
        })
        expect(seen.again.states).toEqual([
          { event: "build", key: seen.first.key, state: "reused" },
        ])
        expect(seen.again.staged).toEqual([])
        expect(seen.again.lines).toEqual([])
        expect(seen.again.last).toMatchObject({
          sequence: 2,
          outcome: "reused",
          reason: null,
        })
        expect(seen.idAfter).toBe(seen.id!)
        expect(seen.tags).toEqual([tagOf(L4.app, seen.first.key)])
      },
      20 * MINUTE
    )

    test.skipIf(!runsHere("L4b"))(
      "L4b: the image's file times are the build's start, and the same content built again keeps its cached COPY (through the runner)",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const seen = await throughRunner(
          run,
          { root: L4B.root, apps: [L4B.app] },
          (world) => fileTimes(run, world)
        )
        record(
          "L4b",
          [
            `the first build ${String(seen.first.result.outcome)} between ${seen.before} and ${seen.after}, its file timed ${seen.time ?? "unread"}`,
            `the same content signed --network none ${String(seen.second.result.outcome)}, cached: ${seen.second.cached.join(", ") || "nothing"}, its file timed ${seen.timeAfter ?? "unread"}`,
          ].join("; ")
        )
        expect(seen.first.result).toEqual({
          outcome: "started",
          app: L4B.app,
          sequence: 1,
        })
        expect(seen.time).toBeDefined()
        expect(seen.time).not.toBe(PACK_TIME)
        expect(seen.time!).toBeGreaterThanOrEqual(seen.before)
        expect(seen.time!).toBeLessThanOrEqual(seen.after)
        expect(seen.first.cached.some((step) => /COPY a\.txt/.test(step))).toBe(
          false
        )
        expect(seen.second.result).toEqual({
          outcome: "started",
          app: L4B.app,
          sequence: 2,
        })
        expect(seen.second.key).not.toBe(seen.first.key)
        expect(
          seen.second.cached.some((step) => /COPY a\.txt/.test(step))
        ).toBe(true)
        expect(seen.timeAfter).toBe(seen.time!)
      },
      20 * MINUTE
    )
  }
)
