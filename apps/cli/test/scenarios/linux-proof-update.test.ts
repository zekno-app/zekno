/**
 * B6, the update from runner 0.1.1 (specs/016-build-from-source, T174;
 * quickstart.md US10, "GitHub (job released, B6, after M7)"; FR-085), in job
 * `released` at the floor, and on the Mac in the stand-in. It runs only
 * through ZEKNO_LINUX_SERVER and says in one line when it skips; without the
 * switch it starts nothing. It also skips, in one line, while zekno's
 * runner-release.json names no runner newer than 0.1.1 with its checksums.
 *
 * Runner 0.1.1 itself is fetched in the stand-in as check L1 fetches it, its
 * SHA-256 held to what commit `ee40f7d` recorded, and put at
 * `/usr/local/bin/zekno-runner` with the stand-in's own runner kept aside
 * (`support/linux-proof-update.ts`). zekno of this commit, in this process
 * with no terminal and a throwaway profile (`support/linux-proof.ts`), adds
 * the stand-in with that runner (F13) and deploys an app that runs the
 * fixtures' base, serving a page on 8080, with one domain: the app answers
 * inside the stand-in, and its domain over HTTPS through its route, Caddy's
 * own authority the only one trusted.
 *
 * Then `zekno server update stand-in --yes`: the stand-in downloads the
 * runner zekno carries (runner-release.json: 0.1.2-dev.1 since 2026-12-01)
 * from its published release, and it is put in place only when its SHA-256
 * is the one zekno holds. After it the runner there has that SHA-256 and
 * answers that version; the app's container is the same one and answers;
 * `zekno status --json` names the same deploy, state and route, and says
 * nothing of the runner's version; the domain answers over HTTPS. Then the
 * folder becomes the fixture `dockerfile-web` with the same domain, and its
 * deploy is built on the server, started, and answers inside and over HTTPS.
 *
 * Every step is observed first, and the record line printed; then each part
 * is asserted in a test of its own on what was seen, so a failure says it.
 * Lines are compared with the CLI's word functions by their row ids, never
 * typed here (today's result line; F13, `runnerWarning`). The line
 * `zekno server update` prints has no row of its own and is recorded only.
 * Afterwards the stand-in's own runner is put back, and the app, its domain
 * and its images are removed with everything the runners made
 * (`support/linux-proof-stand-in.ts`).
 *
 * Both released runners come from GitHub's releases, so the stand-in needs
 * the network. To run it on the Mac (the runner placed by `up` is kept aside
 * and put back; its version does not matter here):
 *
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts up --engine floor --store containerd
 *   cd apps/cli && ZEKNO_LINUX_SERVER=zekno-check-<id>-server bun --no-env-file test test/scenarios/linux-proof-update.test.ts
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts down --id <id>
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import type { RunnerVersion } from "@workspace/core"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { record } from "../../../runner/test/support/linux-server/jobs/record"
import type { Arch } from "../../../runner/test/support/linux-server/checks/released-runner"
import {
  runnerRelation,
  runnerWarning,
} from "../../src/ops/server-runner-version"
import { SETTINGS_FILE } from "../../src/settings/values"
import { RUNNER_RELEASE } from "../../src/version/runner-release"
import {
  APP_PORT,
  DEPLOY_MS,
  newAppName,
  proofGate,
  proofMachine,
  type ProofMachine,
  SERVER_NAME,
} from "../support/linux-proof"
import { builderLines, resultLine } from "../support/linux-proof-lines"
import {
  type StandInWorld,
  standInWorld,
  tagOf,
} from "../support/linux-proof-stand-in"
import {
  builtBody,
  buildWithDomain,
  carriedHash,
  carriesNewer,
  FROM_VERSION,
  IMAGE_BODY,
  imageSettings,
  noNewerRunner,
  placeReleased,
  putBack,
  type ReleasedMade,
  type RunnerAt,
  runnerAt,
} from "../support/linux-proof-update"

const PROOF = "B6, the update from runner 0.1.1 (T174)"
const MINUTE = 60_000
const CARRIED = RUNNER_RELEASE

const open = proofGate(PROOF)
const newer = carriesNewer(CARRIED)
if (!open.ready) console.log(open.skip)
else if (!newer) console.log(noNewerRunner(PROOF, CARRIED))

/** What one zekno command said and asked. */
type Said = {
  code: number
  out: string[]
  err: string[]
  requests: string[]
}

/** What `zekno status --json` said of the app. */
type StatusSeen = {
  code: number
  err: string[]
  sequence?: number
  state?: string
  routes?: unknown
}

/** What the app answered, and where. */
type Answered = {
  container?: string
  inside?: string
  https?: string
  status?: StatusSeen
}

type Seen = {
  released?: { arch: Arch; at: RunnerAt; added?: Said }
  first?: { deploy: Said } & Answered
  update?: { said: Said; at?: RunnerAt }
  after?: Answered
  build?: { deploy: Said; keys?: string[]; tags?: string[] } & Answered
  afterwards?: { building: unknown; stray: string[] }
  stopped?: string
}

const json = (value: unknown): string => JSON.stringify(value)

