/**
 * The proof of step 2 (specs/016-build-from-source, T247; quickstart.md
 * US6, "Linux stand-in, GitHub (job proof, SC-016 and SC-004 for
 * Railpack)"; B4's proof part in job `proof` at the floor and the newest,
 * B1's Railpack part in job `arm64`), and on the Mac in the stand-in. It
 * runs only through ZEKNO_LINUX_SERVER and says in one line when it skips;
 * without the switch it starts nothing.
 *
 * zekno of this commit, in this process with no terminal and a throwaway
 * profile that never fetched Railpack (`support/linux-proof.ts`), adds the
 * stand-in with the runner `server.ts up` placed and deploys the fixture
 * `node-railpack`'s app, with a settings file that builds it with Railpack
 * on 8080 (`support/linux-proof-railpack.ts`). zekno's fetch is answered
 * from the archives the pin tool kept (ZEKNO_RAILPACK_ARCHIVES): it asks the
 * pin's two addresses for this machine, Railpack's and mise's, gets the
 * pinned files and checks them itself; nothing is fetched from the network.
 * Railpack and mise then run on this machine as zekno runs them, mise from
 * `/tmp/railpack` (pick 1), which mise itself may use to ask its own hosts
 * for Node's versions, as R16 recorded.
 *
 * 1. Deploy 1: Railpack and mise fetched from their pinned addresses and
 *    kept, the plan made and signed, the app built and answering; built for
 *    the stand-in's processor (B1); the runner's work folder gone.
 * 2. Deploy 2, nothing changed: the same plan kept, nothing fetched, no
 *    `pack` sent, nothing built, D6 naming deploy 1, every build reused.
 * 3. Deploy 3, other code: built, answering the new code.
 * 4. Deploy 4, a build step that fails: build_failed with step_failed, E1
 *    naming deploy 3; the app's container the same, answering and writing
 *    every second throughout.
 * 5. `zekno rollback --to 1`: deploy 5 runs deploy 1's kept image; nothing
 *    packed or sent, nothing built (D6).
 *
 * After each deploy that builds, the runner's work folders' parent
 * (`zekno-unpacked/`) is empty. Lines are compared with the CLI's word
 * functions by their row ids. Afterwards the app and its images are removed
 * with everything the runner made, and the Railpack images its builds
 * pulled; `/tmp/railpack` is removed when the proof made it.
 *
 * What it needs, besides the stand-in: ZEKNO_RAILPACK_ARCHIVES naming the
 * folder of kept archives (`pin.ts --keep`), which must hold this
 * machine's Railpack and mise archives; and leave to use `/tmp/railpack`
 * of this machine (`mayUseTmpRailpack`): GitHub's machine in a job, or
 * ZEKNO_PROOF_TMP_RAILPACK=1. To run it on the Mac (the runner placed by
 * `up` compiled after the last change to `apps/runner/src`):
 *
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts up --engine floor --store containerd
 *   cd apps/cli && ZEKNO_LINUX_SERVER=zekno-check-<id>-server ZEKNO_RAILPACK_ARCHIVES=<kept folder> ZEKNO_PROOF_TMP_RAILPACK=1 bun --no-env-file test test/scenarios/linux-proof-railpack.test.ts
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts down --id <id>
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { record } from "../../../runner/test/support/linux-server/jobs/record"
import { removeImages } from "../../../runner/test/support/linux-server/build-runs/rb7"
import { railpackImages } from "../../../runner/test/support/linux-server/railpack-inputs/rb8"
import { unpackedNow } from "../../../runner/test/support/linux-server/railpack-runner/reads"
import { leftBesides } from "../../../runner/test/support/linux-server/railpack-runner/world"
import { longestGap } from "../../../runner/test/support/real-build"
import { readKeptPlans } from "../../src/railpack/kept-plans"
import { toolsFolder } from "../../src/railpack/kept"
import { RAILPACK_PIN } from "../../src/railpack/pin"
import type { RailpackSystem } from "../../src/railpack/release"
import { lineText } from "../../src/shared/build-lines"
import {
  DEPLOY_MS,
  newAppName,
  proofGate,
  proofMachine,
  type ProofMachine,
  SERVER_NAME,
} from "../support/linux-proof"
import {
  containerImage,
  engineOf,
  imageArch,
  jobArch,
} from "../support/linux-proof-builds"
import {
  builderLines,
  failedLine,
  resultLine,
} from "../support/linux-proof-lines"
import {
  answerOf,
  hostSystem,
  keptFetch,
  mayUseTmpRailpack,
  pinnedAddresses,
  railpackProofLabels,
  standsAt,
  TMP_RAILPACK,
  tmpRailpackAfter,
  writeRailpackApp,
} from "../support/linux-proof-railpack"
import {
  type StandInWorld,
  standInWorld,
  tagOf,
} from "../support/linux-proof-stand-in"
import {
  ARCHIVES_VARIABLE,
  archivesFolder,
} from "../support/railpack/kept-program"

const PROOF = "The proof of step 2, Railpack (T247)"
const MINUTE = 60_000

const open = proofGate(PROOF)
if (!open.ready) console.log(open.skip)

describe.skipIf(!open.ready)(`${PROOF}, in the Linux stand-in`, () => {
  const app = newAppName()
  const where = ["--app", app, "--server", SERVER_NAME]
  let system: RailpackSystem = "linux-x64"
  const seen: string[] = []
  const keyOf = new Map<number, string>()
  let world: StandInWorld | undefined
  let machine: ProofMachine | undefined
  let kept: ReturnType<typeof keptFetch> | undefined
  let folder = ""
  let tmpWas: boolean | undefined
  let imagesBefore: string[] | undefined
  const m = () => machine!
  const stand = () => world!
  const run = () => {
    if (!open.ready) throw new Error("no stand-in")
    return open.inStandIn
  }

  beforeAll(async () => {
    if (!open.ready) return
    const may = mayUseTmpRailpack()
    if (!may.may) throw new Error(may.why)
    system = hostSystem(RAILPACK_PIN)
    const archives = archivesFolder()
    if (archives === undefined)
      throw new Error(
        `the Railpack proof needs the kept Railpack archives, and ${ARCHIVES_VARIABLE} is not set (the step "The pinned Railpack" keeps them on GitHub; on the Mac, M3's folder)`
      )
    for (const { name } of pinnedAddresses(RAILPACK_PIN, system))
      if (!existsSync(join(archives, name)))
        throw new Error(`${ARCHIVES_VARIABLE} holds no ${name}`)
    tmpWas = standsAt(TMP_RAILPACK)
    imagesBefore = await railpackImages(open.inStandIn)
    world = standInWorld(open.inStandIn, "railpack")
    await world.setUp()
    machine = proofMachine(open)
    kept = keptFetch(archives, RAILPACK_PIN, system)
    machine.deps.fetch = kept.fetch
    await machine.addServer()
    folder = machine.appFolder(app)
    writeRailpackApp(folder, "v1")
  }, 5 * MINUTE)

  afterAll(async () => {
    const left = world === undefined ? [] : await world.cleanUp([app])
    let still: string[] = []
    if (open.ready && imagesBefore !== undefined) {
      const was = imagesBefore
      const pulled = (await railpackImages(open.inStandIn)).filter(
        (ref) => !was.includes(ref)
      )
      still = await removeImages(open.inStandIn, pulled)
    }
    machine?.remove()
    if (tmpWas !== undefined) console.log(tmpRailpackAfter(tmpWas))
    expect([...leftBesides(left, still), ...still]).toEqual([])
  }, 10 * MINUTE)

  /** What `zekno status --json` says of the app's builds. */
  async function buildsOf(): Promise<Record<string, unknown> | undefined> {
    m().clear()
    expect(await m().zekno("status", "--server", SERVER_NAME, "--json")).toBe(0)
    const status = JSON.parse(m().out.at(-1)!) as {
      builds?: Record<string, Record<string, unknown>>
    }
    return status.builds?.[app]
  }

  /** The plan zekno keeps for the service `web` once a deploy is sent: its fingerprint. */
  function keptPlanHash(): string | undefined {
    const profile = JSON.parse(
      readFileSync(join(m().home, "profile.json"), "utf8")
    ) as { servers: { name: string; serverId: string }[] }
    const server = profile.servers.find((each) => each.name === SERVER_NAME)
    if (server === undefined) return undefined
    return readKeptPlans(m().home, server.serverId, app).get("web")?.hash
  }

  /** The one key a deploy that built added to the runner's kept images. */
  async function newKey(before: readonly string[]): Promise<string[]> {
    return (await stand().keptKeys(app)).filter((key) => !before.includes(key))
  }

  const deploy = () => m().zeknoIn(folder, "deploy", ...where)

  test(
    "deploy 1 from a profile that never fetched Railpack: Railpack and mise fetched from their pinned addresses, the plan made, the app built and answering for the stand-in's processor; the work folder gone",
    async () => {
      const tools = toolsFolder(m().home, RAILPACK_PIN, system)
      expect(existsSync(tools)).toBe(false)
      m().clear()
      const since = await stand().clock()
      const code = await deploy()
      const to = await stand().clock()
      if (code !== 0) console.log(m().err.slice(-8).join("\n"))
      expect({ code, out: m().out }).toEqual({
        code: 0,
        out: [resultLine(1, app, SERVER_NAME)],
      })
      expect([...kept!.asked].sort()).toEqual(
        pinnedAddresses(RAILPACK_PIN, system)
          .map(({ url }) => url)
          .sort()
      )
      expect(existsSync(tools)).toBe(true)
      expect(m().requests).toContain("pack")
      expect(builderLines(m().err).length).toBeGreaterThan(0)
      expect(keptPlanHash()).toMatch(/^[0-9a-f]{64}$/)
      expect(
        await stand().until(() => stand().insideBody(app), answerOf("v1"))
      ).toBe(answerOf("v1"))
      const made = await newKey([])
      expect(made).toHaveLength(1)
      keyOf.set(1, made[0]!)
      expect(await stand().builtTags(app)).toEqual([tagOf(app, made[0]!)])
      expect(await unpackedNow(run())).toEqual([])
      // B1: built for the stand-in's own processor, and on GitHub for the job's machine.
      const arch = await imageArch(run(), tagOf(app, made[0]!))
      expect(arch).toBe((await engineOf(run())).arch)
      expect(arch).toBe(jobArch() ?? arch)
      seen.push(
        `deploy 1 fetched and kept Railpack ${RAILPACK_PIN.version} and mise ${RAILPACK_PIN.downloads.mise.version} for ${system}, built for ${arch} and started in ${to - since} s`
      )
    },
    DEPLOY_MS
  )

  test(
    "deploy 2 with nothing changed: the same plan, nothing fetched, no pack sent, nothing built, every build reused (D6)",
    async () => {
      const plan = keptPlanHash()
      const asked = kept!.asked.length
      const tags = await stand().builtTags(app)
      const records = await stand().recordCount()
      m().clear()
      expect(await deploy()).toBe(0)
      expect(m().out).toEqual([resultLine(2, app, SERVER_NAME)])
      expect(kept!.asked).toHaveLength(asked)
      expect(keptPlanHash()).toBe(plan!)
      expect(m().requests).not.toContain("pack")
      expect(builderLines(m().err)).toEqual([])
      expect(m().err).toContain(
        lineText({ id: "D6", service: "web", deploy: 1 })
      )
      expect(await stand().builtTags(app)).toEqual(tags)
      expect(await stand().recordCount()).toBe(records)
      expect(await buildsOf()).toMatchObject({
        running: 2,
        last: { sequence: 2, outcome: "reused" },
      })
      seen.push("deploy 2 sent nothing and reused deploy 1's build")
    },
    DEPLOY_MS
  )

  test(
    "deploy 3 with other code: built, answering the new code; the work folder gone",
    async () => {
      writeRailpackApp(folder, "v2")
      const before = await stand().keptKeys(app)
      m().clear()
      expect(await deploy()).toBe(0)
      expect(m().out).toEqual([resultLine(3, app, SERVER_NAME)])
      expect(m().requests).toContain("pack")
      expect(
        await stand().until(() => stand().insideBody(app), answerOf("v2"))
      ).toBe(answerOf("v2"))
      const made = await newKey(before)
      expect(made).toHaveLength(1)
      keyOf.set(3, made[0]!)
      expect(await unpackedNow(run())).toEqual([])
      seen.push("deploy 3 built the new code")
    },
    DEPLOY_MS
  )

  test(
    "deploy 4, a build step that fails: build_failed with step_failed, E1 naming deploy 3; the app the same, answering and writing every second",
    async () => {
      const container = await stand().appContainer(app)
      const { now: from } = await stand().ticks(container)
      const tags = await stand().builtTags(app)
      writeRailpackApp(folder, "v2", { failing: true })
      m().clear()
      expect(await deploy()).toBe(1)
      expect(m().out).toEqual([])
      expect(m().err).toContain(
        failedLine({
          id: "E1",
          service: "web",
          server: SERVER_NAME,
          app,
          running: 3,
        })
      )
      expect(await buildsOf()).toMatchObject({
        running: 3,
        last: { sequence: 4, outcome: "build_failed", reason: "step_failed" },
      })
      expect(await stand().appContainer(app)).toBe(container)
      const { now, ticks } = await stand().ticks(container)
      expect(now - from).toBeGreaterThan(0)
      expect(longestGap(ticks, from, now)).toBeLessThanOrEqual(3)
      expect(await stand().insideBody(app)).toBe(answerOf("v2"))
      expect(await stand().builtTags(app)).toEqual(tags)
      expect(await unpackedNow(run())).toEqual([])
      seen.push(
        `deploy 4 build_failed step_failed; the app wrote for ${now - from} s throughout`
      )
    },
    DEPLOY_MS
  )

  test(
    "zekno rollback --to 1: deploy 5 runs deploy 1's kept image; nothing packed or sent, nothing built (D6)",
    async () => {
      const tags = await stand().builtTags(app)
      const records = await stand().recordCount()
      m().clear()
      expect(await m().zekno("rollback", "--to", "1", ...where)).toBe(0)
      expect(m().out.at(-1)).toBe(resultLine(5, app, SERVER_NAME))
      expect(m().requests).not.toContain("pack")
      expect(builderLines(m().err)).toEqual([])
      expect(m().err).toContain(
        lineText({ id: "D6", service: "web", deploy: 1 })
      )
      expect(await stand().builtTags(app)).toEqual(tags)
      expect(await stand().recordCount()).toBe(records)
      expect(
        await stand().until(() => stand().insideBody(app), answerOf("v1"))
      ).toBe(answerOf("v1"))
      expect(await containerImage(run(), await stand().appContainer(app))).toBe(
        tagOf(app, keyOf.get(1)!)
      )
      seen.push("deploy 5 rolled back to deploy 1's kept image")
    },
    DEPLOY_MS
  )

  test(
    "afterwards: no build under way, no zekno.invalid tag the state does not name, Docker's build records as before, nothing in the work folders' parent",
    async () => {
      expect((await stand().stateNow()).building).toBeNull()
      expect(await stand().strayTags(app)).toEqual([])
      expect(await stand().recordCount()).toBe(stand().w.records)
      expect(await unpackedNow(run())).toEqual([])
      for (const label of railpackProofLabels())
        record(label, `linux-proof-railpack: ${seen.join("; ")}`)
    },
    2 * MINUTE
  )
})
