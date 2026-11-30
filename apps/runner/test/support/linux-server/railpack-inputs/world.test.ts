/**
 * `world.ts` (specs/016-build-from-source, T220): the Railpack checks'
 * shared world in the stand-in: refused without the kept archives before
 * any call, each plan made once for its list of variables, core's
 * `secretsHash` for plain variables, and the clean-up of what the checks
 * made. A stand-in function answers for the stand-in; nothing here runs
 * Docker or Railpack.
 */
import { describe, expect, test } from "bun:test"
import { secretsHash } from "@workspace/core"

import { committedPin } from "../../../../../cli/test/support/railpack/kept-program"
import type { InStandIn } from "../build-runs/rb7"
import { builtName } from "../build-runs/rb7-args"
import type { Answer } from "../host/host-docker"
import { PLAN_SCRIPT, RUN_SCRIPT } from "./prepare-vars"
import { IMAGE_LIST } from "./rb8"
import {
  cleanUpBuilds,
  cleanUpWorld,
  HOME,
  newMade,
  openWorld,
  plainSecretsHash,
  planOf,
  ROOT,
  type World,
} from "./world"

function fakeRun(
  answer: (args: readonly string[]) => Partial<Answer> = () => ({})
) {
  const calls: string[][] = []
  const run: InStandIn = async (args) => {
    calls.push([...args])
    return { code: 0, stdout: "", stderr: "", ...answer(args) }
  }
  return { run, calls }
}

function worldOf(run: InStandIn): World {
  const pin = committedPin()
  return {
    run,
    pin,
    system: "linux-x64",
    program: new Uint8Array([0]),
    frontend: `${pin.frontend.tag}@${pin.frontend.digest}`,
    policyReset: false,
    buildx: "buildx 0.34.1",
    token: "0123456789abcdef0123456789abcdef",
    cacheBefore: ["oldrecord0001"],
    imagesBefore: ["ghcr.io/railwayapp/railpack-builder:old"],
    plans: new Map(),
  }
}

describe("the checks' world", () => {
  test("without the kept archives it is refused in one line naming the variable, before any call", async () => {
    const { run, calls } = fakeRun()
    await expect(openWorld(run, {})).rejects.toThrow(
      "the Railpack checks need the kept Railpack archives, and ZEKNO_RAILPACK_ARCHIVES is not set"
    )
    expect(calls).toEqual([])
  })

  test("each list of variables is planned once; the plan is built pinned and in one form", async () => {
    const plan = JSON.stringify({
      steps: [
        { inputs: [{ image: committedPin().images[0]!.tag }], name: "a" },
      ],
    })
    const { run, calls } = fakeRun((args) =>
      args[2] === PLAN_SCRIPT ? { stdout: plan } : {}
    )
    const world = worldOf(run)
    const [a, b, c] = await Promise.all([
      planOf(world, []),
      planOf(world, []),
      planOf(world, [["API_URL", "zekno-a"]]),
    ])
    expect(a).toBe(b)
    expect(a).not.toBe(c)
    expect(calls.filter((call) => call[2] === RUN_SCRIPT)).toHaveLength(2)
    expect(a.raw).toBe(plan)
    const image = committedPin().images[0]!
    expect(a.built).toBe(
      `{"steps":[{"inputs":[{"image":"${image.tag}@${image.digest}"}],"name":"a"}]}`
    )
    expect(a.unpinned).toEqual([])
    const none = await planOf(
      worldOf(
        fakeRun((args) => (args[2] === PLAN_SCRIPT ? { stdout: "[]" } : {})).run
      ),
      []
    )
    expect([none.built, none.unreadable]).toEqual([
      undefined,
      "the plan is not a JSON object",
    ])
  })

  test("plainSecretsHash is core's secretsHash of the plain variables, with no secret", () => {
    expect(plainSecretsHash([["API_URL", "a"]])).toBe(
      secretsHash({ args: [{ name: "API_URL", value: "a" }], secrets: [] }, [])
    )
    expect(plainSecretsHash([["API_URL", "a"]])).not.toBe(
      plainSecretsHash([["API_URL", "b"]])
    )
  })

  test("a check removes its images, records and work folders; the file removes the new cache, Railpack's new images and its folder", async () => {
    const { run, calls } = fakeRun((args) =>
      args.join(" ") === IMAGE_LIST.join(" ")
        ? {
            stdout:
              "ghcr.io/railwayapp/railpack-builder\told\t<none>\tsha256:a\nghcr.io/railwayapp/railpack-runtime\tnew\t<none>\tsha256:b\n",
          }
        : {}
    )
    const world = worldOf(run)
    const made = newMade()
    made.images.push(builtName({ app: "check-rp-vars", key: "k1" }))
    made.refs.push("r1abcdefghij", undefined)
    made.works.push(`${ROOT}/check-rp-vars-k1`)
    expect(await cleanUpBuilds(world, made)).toEqual([])
    expect(calls.map((call) => call.slice(0, 2).join(" "))).toEqual([
      "docker image",
      "sh -c",
      "env -i",
      "rm -rf",
    ])
    expect(calls[2]!.slice(-7)).toEqual([
      ...["docker", "buildx", "history", "rm", "--builder", "default"],
      "r1abcdefghij",
    ])
    expect(calls[3]).toEqual(["rm", "-rf", "--", `${ROOT}/check-rp-vars-k1`])
    calls.length = 0
    expect(await cleanUpWorld(world)).toEqual([])
    expect(calls.map((call) => call.join(" "))).toContain(
      "docker image rm ghcr.io/railwayapp/railpack-runtime:new"
    )
    expect(calls.map((call) => call.join(" "))).not.toContain(
      "docker image rm ghcr.io/railwayapp/railpack-builder:old"
    )
    expect(calls.at(-1)).toEqual(["rm", "-rf", ROOT])
    expect(HOME).toBe(`${ROOT}/home`)
  })
})