/** A command's exit status, and its last two lines on standard error when it failed. */
const ended = (said: Said): string =>
  `exit ${said.code}${said.code === 0 ? "" : `, last said ${json(said.err.slice(-2))}`}`

/** The record line's words for what was seen, step by step, as far as it went. */
function wordsOf(seen: Seen, domain: string): string {
  const words: string[] = []
  const answered = (a: Answered) =>
    [
      a.container === undefined
        ? undefined
        : `container ${a.container.slice(0, 12)}`,
      a.inside === undefined ? undefined : `inside ${json(a.inside)}`,
      a.https === undefined
        ? undefined
        : `${domain} over HTTPS ${json(a.https)}`,
      a.status === undefined
        ? undefined
        : `status exit ${a.status.code}, deploy ${a.status.sequence}, ${a.status.state}, route ${json(a.status.routes)}${a.status.err.length > 0 ? `, said ${json(a.status.err)}` : ""}`,
    ]
      .filter((part) => part !== undefined)
      .join(", ")
  const { released, first, update, after, build, afterwards } = seen
  if (released !== undefined)
    words.push(
      `runner ${FROM_VERSION} for linux-${released.arch} as L1 fetches it, answering ${released.at.said}; server add exit ${released.added?.code ?? "not run"}`
    )
  if (first !== undefined)
    words.push(
      `deploy 1 of an image: ${ended(first.deploy)}, ${answered(first)}`
    )
  if (update !== undefined)
    words.push(
      `zekno server update: exit ${update.said.code}, said ${json([...update.said.out, ...update.said.err])}; the runner there SHA-256 ${update.at?.sha ?? "unread"}, answering ${update.at?.said ?? "unread"}`
    )
  if (after !== undefined) words.push(`after it: ${answered(after)}`)
  if (build !== undefined)
    words.push(
      `deploy 2 from dockerfile-web: ${ended(build.deploy)}, ${builderLines(build.deploy.err).length} builder lines, kept ${json(build.keys)}, ${answered(build)}`
    )
  if (afterwards !== undefined)
    words.push(
      `building ${json(afterwards.building)}, stray tags ${json(afterwards.stray)}`
    )
  if (seen.stopped !== undefined) words.push(`stopped: ${seen.stopped}`)
  return words.length === 0 ? "nothing was seen" : words.join("; ")
}

