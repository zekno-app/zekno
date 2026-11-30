/**
 * `zekno settings plan` (specs/016-build-from-source, step 2;
 * contracts/cli.md CL10 and CL11; choice I-a; FR-059; tasks T241), through
 * the real command with no terminal: Railpack's plan of the folder's
 * Railpack build on standard output, one line, the very bytes a deploy from
 * here signs (G23); Railpack's fetch lines on standard error (I19); G24 for
 * a Dockerfile build and its form for a service that runs an image, exit
 * status 1, nothing fetched or run; a stop of the run said as a deploy says
 * it. The stand-ins of test/support/railpack-machine.ts; nothing reaches the
 * network, no server is asked.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { planHash } from "@workspace/core"

import { lineText } from "../../src/shared/build-lines"
import { deployOnce } from "../support/build-events"
import {
  cleanRailpackMachines,
  railpackMachine,
  startedServer,
} from "../support/railpack-machine"

afterEach(cleanRailpackMachines)

/** What one run of the command printed, from the lines before it. */
async function plan(m: Awaited<ReturnType<typeof railpackMachine>>["m"]) {
  const before = { out: m.out.length, err: m.err.length }
  const code = await m.zekno("settings", "plan")
  return {
    code,
    out: m.out.slice(before.out),
    err: m.err.slice(before.err),
  }
}

describe("zekno settings plan (T241)", () => {
  test("the plan on standard output, one line, the bytes a deploy from here signs; the fetches on standard error", async () => {
    const { m, release, network } = await railpackMachine()
    const printed = await plan(m)
    expect(printed.code).toBe(0)
    expect(printed.out).toHaveLength(1)
    // I6 for both programs, with no terminal on standard error (I19).
    expect(printed.err.filter((line) => line.includes("fetched"))).toHaveLength(
      2
    )
    expect(network.asked.length).toBeGreaterThan(0)
    const bytes = new TextEncoder().encode(printed.out[0]!)
    // In one form, with the pin's digests: each image tag rewritten.
    for (const image of release.pin.images)
      if (printed.out[0]!.includes(image.tag))
        expect(printed.out[0]).toContain(`${image.tag}@${image.digest}`)

    const run = startedServer(m)
    const { result } = await deployOnce(m)
    expect(result).toMatchObject({ outcome: "started" })
    const build = run.payloads()[0]!.builds[0]!
    expect(build.builder.name).toBe("railpack")
    if (build.builder.name !== "railpack") return
    expect(planHash(bytes)).toBe(build.builder.plan.hash)
    expect(bytes.length).toBe(build.builder.plan.size)
    run.stand.restore()
  }, 60_000)

  test("a Dockerfile build: G24, exit status 1, nothing fetched or run", async () => {
    const { m, network } = await railpackMachine({
      build: { builder: "dockerfile" },
    })
    writeFileSync(join(m.project, "Dockerfile"), "FROM alpine:3.20\n")
    const printed = await plan(m)
    expect(printed.code).toBe(1)
    expect(printed.out).toEqual([])
    expect(printed.err.at(-1)).toContain(
      lineText({ id: "G24", service: "web" })
    )
    expect(network.asked).toEqual([])
  })

  test("a service that runs an image: G24's form for it, exit status 1", async () => {
    const { m, network } = await railpackMachine({
      build: undefined,
      source: { image: "ghcr.io/acme/web:1" },
    })
    const printed = await plan(m)
    expect(printed.code).toBe(1)
    expect(printed.err.at(-1)).toContain(
      lineText({ id: "G24", service: "web", image: true })
    )
    expect(network.asked).toEqual([])
  })

  test("a stop before the run is said as a deploy says it: a folder whose every file is left out is C4, nothing fetched or run", async () => {
    const { m, network } = await railpackMachine()
    rmSync(join(m.project, "package.json"))
    rmSync(join(m.project, "server.js"))
    const printed = await plan(m)
    expect(printed.code).toBe(1)
    expect(printed.out).toEqual([])
    expect(printed.err.at(-1)).toContain(lineText({ id: "C4" }))
    expect(network.asked).toEqual([])
  })
})
