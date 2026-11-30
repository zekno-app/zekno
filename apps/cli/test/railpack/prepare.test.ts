/**
 * Railpack's plan for one build, from the pin to bytes ready to sign
 * (specs/016-build-from-source, contracts/cli.md CL10; tasks T236 to T238):
 * with a stand-in release whose Railpack is a shell script this test writes,
 * a temporary profile folder and a temporary folder in place of
 * `/tmp/railpack`. Each step is said in CL10's order, the kept copies are
 * used the second time, and the plan comes back in zekno's one form with the
 * pin's digests; the pin this zekno carries reads.
 */
import { describe, expect, test } from "bun:test"
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { planHash } from "@workspace/core"

import type { SentEntry } from "../../src/pack/entries"
import { seenOf } from "../../src/pack/spool"
import { RailpackStop } from "../../src/railpack/lines"
import { RAILPACK_PIN } from "../../src/railpack/pin"
import { planBuild, type PlanSay } from "../../src/railpack/prepare"
import {
  railpackFileFor,
  readRailpackRelease,
  type RailpackSystem,
} from "../../src/railpack/release"
import { releaseFetch, standInRelease } from "./stand-ins"

const COMMITTED = join(
  import.meta.dir,
  "../../../runner/test/support/linux-server/fixtures/node-railpack/plan.macos.json"
)
const temporary = (label: string) =>
  mkdtempSync(join(tmpdir(), `zekno-prepare-${label}-`))

/** A stand-in Railpack that writes `plan` where it is told, once it finds the checked mise placed and runnable; and `info`, when given, as its info file. */
const railpackWriting = (plan: string, mise: string, info?: string) =>
  [
    "#!/bin/sh",
    'out=""; infoOut=""; prev=""',
    'for a in "$@"; do [ "$prev" = "--plan-out" ] && out="$a"; [ "$prev" = "--info-out" ] && infoOut="$a"; prev="$a"; done',
    `[ -x '${mise}/mise-2026.11.12' ] || exit 9`,
    `cp '${plan}' "$out"`,
    ...(info === undefined ? [] : [`cp '${info}' "$infoOut"`]),
    "",
  ].join("\n")

function app(): SentEntry[] {
  const root = temporary("app")
  writeFileSync(join(root, "package.json"), '{"name":"shop"}\n')
  return [
    {
      name: "package.json",
      kind: "file",
      mode: 0o644,
      size: lstatSync(join(root, "package.json")).size,
      path: join(root, "package.json"),
      seen: seenOf(lstatSync(join(root, "package.json"), { bigint: true })),
    },
  ]
}

function recorder(): { say: PlanSay; said: string[] } {
  const said: string[] = []
  return {
    said,
    say: {
      step: async (line, work) => {
        said.push(`${line.id} ${line.program}`)
        return await work()
      },
      line: (line) => said.push(`${line.id} ${line.program}`),
      running: async (work) => {
        said.push("I7")
        return await work()
      },
      waiting: () => said.push("I34"),
      found: (info) => said.push(`found ${JSON.stringify(info)}`),
    },
  }
}

