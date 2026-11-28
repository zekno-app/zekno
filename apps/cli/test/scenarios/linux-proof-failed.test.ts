/**
 * The proof of US3 (specs/016-build-from-source, T169; quickstart.md US3,
 * "Linux stand-in, Mac and GitHub (job proof)"; FR-043, SC-005), in job
 * `proof` at the floor and the newest, and on the Mac in the stand-in. It
 * runs only through ZEKNO_LINUX_SERVER and says in one line when it skips;
 * without the switch it starts nothing.
 *
 * zekno of this commit, in this process with no terminal and a throwaway
 * profile (`support/linux-proof.ts`), deploys the fixture `dockerfile-web`,
 * whose app writes the time to disk every second, gives it a domain, and
 * deploys it to deploy 6. Deploy 7 is the Dockerfile of the fixture
 * `fails-at-step`: exit status 1, nothing on standard output, E1 naming
 * deploy 6 on standard error, and `zekno status --json` saying deploy 7's
 * build failed with `step_failed`; the app's container is the same, it wrote
 * every second throughout, it answers the same over HTTPS on its domain, and
 * its routes are unchanged. Deploy 8 is the Dockerfile of the fixture
 * `slow-step` with `build.timeout` 30 in the settings file: E9; the runner
 * holds the deploy lock (the state's `building`) while Docker's record of
 * the build is `Running`, and lets it go once none is; the app still
 * writing and answering. Afterwards the images are deploy 1's only, no tag
 * the state does not name, and Docker's build records as before: nothing of
 * the failed builds is left. Lines are compared with the CLI's word
 * functions by their row ids (`support/linux-proof-lines.ts`). The app, its
 * domain and its images are removed with everything the runner made
 * (`support/linux-proof-stand-in.ts`).
 *
 * To run it on the Mac (the runner placed by `up` compiled after the last
 * change to `apps/runner/src`):
 *
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts up --engine floor --store containerd
 *   cd apps/cli && ZEKNO_LINUX_SERVER=zekno-check-<id>-server bun --no-env-file test test/scenarios/linux-proof-failed.test.ts
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts down --id <id>
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { record } from "../../../runner/test/support/linux-server/jobs/record"
import { longestGap } from "../../../runner/test/support/real-build"
import {
  copyFixture,
  DEPLOY_MS,
  newAppName,
  proofGate,
  proofMachine,
  type ProofMachine,
  SERVER_NAME,
} from "../support/linux-proof"
import { proofLabels } from "../support/linux-proof-builds"
import { failedLine, resultLine } from "../support/linux-proof-lines"
import {
  type StandInWorld,
  standInWorld,
  tagOf,
} from "../support/linux-proof-stand-in"

const PROOF = "The proof of US3 (T169)"
const MINUTE = 60_000
/** The time limit the settings file gives the slow build. */
const LIMIT = 30

const open = proofGate(PROOF)
if (!open.ready) console.log(open.skip)

/** Sets `build.timeout` of the service `web` in the folder's settings file, as a person would write it. */
function setBuildTimeout(folder: string, seconds: number): void {
  const path = join(folder, "zekno.app.json")
  const settings = JSON.parse(readFileSync(path, "utf8")) as {
    services: { web: { build: Record<string, unknown> } }
  }
  settings.services.web.build.timeout = seconds
  writeFileSync(path, `${JSON.stringify(settings, null, 2)}\n`)
}

