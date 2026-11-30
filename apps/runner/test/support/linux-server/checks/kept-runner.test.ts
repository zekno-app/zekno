/**
 * `kept-runner.ts` (specs/016-build-from-source, T167): the packs of the
 * kept images check, each key as the world signs it, the failing build
 * that sorts after the other, the keys kept after a run of deploys, and
 * the reading of `docker buildx du` and of image lists. Nothing here runs
 * Docker.
 */
import { describe, expect, test } from "bun:test"
import { generateServerKeyPair, serverIdOf } from "@workspace/core"

import type { InStandIn } from "../build-runs/rb7"
import { runnerWorld } from "../through-runner/world"
import {
  duTotalBytes,
  failingAfter,
  failingFiles,
  keptAfter,
  keyOf,
  reservedTags,
  versionFiles,
} from "./kept-runner"

const BASE = `busybox@sha256:${"ab".repeat(32)}`
const TOKEN = "0123456789ab"
const text = (data: Uint8Array) => new TextDecoder().decode(data)

describe("the kept images check", () => {
  test("each version a new code and a new key; the failing build's one step exits 3", () => {
    const v1 = versionFiles(BASE, TOKEN, "v1")
    expect(v1.map((each) => each.name)).toEqual(["Dockerfile", "version.txt"])
    expect(text(v1[0]!.data)).toBe(
      `FROM ${BASE}\nCOPY version.txt /version.txt\nCMD ["sleep", "86400"]\n`
    )
    expect(text(v1[1]!.data)).toBe(`${TOKEN} v1\n`)
    expect(keyOf(v1)).not.toBe(keyOf(versionFiles(BASE, TOKEN, "v2")))
    expect(keyOf(v1)).toBe(keyOf(versionFiles(BASE, TOKEN, "v1")))
    // A fresh build of the same code has a key of its own (FR-021a).
    expect(keyOf(v1, { fresh: 7 })).not.toBe(keyOf(v1))
    expect(text(failingFiles(BASE, TOKEN)[0]!.data)).toBe(
      `FROM ${BASE}\nRUN echo zekno-check-kept ${TOKEN} && exit 3\n`
    )
    expect(() => versionFiles(BASE, "No!", "v1")).toThrow(
      "is not a check's token"
    )
  })

  test("keyOf gives the key the world signs, before anything is sealed", async () => {
    const server = generateServerKeyPair()
    const run: InStandIn = async (args) => {
      const last = args.at(-1)
      if (last === "setup")
        return {
          code: 0,
          stdout: JSON.stringify({
            serverId: serverIdOf(server.publicKey),
            serverPublicKey: server.publicKey,
          }),
          stderr: "",
        }
      if (last === "sync")
        return { code: 0, stdout: '{"outcome":"ok"}\n', stderr: "" }
      if (args[2]?.startsWith("set -eu"))
        return { code: 0, stdout: "none\n", stderr: "" }
      return { code: 0, stdout: "", stderr: "" }
    }
    const world = runnerWorld(run, {
      root: "/tmp/zekno-check-kept-key",
      apps: ["check-kept"],
    })
    await world.setUp()
    const files = versionFiles(BASE, TOKEN, "v3")
    expect((await world.sign("check-kept", files)).key).toBe(keyOf(files))
    expect(
      (await world.sign("check-kept", files, { network: "none" })).key
    ).toBe(keyOf(files, { network: "none" }))
  })

  test("the failing build sorts after the other; tokens are tried until one does", () => {
    const okKey = keyOf(versionFiles(BASE, TOKEN, "v6"))
    const found = failingAfter(okKey, BASE)
    expect(found.key > okKey).toBe(true)
    expect(found.key).toBe(keyOf(found.files))
    const tokens = ["aaaaaaaa", "bbbbbbbb", "cccccccc", "dddddddd"]
    const keys = tokens.map((token) => keyOf(failingFiles(BASE, token))).sort()
    const cycle = () => {
      let at = 0
      return () => tokens[at++ % tokens.length]!
    }
    // Above the lowest of the four keys, one of the others is the one given.
    const picked = failingAfter(keys[0]!, BASE, cycle())
    expect(picked.key > keys[0]!).toBe(true)
    expect(keys).toContain(picked.key)
    // None sorts after the highest: it stops, never loops.
    expect(() => failingAfter(keys.at(-1)!, BASE, cycle())).toThrow(
      "in 256 tries"
    )
  })

  test("the keys kept: the last three deploys that started, a deploy of two builds counted once", () => {
    expect(keptAfter([["k1"]])).toEqual(["k1"])
    expect(keptAfter([["k1"], ["k2"], ["k3"], ["k4"]])).toEqual([
      "k2",
      "k3",
      "k4",
    ])
    expect(keptAfter([["k1"], ["k2", "k5"], ["k3"], ["k4"]])).toEqual([
      "k2",
      "k3",
      "k4",
      "k5",
    ])
    expect(keptAfter([])).toEqual([])
  })

  test("docker buildx du's total, in go-units' sizes; image lists' tags under zekno.invalid/", () => {
    const du = [
      "ID                                        RECLAIMABLE  SIZE     LAST ACCESSED",
      "abc                                       true         4.1MB    2 minutes ago",
      "Reclaimable:  4.1MB",
      "Total:        12.5MB",
    ].join("\n")
    expect(duTotalBytes(du)).toBe(12_500_000)
    expect(duTotalBytes("Total:\t1.5GiB\n")).toBe(1.5 * 2 ** 30)
    expect(duTotalBytes("Total: 0B")).toBe(0)
    expect(duTotalBytes("Total: 3 parsecs")).toBeUndefined()
    expect(duTotalBytes("")).toBeUndefined()
    expect(
      reservedTags([
        "zekno.invalid/check-kept:b sha256:2",
        "busybox:1.36.1 sha256:1",
        "zekno.invalid/check-kept:a",
        "zekno.invalid/check-kept:a sha256:3",
      ])
    ).toEqual(["zekno.invalid/check-kept:a", "zekno.invalid/check-kept:b"])
  })
})