describe("planBuild (T236 to T238)", () => {
  test("fetches both programs, runs Railpack and gives the plan in one form with the pin's digests; the second time nothing is fetched", async () => {
    const at = temporary("world")
    const folder = join(at, "railpack")
    const release = await standInRelease(
      railpackWriting(COMMITTED, join(folder, "mise"))
    )
    const found = railpackFileFor(release.pin, process.platform, process.arch)
    const system: RailpackSystem =
      "system" in found ? found.system : "linux-x64"
    const home = join(at, "home")
    const run = join(at, "run")
    mkdirSync(run, { mode: 0o700 })
    const input = {
      pin: release.pin,
      system,
      run,
      entries: app(),
      variables: [],
      service: "web",
      folder,
    }
    const first = releaseFetch(release.files)
    const { say, said } = recorder()
    const planned = await planBuild(
      { home, fetch: first.fetch },
      { ...input, say }
    )
    expect(said).toEqual([
      "I5 railpack",
      "I6 railpack",
      "I5 mise",
      "I6 mise",
      "I7",
      'found {"language":null}',
    ])
    const digest = (tag: string) =>
      `${tag}@${release.pin.images.find((image) => image.tag === tag)!.digest}`
    expect(planned.plan.images).toEqual([
      digest("ghcr.io/railwayapp/railpack-builder:mise-2026.11.12"),
      digest("ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12"),
    ])
    expect(planned.plan.hash).toBe(planHash(planned.plan.bytes))
    // No info file written: a build whose language zekno does not name (I7's last form).
    expect(planned.info).toEqual({ language: null })

    const second = releaseFetch(release.files)
    const again = recorder()
    const replanned = await planBuild(
      { home, fetch: second.fetch },
      { ...input, say: again.say }
    )
    expect(second.asked).toEqual([])
    expect(again.said).toEqual(["I7", 'found {"language":null}'])
    expect(replanned.plan.bytes).toEqual(planned.plan.bytes)
  })

  test("the info file Railpack writes beside its plan: what it found, said once the plan is read (I7)", async () => {
    const at = temporary("info")
    const folder = join(at, "railpack")
    const info = join(at, "info.json")
    writeFileSync(
      info,
      JSON.stringify({
        detectedProviders: ["node"],
        resolvedPackages: { node: { resolvedVersion: "22.23.5" } },
        metadata: { nodePackageManager: "npm" },
      })
    )
    const release = await standInRelease(
      railpackWriting(COMMITTED, join(folder, "mise"), info)
    )
    const run = join(at, "run")
    mkdirSync(run, { mode: 0o700 })
    const { say, said } = recorder()
    const planned = await planBuild(
      { home: join(at, "home"), fetch: releaseFetch(release.files).fetch },
      {
        pin: release.pin,
        system: "linux-x64",
        run,
        entries: app(),
        variables: [],
        service: "web",
        folder,
        say,
      }
    )
    expect(planned.info).toEqual({
      language: "node",
      version: "22.23.5",
      tool: "npm",
    })
    expect(said.at(-1)).toBe(`found ${JSON.stringify(planned.info)}`)
  })

  test("a plan that names an image the pin does not hold stops with I25 for its service", async () => {
    const at = temporary("unpinned")
    const folder = join(at, "railpack")
    const plan = JSON.parse(readFileSync(COMMITTED, "utf8")) as {
      deploy: Record<string, unknown>
    }
    plan.deploy.base = { image: "ghcr.io/acme/base:1" }
    writeFileSync(join(at, "plan.json"), JSON.stringify(plan))
    const release = await standInRelease(
      railpackWriting(join(at, "plan.json"), join(folder, "mise"))
    )
    const run = join(at, "run")
    mkdirSync(run, { mode: 0o700 })
    let stopped: unknown
    try {
      await planBuild(
        { home: join(at, "home"), fetch: releaseFetch(release.files).fetch },
        {
          pin: release.pin,
          system: "linux-x64",
          run,
          entries: app(),
          variables: [],
          service: "web",
          folder,
        }
      )
    } catch (error) {
      stopped = error
    }
    expect(stopped).toBeInstanceOf(RailpackStop)
    expect((stopped as RailpackStop).line).toEqual({
      id: "I25",
      service: "web",
      form: "image",
      image: "ghcr.io/acme/base:1",
    })
  })
})

describe("the pin this zekno carries", () => {
  test("is the committed file as the strict reader reads it", () => {
    expect(RAILPACK_PIN).toEqual(
      readRailpackRelease(
        JSON.parse(
          readFileSync(
            join(import.meta.dir, "../../src/railpack/railpack-release.json"),
            "utf8"
          )
        )
      )!
    )
    expect(RAILPACK_PIN.downloads.mise.version).toBe("2026.11.12")
  })
})
