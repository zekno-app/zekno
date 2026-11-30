/**
 * Rollback to a built deploy (specs/016-build-from-source, contracts/cli.md
 * CL8; FR-063, FR-064, FR-065; tasks T134; quickstart.md US8): `zekno
 * rollback` signs the builds this machine's history kept for that deploy,
 * as they were, once `builds` with `check` found each image kept; it never
 * packs and never uploads. G43 for an image gone and G44 for one that leads
 * to another image, each found before signing, exit status 1, no number
 * used. A deploy that ended `build_failed` is one a rollback may name, as
 * one that did not start, with today's line. Lines are said by their row id
 * (`lineText`), their words being later tasks'.
 *
 * Against this repository's runner on this machine, with the stand-in for
 * Docker, which builds and keeps images (test/support/build-machine.ts). A
 * temporary `ZEKNO_HOME` and `memoryKeyStore()`.
 */
import { describe, expect, test } from "bun:test"
import { builtImageName } from "@workspace/core"
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { lineText } from "../../src/shared/build-lines"
import type { DeployStage } from "../../src/shared/deploy"
import {
  APP,
  buildingMachine,
  type BuildingMachine,
  codeAt,
  deployVersions,
  lastNumber,
  runnerBuilds,
  WHERE,
} from "../support/build-machine"
import { standInSessions } from "../support/build-session"
import { serverIdOf } from "../support/helpers"

/** The key of the one build deploy `sequence` signed, as the runner keeps it. */
function keyOf(m: BuildingMachine, sequence: number): string {
  const deploy = runnerBuilds(m).deploys.find(
    (each) => each.sequence === sequence
  )
  return deploy!.keys[0]!
}

/** This machine's history of the app, as its file holds it. */
const historyText = (m: BuildingMachine): string =>
  readFileSync(join(m.home, "history", serverIdOf(m), `${APP}.json`), "utf8")

/** The stages the deploy view is told, in order. */
function stagesOf(m: BuildingMachine): DeployStage[] {
  const stages: DeployStage[] = []
  const plain = m.deps.ui.deploy
  m.deps.ui.deploy = (start) => {
    const view = plain(start)
    return {
      ...view,
      stage(stage, info) {
        stages.push(stage)
        view.stage(stage, info)
      },
    }
  }
  return stages
}

/** `zekno rollback --to <to>`: its status, what it printed, and what zekno asked the runner. */
async function rollback(m: BuildingMachine, to: number) {
  const [out, err, sent, pieces] = [
    m.out.length,
    m.err.length,
    m.stand.sent.length,
    m.stand.pieces(),
  ]
  const code = await m.zekno("rollback", "--to", String(to), ...WHERE)
  return {
    code,
    out: m.out.slice(out),
    err: m.err.slice(err),
    asked: m.stand.sent.slice(sent),
    piecesSent: m.stand.pieces() - pieces,
  }
}

describe("a rollback to a deploy whose build is kept (D18)", () => {
  test("deploys 1, 2 and 3 built, then --to 2: builds asked with check, no pack, and deploy 2's image runs, reused (D6, D7)", async () => {
    const m = await buildingMachine()
    await deployVersions(m, [1, 2, 3])
    const key = keyOf(m, 2)
    const builds = m.docker.model().builds.length
    const stages = stagesOf(m)

    const done = await rollback(m, 2)
    expect(done.code).toBe(0)
    expect(done.out[0]).toBe(`Rolling back ${APP} to what deploy 2 ran.`)
    const commands = done.asked.map((each) => each.command)
    expect(commands).not.toContain("pack")
    expect(commands).not.toContain("builder")
    expect(done.piecesSent).toBe(0)
    expect(done.asked.filter((each) => each.command === "builds")).toEqual([
      { command: "builds", input: { apps: [APP], check: [key] } },
    ])
    expect(commands.indexOf("builds")).toBeLessThan(commands.indexOf("deploy"))

    // Deploy 4 runs deploy 2's image: nothing built, the key signed again, the build reused.
    expect(m.docker.model().builds).toHaveLength(builds)
    const kept = runnerBuilds(m)
    expect(kept.running).toBe(4)
    expect(kept.deploys[0]).toEqual({ sequence: 4, keys: [key] })
    expect(kept.last).toMatchObject({ sequence: 4, outcome: "reused" })
    // The Compose text the runner runs now names that image.
    expect(
      readFileSync(join(m.runnerHome, "apps", APP, "compose.yaml"), "utf8")
    ).toContain(builtImageName(APP, key))
    expect(done.err).toContain(
      lineText({ id: "D6", service: "web", deploy: 2 })
    )
    expect(stages).toContain("reused")
    expect(stages).not.toContain("built")
  }, 120_000)
})

