/**
 * The proof of US8, US11 and doctor (specs/016-build-from-source, T170;
 * quickstart.md US8, US9 and US11, "Linux stand-in, GitHub (job proof)";
 * B4's proof part; SC-020), in job `proof` at the floor and the newest, and
 * on the Mac in the stand-in. It runs only through ZEKNO_LINUX_SERVER and
 * says in one line when it skips; without the switch it starts nothing.
 *
 * zekno of this commit, in this process with no terminal and a throwaway
 * profile (`support/linux-proof.ts`), deploys the fixture `dockerfile-web`
 * four times, each with other code, then three times with the Dockerfile of
 * `fails-at-step`: E1 naming deploy 4 each time, and the runner keeps the
 * images of deploys 2, 3 and 4 only. `zekno rollback --to 3` is deploy 8: no
 * `pack`, no build line, no new image or record, D6 naming deploy 3, and the
 * app's container runs deploy 3's kept image and answers with its page.
 *
 * The fixture `dockerfile-args` declares `ARG API_URL` and writes it into
 * the page it serves; its service has the plain variables API_URL and
 * NODE_ENV. Its first deploy says B10 for API_URL alone, the page holds
 * API_URL's value and the image's history names no NODE_ENV. A change of
 * NODE_ENV alone sends no `pack` and builds nothing (D6); a change of
 * API_URL says B23, sends the code and builds again. zekno sends its
 * settings file with the code unless `.dockerignore` leaves it out, and the
 * fixture's does: with it in the pack, a change of NODE_ENV in the file
 * would change the code sent (the maintainer's to decide, in the report of
 * T170).
 *
 * `zekno doctor` then shows the Builds rows of a server that can build: G33
 * with the engine and processor the runner reports, which are the stand-in's
 * own, and G37 with what the runner says its images and cache take, each
 * compared with its row's words for the figures the runner gave on a session
 * of its own (`support/linux-proof-builds.ts`). With the work folders'
 * parent on a small tmpfs, below the disk floor, `zekno doctor --builds`
 * says G38 on the Disk line. Lines are compared with the CLI's word
 * functions by their row ids, never typed here. Afterwards the tmpfs is
 * unmounted, no `zekno.invalid/*` tag is left that the state does not name,
 * and the apps and their images are removed with everything the runner made
 * (`support/linux-proof-stand-in.ts`).
 *
 * To run it on the Mac (the runner placed by `up` compiled after the last
 * change to `apps/runner/src`):
 *
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts up --engine floor --store containerd
 *   cd apps/cli && ZEKNO_LINUX_SERVER=zekno-check-<id>-server bun --no-env-file test test/scenarios/linux-proof-rollback.test.ts
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts down --id <id>
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { record } from "../../../runner/test/support/linux-server/jobs/record"
import {
  buildDisk,
  canBuild,
  diskBelowFloor,
  freeSpaceToBuild,
} from "../../src/ops/doctor-words"
import { lineText } from "../../src/shared/build-lines"
import {
  copyFixture,
  DEPLOY_MS,
  newAppName,
  proofGate,
  proofMachine,
  type ProofMachine,
  SERVER_NAME,
} from "../support/linux-proof"
import {
  askBuilder,
  containerImage,
  doctorRows,
  engineOf,
  historyOf,
  mountSmallScript,
  readsSentence,
  unmountSmallScript,
} from "../support/linux-proof-builds"
import {
  builderLines,
  failedLine,
  resultLine,
} from "../support/linux-proof-lines"
import {
  type StandInWorld,
  standInWorld,
  tagOf,
} from "../support/linux-proof-stand-in"

const PROOF = "The proof of US8, US11 and doctor (T170)"
const MINUTE = 60_000

const open = proofGate(PROOF)
if (!open.ready) console.log(open.skip)

/** Sets a plain variable of the service `web` in the folder's settings file, as a person would write it. */
function setPlain(folder: string, name: string, value: string): void {
  const path = join(folder, "zekno.app.json")
  const settings = JSON.parse(readFileSync(path, "utf8")) as {
    services: { web: { variables: { plain: Record<string, string> } } }
  }
  settings.services.web.variables.plain[name] = value
  writeFileSync(path, `${JSON.stringify(settings, null, 2)}\n`)
}

