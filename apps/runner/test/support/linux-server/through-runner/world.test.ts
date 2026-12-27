/**
 * `world.ts` (specs/016-build-from-source, T158 to T160), against a stand-in
 * for `inStandIn` that records each call and answers as a stand-in would:
 * the set up, refused before anything is made when the stand-in holds what
 * the check would make; a deploy of one of the check's apps sent as zekno
 * sends it; the removal by name; and `throughRunner`, which removes what was
 * made whatever `observe` did. No process starts here, Docker least of all.
 */
import { describe, expect, test } from "bun:test"
import {
  buildKey,
  generateServerKeyPair,
  serverIdOf,
  type Build,
} from "@workspace/core"

import { file } from "../../code-packs"
import { payloadOf } from "../../deploy-v2"
import { BASE, LISTS, UNPACKED, type Inventory } from "../../real-build"
import type { InStandIn } from "../build-runs/rb7"
import type { Answer } from "../host/host-docker"
import { placesOf, prepareScript } from "./places"
import { runnerWorld, throughRunner } from "./world"

const ROOT = "/tmp/zekno-check-world"
const APP = "check-world"
const KEY = "b".repeat(64)

type Call = { args: string[]; stdin?: string }

/**
 * A stand-in as `setUp` finds it: the lists of `inventory`, no work
 * folders' parent, the base absent until `pullBase`, no build cache, no
 * record, the runner set up and synced, each session answered by
 * `session`, `tags` as the app's images.
 */
function standIn(session: (text: string) => string = () => "") {
  const calls: Call[] = []
  const serverKey = generateServerKeyPair().publicKey
  const state = {
    inventory: {
      containers: [],
      networks: [],
      volumes: [],
      images: [],
    } as Inventory,
    basePulled: false,
    tags: [] as string[],
    /** Docker in the stand-in no longer answers its lists. */
    down: false,
  }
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
    for (const [list, call] of Object.entries(LISTS))
      if (args.join(" ") === call.join(" "))
        return answer(
          state.down
            ? { code: 1, stderr: "Cannot connect to the Docker daemon\n" }
            : {
                stdout: state.inventory[list as keyof Inventory].join("\n"),
              }
        )
    const last = args.at(-1)
    if (args[2] === prepareScript(placesOf(ROOT)))
      return answer({ stdout: "none\n" })
    if (args.includes("inspect") && last === BASE)
      return answer(state.basePulled ? { stdout: "sha256:1\n" } : { code: 1 })
    if (args[1] === "image" && args[2] === "ls")
      return answer({ stdout: state.tags.join("\n") })
    if (last === "setup")
      return answer({
        stdout: JSON.stringify({
          serverId: serverIdOf(serverKey),
          serverPublicKey: serverKey,
        }),
      })
    if (last === "sync") return answer({ stdout: '{"outcome":"ok"}\n' })
    if (last === "session") return answer({ stdout: session(stdin ?? "") })
    return answer({})
  }
  return { run, calls, state }
}

const words = (calls: readonly Call[]) =>
  calls.map((call) => call.args.join(" "))

