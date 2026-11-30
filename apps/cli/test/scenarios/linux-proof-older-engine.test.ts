/**
 * B5, a server below the floor (specs/016-build-from-source, T171 and T172;
 * quickstart.md US9, "GitHub (job older-engine, B5)"; FR-034a, SC-018), in
 * job `older-engine` on each of its engines, one after another in one
 * stand-in, and on the Mac in the stand-in. It runs only through
 * ZEKNO_LINUX_SERVER and says in one line when it skips; without the switch
 * it starts nothing. On an engine the job does not run it says so in one
 * line and skips.
 *
 * zekno of this commit, in this process with no terminal and a throwaway
 * profile (`support/linux-proof.ts`), adds the stand-in with the runner
 * `server.ts up` placed. On 29.4.3 (`older`) and on Ubuntu's `docker.io`
 * with and without its buildx (`distro`, `distro-no-buildx`), all below the
 * engine floor 29.5:
 *
 * - a deploy of the fixture `dockerfile-web` stops before signing with F4,
 *   naming the engine pins.json gives, after zekno asked `builder`: no
 *   `deploy`, no `pack`, no number used;
 * - the runner, handed a deploy that builds signed in the test (the checks'
 *   own runner, `through-runner/world.ts`), answers `docker_too_old` with
 *   that engine, and uses no number;
 * - `zekno doctor --builds` says G34.
 *
 * On `floor-no-buildx`, the floor with no build plugin, zekno does not know
 * before signing: the deploy ends with the runner's refusal, R13, no number
 * used; the runner handed one answers `no_build_plugin`; the doctor says
 * G35. Then, with item 11 (a) as check L2 settled it on 2026-11-28, a build
 * plugin below the buildx floor 0.34.1: F4a before signing and G34a in
 * `zekno doctor --builds` (T172). No engine of pins.json pairs an engine at
 * the floor with an older buildx, so the proof puts a plugin there that
 * answers only its metadata and `docker buildx version`, with the version
 * Ubuntu's `docker-buildx` has in pins.json, and removes it afterwards
 * (`support/linux-proof-builds.ts`).
 *
 * On every engine whose packages hold Docker Compose, an app that runs an
 * image still deploys and answers (SC-018). Ubuntu's `docker.io` as pins.json
 * holds it has no Compose, which every deploy needs, so on `distro` and
 * `distro-no-buildx` that part says so in one line and is not shown (the
 * maintainer's to decide, in the report of T171). Lines are compared with
 * the CLI's word functions by their row ids, never typed here. Afterwards
 * the apps, their images and everything the runner made are removed
 * (`support/linux-proof-stand-in.ts`).
 *
 * To run it on the Mac, on each engine in turn:
 *
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts up --engine older --store containerd
 *   cd apps/cli && ZEKNO_LINUX_SERVER=zekno-check-<id>-server bun --no-env-file test test/scenarios/linux-proof-older-engine.test.ts
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts engine --id <id> --engine distro
 *   (the test again, then distro-no-buildx and floor-no-buildx the same way)
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts down --id <id>
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { file } from "../../../runner/test/support/code-packs"
import {
  legOf,
  record,
} from "../../../runner/test/support/linux-server/jobs/record"
import { loadPins } from "../../../runner/test/support/linux-server/pins"
import { stateNow } from "../../../runner/test/support/linux-server/through-runner/calls"
import { lastNumberOf } from "../../../runner/test/support/linux-server/through-runner/places"
import { throughRunner } from "../../../runner/test/support/linux-server/through-runner/world"
import { BASE } from "../../../runner/test/support/real-build"
import {
  buildPluginOld,
  dockerOld,
  installBuildPlugin,
  NO_BUILD_PLUGIN,
  updateBuildPlugin,
  updateDocker,
} from "../../src/ops/doctor-words"
import { lineText } from "../../src/shared/build-lines"
import {
  APP_PORT,
  copyFixture,
  DEPLOY_MS,
  newAppName,
  proofGate,
  proofMachine,
  type ProofMachine,
  SERVER_NAME,
} from "../support/linux-proof"
import {
  doctorRows,
  oldBuildxScript,
  placeOldBuildxScript,
  removeOldBuildxScript,
} from "../support/linux-proof-builds"
import { resultLine } from "../support/linux-proof-lines"
import {
  type StandInWorld,
  standInWorld,
} from "../support/linux-proof-stand-in"

const PROOF = "B5, a server below the floor (T171, T172)"
const MINUTE = 60_000
/** The checks' own runner, for the deploy signed in the test. */
const RUNNER_ROOT = "/tmp/zekno-check-older-engine"
const RUNNER_APP = "check-older-engine"
/** What the app that runs an image serves. */
const IMAGE_PAGE = "zekno-image-deploy"

