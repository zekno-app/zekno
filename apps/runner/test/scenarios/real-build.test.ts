/**
 * The runner's gated real-Docker set (specs/016-build-from-source, T102;
 * contracts/runner.md, "Tests" last bullet; SC-005, SC-012; FR-039,
 * FR-040, FR-043, FR-044, FR-061, FR-064, FR-021a; quickstart.md US3, US5,
 * US9). The real runner program, compiled from this commit and placed by
 * `server.ts up`, builds on the daemon inside the Linux stand-in (T008: a
 * throwaway daemon with its own build history and cache). It runs only
 * through ZEKNO_LINUX_SERVER and says in one line whether it ran; without
 * the switch it starts nothing. It never builds on this machine's own
 * Docker: every command is `docker exec -i <stand-in> …` (`gate.ts`).
 *
 * In order, on one app that answers through a route and writes to disk
 * every second: a build answers; nothing changed sends nothing; a failed
 * step, a time limit, the wrong processor, a team list change and the disk
 * floor each leave the running app answering, writing every second, its
 * routes unchanged; five builds keep three; a fresh build uses no cached
 * step. After each deploy Docker's record of the build is gone and no
 * `zekno.invalid/*` tag is left that the state does not name. Afterwards
 * everything named `zekno-*` the set made is removed, and the stand-in's
 * containers, networks, volumes and images are as they were.
 *
 * To run it (the runner placed by `up` must be compiled after the last
 * change to `apps/runner/src`):
 *
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts up --engine floor --store containerd
 *   cd apps/runner && ZEKNO_LINUX_SERVER=zekno-check-<id>-server bun --no-env-file test test/scenarios/real-build.test.ts
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts down --id <id>
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import {
  createSigner,
  generateMemberKeyPair,
  proposeRoster,
} from "@workspace/core"

import type { InStandIn } from "../support/linux-server/build-runs/rb7"
import { gate } from "../support/linux-server/gate"
import {
  APP,
  appFiles,
  buildLines,
  cachedStageSteps,
  failingFiles,
  FILL_SCRIPT,
  FILLER,
  HOME,
  type Inventory,
  leftoverWhy,
  otherArch,
  SET,
} from "../support/real-build"
import {
  builtTags,
  inventoryOf,
  must,
  runnerJson,
  stateNow,
} from "../support/real-build-calls"
import { realWorld, tagOf } from "../support/real-build-world"

const MINUTE = 60_000

const open = gate(SET)
let before: Inventory | undefined
let why: string | undefined
if (open.ready) {
  before = await inventoryOf(open.inStandIn)
  why = leftoverWhy(before)
  console.log(
    why === undefined
      ? `${SET} runs in ${open.standIn}.`
      : `${SET} skipped: ${why}.`
  )
} else console.log(open.skip)
const runs = open.ready && why === undefined

/** The stand-in's commands; without the switch nothing runs, and a call would throw. */
const run: InStandIn = open.ready
  ? open.inStandIn
  : () => Promise.reject(new Error(open.skip))

