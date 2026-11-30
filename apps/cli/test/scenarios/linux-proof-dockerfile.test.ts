/**
 * The proof of US1 and US5 (specs/016-build-from-source, T168; quickstart.md
 * US1 and US5, "Linux stand-in, Mac and GitHub (job proof)"; B4's proof
 * part; SC-016, SC-004), in job `proof` at the floor and the newest, and on
 * the Mac in the stand-in. It runs only through ZEKNO_LINUX_SERVER and says
 * in one line when it skips; without the switch it starts nothing.
 *
 * zekno of this commit, in this process with no terminal and a throwaway
 * profile (`support/linux-proof.ts`), adds the stand-in with the runner
 * `server.ts up` placed and deploys the fixture `dockerfile-web`, which
 * holds its `zekno.app.json`: `zekno deploy --json`, then `zekno deploy`
 * after a change. B29's facts and D17's `remote:` lines come on standard
 * error, the one object or today's result line on standard output; the app
 * answers inside the stand-in (`curl` at its container's address); its image
 * `zekno.invalid/<app>:<key>` is in the stand-in's Docker, and Docker pulled
 * nothing under that name. Then `zekno domain add` of a name made here and a
 * deploy with no change: no `pack` sent, no build line, no new image or
 * record, D6 naming the deploy whose build it reuses, `zekno status --json`
 * saying the last build was reused; and the domain answers over HTTPS with
 * Caddy's own authority as the only one trusted, as 015's real-proxy tests
 * do. The `--json` of `zekno deploy` is the runner's report as it came
 * (contracts/cli.md CL7), which names no builds for `started`: that every
 * build was reused is read from `zekno status --json`, the runner's
 * `builds` answer. Lines are compared with the CLI's word functions by their
 * row ids (`support/linux-proof-lines.ts`), never typed here. Afterwards no
 * `zekno.invalid/*` tag is left that the state does not name, and the app,
 * its domain and its images are removed with everything the runner made
 * (`support/linux-proof-stand-in.ts`).
 *
 * To run it on the Mac (the runner placed by `up` compiled after the last
 * change to `apps/runner/src`):
 *
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts up --engine floor --store containerd
 *   cd apps/cli && ZEKNO_LINUX_SERVER=zekno-check-<id>-server bun --no-env-file test test/scenarios/linux-proof-dockerfile.test.ts
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts down --id <id>
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { record } from "../../../runner/test/support/linux-server/jobs/record"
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
  engineOf,
  imageArch,
  jobArch,
  proofLabels,
} from "../support/linux-proof-builds"
import {
  builderLines,
  folderSentences,
  resultLine,
} from "../support/linux-proof-lines"
import {
  type StandInWorld,
  standInWorld,
  tagOf,
} from "../support/linux-proof-stand-in"

const PROOF = "The proof of US1 and US5 (T168)"
const MINUTE = 60_000

const open = proofGate(PROOF)
if (!open.ready) console.log(open.skip)

describe.skipIf(!open.ready)(`${PROOF}, in the Linux stand-in`, () => {
  const app = newAppName()
  const domain = `${app}.example.com`
  const where = ["--app", app, "--server", SERVER_NAME]
  const seen: string[] = []
  let world: StandInWorld | undefined
  let machine: ProofMachine | undefined
  let folder = ""
  const m = () => machine!
  const stand = () => world!

  beforeAll(async () => {
    if (!open.ready) return
    world = standInWorld(open.inStandIn, "dockerfile")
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

  /** What `zekno status --json` says of the app's builds. */
  async function buildsOf(): Promise<Record<string, unknown> | undefined> {
    m().clear()
    expect(await m().zekno("status", "--server", SERVER_NAME, "--json")).toBe(0)
    const status = JSON.parse(m().out.at(-1)!) as {
      builds?: Record<string, Record<string, unknown>>
    }
    return status.builds?.[app]
  }

  test(
    "zekno deploy --json: started; B29's facts, then D17's remote: lines on standard error; the one object on standard output; the app answers; its image is the stand-in's own, pulled from no registry",
    async () => {
      const facts = folderSentences(folder, SERVER_NAME, m().home)
      m().clear()
      const since = await stand().clock()
      expect(await m().zeknoIn(folder, "deploy", ...where, "--json")).toBe(0)
      const to = await stand().clock()
      expect(m().out).toHaveLength(1)
      expect(JSON.parse(m().out[0]!)).toMatchObject({
        outcome: "started",
        app,
        sequence: 1,
        server: SERVER_NAME,
      })
      expect(m().err).toEqual(expect.arrayContaining(facts))
      const built = builderLines(m().err)
      expect(built.length).toBeGreaterThan(0)
      // The facts are said before anything is signed, so before the builder's first line.
      expect(m().err.indexOf(facts[0]!)).toBeLessThan(
        m().err.indexOf(built[0]!)
      )
      expect(m().requests).toContain("pack")
      expect(
        await stand().until(() => stand().insideBody(app), "hello v1\n")
      ).toBe("hello v1\n")
      const keys = await stand().keptKeys(app)
      expect(keys).toHaveLength(1)
      expect(await stand().builtTags(app)).toEqual([tagOf(app, keys[0]!)])
      expect(await stand().pulledBetween(since, to)).toEqual([])
      // T173: built for the stand-in's own processor, and on GitHub for the job's machine.
      if (!open.ready) throw new Error("no stand-in")
      const arch = await imageArch(open.inStandIn, tagOf(app, keys[0]!))
      expect(arch).toBe((await engineOf(open.inStandIn)).arch)
      expect(arch).toBe(jobArch() ?? arch)
      seen.push(`deploy 1 built for ${arch} and started in ${to - since} s`)
    },
    DEPLOY_MS
  )

  test(
    "zekno deploy after a change: today's result line alone on standard output; B29's facts and the builder's lines on standard error; the new code answers",
    async () => {
      writeFileSync(join(folder, "www", "index.html"), "hello v2\n")
      const facts = folderSentences(folder, SERVER_NAME, m().home)
      m().clear()
      const since = await stand().clock()
      expect(await m().zeknoIn(folder, "deploy", ...where)).toBe(0)
      const to = await stand().clock()
      expect(m().out).toEqual([resultLine(2, app, SERVER_NAME)])
      expect(m().err).toEqual(expect.arrayContaining(facts))
      expect(builderLines(m().err).length).toBeGreaterThan(0)
      expect(m().requests).toContain("pack")
      expect(
        await stand().until(() => stand().insideBody(app), "hello v2\n")
      ).toBe("hello v2\n")
      const keys = await stand().keptKeys(app)
      expect(keys).toHaveLength(2)
      expect(await stand().builtTags(app)).toEqual(
        keys.map((key) => tagOf(app, key)).sort()
      )
      expect(await stand().pulledBetween(since, to)).toEqual([])
      seen.push(`deploy 2 built and started in ${to - since} s`)
    },
    DEPLOY_MS
  )

  test(
    "zekno domain add, then a deploy with no change: nothing sent, nothing built, every build reused; the domain answers over HTTPS with Caddy's own authority",
    async () => {
      m().clear()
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
      const tags = await stand().builtTags(app)
      const records = await stand().recordCount()
      m().clear()
      const since = await stand().clock()
      expect(
        await m().zeknoIn(folder, "deploy", ...where, "--skip-dns-check")
      ).toBe(0)
      const to = await stand().clock()
      expect(m().out).toEqual([resultLine(3, app, SERVER_NAME)])
      expect(m().requests).not.toContain("pack")
      expect(builderLines(m().err)).toEqual([])
      expect(m().err).toContain(
        lineText({ id: "D6", service: "web", deploy: 2 })
      )
      expect(await stand().builtTags(app)).toEqual(tags)
      expect(await stand().recordCount()).toBe(records)
      expect(await buildsOf()).toMatchObject({
        running: 3,
        last: { sequence: 3, outcome: "reused" },
      })
      expect(
        await stand().until(() => stand().httpsBody(domain), "hello v2\n")
      ).toBe("hello v2\n")
      seen.push(
        `deploy 3 reused its build in ${to - since} s; ${domain} answered over HTTPS`
      )
    },
    DEPLOY_MS
  )

  test(
    "afterwards: no build under way, no zekno.invalid tag the state does not name, Docker's build records as before",
    async () => {
      expect((await stand().stateNow()).building).toBeNull()
      expect(await stand().strayTags(app)).toEqual([])
      expect(await stand().recordCount()).toBe(stand().w.records)
      for (const label of proofLabels())
        record(label, `linux-proof-dockerfile: ${seen.join("; ")}`)
    },
    2 * MINUTE
  )
})
