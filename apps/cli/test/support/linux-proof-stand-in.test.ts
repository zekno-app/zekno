/**
 * What the proofs read and remove in the stand-in (linux-proof-stand-in.ts,
 * T157), with no Docker: the readers of what the stand-in prints, a stand-in
 * refused when it holds what a proof makes (and then nothing removed), and
 * the removal by name after a proof, each call answered by a stand-in for
 * `inStandIn`.
 */
import { describe, expect, test } from "bun:test"

import type { InStandIn } from "../../../runner/test/support/linux-server/build-runs/rb7"
import {
  firstAddress,
  inventoryChanges,
  leftoversOf,
  RUNNER_HOME,
  RUNNER_UNPACKED,
  standInWorld,
  statusesIn,
} from "./linux-proof-stand-in"

const empty = { containers: [], networks: [], volumes: [], images: [] }

/** `inStandIn` answering from `script`, every call kept. */
function fakeRun(
  script: (
    args: readonly string[]
  ) => { code?: number; stdout?: string } | undefined
) {
  const calls: string[][] = []
  const run: InStandIn = async (args) => {
    calls.push([...args])
    const answer = script(args) ?? {}
    return { code: answer.code ?? 0, stdout: answer.stdout ?? "", stderr: "" }
  }
  return { run, calls }
}

describe("reading what the stand-in prints", () => {
  test("what a proof makes, found among what is there before it", () => {
    expect(
      leftoversOf({
        containers: ["zekno-proof-a1b2c3-web-1", "zekno-proxy", "other"],
        networks: [
          "zekno-route-proof-a1b2c3",
          "zekno-proof-a1b2c3_default",
          "bridge",
        ],
        volumes: ["zekno-proxy-data", "zekno-check-x"],
        images: [
          "zekno.invalid/proof-a1b2c3:ab12 sha256:1",
          "busybox:1 sha256:2",
        ],
      })
    ).toEqual([
      "zekno-proof-a1b2c3-web-1",
      "zekno-proof-a1b2c3_default",
      "zekno-proxy",
      "zekno-proxy-data",
      "zekno-route-proof-a1b2c3",
      "zekno.invalid/proof-a1b2c3:ab12 sha256:1",
    ])
    expect(leftoversOf(empty)).toEqual([])
  })

  test("what changed between two lists, one line a list", () => {
    expect(
      inventoryChanges(
        { ...empty, images: ["a", "b"] },
        { ...empty, images: ["b", "c"], volumes: ["v"] }
      )
    ).toEqual(["volumes: +v", "images: +c, -a"])
    expect(inventoryChanges(empty, empty)).toEqual([])
  })

  test("the status of each build record, in either form buildx prints, and from an older shape", () => {
    expect(
      statusesIn(
        '{"ref":"a","status":"Running"}\n{"ref":"b","status":"Completed"}\n'
      )
    ).toEqual(["Running", "Completed"])
    expect(statusesIn('[{"ref":"a","status":"Error"}]')).toEqual(["Error"])
    expect(
      statusesIn(
        '{"ref":"a"}\n{"ref":"b","completedAt":"2026-11-28T10:00:00Z"}'
      )
    ).toEqual(["Running", "Completed"])
    expect(statusesIn("")).toEqual([])
  })

  test("the first address of a container", () => {
    expect(firstAddress(" 172.18.0.3 10.0.0.2 ")).toBe("172.18.0.3")
    expect(firstAddress("  ")).toBeUndefined()
  })
})

describe("in the stand-in, answered by a stand-in", () => {
  test("refused when the runner's folder is there already, and then nothing is removed", async () => {
    const { run, calls } = fakeRun((args) =>
      args[0] === "test" && args[2] === RUNNER_HOME ? { code: 0 } : undefined
    )
    const world = standInWorld(run, "dockerfile")
    await expect(world.setUp()).rejects.toThrow(
      `the stand-in holds ${RUNNER_HOME} already`
    )
    const made = calls.length
    expect(await world.cleanUp(["proof-a1b2c3"])).toEqual([])
    expect(calls.length).toBe(made)
  })

  test("after a proof: by name, the app, the proxy, its images, its networks and volumes, the base it pulled, the runner's folders; then what differs from before", async () => {
    let after = false
    const { run, calls } = fakeRun((args) => {
      if (args[0] === "test") return { code: 1 }
      if (args.includes("inspect") && args.at(-1)?.startsWith("busybox@"))
        return { code: after ? 0 : 1 }
      if (
        args[1] === "image" &&
        args[2] === "ls" &&
        args.at(-1) === "zekno.invalid/proof-a1b2c3"
      )
        return { stdout: "zekno.invalid/proof-a1b2c3:k1\n" }
      if (args[1] === "volume" && args[2] === "ls" && after)
        return { stdout: "left-behind\n" }
      return undefined
    })
    const world = standInWorld(run, "dockerfile")
    await world.setUp()
    after = true
    const left = await world.cleanUp(["proof-a1b2c3"])
    expect(left).toEqual(["volumes: +left-behind"])
    const words = calls.map((args) => args.join(" "))
    for (const call of [
      "docker compose -p zekno-proof-a1b2c3 down --remove-orphans --timeout 1",
      "docker rm --force zekno-proxy",
      "docker image rm zekno.invalid/proof-a1b2c3:k1",
      "docker network rm zekno-route-proof-a1b2c3",
      "docker network rm zekno-proxy",
      "docker volume rm zekno-proxy-data zekno-proxy-config",
      `rm -rf ${RUNNER_HOME} /tmp/zekno-check-proof-dockerfile ${RUNNER_UNPACKED}`,
    ])
      expect(words).toContain(call)
    expect(
      words.some((each) => each.startsWith("docker image rm busybox@"))
    ).toBe(true)
  })
})