/** What the runner refuses a build with on each engine of the job. */
const REFUSALS = {
  older: "docker_too_old",
  distro: "docker_too_old",
  "distro-no-buildx": "docker_too_old",
  "floor-no-buildx": "no_build_plugin",
} as const
type Leg = keyof typeof REFUSALS

const pins = loadPins()
const open = proofGate(PROOF)
if (!open.ready) console.log(open.skip)
const engine = open.ready ? legOf(process.env).engine : undefined
const leg =
  engine !== undefined && Object.hasOwn(REFUSALS, engine)
    ? (engine as Leg)
    : undefined
if (open.ready && leg === undefined)
  console.log(
    `${PROOF} skipped: it runs on ${Object.keys(REFUSALS).join(", ")}, and this stand-in runs ${engine}`
  )
const refusal = leg === undefined ? undefined : REFUSALS[leg]
const pinned = leg === undefined ? undefined : pins.engines[leg]
const compose = pinned?.compose !== undefined
if (leg !== undefined && !compose)
  console.log(
    `${PROOF}: the image deploy is not shown on ${leg}: its packages as pins.json holds them have no Docker Compose`
  )
/** The build plugin below the floor T172 stands in for: Ubuntu's `docker-buildx` of pins.json. */
const OLD_BUILDX = pins.engines.distro.buildx!

/** A settings file whose one service runs the fixtures' base, serving a page on the fixtures' port. */
function imageSettings(): string {
  const start = `sh -c "echo ${IMAGE_PAGE} > /tmp/index.html && exec httpd -f -p ${APP_PORT} -h /tmp"`
  const settings = {
    zekno: 1,
    services: {
      web: {
        source: { image: BASE },
        deploy: { start },
        networking: { port: APP_PORT },
      },
    },
  }
  return `${JSON.stringify(settings, null, 2)}\n`
}

