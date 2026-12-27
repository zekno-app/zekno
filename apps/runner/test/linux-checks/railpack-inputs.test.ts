/**
 * Checks R4, R7, R8 and R9 asserting, and R10 in record mode
 * (specs/016-build-from-source, T246 after T220 and T221; FR-021a, FR-035,
 * FR-036d, FR-037h; research/step2-decisions.md, picks 3, 7 and 8;
 * quickstart.md, step 2: US6 "GitHub (R4)", US11 and US12 for Railpack).
 * They run only in the Linux stand-in `gate.ts` names; without
 * ZEKNO_LINUX_SERVER the file prints its one skip line. Each asks `jobs.ts`
 * whether it runs on this leg: all in `checks` at the floor, on both
 * stores. Each prints its record lines, `<id> <engine> <store>: ...`, then
 * asserts; a failure says what was seen.
 *
 * The plans come from `railpack prepare` in the stand-in, the Linux program
 * of the archives the pin tool kept (ZEKNO_RAILPACK_ARCHIVES), checked
 * against the committed pin, nothing fetched here, with `--env NAME=value`
 * where a build is given a variable, as zekno of step 2 runs it (pick 3);
 * each plan is signed as zekno signs it, its images by the pin's digests.
 * The app is T220's (`railpack-inputs/inputs-app.ts`): its build step
 * writes what it read, as salted hashes, into the image and on one line.
 *
 * - R4, through the runner: a Railpack build signed fresh, and one signed
 *   with no network, are each refused `unsupported_version` before the
 *   number (CO7; I26 and G21 stay refused, pick 8). With the builder itself,
 *   held to T221's record (`railpack-inputs/r4.ts`): on containerd network
 *   default and fresh each build and run their step; on overlay2 each fails
 *   with the mergeop error. The `--network none` build stays a record.
 * - R7, through the runner: two plain variables deployed; the build step
 *   read each one's value from its environment (FR-036d).
 * - R8, through the runner: one code, `API_URL` changed between two
 *   deploys: the second builds again and its step read the new value, so a
 *   change reaches the steps through `secrets-hash`; a third deploy with
 *   nothing changed is reused, nothing built.
 * - R9, through the runner, its probe corrected: app a's build marks the
 *   plan's cache folder `node-modules`, app b's build finds no mark of a's,
 *   and a's later build finds its own (FR-035). The step also says whether
 *   the cache folder is a mount point, so a record shows why if not. Since
 *   2026-12-27 also the pair of security-review.md S3-4: an app whose cache
 *   is named `fix-node-modules`, then the app named as that one with `-fix`
 *   after it and the plan's own cache name. The frontend joins `cache-key`
 *   and a cache's name with `-`: with the key `zekno-<app>` the second app
 *   found the first one's mark on GitHub's machines (run 52139616848, the
 *   floor on containerd), so the key is `zekno-<app>_` since, and it finds
 *   no mark.
 * - R10 stays a record (FR-037h keeps Railpack secrets refused; T260 writes
 *   the difference into "As built").
 *
 * On overlay2 the runner refuses each Railpack deploy of R7 to R9 with
 * `no_containerd_store` before the number (pick 7), which they assert
 * there. Values are markers made in the run; no record line or error holds
 * one. What the runner and the builds made is removed, also after a failure.
 */
import { afterAll, describe, expect, test } from "bun:test"

import { withCacheNamed } from "../support/linux-server/railpack-inputs/plan-form"
import { gate } from "../support/linux-server/gate"
import { runsHere } from "../support/linux-server/jobs/jobs"
import { legOf, record } from "../support/linux-server/jobs/record"
import {
  newMarker,
  randomHex,
} from "../support/linux-server/build-runs/marker-search"
import { hide } from "../support/linux-server/build-runs/rawjson-logs"
import {
  observeR10,
  planWords,
  type Values,
} from "../support/linux-server/railpack-inputs/observe"
import type { Variable } from "../support/linux-server/railpack-inputs/prepare-vars"
import {
  observeR4Builds,
  r4Faults,
} from "../support/linux-server/railpack-inputs/r4"
import {
  cleanUpBuilds,
  cleanUpWorld,
  newMade,
  openWorld,
  planOf,
  ROOT,
  type Made,
  type World,
} from "../support/linux-server/railpack-inputs/world"
import {
  railpackOn,
  refusalFaults,
  resultWords,
  startedFaults,
} from "../support/linux-server/railpack-runner/expected"
import {
  appPack,
  cacheWords,
  deployInputs,
  readFaults,
} from "../support/linux-server/railpack-runner/inputs"
import {
  deployRailpack,
  throughRailpack,
} from "../support/linux-server/railpack-runner/world"

