/**
 * The wait while another app builds (specs/016-build-from-source,
 * contracts/cli.md CL7 step 12, `busy` with `building`, and "The answer";
 * plan item 29 (a); FR-044; tasks T131), against this repository's runner,
 * whose stand-in for Docker builds (test/support/upload-runner.ts): `shop`,
 * deployed while `blog` builds, has its pieces staged during that build,
 * then deploys with no second upload; a bound that runs out ends with E15,
 * or E15a by the last answer's phase, and nothing of `shop` ran. Lines are
 * checked by id and values (FR-092): D19, E15 and E15a's words are T145's
 * and T153's.
 */
import { describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { explain } from "../../src/cli/errors"
import type { Clock } from "../../src/ops/deploy-drops"
import { WAIT_EVERY_MS } from "../../src/ops/deploy-upload"
import { BuildStop } from "../../src/shared/build-lines"
import {
  buildingMachine,
  built,
  deployFrom,
  type Machine,
  relay,
  stateOf,
  writeFolder,
} from "../support/upload-runner"

const TEST_MS = 120_000

/** The folder of `blog`, beside the project folder of `shop`. */
const blogFolder = () =>
  writeFolder(mkdtempSync(join(tmpdir(), "zekno-blog-")), { web: built() })

/** This machine's history of an app on dev. */
function historyOf(m: Machine, app: string) {
  const profile = JSON.parse(
    readFileSync(join(m.home, "profile.json"), "utf8")
  ) as { servers: { serverId: string }[] }
  try {
    return JSON.parse(
      readFileSync(
        join(m.home, "history", profile.servers[0]!.serverId, `${app}.json`),
        "utf8"
      )
    ) as { outcome: string }[]
  } catch {
    return []
  }
}

/** Until `ready` holds, looked at every 20 ms, for `ms` at most. */
async function until(ready: () => boolean, what: string, ms = 30_000) {
  const end = Date.now() + ms
  while (!ready()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`)
    await Bun.sleep(20)
  }
}

/** Until the runner's state says `blog` builds: its deploy holds the lock, and `building` is set. */
const blogBuilds = (m: Machine) =>
  until(() => {
    try {
      return stateOf(m).building?.app === "blog"
    } catch {
      return false
    }
  }, "blog's build")

/** A clock whose pauses pass at once, each moving its time on; the pauses asked for are kept. */
function quickClock() {
  let ahead = 0
  const pauses: number[] = []
  const clock: Clock = {
    now: () => Date.now() + ahead,
    sleep: async (ms) => {
      pauses.push(ms)
      ahead += ms
      await Bun.sleep(5)
    },
  }
  return { clock, pauses }
}

describe("shop deployed while blog builds", () => {
  test(
    "its pieces are staged during blog's build, it waits with D19, then deploys with no second upload",
    async () => {
      const m = await buildingMachine()
      const blog = blogFolder()
      writeFolder(m.project, { web: built() })
      // blog's build takes a few seconds; shop's, after it, none.
      m.docker.script({ nextBuilds: [{ pauseMs: 600 }] })
      const blogEnded: (string | undefined)[] = []
      const stand = relay(m.deps, {
        answer: (asked) => {
          // As each of shop's pieces comes in: has blog's build ended?
          if (asked.command === "pack")
            blogEnded.push(m.docker.model().builds[0]?.ended)
          return undefined
        },
      })
      const blogDeploy = deployFrom(m, { app: "blog", cwd: blog })
      await blogBuilds(m)
      const before = stand.asked.length
      // Real time, with pauses of a second at most, so the test does not wait the full 10 seconds.
      const pauses: number[] = []
      const shop = await deployFrom(
        m,
        { app: "shop" },
        {
          clock: {
            now: () => Date.now(),
            sleep: (ms) => {
              pauses.push(ms)
              return Bun.sleep(Math.min(ms, 1000))
            },
          },
        }
      )
      expect(await blogDeploy).toMatchObject({
        result: { outcome: "started" },
      })
      expect(shop.result).toMatchObject({ outcome: "started", sequence: 1 })

      // blog's session is the relay's first connection, shop's the second.
      expect(stand.on(1).slice(-1)).toEqual(["deploy"])
      expect(stand.asked.length).toBeGreaterThan(before)
      const commands = stand.on(2)
      const firstPack = commands.indexOf("pack")
      const lastPack = commands.lastIndexOf("pack")
      // `deploy` (busy), `builds` with `check`, the pieces, then `deploy` again until it went on: no `pack` after.
      expect(commands.slice(0, 7)).toEqual([
        ...["version", "status", "builder", "builds", "records", "deploy"],
        "builds",
      ])
      expect(firstPack).toBe(7)
      expect(
        commands.slice(lastPack + 1).every((each) => each === "deploy")
      ).toBe(true)
      expect(commands.slice(lastPack + 1).length).toBeGreaterThanOrEqual(1)
      const checked = stand.inputs("builds").at(-1) as {
        apps: string[]
        check: string[]
      }
      expect(checked.apps).toEqual(["shop"])
      expect(checked.check).toHaveLength(1)
      // Each piece came in while blog still built.
      expect(blogEnded.length).toBeGreaterThan(0)
      expect(blogEnded.every((ended) => ended === undefined)).toBe(true)

      // D19 once, as with no terminal, with blog's values; the stage row went to Building while it waited.
      const waits = shop.lines.filter((line) => line.id === "D19")
      expect(waits).toHaveLength(1)
      expect(waits[0]).toMatchObject({
        server: "dev",
        app: "blog",
        limit: 1800,
      })
      expect(shop.stages.slice(0, 4)).toEqual([
        "checked",
        "signed",
        "sent",
        "building",
      ])
      expect(pauses.every((ms) => ms <= WAIT_EVERY_MS)).toBe(true)
      expect(m.docker.model().builds).toHaveLength(2)
    },
    TEST_MS
  )

  test(
    "a bound that runs out ends with E15, from the runner's seconds and limit; nothing of shop ran",
    async () => {
      const m = await buildingMachine()
      // blog's limit is two minutes, so shop waits two minutes at most, on a clock whose pauses pass at once.
      const blog = writeFolder(mkdtempSync(join(tmpdir(), "zekno-blog-")), {
        web: built({ timeout: 120 }),
      })
      writeFolder(m.project, { web: built() })
      m.docker.script({ nextBuilds: [{ pauseMs: 1000 }] })
      const stand = relay(m.deps)
      const blogDeploy = deployFrom(m, { app: "blog", cwd: blog })
      await blogBuilds(m)
      const { clock, pauses } = quickClock()
      const shop = await deployFrom(m, { app: "shop" }, { clock })
      expect(shop.result).toBeInstanceOf(BuildStop)
      const line = (shop.result as BuildStop).line
      expect(line).toMatchObject({
        id: "E15",
        server: "dev",
        app: "blog",
        limit: 120,
      })
      expect(line.id === "E15" && line.seconds < 120).toBe(true)
      // Every 10 seconds, until that build's remaining limit had passed.
      expect(pauses.every((ms) => ms <= WAIT_EVERY_MS)).toBe(true)
      expect(pauses.slice(0, -1).every((ms) => ms === WAIT_EVERY_MS)).toBe(true)
      const waited = pauses.reduce((sum, ms) => sum + ms, 0)
      expect(waited).toBeGreaterThan(100_000)
      expect(waited).toBeLessThanOrEqual(120_000)

      // Nothing of shop ran: no entry in the history, no number on the runner, no build of its own; its pieces were sent.
      expect(historyOf(m, "shop")).toEqual([])
      expect(stateOf(m).lastSequence.shop).toBeUndefined()
      expect(stand.commands()).toContain("pack")
      expect(await blogDeploy).toMatchObject({ result: { outcome: "started" } })
      expect(m.docker.model().builds).toHaveLength(1)
    },
    TEST_MS
  )
})

describe("the last answer's phase, and a busy that names no build", () => {
  test.each([
    ["stopping", 10, { id: "E15a", phase: "stopping" }],
    ["starting", 10, { id: "E15a", phase: "starting" }],
    ["building", 60, { id: "E15a", phase: "stopping" }],
    ["building", 10, { id: "E15", seconds: 10, limit: 60 }],
  ] as const)(
    "the wait ran out on phase %s at %i seconds of 60: %o",
    async (phase, seconds, said) => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      // The first `busy` names a build with 30 seconds left; every later one is the phase under test.
      const stand = relay(m.deps, {
        answer: (asked, count) =>
          asked.command === "deploy"
            ? [
                {
                  result: {
                    outcome: "refused",
                    reason: "busy",
                    building:
                      count === 0
                        ? {
                            app: "blog",
                            seconds: 30,
                            limit: 60,
                            phase: "building",
                          }
                        : { app: "blog", seconds, limit: 60, phase },
                  },
                },
              ]
            : undefined,
      })
      const { clock, pauses } = quickClock()
      const shop = await deployFrom(m, { app: "shop" }, { clock })
      expect(shop.result).toBeInstanceOf(BuildStop)
      expect((shop.result as BuildStop).line).toEqual({
        server: "dev",
        app: "blog",
        ...said,
      })
      // Bounded by the remaining limit at the first `busy`, 30 of its 60 seconds, never the whole limit.
      const waited = pauses.reduce((sum, ms) => sum + ms, 0)
      expect(waited).toBeGreaterThan(25_000)
      expect(waited).toBeLessThanOrEqual(30_000)
      expect(stand.commands()).toContain("pack")
      expect(historyOf(m, "shop")).toEqual([])
    },
    TEST_MS
  )

  test(
    "a `busy` with no `building` keeps today's sentence, and sends nothing",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      const stand = relay(m.deps, {
        answer: (asked) =>
          asked.command === "deploy"
            ? [{ result: { outcome: "refused", reason: "busy" } }]
            : undefined,
      })
      m.err.length = 0
      expect(await m.zekno("deploy", "--app", "shop", "--server", "dev")).toBe(
        1
      )
      expect(m.lastErr()).toBe(explain("busy"))
      expect(stand.commands()).not.toContain("pack")
      expect(stand.commands().filter((each) => each === "deploy")).toHaveLength(
        1
      )
    },
    TEST_MS
  )
})