describe.skipIf(!open.ready)(`${PROOF}, in the Linux stand-in`, () => {
  const app = newAppName()
  const domain = `${app}.example.com`
  const where = ["--app", app, "--server", SERVER_NAME]
  const seen: string[] = []
  let world: StandInWorld | undefined
  let machine: ProofMachine | undefined
  let folder = ""
  let was: Awaited<ReturnType<typeof runningApp>> | undefined
  const m = () => machine!
  const stand = () => world!

  beforeAll(async () => {
    if (!open.ready) return
    world = standInWorld(open.inStandIn, "failed")
    await world.setUp()
    machine = proofMachine(open)
    await machine.addServer()
    folder = machine.appFolder(app)
    copyFixture("dockerfile-web", folder)
  }, 5 * MINUTE)

  afterAll(async () => {
    const left = world === undefined ? [] : await world.cleanUp([app])
    machine?.remove()
    expect(left).toEqual([])
  }, 10 * MINUTE)

  /** What `zekno status --json` says of the app: its routes in force and its builds. */
  async function statusOf(): Promise<{ routes: unknown; builds: unknown }> {
    m().clear()
    expect(await m().zekno("status", "--server", SERVER_NAME, "--json")).toBe(0)
    const status = JSON.parse(m().out.at(-1)!) as {
      routes?: Record<string, unknown>
      builds?: Record<string, unknown>
    }
    return { routes: status.routes?.[app], builds: status.builds?.[app] }
  }

  /** The running app as SC-005 compares it: its container, its clock, what it answers on its domain, its routes. */
  async function runningApp() {
    const container = await stand().appContainer(app)
    const { now } = await stand().ticks(container)
    return {
      container,
      from: now,
      body: await stand().httpsBody(domain),
      routes: (await statusOf()).routes,
    }
  }

  /** SC-005: the same container, writing every second since, answering the same, its routes unchanged. */
  async function expectStillRunning(): Promise<void> {
    expect(await stand().appContainer(app)).toBe(was!.container)
    const { now, ticks } = await stand().ticks(was!.container)
    expect(now - was!.from).toBeGreaterThan(0)
    expect(longestGap(ticks, was!.from, now)).toBeLessThanOrEqual(3)
    expect(await stand().httpsBody(domain)).toBe(was!.body)
    expect((await statusOf()).routes).toEqual(was!.routes)
  }

  const deploy = () =>
    m().zeknoIn(folder, "deploy", ...where, "--skip-dns-check")

  test(
    "deploys 1 to 6: the app writes every second and answers on its domain",
    async () => {
      m().clear()
      expect(await m().zeknoIn(folder, "deploy", ...where)).toBe(0)
      expect(
        await m().zeknoIn(
          folder,
          "domain",
          "add",
          domain,
          "--service",
          "web",
          "--yes"
        )
      ).toBe(0)
      for (let sequence = 2; sequence <= 6; sequence++) {
        m().clear()
        expect(await deploy()).toBe(0)
        expect(m().out).toEqual([resultLine(sequence, app, SERVER_NAME)])
      }
      expect(
        await stand().until(() => stand().httpsBody(domain), "hello v1\n")
      ).toBe("hello v1\n")
      was = await runningApp()
      expect(was.routes).toBeDefined()
    },
    2 * DEPLOY_MS
  )

  test(
    "deploy 7, a step that fails: build_failed with step_failed, E1 naming deploy 6; the app still answering and writing, its routes unchanged",
    async () => {
      copyFixture("fails-at-step", folder)
      m().clear()
      expect(await deploy()).toBe(1)
      expect(m().out).toEqual([])
      expect(m().err).toContain(
        failedLine({
          id: "E1",
          service: "web",
          server: SERVER_NAME,
          app,
          running: 6,
        })
      )
      expect((await statusOf()).builds).toMatchObject({
        running: 6,
        last: { sequence: 7, outcome: "build_failed", reason: "step_failed" },
      })
      await expectStillRunning()
    },
    DEPLOY_MS
  )

  test(
    "deploy 8, a step past its 30-second limit: E9; the deploy lock held while Docker's record runs; the app still writing",
    async () => {
      copyFixture("slow-step", folder)
      setBuildTimeout(folder, LIMIT)
      m().clear()
      const since = await stand().clock()
      expect(await deploy()).toBe(1)
      const answered = await stand().clock()
      expect(m().out).toEqual([])
      expect(m().err).toContain(
        failedLine({
          id: "E9",
          service: "web",
          server: SERVER_NAME,
          app,
          running: 6,
          limit: LIMIT,
        })
      )
      // While the state holds the lock a record may still run; once the lock is let go, none does.
      const stop = Date.now() + 3 * MINUTE
      let held = 0
      for (;;) {
        const building = (await stand().stateNow()).building
        const running = await stand().runningRecords()
        if (building === null) {
          expect(running).toBe(0)
          break
        }
        held++
        if (Date.now() > stop)
          throw new Error(
            "the runner still holds the deploy lock 3 minutes after E9"
          )
        await Bun.sleep(500)
      }
      expect((await statusOf()).builds).toMatchObject({
        running: 6,
        last: { sequence: 8, outcome: "build_failed", reason: "time_limit" },
      })
      await expectStillRunning()
      seen.push(
        `deploy 8 stopped at its ${LIMIT}-second limit, answered ${answered - since} s after it started, the lock seen held ${held} times after`
      )
    },
    DEPLOY_MS
  )

  test(
    "afterwards: deploy 1's image only, no zekno.invalid tag the state does not name, Docker's build records as before",
    async () => {
      const keys = await stand().keptKeys(app)
      expect(keys).toHaveLength(1)
      expect(await stand().builtTags(app)).toEqual([tagOf(app, keys[0]!)])
      expect(await stand().strayTags(app)).toEqual([])
      expect(await stand().recordCount()).toBe(stand().w.records)
      expect((await stand().stateNow()).building).toBeNull()
      for (const label of proofLabels())
        record(
          label,
          `linux-proof-failed: deploy 7 build_failed step_failed, the app untouched; ${seen.join("; ")}`
        )
    },
    2 * MINUTE
  )
})