const open = gate("R4, R7, R8, R9 and R10")
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
const store = () => legOf(process.env).store

type Id = "R4" | "R7" | "R8" | "R9" | "R10"

const values: Values = {
  given: newMarker("zekno-r7-prepare"),
  r7: newMarker("zekno-r7-build"),
  r8: [
    newMarker("zekno-r8-one"),
    newMarker("zekno-r8-two"),
    newMarker("zekno-r8-three"),
  ],
  standIn: newMarker("zekno-r10-stand-in"),
  secret: newMarker("zekno-r10-secret"),
}
const HIDDEN = [
  values.given,
  values.r7,
  ...values.r8,
  values.standIn,
  values.secret,
]
const say = (id: Id, line: string) => record(id, hide(line, HIDDEN))
const salted = (id: string) => `zekno-check-${id}-${randomHex(8)}/`
const bytes = (text: string) => new TextEncoder().encode(text)
const text = (value: Uint8Array) => new TextDecoder().decode(value)
/** The plan's cache the fixture's build step marks (`railpack-inputs/inputs-app.ts`). */
const PLAN_CACHE = "node-modules"

/** The checks' world, opened by the first check that runs; a failure to open fails each check with its line. */
let world: Promise<World> | undefined

function worldNow(): Promise<World> {
  if (!open.ready) throw new Error("no stand-in")
  world ??= openWorld(open.inStandIn)
  return world
}

/** Runs a check, removes what its builds made whatever happened, and fails with what it saw, every value hidden. */
async function runCheck(
  id: Id,
  observe: (world: World, made: Made) => Promise<void>
): Promise<void> {
  const made = newMade()
  let opened: World | undefined
  let failure: { error: unknown } | undefined
  try {
    opened = await worldNow()
    await observe(opened, made)
  } catch (error) {
    failure = { error }
  }
  const left = opened === undefined ? [] : await cleanUpBuilds(opened, made)
  if (failure !== undefined) {
    const error =
      failure.error instanceof Error
        ? failure.error
        : new Error(String(failure.error))
    error.message = hide(`${id}: ${error.message}`, HIDDEN)
    throw error
  }
  if (left.length > 0)
    throw new Error(
      `${id} left in the stand-in: ${hide(left.join("; "), HIDDEN)}`
    )
}

/** A plan `railpack prepare` made with `variables`, as zekno signs it; none fails with what Railpack did. */
async function signedPlanOf(
  opened: World,
  variables: readonly Variable[]
): Promise<Uint8Array> {
  const plan = await planOf(opened, variables)
  if (plan.built === undefined)
    throw new Error(`no plan to sign: ${planWords(plan)}`)
  return bytes(plan.built)
}

afterAll(async () => {
  if (world === undefined || !open.ready) return
  let opened: World
  try {
    opened = await world
  } catch {
    // The world never opened; its folder may have been made.
    await open.inStandIn(["rm", "-rf", ROOT])
    return
  }
  const left = await cleanUpWorld(opened)
  if (left.length > 0)
    throw new Error(
      `the Railpack checks left in the stand-in: ${hide(left.join("; "), HIDDEN)}`
    )
}, 30 * MINUTE)

