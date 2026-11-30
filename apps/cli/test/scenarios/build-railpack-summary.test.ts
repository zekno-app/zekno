/**
 * The summary of a deploy built with Railpack (specs/016-build-from-source,
 * step 2; contracts/cli.md CL5 and CL10, "The plan"; FR-059, FR-060a;
 * design/lines.md I7, I9 to I14 and I30, and their rows of 2026-12-01, step
 * 2, group C; board `BuildRailpack`; tasks T238). Through the operations and
 * the real command with no terminal, with the stand-ins of
 * test/support/railpack-machine.ts, whose `railpack` writes the plan and the
 * info file this test gives it:
 *
 * - I7 from the info file once the plan is read, then the short plan I9
 *   with I10, its start command the plan's; I14 for npm with no lockfile;
 * - the plan kept for the service once the deploy is signed and sent, with
 *   the Node version Railpack picked;
 * - the next deploy with another plan: I12 with the version kept, I13 when
 *   the kept one is the same; none with the same plan;
 * - with no terminal, I7 and I9 as sentences on standard error, after B29's
 *   sentence of the build.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { readFileSync, writeFileSync } from "node:fs"

import { prepareDeploy } from "../../src/ops/deploy"
import { readKeptPlans } from "../../src/railpack/kept-plans"
import type { LineOf } from "../../src/shared/build-lines"
import { deployOnce } from "../support/build-events"
import {
  cleanRailpackMachines,
  railpackMachine,
  startedServer,
} from "../support/railpack-machine"
import { openTeam } from "../../src/cli/context"

afterEach(cleanRailpackMachines)

/** An info file of `node-railpack` naming `version` and npm, as Railpack 0.44.0 writes one. */
const infoOf = (version: string) =>
  JSON.stringify({
    railpackVersion: "0.44.0",
    resolvedPackages: { node: { resolvedVersion: version } },
    metadata: { nodePackageManager: "npm" },
    detectedProviders: ["node"],
    logs: [{ Level: "warn", Msg: "do this instead", DocsPath: "" }],
    success: true,
  })

/** The plan at `path` with one more variable of its deploy, so its fingerprint changes. */
function changePlan(path: string, value: string): void {
  const plan = JSON.parse(readFileSync(path, "utf8")) as {
    deploy: { variables: Record<string, string> }
  }
  plan.deploy.variables.ZEKNO_TEST = value
  writeFileSync(path, JSON.stringify(plan))
}

const prepared = async (
  m: Awaited<ReturnType<typeof railpackMachine>>["m"]
) => {
  const plan = await prepareDeploy(m.deps, { app: "shop", server: "dev" })
  plan.build!.run.remove()
  return plan.build!.facts
}

describe("the summary of a Railpack build (T238)", () => {
  test("I9 with I10 after B9, from the info file and the plan; I14 for npm with no lockfile; no reason with no history", async () => {
    const { m, info } = await railpackMachine()
    writeFileSync(info, infoOf("22.23.5"))
    const facts = await prepared(m)
    const i9 = facts.rows.find(
      (line): line is LineOf<"I9"> => line.id === "I9"
    )!
    expect(i9).toMatchObject({
      services: ["web"],
      node: { version: "22.23.5", tool: "npm" },
      start: "npm run start",
    })
    expect(i9.images.length).toBeGreaterThan(0)
    expect(facts.rows.map(({ id }) => id)).toEqual(["B9", "B10", "I9", "I10"])
    expect(facts.warnings).toContainEqual({ id: "I14", server: "dev" })
    expect(
      facts.notes.filter(({ id }) => ["I12", "I13", "I30"].includes(id))
    ).toEqual([])
  }, 60_000)

  test("a lockfile at the top of the folder sent: no I14; the settings' start command in I9", async () => {
    const { m, info } = await railpackMachine({
      deploy: { start: "bun run start" },
    })
    writeFileSync(info, infoOf("22.23.5"))
    writeFileSync(`${m.project}/package-lock.json`, "{}\n")
    const facts = await prepared(m)
    expect(facts.warnings.map(({ id }) => id)).not.toContain("I14")
    expect(facts.rows.find(({ id }) => id === "I9")).toMatchObject({
      start: "bun run start",
    })
  }, 60_000)

  test("the plan kept once sent; the next deploy with another plan says I12, or I13 when the version did not change; none with the same plan", async () => {
    const { m, info, plan } = await railpackMachine()
    const run = startedServer(m)
    writeFileSync(info, infoOf("22.23.5"))
    const first = await deployOnce(m)
    expect(first.result).toMatchObject({ outcome: "started" })
    const team = await openTeam(m.deps)
    const serverId = team.profile.servers[0]!.serverId
    const kept = readKeptPlans(m.home, serverId, "shop").get("web")!
    expect(kept.node).toBe("22.23.5")
    const signed = run.payloads()[0]!.builds[0]!.builder
    expect(signed.name === "railpack" && signed.plan.hash).toBe(kept.hash)

    // The same plan: built again for no reason this summary says.
    const same = await prepared(m)
    expect(same.notes.map(({ id }) => id)).not.toContain("I13")

    changePlan(plan, "1")
    writeFileSync(info, infoOf("22.23.6"))
    expect((await prepared(m)).notes).toContainEqual({
      id: "I12",
      service: "web",
      now: "22.23.6",
      was: "22.23.5",
    })
    writeFileSync(info, infoOf("22.23.5"))
    expect((await prepared(m)).notes).toContainEqual({
      id: "I13",
      service: "web",
      deploy: (first.result as { sequence: number }).sequence,
    })
    run.stand.restore()
  }, 90_000)

  test("with no terminal: I7 on standard error once Railpack planned, I9 and I10 after B29's sentence of the build", async () => {
    const { m, info, release } = await railpackMachine()
    const run = startedServer(m)
    writeFileSync(info, infoOf("22.23.5"))
    m.err.length = 0
    expect(await m.zekno("deploy", "--app", "shop", "--server", "dev")).toBe(0)
    const at = m.err.indexOf(
      `web is built with Railpack ${release.pin.version}.`
    )
    expect(m.err).toContain("Railpack found a Node app  Node 22.23.5, npm")
    expect(
      m.err.indexOf("Railpack found a Node app  Node 22.23.5, npm")
    ).toBeLessThan(at)
    expect(m.err[at + 2]).toStartWith(
      "Railpack's plan for web: language Node 22.23.5, with npm; start npm run start; images "
    )
    expect(m.err[at + 3]).toBe(
      "Run `zekno settings plan` to read the whole plan."
    )
    // Railpack's own notes in its info file are never said (I7's record of a choice).
    expect(m.err.join("\n")).not.toContain("do this instead")
    run.stand.restore()
  }, 60_000)
})
