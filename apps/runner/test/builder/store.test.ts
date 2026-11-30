/**
 * Docker's image store (specs/016-build-from-source, step 2; contracts/
 * runner.md RB5 "The image store", RB17; core.md CO10, CO12; pick 7 of
 * 2026-12-01, research/step2-decisions.md): what `docker info --format
 * '{{json .DriverStatus}}'` says, read in the safe direction. On the
 * overlay2 store every Railpack build of checks R1 to R10 failed at once
 * (`requested experimental feature mergeop has been disabled on the build
 * server: only enabled with containerd image store backend`, the floor, the
 * Mac's ARM64 stand-in, 2026-12-01). How Docker names its store in
 * `DriverStatus` is remembered, not shown by a check: only the containerd
 * snapshotter's pair reads as `containerd`, and T246's R1 through the
 * runner shows it on both stores. Here the answers come from the stand-in
 * for Docker, as `readStore` and `dockerStore` take them.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { DOCKER_STORES } from "@workspace/core"

import {
  CONTAINERD_PAIR,
  dockerStore,
  readStore,
  STORE_FORMAT,
} from "../../src/builder/store"
import { NOT_STARTED, TIMED_OUT } from "../../src/docker/run"
import { fakeDocker, type FakeDocker } from "../support/docker/fake"
import { tempDir } from "../support/helpers"

const saved = process.env.ZEKNO_DOCKER
afterEach(() => {
  if (saved === undefined) delete process.env.ZEKNO_DOCKER
  else process.env.ZEKNO_DOCKER = saved
})

/** The stand-in for Docker, scripted as given, used by the calls that follow. */
function standIn(script: Parameters<FakeDocker["script"]>[0] = {}) {
  const d = fakeDocker()
  d.script(script)
  process.env.ZEKNO_DOCKER = d.path
  return d
}

const answered = (stdout: string, code = 0) => ({ code, stdout })
/** overlay2's status, as Docker 29 prints it on a server whose store is the classic one. */
const OVERLAY2 =
  '[["Backing Filesystem","extfs"],["Supports d_type","true"],["Using metacopy","false"],["Native Overlay Diff","true"],["userxattr","false"]]'

describe("readStore (RB5)", () => {
  test("containerd only when the answer is a JSON array of pairs that holds the containerd snapshotter's pair", () => {
    expect(CONTAINERD_PAIR).toEqual([
      "driver-type",
      "io.containerd.snapshotter.v1",
    ])
    expect(STORE_FORMAT).toBe("{{json .DriverStatus}}")
    expect(readStore(answered(JSON.stringify([CONTAINERD_PAIR])))).toBe(
      "containerd"
    )
    expect(
      readStore(
        answered(
          `${JSON.stringify([["Backing Filesystem", "extfs"], CONTAINERD_PAIR])}\n`
        )
      )
    ).toBe("containerd")
  })

  test("other for an array of pairs without it, an empty one, and the JSON null, from a Docker that answered", () => {
    for (const stdout of [OVERLAY2, `${OVERLAY2}\n`, "[]", "null", "null\n"])
      expect([stdout, readStore(answered(stdout))]).toEqual([stdout, "other"])
    // The pair's parts in another case, or another snapshotter: not the containerd snapshotter's name.
    for (const pair of [
      ["Driver-Type", "io.containerd.snapshotter.v1"],
      ["driver-type", "io.containerd.snapshotter.v2"],
      ["driver-type", "IO.CONTAINERD.SNAPSHOTTER.V1"],
      ["io.containerd.snapshotter.v1", "driver-type"],
    ])
      expect(readStore(answered(JSON.stringify([pair])))).toBe("other")
  })

  test("null when Docker failed, was cut, was not there, or its answer does not read as an array of pairs", () => {
    const pair = JSON.stringify([CONTAINERD_PAIR])
    for (const code of [1, NOT_STARTED, TIMED_OUT, 125])
      expect(readStore(answered(pair, code))).toBeNull()
    for (const stdout of [
      "",
      "\n",
      "<no value>",
      "[driver-type io.containerd.snapshotter.v1]",
      JSON.stringify({ "driver-type": "io.containerd.snapshotter.v1" }),
      JSON.stringify([["driver-type", "io.containerd.snapshotter.v1", "x"]]),
      JSON.stringify([CONTAINERD_PAIR, ["only one"]]),
      JSON.stringify([CONTAINERD_PAIR, "driver-type"]),
      JSON.stringify([CONTAINERD_PAIR, ["driver-type", 1]]),
      JSON.stringify("io.containerd.snapshotter.v1"),
      `${pair} trailing`,
      "true",
      "0",
    ])
      expect([stdout, readStore(answered(stdout))]).toEqual([stdout, null])
  })

  test("its answers are core's stores, or null", () => {
    expect(DOCKER_STORES).toEqual(["containerd", "other"])
  })
})

describe("dockerStore, through the stand-in for Docker", () => {
  test("asks docker info with the one template, in the runner's folder, and reads each store", async () => {
    const dir = tempDir("store-home")
    const cases = [
      [{ store: "containerd" }, "containerd"],
      [{ store: "overlay2" }, "other"],
      [{ store: "null" }, "other"],
      [{ store: "unreadable" }, null],
    ] as const
    for (const [docker, expected] of cases) {
      const d = standIn({ docker })
      expect(await dockerStore(dir)).toBe(expected)
      expect(d.argv()).toEqual([["info", "--format", "{{json .DriverStatus}}"]])
    }
  })

  test("the stand-in's default is the containerd store, as Docker Engine 29 sets up a new install", async () => {
    standIn()
    expect(await dockerStore(tempDir("store-home"))).toBe("containerd")
  })

  test("null for a call that fails, for no engine, for no Docker at all, and for one cut at its limit", async () => {
    const dir = tempDir("store-home")
    standIn({ failing: ["info --format {{json .DriverStatus}}"] })
    expect(await dockerStore(dir)).toBeNull()
    standIn({ docker: { engine: null } })
    expect(await dockerStore(dir)).toBeNull()
    process.env.ZEKNO_DOCKER = `${dir}/no-such-docker`
    expect(await dockerStore(dir)).toBeNull()
    // A Docker that never answers: cut at the limit given.
    const hanging = `${dir}/hanging-docker`
    await Bun.write(hanging, "#!/bin/sh\nexec sleep 30\n")
    await Bun.spawn(["chmod", "755", hanging]).exited
    process.env.ZEKNO_DOCKER = hanging
    const started = Date.now()
    expect(await dockerStore(dir, { timeoutMs: 300 })).toBeNull()
    expect(Date.now() - started).toBeLessThan(10_000)
  }, 30_000)
})