describe.skipIf(leg === undefined)(`${PROOF}, in the Linux stand-in`, () => {
  const app = newAppName()
  const imageApp = newAppName()
  const where = (name: string) => ["--app", name, "--server", SERVER_NAME]
  const seen: string[] = []
  let world: StandInWorld | undefined
  let machine: ProofMachine | undefined
  let folder = ""
  /** The build plugin below the floor is in the stand-in: afterwards it is removed. */
  let oldPlaced = false
  const m = () => machine!
  const stand = () => world!
  const run = () => {
    if (!open.ready) throw new Error("no stand-in")
    return open.inStandIn
  }

  beforeAll(async () => {
    if (!open.ready) return
    world = standInWorld(open.inStandIn, "older-engine")
    await world.setUp()
    machine = proofMachine(open)
    await machine.addServer()
    folder = machine.appFolder(app)
    copyFixture("dockerfile-web", folder)
  }, 5 * MINUTE)

  afterAll(async () => {
    if (open.ready && oldPlaced)
      await open.inStandIn(["sh", "-c", removeOldBuildxScript()])
    const left = world === undefined ? [] : await world.cleanUp([app, imageApp])
    machine?.remove()
    expect(left).toEqual([])
  }, 10 * MINUTE)

  /** The rows `zekno doctor --builds --json` gave the stand-in. */
  async function doctorBuilds() {
    m().clear()
    await m().zekno("doctor", "--server", SERVER_NAME, "--json", "--builds")
    return doctorRows(m().out.at(-1)!, SERVER_NAME)
  }

  test.skipIf(refusal !== "docker_too_old")(
    "a deploy that builds: F4 before signing, naming the engine, after zekno asked builder; nothing signed, no number used",
    async () => {
      m().clear()
      expect(await m().zeknoIn(folder, "deploy", ...where(app))).toBe(1)
      expect(m().out).toEqual([])
      expect(m().err.at(-1)).toBe(
        lineText({ id: "F4", server: SERVER_NAME, engine: pinned!.engine })
      )
      expect(m().requests).toContain("builder")
      expect(m().requests).not.toContain("pack")
      expect(m().requests).not.toContain("deploy")
      expect(lastNumberOf(await stand().stateNow(), app)).toBe(0)
      seen.push(`F4 for ${pinned!.engine}`)
    },
    DEPLOY_MS
  )

  test.skipIf(refusal !== "no_build_plugin")(
    "a deploy that builds: the runner refuses it with no build plugin, R13; no number used",
    async () => {
      m().clear()
      expect(await m().zeknoIn(folder, "deploy", ...where(app))).toBe(1)
      expect(m().out).toEqual([])
      expect(m().err.at(-1)).toBe(lineText({ id: "R13" }))
      expect(m().requests).toContain("deploy")
      expect(lastNumberOf(await stand().stateNow(), app)).toBe(0)
      seen.push("R13")
    },
    DEPLOY_MS
  )

  test(
    "the runner, handed a deploy that builds signed in the test: refused before the number, no number used",
    async () => {
      const files = [
        file("Dockerfile", `FROM ${BASE}\nCOPY hello.txt /hello.txt\n`),
        file("hello.txt", "zekno proof B5\n"),
      ]
      const answered = await throughRunner(
        run(),
        { root: RUNNER_ROOT, apps: [RUNNER_APP] },
        async (runner) => {
          const sent = await runner.deploy(RUNNER_APP, files)
          return {
            result: sent.result,
            last: lastNumberOf(
              await stateNow(run(), runner.places),
              RUNNER_APP
            ),
          }
        }
      )
      expect(answered.result).toMatchObject({
        outcome: "refused",
        reason: refusal,
        ...(refusal === "docker_too_old"
          ? { docker: { engine: pinned!.engine } }
          : {}),
      })
      expect(answered.last).toBe(0)
      seen.push(`the runner answered ${refusal}`)
    },
    DEPLOY_MS
  )

  test(
    "zekno doctor --builds: G34 for an engine below the floor, G35 with no build plugin",
    async () => {
      const rows = await doctorBuilds()
      expect(rows.get("builds")).toMatchObject(
        refusal === "docker_too_old"
          ? {
              result: "problem",
              detail: dockerOld(pinned!.engine),
              next: updateDocker(SERVER_NAME),
            }
          : {
              result: "problem",
              detail: NO_BUILD_PLUGIN,
              next: installBuildPlugin(SERVER_NAME),
            }
      )
      seen.push(`doctor: ${rows.get("builds")!.detail}`)
    },
    2 * MINUTE
  )

  test.skipIf(!compose)(
    "an app that runs an image still deploys, and answers",
    async () => {
      const images = m().appFolder(imageApp)
      writeFileSync(join(images, "zekno.app.json"), imageSettings())
      m().clear()
      expect(await m().zeknoIn(images, "deploy", ...where(imageApp))).toBe(0)
      expect(m().out).toEqual([resultLine(1, imageApp, SERVER_NAME)])
      expect(m().requests).not.toContain("builder")
      expect(
        await stand().until(
          () => stand().insideBody(imageApp),
          `${IMAGE_PAGE}\n`
        )
      ).toBe(`${IMAGE_PAGE}\n`)
      seen.push("an image deploy started and answered")
    },
    DEPLOY_MS
  )

  test.skipIf(leg !== "floor-no-buildx")(
    "a build plugin below the floor 0.34.1: F4a before signing, and G34a in zekno doctor --builds (T172)",
    async () => {
      // Its path is the proof's own: whatever is there afterwards is removed.
      oldPlaced = true
      const placed = await run()(["sh", "-c", placeOldBuildxScript()], {
        stdin: { text: oldBuildxScript(OLD_BUILDX) },
      })
      expect(placed.code).toBe(0)
      try {
        m().clear()
        expect(await m().zeknoIn(folder, "deploy", ...where(app))).toBe(1)
        expect(m().err.at(-1)).toBe(
          lineText({ id: "F4a", server: SERVER_NAME, buildx: OLD_BUILDX })
        )
        expect(m().requests).toContain("builder")
        expect(m().requests).not.toContain("deploy")
        expect(lastNumberOf(await stand().stateNow(), app)).toBe(0)
        const rows = await doctorBuilds()
        expect(rows.get("builds")).toMatchObject({
          result: "problem",
          detail: buildPluginOld(OLD_BUILDX),
          next: updateBuildPlugin(SERVER_NAME),
        })
        seen.push(`build plugin ${OLD_BUILDX}: F4a, G34a`)
      } finally {
        const removed = await run()(["sh", "-c", removeOldBuildxScript()])
        if (removed.code === 0) oldPlaced = false
      }
    },
    DEPLOY_MS
  )

  test(
    "afterwards: no build under way, and nothing of the apps' builds in the stand-in",
    async () => {
      expect((await stand().stateNow()).building).toBeNull()
      expect(await stand().builtTags(app)).toEqual([])
      record("B5", `linux-proof-older-engine: ${seen.join("; ")}`)
    },
    2 * MINUTE
  )
})