/** The value a plain variable of `web` has in the folder's settings file. */
function plainOf(folder: string, name: string): string {
  const settings = JSON.parse(
    readFileSync(join(folder, "zekno.app.json"), "utf8")
  ) as { services: { web: { variables: { plain: Record<string, string> } } } }
  return settings.services.web.variables.plain[name]!
}

describe.skipIf(!open.ready)(`${PROOF}, in the Linux stand-in`, () => {
  const app = newAppName()
  const args = newAppName()
  const where = (name: string) => ["--app", name, "--server", SERVER_NAME]
  const seen: string[] = []
  /** The key each deploy of `app` built, by its number. */
  const keyOf = new Map<number, string>()
  let world: StandInWorld | undefined
  let machine: ProofMachine | undefined
  let folder = ""
  let argsFolder = ""
  const m = () => machine!
  const stand = () => world!
  const run = () => {
    if (!open.ready) throw new Error("no stand-in")
    return open.inStandIn
  }

  beforeAll(async () => {
    if (!open.ready) return
    world = standInWorld(open.inStandIn, "rollback")
    await world.setUp()
    machine = proofMachine(open)
    await machine.addServer()
    folder = machine.appFolder(app)
    copyFixture("dockerfile-web", folder)
    argsFolder = machine.appFolder(args)
    copyFixture("dockerfile-args", argsFolder)
  }, 5 * MINUTE)

  afterAll(async () => {
    if (open.ready) await open.inStandIn(["sh", "-c", unmountSmallScript()])
    const left = world === undefined ? [] : await world.cleanUp([app, args])
    machine?.remove()
    expect(left).toEqual([])
  }, 10 * MINUTE)

  /** What `zekno status --json` says of an app's builds. */
  async function buildsOf(name: string): Promise<unknown> {
    m().clear()
    expect(await m().zekno("status", "--server", SERVER_NAME, "--json")).toBe(0)
    const status = JSON.parse(m().out.at(-1)!) as {
      builds?: Record<string, unknown>
    }
    return status.builds?.[name]
  }

  /** `zekno doctor --json` of the stand-in, with the flags given; its rows by check. */
  async function doctorOf(...flags: string[]) {
    m().clear()
    await m().zekno("doctor", "--server", SERVER_NAME, "--json", ...flags)
    return doctorRows(m().out.at(-1)!, SERVER_NAME)
  }

  test(
    "deploys 1 to 4, each with other code: each built and started; the runner keeps the images of deploys 2, 3 and 4",
    async () => {
      for (let sequence = 1; sequence <= 4; sequence++) {
        if (sequence > 1)
          writeFileSync(
            join(folder, "www", "index.html"),
            `hello v${sequence}\n`
          )
        const before = await stand().keptKeys(app)
        m().clear()
        expect(await m().zeknoIn(folder, "deploy", ...where(app))).toBe(0)
        expect(m().out).toEqual([resultLine(sequence, app, SERVER_NAME)])
        expect(m().requests).toContain("pack")
        expect(builderLines(m().err).length).toBeGreaterThan(0)
        const made = (await stand().keptKeys(app)).filter(
          (key) => !before.includes(key)
        )
        expect(made).toHaveLength(1)
        keyOf.set(sequence, made[0]!)
      }
      const kept = [2, 3, 4].map((sequence) => keyOf.get(sequence)!)
      expect([...(await stand().keptKeys(app))].sort()).toEqual(
        [...kept].sort()
      )
      expect(await stand().builtTags(app)).toEqual(
        kept.map((key) => tagOf(app, key)).sort()
      )
      expect(
        await stand().until(() => stand().insideBody(app), "hello v4\n")
      ).toBe("hello v4\n")
    },
    4 * DEPLOY_MS
  )

  test(
    "deploys 5, 6 and 7 fail to build: E1 naming deploy 4 each time; the images kept are the same, and deploy 4 still answers",
    async () => {
      const tags = await stand().builtTags(app)
      copyFixture("fails-at-step", folder)
      for (let sequence = 5; sequence <= 7; sequence++) {
        // Each failed deploy sends other code, so none is the same build again.
        writeFileSync(join(folder, "attempt.txt"), `${sequence}\n`)
        m().clear()
        expect(await m().zeknoIn(folder, "deploy", ...where(app))).toBe(1)
        expect(m().out).toEqual([])
        expect(m().err).toContain(
          failedLine({
            id: "E1",
            service: "web",
            server: SERVER_NAME,
            app,
            running: 4,
          })
        )
        expect(await buildsOf(app)).toMatchObject({
          running: 4,
          last: { sequence, outcome: "build_failed", reason: "step_failed" },
        })
      }
      expect(await stand().builtTags(app)).toEqual(tags)
      expect(await stand().insideBody(app)).toBe("hello v4\n")
      seen.push("deploys 5 to 7 build_failed step_failed, deploys 2 to 4 kept")
    },
    3 * DEPLOY_MS
  )

  test(
    "zekno rollback --to 3: deploy 8 runs deploy 3's kept image; nothing packed or sent, nothing built (D6)",
    async () => {
      const tags = await stand().builtTags(app)
      const records = await stand().recordCount()
      m().clear()
      expect(await m().zekno("rollback", "--to", "3", ...where(app))).toBe(0)
      expect(m().out.at(-1)).toBe(resultLine(8, app, SERVER_NAME))
      expect(m().requests).not.toContain("pack")
      expect(builderLines(m().err)).toEqual([])
      expect(m().err).toContain(
        lineText({ id: "D6", service: "web", deploy: 3 })
      )
      expect(await stand().builtTags(app)).toEqual(tags)
      expect(await stand().recordCount()).toBe(records)
      expect(await containerImage(run(), await stand().appContainer(app))).toBe(
        tagOf(app, keyOf.get(3)!)
      )
      expect(
        await stand().until(() => stand().insideBody(app), "hello v3\n")
      ).toBe("hello v3\n")
      expect(await buildsOf(app)).toMatchObject({
        running: 8,
        last: { sequence: 8, outcome: "reused" },
      })
      seen.push("rollback --to 3 ran deploy 3's image as deploy 8, no pack")
    },
    DEPLOY_MS
  )

  test(
    "dockerfile-args: the build reads API_URL (B10) and is never given NODE_ENV; the image holds API_URL's value, its history no NODE_ENV",
    async () => {
      const value = plainOf(argsFolder, "API_URL")
      m().clear()
      expect(await m().zeknoIn(argsFolder, "deploy", ...where(args))).toBe(0)
      expect(m().out).toEqual([resultLine(1, args, SERVER_NAME)])
      expect(m().err).toContain(readsSentence("web", ["API_URL"]))
      expect(m().err).not.toContain(
        readsSentence("web", ["API_URL", "NODE_ENV"])
      )
      expect(
        await stand().until(() => stand().insideBody(args), `${value}\n`)
      ).toBe(`${value}\n`)
      const [key] = await stand().keptKeys(args)
      const history = await historyOf(run(), tagOf(args, key!))
      expect(history.length).toBeGreaterThan(0)
      expect(history.filter((line) => line.includes("NODE_ENV"))).toEqual([])
    },
    DEPLOY_MS
  )

  test(
    "only NODE_ENV changed: no pack, no build, the build of deploy 1 reused (D6)",
    async () => {
      const tags = await stand().builtTags(args)
      const records = await stand().recordCount()
      setPlain(argsFolder, "NODE_ENV", "staging")
      m().clear()
      expect(await m().zeknoIn(argsFolder, "deploy", ...where(args))).toBe(0)
      expect(m().out).toEqual([resultLine(2, args, SERVER_NAME)])
      expect(m().requests).not.toContain("pack")
      expect(builderLines(m().err)).toEqual([])
      expect(m().err).toContain(
        lineText({ id: "D6", service: "web", deploy: 1 })
      )
      expect(await stand().builtTags(args)).toEqual(tags)
      expect(await stand().recordCount()).toBe(records)
      seen.push("NODE_ENV alone changed: reused, no pack")
    },
    DEPLOY_MS
  )

  test(
    "API_URL changed: B23, the code sent and built again; the new image holds the new value and its history no NODE_ENV",
    async () => {
      const before = await stand().keptKeys(args)
      const value = "https://api.example.com/v2"
      setPlain(argsFolder, "API_URL", value)
      m().clear()
      expect(await m().zeknoIn(argsFolder, "deploy", ...where(args))).toBe(0)
      expect(m().out).toEqual([resultLine(3, args, SERVER_NAME)])
      expect(m().err).toContain(
        lineText({ id: "B23", service: "web", name: "API_URL" })
      )
      expect(m().requests).toContain("pack")
      expect(builderLines(m().err).length).toBeGreaterThan(0)
      const made = (await stand().keptKeys(args)).filter(
        (key) => !before.includes(key)
      )
      expect(made).toHaveLength(1)
      expect(
        await stand().until(() => stand().insideBody(args), `${value}\n`)
      ).toBe(`${value}\n`)
      const history = await historyOf(run(), tagOf(args, made[0]!))
      expect(history.filter((line) => line.includes("NODE_ENV"))).toEqual([])
      seen.push("API_URL changed: B23, built again")
    },
    DEPLOY_MS
  )

  test(
    "zekno doctor: the Builds and Build disk rows of a server that can build (G33, G37), in their rows' words for what the runner reports",
    async () => {
      const builder = await askBuilder(run())
      const docker = await engineOf(run())
      expect(builder.can).toBe("yes")
      expect(builder.docker.engine).toBe(docker.engine)
      expect(builder.arch).toBe(docker.arch)
      expect(builder.usage).toBeDefined()
      expect(builder.usage).not.toBeNull()
      const rows = await doctorOf()
      expect(rows.get("builds")).toMatchObject({
        result: "good",
        detail: canBuild(builder.docker.engine!, builder.arch),
      })
      expect(rows.get("build_disk")).toMatchObject({
        result: "good",
        detail: buildDisk(builder.usage!.images + builder.usage!.cache),
      })
      seen.push(`doctor: ${rows.get("builds")!.detail}`)
    },
    2 * MINUTE
  )

  test(
    "zekno doctor --builds with the work folders' disk below the floor: G33, G37, and G38 on the Disk line",
    async () => {
      const mounted = await run()(["sh", "-c", mountSmallScript()])
      expect(mounted.code).toBe(0)
      try {
        const builder = await askBuilder(run())
        const { free, floor } = builder.disk
        expect(free).not.toBeNull()
        expect(free!).toBeLessThan(floor)
        const rows = await doctorOf("--builds")
        expect(rows.get("builds")).toMatchObject({
          result: "good",
          detail: canBuild(builder.docker.engine!, builder.arch),
        })
        expect(rows.get("build_disk")).toMatchObject({
          result: "good",
          detail: buildDisk(builder.usage!.images + builder.usage!.cache),
        })
        expect(rows.get("disk")).toMatchObject({
          result: "warning",
          detail: diskBelowFloor(free!, floor),
          next: freeSpaceToBuild(SERVER_NAME),
        })
        seen.push(
          `doctor --builds on a small disk: ${rows.get("disk")!.detail}`
        )
      } finally {
        await run()(["sh", "-c", unmountSmallScript()])
      }
    },
    2 * MINUTE
  )

  test(
    "afterwards: no build under way, no zekno.invalid tag the state does not name, Docker's build records as before",
    async () => {
      expect((await stand().stateNow()).building).toBeNull()
      expect(await stand().strayTags(app)).toEqual([])
      expect(await stand().strayTags(args)).toEqual([])
      expect(await stand().recordCount()).toBe(stand().w.records)
      record("B4 (proof part)", `linux-proof-rollback: ${seen.join("; ")}`)
    },
    2 * MINUTE
  )
})
