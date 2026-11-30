/**
 * What the tests of the gated real-Docker set share (real-build-world.ts;
 * specs/016-build-from-source, T102), against a stand-in for `inStandIn`
 * that records each call and answers as a stand-in would: the set up, a
 * deploy sent as zekno sends it, and the removal, which removes by name
 * only what the set knows it made. No process starts here, Docker least of
 * all.
 */
import { describe, expect, test } from "bun:test"
import { generateServerKeyPair, serverIdOf } from "@workspace/core"

import { payloadOf } from "./deploy-v2"
import type { InStandIn } from "./linux-server/build-runs/rb7"
import type { Answer } from "./linux-server/host/host-docker"
import { appFiles, BASE, prepareScript, UNPACKED } from "./real-build"
import { realWorld } from "./real-build-world"

type Call = { args: string[]; stdin?: string }

/**
 * A stand-in as `setUp` finds it: no work folders' parent, an x86-64
 * machine, the base absent until `basePulled`, no build cache, no record;
 * the runner set up with a key made here, synced, and each session
 * answered by `session`.
 */
function standIn(session: (text: string) => string = () => "") {
  const calls: Call[] = []
  const serverKey = generateServerKeyPair().publicKey
  let basePulled = false
  const run: InStandIn = async (args, options) => {
    const stdin =
      options?.stdin && "text" in options.stdin ? options.stdin.text : undefined
    calls.push({ args: [...args], ...(stdin === undefined ? {} : { stdin }) })
    const answer = (more: Partial<Answer>): Answer => ({
      code: 0,
      stdout: "",
      stderr: "",
      ...more,
    })
    const command = args.at(-1)
    if (args[2] === prepareScript()) return answer({ stdout: "none\n" })
    if (args[0] === "uname") return answer({ stdout: "x86_64\n" })
    if (args.includes("inspect") && args.at(-1) === BASE)
      return answer(basePulled ? { stdout: "sha256:1\n" } : { code: 1 })
    if (command === "setup")
      return answer({
        stdout: JSON.stringify({
          serverId: serverIdOf(serverKey),
          serverPublicKey: serverKey,
        }),
      })
    if (command === "sync") return answer({ stdout: '{"outcome":"ok"}\n' })
    if (command === "session") return answer({ stdout: session(stdin ?? "") })
    return answer({})
  }
  return { run, calls, pullBase: () => (basePulled = true) }
}

const argsOf = (calls: readonly Call[]) => calls.map((call) => call.args)

describe("the set's world", () => {
  test("set up: what was there before, then the runner set up for a team made here and synced", async () => {
    const stand = standIn()
    const set = realWorld(stand.run)
    await set.setUp()
    expect(set.w).toMatchObject({
      serverId: expect.stringMatching(/^srv_[0-9a-f]{32}$/),
      sequence: 0,
      arch: "amd64",
      records: 0,
      unpackedThere: false,
      basePresent: false,
      cacheBefore: [],
      built: [],
    })
    const words = argsOf(stand.calls).map((args) => args.join(" "))
    expect(words[0]).toBe(`sh -c ${prepareScript()}`)
    expect(words.filter((each) => each.endsWith(" setup"))).toHaveLength(1)
    expect(words.at(-1)!.endsWith(" sync")).toBe(true)
    const sync = stand.calls.at(-1)!
    expect(JSON.parse(sync.stdin!).rosters).toHaveLength(2)
  })

  test("a deploy: a `pack` for each piece, then the deploy made against the last number, with the route; its number and key kept", async () => {
    const stand = standIn((text) => {
      const lines = text.trim().split("\n")
      return lines
        .map((line) =>
          JSON.parse(line).command === "pack"
            ? '{"result":{"staged":"f"}}'
            : '{"event":"build","key":"k","state":"built"}\n{"result":{"outcome":"started","app":"real-build","sequence":1}}'
        )
        .join("\n")
    })
    const set = realWorld(stand.run)
    await set.setUp()
    const first = await set.deploy(appFiles("v1"))
    expect(first.result).toEqual({
      outcome: "started",
      app: "real-build",
      sequence: 1,
    })
    expect(first.staged).toEqual([{ staged: "f" }])
    expect(first.states).toEqual([{ event: "build", key: "k", state: "built" }])
    expect(set.w.sequence).toBe(1)
    expect(set.w.built).toEqual([first.key])

    const text = stand.calls.at(-1)!.stdin!
    const [pack, deploy] = text
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line))
    expect(pack.command).toBe("pack")
    expect(deploy.command).toBe("deploy")
    const payload = payloadOf(deploy.input.envelope)
    expect(payload).toMatchObject({
      app: "real-build",
      previous: 0,
      routes: [
        { domain: "real-build.example.com", service: "web", port: 8080 },
      ],
    })
    expect((payload.builds as { key: string }[])[0]!.key).toBe(first.key)
    expect(pack.input.envelope).toEqual(deploy.input.envelope)

    // Nothing changed, nothing sent: the deploy alone, and nothing counted as built.
    await set.deploy(appFiles("v1"), {}, { send: false })
    const again = stand.calls.at(-1)!.stdin!.trim().split("\n")
    expect(again.map((line) => JSON.parse(line).command)).toEqual(["deploy"])
    expect(set.w.built).toEqual([first.key])
  })

  test("the removal after a set up: by name, the base it pulled, the work folders' parent it made, the cache read before", async () => {
    const stand = standIn()
    const set = realWorld(stand.run)
    await set.setUp()
    stand.pullBase()
    const from = stand.calls.length
    expect(await set.cleanUp()).toEqual([])
    const words = argsOf(stand.calls.slice(from)).map((args) => args.join(" "))
    expect(words).toContain(`docker image rm ${BASE}`)
    expect(words.some((each) => each.includes("docker buildx du"))).toBe(true)
    expect(words.at(-1)).toContain(`rm -rf ${UNPACKED}`)
    for (const each of words)
      if (each.startsWith("docker image rm "))
        expect([`docker image rm ${BASE}`]).toContain(each)
  })

  test("the removal before anything was learnt: no base, no cache and no work folders' parent touched", async () => {
    const stand = standIn()
    stand.pullBase()
    const set = realWorld(stand.run)
    expect(await set.cleanUp()).toEqual([])
    const words = argsOf(stand.calls).map((args) => args.join(" "))
    expect(words).not.toContain(`docker image rm ${BASE}`)
    expect(words.some((each) => each.includes("buildx"))).toBe(false)
    expect(words.at(-1)).not.toContain(UNPACKED)
  })
})