describe("a rollback whose build the server no longer keeps (G43, G44)", () => {
  test("five builds that each change the code, then --to 1: G43 before signing, no number used", async () => {
    const m = await buildingMachine()
    await deployVersions(m, [1, 2, 3, 4, 5])
    expect(runnerBuilds(m).deploys.map((each) => each.sequence)).toEqual([
      5, 4, 3,
    ])
    const history = historyText(m)

    const done = await rollback(m, 1)
    expect(done.code).toBe(1)
    expect(done.err.at(-1)).toBe(
      lineText({ id: "G43", server: "dev", deploy: 1, found: "before_signing" })
    )
    expect(done.asked.map((each) => each.command)).toEqual([
      "version",
      "status",
      "builds",
    ])
    expect(done.asked.at(-1)!.input).toEqual({
      apps: [APP],
      check: [expect.any(String)],
    })
    expect(lastNumber(m)).toBe(5)
    expect(historyText(m)).toBe(history)
  }, 180_000)

  test("--to a deploy whose kept image now leads to another image: G44 before signing, no number used", async () => {
    const m = await buildingMachine()
    await deployVersions(m, [1, 2])
    // Retagged by hand: the tag of deploy 1's build now leads to another image.
    m.docker.image(builtImageName(APP, keyOf(m, 1)))
    const history = historyText(m)

    const done = await rollback(m, 1)
    expect(done.code).toBe(1)
    expect(done.err.at(-1)).toBe(
      lineText({ id: "G44", server: "dev", deploy: 1, found: "before_signing" })
    )
    expect(done.asked.map((each) => each.command)).not.toContain("deploy")
    expect(lastNumber(m)).toBe(2)
    expect(historyText(m)).toBe(history)
  }, 120_000)
})

describe("a rollback to a deploy that ended build_failed (CL7, The answer)", () => {
  test("--to it: today's line, as for a deploy that did not start; the image its build never made is gone, so G43 in its form for a build that failed (approved on 2026-11-30)", async () => {
    const m = await buildingMachine()
    await deployVersions(m, [1])
    m.docker.script({ nextBuilds: [{ fail: "step" }] })
    codeAt(m, 2)
    expect(await m.zekno("deploy", ...WHERE)).toBe(1)
    expect(lastNumber(m)).toBe(2)

    const done = await rollback(m, 2)
    expect(done.code).toBe(1)
    expect(done.out[0]).toBe(`Rolling back ${APP} to what deploy 2 ran.`)
    expect(done.err.at(-1)).toBe(
      lineText({
        id: "G43",
        server: "dev",
        deploy: 2,
        found: "before_signing",
        failed: true,
      })
    )
    expect(done.err.at(-1)).toBe(
      "The build of deploy 2 failed, so dev never kept an image of it. To go back to it, deploy that code again from a checkout. Nothing was signed."
    )
    expect(lastNumber(m)).toBe(2)
    // No run's folder is left: a rollback seals nothing.
    expect(readdirSync(join(m.home, "tmp"))).toEqual([])
  }, 120_000)
})

describe("what a rollback checks before signing, and what stays as today (CL8)", () => {
  test("to a deploy that built, against a runner below protocol 6: F1 before signing, and no builds request", async () => {
    const m = await buildingMachine()
    await deployVersions(m, [1, 2])
    standInSessions(m.deps, {
      rewrite: {
        version: (result) => ({
          ...(result as object),
          version: "0.1.1",
          protocol: 5,
        }),
      },
    })
    const done = await rollback(m, 1)
    expect(done.code).toBe(1)
    expect(done.err.at(-1)).toBe(
      lineText({ id: "F1", server: "dev", version: "0.1.1" })
    )
    expect(done.asked.map((each) => each.command)).toEqual(["version"])
    expect(lastNumber(m)).toBe(2)
  }, 120_000)

  test("to a deploy that did not build: as today, with no builds request", async () => {
    const m = await buildingMachine()
    for (const tag of ["1", "2"]) {
      writeFileSync(
        join(m.project, "compose.yaml"),
        `services:\n  web:\n    image: example/web:${tag}\n`
      )
      expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    }
    const done = await rollback(m, 1)
    expect(done.code).toBe(0)
    expect(done.asked.map((each) => each.command)).not.toContain("builds")
    expect(lastNumber(m)).toBe(3)
  }, 120_000)
})