describe.skipIf(!open.ready || !runsHere("R4"))(
  "R4: no network and a fresh build with Railpack",
  () => {
    test(
      "through the runner, a build signed fresh and one signed with no network are each refused unsupported_version before the number",
      () =>
        runCheck("R4", async (opened) => {
          const plan = await signedPlanOf(opened, [])
          const config = { token: randomHex(), salt: salted("r4") }
          const apps = { fresh: "check-rp-fresh", none: "check-rp-none" }
          const seen = await throughRailpack(
            opened.run,
            { root: "/tmp/zekno-check-rp-r4", apps: Object.values(apps) },
            async (runner) => ({
              fresh: (
                await deployRailpack(runner, apps.fresh, appPack(config), {
                  plan,
                  build: { fresh: 1 },
                })
              ).result,
              none: (
                await deployRailpack(runner, apps.none, appPack(config), {
                  plan,
                  build: { network: "none" },
                })
              ).result,
            })
          )
          say(
            "R4",
            `through the runner: signed fresh (deploy 1's own number) ${resultWords(seen.fresh)}; signed with network none ${resultWords(seen.none)}`
          )
          expect([
            ...refusalFaults(seen.fresh, "unsupported_version"),
            ...refusalFaults(seen.none, "unsupported_version"),
          ]).toEqual([])
        }),
      20 * MINUTE
    )

    test(
      "with the builder itself, network default and fresh as T221 recorded them; --network none stays a record",
      () =>
        runCheck("R4", async (opened, made) => {
          const seen = await observeR4Builds(opened, made)
          for (const line of seen.lines) say("R4", line)
          expect(r4Faults(seen, store())).toEqual([])
        }),
      40 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !runsHere("R7"))(
  "R7: every plain variable reaches a Railpack build, through the runner",
  () => {
    test(
      "two plain variables deployed: the build step read each one's value from its environment (on overlay2 no_containerd_store)",
      () =>
        runCheck("R7", async (opened) => {
          const args: Variable[] = [
            ["API_URL", values.r7],
            ["CHECK_LABEL", values.given],
          ]
          const plan = await signedPlanOf(opened, args)
          const config = {
            token: randomHex(),
            salt: salted("r7"),
            reads: args.map(([name]) => name),
          }
          const app = "check-rp-vars"
          const seen = await throughRailpack(
            opened.run,
            { root: "/tmp/zekno-check-rp-r7", apps: [app] },
            (runner) =>
              deployInputs(opened.run, runner, app, { config, plan, args })
          )
          const known = args.map(([name, value]) => ({
            value,
            words: `${name}'s value`,
          }))
          const read = (where: typeof seen.image) =>
            args
              .map(([name, value]) => {
                const faults = readFaults(
                  where,
                  name,
                  config.salt,
                  value,
                  known
                )
                return `${name}: ${faults.length === 0 ? "its value" : faults.join(", ")}`
              })
              .join("; ")
          say(
            "R7",
            `API_URL and CHECK_LABEL deployed, each given to railpack prepare and to the build as its plain variable: ${resultWords(seen.result)}; in the image ${read(seen.image)}; on the step's line ${read(seen.printed)}`
          )
          const expected = railpackOn(store())
          if (!expected.builds)
            return expect(refusalFaults(seen.result, expected.reason)).toEqual(
              []
            )
          expect([
            ...startedFaults(seen.result, app, 1),
            ...args.flatMap(([name, value]) =>
              readFaults(seen.image, name, config.salt, value, known)
            ),
          ]).toEqual([])
        }),
      30 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !runsHere("R8"))(
  "R8: a changed plain variable runs the steps again, through the runner",
  () => {
    test(
      "API_URL changed: built again, its step read the new value; nothing changed: reused (on overlay2 no_containerd_store)",
      () =>
        runCheck("R8", async (opened) => {
          const [one, two] = values.r8
          const plans = [
            await signedPlanOf(opened, [["API_URL", one]]),
            await signedPlanOf(opened, [["API_URL", two]]),
          ]
          const config = {
            token: randomHex(),
            salt: salted("r8"),
            reads: ["API_URL"],
          }
          const app = "check-rp-rerun"
          const deploys = [
            { plan: plans[0]!, value: one },
            { plan: plans[1]!, value: two },
            { plan: plans[1]!, value: two },
          ]
          const expected = railpackOn(store())
          const seen = await throughRailpack(
            opened.run,
            { root: "/tmp/zekno-check-rp-r8", apps: [app] },
            async (runner) => {
              const all = []
              for (const each of expected.builds
                ? deploys
                : deploys.slice(0, 1))
                all.push(
                  await deployInputs(opened.run, runner, app, {
                    config,
                    plan: each.plan,
                    args: [["API_URL", each.value]],
                  })
                )
              return all
            }
          )
          const known = values.r8.map((value, at) => ({
            value,
            words: `value ${at + 1}`,
          }))
          const words = seen.map((each, at) => {
            const faults = readFaults(
              each.image,
              "API_URL",
              config.salt,
              deploys[at]!.value,
              known
            )
            return `deploy ${at + 1} with value ${at === 0 ? 1 : 2}: ${resultWords(each.result)}, ${each.states.join(", ") || "no build event"}; the image ${faults.length === 0 ? "holds what the step read of it" : faults.join(", ")}`
          })
          say(
            "R8",
            `one code; railpack prepare given each value made the ${Buffer.compare(plans[0]!, plans[1]!) === 0 ? "same plan" : "plans that differ"}; ${words.join(" | ")}`
          )
          if (!expected.builds)
            return expect(
              refusalFaults(seen[0]!.result, expected.reason)
            ).toEqual([])
          expect([
            ...seen.flatMap((each, at) => [
              ...startedFaults(each.result, app, at + 1),
              ...readFaults(
                each.image,
                "API_URL",
                config.salt,
                deploys[at]!.value,
                known
              ),
            ]),
            ...(seen[1]!.key === seen[0]!.key
              ? ["deploys 1 and 2 have one key"]
              : []),
          ]).toEqual([])
          expect(seen.map((each) => each.states)).toEqual([
            expect.not.arrayContaining(["reused"]),
            expect.not.arrayContaining(["reused"]),
            ["reused"],
          ])
        }),
      40 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !runsHere("R9"))(
  "R9: no cache folder shared across apps, through the runner",
  () => {
    test(
      "app b finds no mark of app a's cache folder, a's later build finds its own, and an app whose name starts another's finds no mark of it (S3-4) (on overlay2 no_containerd_store)",
      () =>
        runCheck("R9", async (opened) => {
          const plan = await signedPlanOf(opened, [])
          // The pair of S3-4: one app's name starts the other's, and its cache's name is the rest and the plan's.
          const named = bytes(
            withCacheNamed(text(plan), PLAN_CACHE, `fix-${PLAN_CACHE}`)
          )
          const salt = salted("r9")
          const apps = {
            a: "check-rp-cache-a",
            b: "check-rp-cache-b",
            pre: "check-rp-pre",
            preFix: "check-rp-pre-fix",
          }
          const steps = [
            { app: apps.a, mark: "a1", words: "a's first build", plan },
            { app: apps.b, mark: "b1", words: "b's build", plan },
            {
              app: apps.a,
              mark: "a2",
              words: "a's later build, other code",
              plan,
            },
            {
              app: apps.pre,
              mark: "p1",
              words: `the build of an app whose cache is named fix-${PLAN_CACHE}`,
              plan: named,
            },
            {
              app: apps.preFix,
              mark: "q1",
              words: `the build of the app named ${apps.pre}-fix, its cache named ${PLAN_CACHE}`,
              plan,
            },
          ]
          const expected = railpackOn(store())
          const seen = await throughRailpack(
            opened.run,
            { root: "/tmp/zekno-check-rp-r9", apps: Object.values(apps) },
            async (runner) => {
              const all = []
              for (const step of expected.builds ? steps : steps.slice(0, 1))
                all.push(
                  await deployInputs(opened.run, runner, step.app, {
                    config: { token: randomHex(), salt, cache: step.mark },
                    plan: step.plan,
                  })
                )
              return all
            }
          )
          say(
            "R9",
            seen
              .map(
                (each, at) =>
                  `${steps[at]!.words} (cache-key=zekno-${steps[at]!.app}_): ${resultWords(each.result)}; it found in node_modules/.cache/zekno-check: ${cacheWords(each.image ?? each.printed)}; ${(each.image ?? each.printed)?.mount ?? "its mount not said"}`
              )
              .join(" | ")
          )
          if (!expected.builds)
            return expect(
              refusalFaults(seen[0]!.result, expected.reason)
            ).toEqual([])
          const found = seen.map((each) => (each.image ?? each.printed)?.cache)
          expect({
            started: seen.flatMap((each, at) =>
              startedFaults(each.result, steps[at]!.app, at === 2 ? 2 : 1)
            ),
            first: found[0],
            other: found[1],
            own: found[2],
            pairFirst: found[3],
            pairOther: found[4],
          }).toEqual({
            started: [],
            first: [],
            other: [],
            own: expect.arrayContaining(["a1"]),
            pairFirst: [],
            pairOther: [],
          })
        }),
      40 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !runsHere("R10"))(
  "R10: a secret named for a Railpack build (record mode)",
  () => {
    test(
      "records how the frontend would receive it, and whether it or its hash lands in the image, its history or its metadata",
      () =>
        runCheck("R10", async (opened, made) => {
          for (const line of await observeR10(opened, made, values))
            say("R10", line)
        }),
      30 * MINUTE
    )
  }
)