describe("a check's world through the runner", () => {
  test("set up: nothing of the check's there, the folder made, the runner set up for a team made here and synced", async () => {
    const stand = standIn()
    const world = runnerWorld(stand.run, { root: ROOT, apps: [APP] })
    await world.setUp()
    expect(world.w).toMatchObject({
      serverId: expect.stringMatching(/^srv_[0-9a-f]{32}$/),
      records: 0,
      unpackedThere: false,
      basePresent: false,
      cacheBefore: [],
    })
    const said = words(stand.calls)
    expect(said.indexOf(`sh -c ${prepareScript(placesOf(ROOT))}`)).toBe(4)
    expect(said.filter((each) => each.endsWith(" setup"))).toHaveLength(1)
    expect(said.at(-1)!.endsWith(" sync")).toBe(true)
    expect(said.at(-1)).toContain(`ZEKNO_RUNNER_HOME=${ROOT}/home`)
  })

  test("a stand-in that holds what the check would make is refused before anything is made, and nothing is removed", async () => {
    const stand = standIn()
    stand.state.inventory.containers = [`zekno-${APP}-web-1`]
    const world = runnerWorld(stand.run, { root: ROOT, apps: [APP] })
    await expect(world.setUp()).rejects.toThrow(
      `the stand-in has zekno-${APP}-web-1 already`
    )
    expect(words(stand.calls).every((each) => each.startsWith("docker "))).toBe(
      true
    )
    const from = stand.calls.length
    expect(await world.cleanUp()).toEqual([])
    expect(stand.calls.length).toBe(from)
  })

  test("a deploy of one of its apps: a pack for each piece, then the deploy against its last number, no route; the number follows the answer", async () => {
    const stand = standIn((text) =>
      text
        .trim()
        .split("\n")
        .map((line) =>
          JSON.parse(line).command === "pack"
            ? '{"result":{"staged":"f"}}'
            : `{"event":"build_line","line":"#1 [1/1] FROM x"}\n{"event":"build","key":"k","state":"built"}\n{"result":{"outcome":"started","app":"${APP}","sequence":1}}`
        )
        .join("\n")
    )
    const world = runnerWorld(stand.run, { root: ROOT, apps: [APP] })
    await world.setUp()
    const first = await world.deploy(APP, [file("Dockerfile", "FROM x\n")])
    expect(first.result).toEqual({ outcome: "started", app: APP, sequence: 1 })
    expect(first.staged).toEqual([{ staged: "f" }])
    expect(first.states).toEqual([{ event: "build", key: "k", state: "built" }])
    expect(first.lines).toEqual(["#1 [1/1] FROM x"])
    expect(world.w.sequences.get(APP)).toBe(1)
    const sent = stand.calls
      .at(-1)!
      .stdin!.trim()
      .split("\n")
      .map((line) => JSON.parse(line))
    expect(sent.map((request) => request.command)).toEqual(["pack", "deploy"])
    const payload = payloadOf(sent[1].input.envelope)
    expect(payload).toMatchObject({ app: APP, previous: 0 })
    expect(payload.routes ?? []).toEqual([])
    expect((payload.builds as { key: string }[])[0]!.key).toBe(first.key)

    await world.deploy(
      APP,
      [file("Dockerfile", "FROM x\n")],
      {},
      { send: false }
    )
    const again = stand.calls.at(-1)!.stdin!.trim().split("\n")
    expect(again.map((line) => JSON.parse(line).command)).toEqual(["deploy"])
    expect(payloadOf(JSON.parse(again[0]!).input.envelope).previous).toBe(1)

    world.used(APP, 4)
    const signed = await world.sign(APP, [file("Dockerfile", "FROM x\n")])
    expect(
      payloadOf(JSON.parse(signed.text(false)).input.envelope).previous
    ).toBe(4)
    await expect(world.sign("check-other", [])).rejects.toThrow(
      "is not an app of the check"
    )
  })

  test("a deploy of two builds: each key in the order given, both signed, each piece sent once before the deploy", async () => {
    const stand = standIn(
      () => `{"result":{"outcome":"started","app":"${APP}","sequence":1}}`
    )
    const world = runnerWorld(stand.run, { root: ROOT, apps: [APP] })
    await world.setUp()
    const same = [file("Dockerfile", "FROM x\n")]
    const other = [file("Dockerfile", "FROM y\n")]
    const signed = await world.signDeploy(APP, {
      builds: [
        { files: other },
        { files: same },
        { files: same, change: { network: "none" } },
      ],
    })
    expect(signed.keys).toHaveLength(3)
    expect(new Set(signed.keys).size).toBe(3)
    expect(signed.keys[1]).toBe(
      (await world.sign(APP, same)).key // the same pack and recipe, the same key
    )
    expect(signed.sealed).toHaveLength(3)
    await expect(
      world.signDeploy(APP, { builds: [{ files: same }, { files: same }] })
    ).rejects.toThrow("only once")
    const sent = await world.deployWith(APP, {
      builds: [{ files: other }, { files: same, change: { network: "none" } }],
    })
    expect(sent.keys).toHaveLength(2)
    const lines = stand.calls.at(-1)!.stdin!.trim().split("\n")
    expect(lines.map((line) => JSON.parse(line).command)).toEqual([
      "pack",
      "pack",
      "deploy",
    ])
    const payload = payloadOf(JSON.parse(lines[2]!).input.envelope)
    expect((payload.builds as { key: string }[]).map((b) => b.key)).toEqual(
      [...sent.keys].sort()
    )
  })

  test("a deploy whose build reads a secret it sets: the key takes the listing, the record sent sealed; a later deploy lists it again, unsent, with the same fingerprint", async () => {
    const stand = standIn(
      () => `{"result":{"outcome":"started","app":"${APP}","sequence":1}}`
    )
    const world = runnerWorld(stand.run, { root: ROOT, apps: [APP] })
    await world.setUp()
    const value = "zekno-world-marker-0123456789abcdef"
    const files = [file("Dockerfile", "FROM x\n")]
    const first = await world.deploy(
      APP,
      files,
      { secrets: ["NPM_TOKEN"] },
      { values: { NPM_TOKEN: value } }
    )
    expect(first.listed.map((each) => each.name)).toEqual(["NPM_TOKEN"])
    expect(first.records).toHaveLength(1)
    const lines = stand.calls.at(-1)!.stdin!.trim().split("\n")
    const deploy = JSON.parse(lines.at(-1)!).input
    expect(deploy.records).toHaveLength(1)
    const build = (payloadOf(deploy.envelope).builds as Build[])[0]!
    expect(build.secrets).toEqual(["NPM_TOKEN"])
    expect(build.key).toBe(first.key)
    expect(first.key).toBe(buildKey(build, first.listed))
    expect(first.key).not.toBe((await world.sign(APP, files)).key)
    // What a relay passes on holds the value only sealed.
    expect(first.sent).toBe(stand.calls.at(-1)!.stdin!)
    expect(first.sent).not.toContain(value)
    expect(first.output).toBe(
      `{"result":{"outcome":"started","app":"${APP}","sequence":1}}`
    )

    const again = await world.deploy(
      APP,
      [file("Dockerfile", "FROM y\n")],
      { secrets: ["NPM_TOKEN"] },
      { held: first.records }
    )
    expect(again.listed).toEqual(first.listed)
    expect(again.records).toEqual([])
    const resent = JSON.parse(
      stand.calls.at(-1)!.stdin!.trim().split("\n").at(-1)!
    ).input
    expect(resent.records).toEqual([])
    expect(payloadOf(resent.envelope).previous).toBe(1)
  })

  test("a deploy with no build and a Compose text of its own: that text signed, nothing sent before it", async () => {
    const stand = standIn(
      () => `{"result":{"outcome":"start_failed","app":"${APP}","sequence":1}}`
    )
    const world = runnerWorld(stand.run, { root: ROOT, apps: [APP] })
    await world.setUp()
    const compose = "services:\n  web:\n    image: check.invalid/x:1\n"
    const sent = await world.deployWith(APP, { builds: [], compose })
    expect(sent.keys).toEqual([])
    expect(sent.result).toEqual({
      outcome: "start_failed",
      app: APP,
      sequence: 1,
    })
    const lines = stand.calls.at(-1)!.stdin!.trim().split("\n")
    expect(lines.map((line) => JSON.parse(line).command)).toEqual(["deploy"])
    const payload = payloadOf(JSON.parse(lines[0]!).input.envelope)
    expect(payload.compose).toBe(compose)
    expect(payload.builds ?? []).toEqual([])
    expect(world.w.sequences.get(APP)).toBe(1)
  })

  test("the removal: each project, each image by its tag, the base it pulled, the cache read before, the folder and the work folders' parent it made", async () => {
    const stand = standIn()
    const world = runnerWorld(stand.run, { root: ROOT, apps: [APP] })
    await world.setUp()
    stand.state.basePulled = true
    stand.state.tags = [`zekno.invalid/${APP}:${KEY}`]
    const from = stand.calls.length
    expect(await world.cleanUp()).toEqual([])
    const said = words(stand.calls.slice(from))
    expect(said).toContain(
      `docker compose -p zekno-${APP} down --remove-orphans --timeout 1`
    )
    expect(said).toContain(`docker image rm zekno.invalid/${APP}:${KEY}`)
    expect(said).toContain(`docker image rm ${BASE}`)
    expect(said.some((each) => each.includes("docker buildx du"))).toBe(true)
    expect(said.find((each) => each.includes(`rm -rf ${ROOT}`))).toContain(
      `rm -rf ${UNPACKED}`
    )
  })

  test("the removal says what changed in the stand-in's lists", async () => {
    const stand = standIn()
    const world = runnerWorld(stand.run, { root: ROOT, apps: [APP] })
    await world.setUp()
    stand.state.inventory.images = ["left sha256:9"]
    expect(await world.cleanUp()).toEqual(["images: + left sha256:9"])
  })
})