describe.skipIf(!open.ready || !newer)(
  `${PROOF}, in the Linux stand-in`,
  () => {
    const app = newAppName()
    const domain = `${app}.example.com`
    const where = ["--app", app, "--server", SERVER_NAME, "--skip-dns-check"]
    const route = [{ domain, service: "web", port: APP_PORT }]
    const seen: Seen = {}
    const made: ReleasedMade = { fetched: false }
    let world: StandInWorld | undefined
    let machine: ProofMachine | undefined
    let folder = ""
    const m = () => machine!
    const stand = () => world!
    const run = () => {
      if (!open.ready) throw new Error("no stand-in")
      return open.inStandIn
    }

    beforeAll(async () => {
      if (!open.ready || !newer) return
      world = standInWorld(open.inStandIn, "update")
      await world.setUp()
      machine = proofMachine(open)
      folder = machine.appFolder(app)
    }, 5 * MINUTE)

    afterAll(async () => {
      const left = open.ready
        ? await putBack(open.inStandIn, made, CARRIED)
        : []
      if (world !== undefined) left.push(...(await world.cleanUp([app])))
      machine?.remove()
      expect(left).toEqual([])
    }, 10 * MINUTE)

    /** What the last zekno command said and asked, with its exit status. */
    const said = (code: number): Said => ({
      code,
      out: [...m().out],
      err: [...m().err],
      requests: [...m().requests],
    })

    /** What `zekno status --json` says of the app. */
    async function statusOf(): Promise<StatusSeen> {
      m().clear()
      const code = await m().zekno("status", "--server", SERVER_NAME, "--json")
      const answer = (code === 0 ? JSON.parse(m().out.at(-1) ?? "{}") : {}) as {
        lastSequence?: Record<string, number>
        apps?: Record<string, { state: string }>
        routes?: Record<string, unknown>
      }
      return {
        code,
        err: [...m().err],
        sequence: answer.lastSequence?.[app],
        state: answer.apps?.[app]?.state,
        routes: answer.routes?.[app],
      }
    }

    /** Where the app answers now: its container, inside the stand-in, over HTTPS, and what status says. */
    async function answers(into: Answered, body: string): Promise<void> {
      into.container = await stand().appContainer(app)
      into.inside = await stand().until(() => stand().insideBody(app), body)
      into.https = await stand().until(() => stand().httpsBody(domain), body)
      into.status = await statusOf()
    }

    /** Every step in order; the first that throws ends them. */
    async function observe(): Promise<void> {
      const placed = await placeReleased(run(), made)
      const released: NonNullable<Seen["released"]> = {
        arch: placed.arch,
        at: await runnerAt(run()),
      }
      seen.released = released
      m().clear()
      await m().addServer()
      released.added = said(0)

      writeFileSync(join(folder, SETTINGS_FILE), imageSettings(domain))
      m().clear()
      const first: NonNullable<Seen["first"]> = {
        deploy: said(await m().zeknoIn(folder, "deploy", ...where)),
      }
      seen.first = first
      await answers(first, IMAGE_BODY)

      m().clear()
      const update: NonNullable<Seen["update"]> = {
        said: said(await m().zekno("server", "update", SERVER_NAME, "--yes")),
      }
      seen.update = update
      update.at = await runnerAt(run())

      const after: Answered = {}
      seen.after = after
      await answers(after, IMAGE_BODY)

      buildWithDomain(folder, domain)
      m().clear()
      const build: NonNullable<Seen["build"]> = {
        deploy: said(await m().zeknoIn(folder, "deploy", ...where)),
      }
      seen.build = build
      build.keys = await stand().keptKeys(app)
      build.tags = await stand().builtTags(app)
      await answers(build, builtBody())

      const state = await stand().stateNow()
      seen.afterwards = {
        building: state.building ?? null,
        stray: await stand().strayTags(app),
      }
    }

    /** F13 for a runner's `version` answer, as `zekno server add` and `zekno status` say it; undefined for zekno's own version. */
    const f13 = (version: RunnerVersion | undefined) =>
      runnerWarning(
        SERVER_NAME,
        version?.version,
        runnerRelation("session", version, CARRIED.version),
        CARRIED.version
      )

    test(
      "observed: runner 0.1.1 with an app, zekno server update, the app after it, and a build; the record line first",
      async () => {
        try {
          await observe()
        } catch (error) {
          seen.stopped = (error as Error).message
        }
        record("B6", `linux-proof-update: ${wordsOf(seen, domain)}`)
        expect({ stopped: seen.stopped }).toEqual({ stopped: undefined })
      },
      3 * DEPLOY_MS
    )

    test("runner 0.1.1 as L1 fetches it: zekno adds it and says F13; deploy 1 of an image with a domain starts, and answers inside and over HTTPS through its route", () => {
      const released = seen.released
      expect(released?.at.version?.version).toBe(FROM_VERSION)
      expect(released?.at.sha).toBe(made.placed?.hash)
      expect(released?.added?.code).toBe(0)
      const warned = f13(released?.at.version)
      expect(warned).toBeDefined()
      expect(released?.added?.err).toContain(warned!)
      const first = seen.first
      expect(first?.deploy).toMatchObject({
        code: 0,
        out: [resultLine(1, app, SERVER_NAME)],
      })
      expect(first?.deploy.requests).not.toContain("pack")
      expect({ inside: first?.inside, https: first?.https }).toEqual({
        inside: IMAGE_BODY,
        https: IMAGE_BODY,
      })
      expect(first?.status).toEqual({
        code: 0,
        err: [warned!],
        sequence: 1,
        state: "running",
        routes: route,
      })
    })

    test("zekno server update stand-in --yes: the runner zekno carries, downloaded from its release in the stand-in and put in place with the SHA-256 zekno holds; nothing said on standard error", () => {
      const update = seen.update
      const arch = seen.released?.arch
      expect(update?.said.code).toBe(0)
      expect(update?.said.out).toHaveLength(1)
      expect(update?.said.err).toEqual([])
      expect({ sha: update?.at?.sha }).toEqual({
        sha:
          arch === undefined ? "no processor read" : carriedHash(CARRIED, arch),
      })
      expect(update?.at?.version?.version).toBe(CARRIED.version)
    })

    test("after it: the same container still answers, inside and at its domain over HTTPS; zekno status names the same deploy, state and route, and says nothing of the runner's version", () => {
      const after = seen.after
      expect(f13(seen.update?.at?.version)).toBeUndefined()
      expect(after?.container).toBeDefined()
      expect(after?.container).toBe(seen.first?.container)
      expect({ inside: after?.inside, https: after?.https }).toEqual({
        inside: IMAGE_BODY,
        https: IMAGE_BODY,
      })
      expect(after?.status).toEqual({
        code: 0,
        err: [],
        sequence: 1,
        state: "running",
        routes: route,
      })
    })

    test("a build after it: the folder of dockerfile-web with the same domain; deploy 2 is built on the server, started, and answers inside and over HTTPS through the same route", () => {
      const build = seen.build
      const body = builtBody()
      expect(build?.deploy).toMatchObject({
        code: 0,
        out: [resultLine(2, app, SERVER_NAME)],
      })
      expect(build?.deploy.requests).toContain("pack")
      expect(builderLines(build?.deploy.err ?? []).length).toBeGreaterThan(0)
      expect(build?.keys).toHaveLength(1)
      expect(build?.tags).toEqual(build?.keys?.map((key) => tagOf(app, key)))
      expect({ inside: build?.inside, https: build?.https }).toEqual({
        inside: body,
        https: body,
      })
      expect(build?.status).toEqual({
        code: 0,
        err: [],
        sequence: 2,
        state: "running",
        routes: route,
      })
      expect(seen.afterwards).toEqual({ building: null, stray: [] })
    })
  }
)