describe.skipIf(!runs)(`${SET}, in the Linux stand-in`, () => {
  const set = realWorld(run)
  const { w, deploy, runningApp, expectStillRunning, expectTidy } = set
  const entryOf = async () =>
    ((await stateNow(run)).builds as Record<string, Record<string, unknown>>)[
      APP
    ]!

  beforeAll(() => set.setUp(), 5 * MINUTE)

  afterAll(async () => {
    expect(await set.cleanUp()).toEqual([])
    expect(await inventoryOf(run)).toEqual(before!)
  }, 10 * MINUTE)

  test(
    "a build answers: started, the app answering through its route, its image named by the state and its record kept; Docker's record gone",
    async () => {
      const first = await deploy(appFiles("v1"))
      expect(first.result).toEqual({
        outcome: "started",
        app: APP,
        sequence: 1,
      })
      expect(first.staged.every((answer) => "staged" in answer)).toBe(true)
      expect(first.states).toEqual([
        { event: "build", key: first.key, state: "building" },
        { event: "build", key: first.key, state: "built" },
      ])
      expect(await set.answered("hello v1\n")).toBe("hello v1\n")
      expect(await builtTags(run)).toEqual([tagOf(first.key)])
      expect((await entryOf()).last).toMatchObject({
        sequence: 1,
        outcome: "built",
      })
      await must(run, ["test", "-f", `${HOME}/kept/${APP}/${first.key}.json`])
      await expectTidy()
    },
    15 * MINUTE
  )

  test(
    "nothing changed sends nothing: no piece asked for, the build reused, nothing built",
    async () => {
      const again = await deploy(appFiles("v1"), {}, { send: false })
      expect(again.result).toEqual({
        outcome: "started",
        app: APP,
        sequence: 2,
      })
      expect(w.built).toEqual([again.key])
      expect(again.states).toEqual([
        { event: "build", key: again.key, state: "reused" },
      ])
      expect(buildLines(again.events)).toEqual([])
      expect(await builtTags(run)).toEqual([tagOf(again.key)])
      await expectTidy()
    },
    10 * MINUTE
  )

  test(
    "a failed step: step_failed and the step said; the running app as it was",
    async () => {
      const was = await runningApp()
      const failed = await deploy(failingFiles("step", w.arch))
      expect(failed.result).toEqual({
        outcome: "build_failed",
        app: APP,
        sequence: 3,
        build: { key: failed.key, reason: "step_failed" },
      })
      const errors = failed.events.filter(
        (event) => event.event === "build_error"
      )
      expect(errors).toHaveLength(1)
      expect(String(errors[0]!.step)).toContain("RUN")
      await expectStillRunning(was)
      await expectTidy()
    },
    15 * MINUTE
  )

  test(
    "a time limit: time_limit; the running app as it was",
    async () => {
      const was = await runningApp()
      const stopped = await deploy(failingFiles("sleep", w.arch), {
        timeout: 20,
      })
      expect(stopped.result).toEqual({
        outcome: "build_failed",
        app: APP,
        sequence: 4,
        build: { key: stopped.key, reason: "time_limit" },
      })
      await expectStillRunning(was)
      await expectTidy()
    },
    15 * MINUTE
  )

  test(
    "the wrong processor: wrong_processor with both, its image removed; the running app as it was",
    async () => {
      const was = await runningApp()
      const wrong = await deploy(failingFiles("processor", w.arch))
      expect(wrong.result).toEqual({
        outcome: "build_failed",
        app: APP,
        sequence: 5,
        build: {
          key: wrong.key,
          reason: "wrong_processor",
          arch: { image: otherArch(w.arch), server: w.arch },
        },
      })
      expect(await builtTags(run)).not.toContain(tagOf(wrong.key))
      await expectStillRunning(was)
      await expectTidy()
    },
    15 * MINUTE
  )

  test(
    "a team list change during the build: team_changed with the list's version; the running app as it was",
    async () => {
      const team = w.team!
      const bea = createSigner(generateMemberKeyPair().secretKey)
      const withBea = await proposeRoster({
        trust: team.trust,
        members: [
          ...team.trust.members,
          { name: "Bea", publicKey: bea.publicKey, role: "deployer" },
        ],
        signer: team.signer,
      })
      const rosters = [...team.rosters, withBea.envelope]
      // Synced first: her pieces pass `pack`'s gate only once the runner knows her.
      expect(await runnerJson(run, "sync", { rosters })).toEqual({
        outcome: "ok",
      })
      const without = await proposeRoster({
        trust: withBea.trust,
        members: team.trust.members,
        signer: team.signer,
      })
      const was = await runningApp()
      const hers = await deploy(
        failingFiles("sleep", w.arch),
        { timeout: 240 },
        {
          as: { signer: bea, trust: withBea.trust, rosters },
          during: async () => {
            await set.buildRunning()
            expect(
              await runnerJson(run, "sync", {
                rosters: [...rosters, without.envelope],
              })
            ).toEqual({ outcome: "ok" })
          },
        }
      )
      w.team = {
        signer: team.signer,
        trust: without.trust,
        rosters: [...rosters, without.envelope],
      }
      expect(hers.result).toEqual({
        outcome: "build_failed",
        app: APP,
        sequence: 6,
        build: {
          key: hers.key,
          reason: "team_changed",
          team: { version: without.trust.version },
        },
      })
      await expectStillRunning(was)
      await expectTidy()
    },
    15 * MINUTE
  )

  test(
    "the disk floor during the build, <home> on a small filesystem filled meanwhile: out_of_disk; the running app as it was",
    async () => {
      const was = await runningApp()
      try {
        const full = await deploy(
          failingFiles("sleep", w.arch),
          { timeout: 240 },
          {
            during: async () => {
              await set.buildRunning()
              await must(run, ["sh", "-c", FILL_SCRIPT])
            },
          }
        )
        expect(full.result).toEqual({
          outcome: "build_failed",
          app: APP,
          sequence: 7,
          build: { key: full.key, reason: "out_of_disk" },
        })
      } finally {
        await must(run, ["rm", "-f", FILLER])
      }
      await expectStillRunning(was)
      await expectTidy()
    },
    15 * MINUTE
  )

  test(
    "five builds that each change the code keep the images of the last three deploys only",
    async () => {
      for (const version of ["v2", "v3", "v4", "v5", "v6"]) {
        const next = await deploy(appFiles(version))
        expect(next.result).toMatchObject({ outcome: "started", app: APP })
        await expectTidy()
      }
      expect(await set.answered("hello v6\n")).toBe("hello v6\n")
      const kept = w.built.slice(-3)
      expect(await builtTags(run)).toEqual(kept.map(tagOf).sort())
      const entry = await entryOf()
      expect(
        (entry.images as { key: string }[]).map((image) => image.key).sort()
      ).toEqual([...kept].sort())
      expect(entry.drop).toEqual([])
    },
    30 * MINUTE
  )

  test(
    "a fresh build uses no cached step, though the same code was just built",
    async () => {
      const last = w.built.at(-1)!
      const fresh = await deploy(appFiles("v6"), { fresh: w.sequence + 1 })
      expect(fresh.result).toMatchObject({ outcome: "started", app: APP })
      expect(fresh.key).not.toBe(last)
      expect(fresh.states.at(-1)).toEqual({
        event: "build",
        key: fresh.key,
        state: "built",
      })
      expect(cachedStageSteps(buildLines(fresh.events))).toEqual([])
      expect(await builtTags(run)).toEqual(w.built.slice(-3).map(tagOf).sort())
      await expectTidy()
    },
    15 * MINUTE
  )
})