describe("throughRunner", () => {
  test("gives what observe gave once everything is removed", async () => {
    const stand = standIn()
    expect(
      await throughRunner(stand.run, { root: ROOT, apps: [APP] }, async () => 7)
    ).toBe(7)
    expect(
      words(stand.calls).some((each) => each.includes(`rm -rf ${ROOT}`))
    ).toBe(true)
  })

  test("removes what was made, then throws observe's own error", async () => {
    const stand = standIn()
    await expect(
      throughRunner(stand.run, { root: ROOT, apps: [APP] }, async () => {
        throw new Error("the step never ran")
      })
    ).rejects.toThrow("the step never ran")
    expect(
      words(stand.calls).some((each) => each.includes(`rm -rf ${ROOT}`))
    ).toBe(true)
  })

  test("a removal that fails after observe failed throws observe's error first, then says the removal failed", async () => {
    // Job `memory`, run 52157324374 of `linux checks`: Docker did not answer
    // after L6's step, the removal threw, and what the check had met was lost.
    const stand = standIn()
    await expect(
      throughRunner(stand.run, { root: ROOT, apps: [APP] }, async () => {
        stand.state.down = true
        throw new Error("the step never ran")
      })
    ).rejects.toThrow(
      /^the step never ran; and what was made could not be removed: docker .* failed in the stand-in \(exit 1\): Cannot connect to the Docker daemon$/
    )
  })

  test("a removal that fails after observe gave its value throws the removal's own error", async () => {
    const stand = standIn()
    await expect(
      throughRunner(stand.run, { root: ROOT, apps: [APP] }, async () => {
        stand.state.down = true
        return 7
      })
    ).rejects.toThrow(
      /^docker .* failed in the stand-in \(exit 1\): Cannot connect to the Docker daemon$/
    )
  })

  test("fails with what stayed", async () => {
    const stand = standIn()
    await expect(
      throughRunner(stand.run, { root: ROOT, apps: [APP] }, async () => {
        stand.state.inventory.networks = [`zekno-${APP}_default`]
      })
    ).rejects.toThrow(
      `${ROOT} left in the stand-in: networks: + zekno-${APP}_default`
    )
  })
})
