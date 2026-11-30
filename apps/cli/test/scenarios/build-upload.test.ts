/**
 * The upload of a deploy that builds (specs/016-build-from-source,
 * contracts/cli.md CL7 step 12; FR-029, FR-029a, SC-004, SC-019; US5;
 * tasks T130), against this repository's runner, whose stand-in for Docker
 * builds (test/support/upload-runner.ts). On `pack_missing` each piece is
 * sent with `pack`, then `deploy` again with the same envelope; a deploy with
 * nothing changed sends nothing; at most three rounds, then D20; `low_disk`
 * to a `pack` is R14; a rollback sends no piece. Every line is checked by its
 * id and values (FR-092): their words are T144's and T153's.
 */
import { describe, expect, test } from "bun:test"
import { randomBytes } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { builtImageName, type Envelope } from "@workspace/core"

import { explain } from "../../src/cli/errors"
import { BuildStop, lineText } from "../../src/shared/build-lines"
import { payloadOf } from "../support/build-session"
import {
  buildingMachine,
  built,
  deployFrom,
  DOCKERFILE,
  type Machine,
  relay,
  stateOf,
  writeFolder,
} from "../support/upload-runner"

const MiB = 1024 * 1024
const WHERE = ["--app", "shop", "--server", "dev"]
/** A deploy, a build and the runner's steps around them, on a loaded machine. */
const TEST_MS = 120_000

/** This machine's history of shop on dev. */
function historyOf(m: Machine) {
  const profile = JSON.parse(
    readFileSync(join(m.home, "profile.json"), "utf8")
  ) as { servers: { serverId: string }[] }
  const file = join(
    m.home,
    "history",
    profile.servers[0]!.serverId,
    "shop.json"
  )
  try {
    return JSON.parse(readFileSync(file, "utf8")) as { outcome: string }[]
  } catch {
    return []
  }
}

/** The environment of the last `compose … up` the stand-in ran. */
const lastUp = (m: Machine) =>
  m.docker
    .calls()
    .filter(
      (call) => call.args.startsWith("compose ") && call.args.includes(" up ")
    )
    .at(-1)

/** The builds the stand-in for Docker ran. */
const buildsRun = (m: Machine) => m.docker.model().builds.length

/** `pack_missing` for the first piece of the deploy it answers, as a runner that never staged it would say. */
const lacking = (input: unknown) => {
  const { envelope } = input as { envelope: Envelope }
  const piece = payloadOf(envelope).builds[0]!.pack.chunks[0]!
  return [
    {
      result: {
        outcome: "refused",
        reason: "pack_missing",
        missing: { pieces: [piece], images: [] },
      },
    },
  ]
}

describe("the first deploy, and one with nothing changed (SC-004)", () => {
  test(
    "a first deploy sends every piece once, with D2's values, then deploys again with the same envelope; a second sends nothing",
    async () => {
      const m = await buildingMachine()
      // Three pieces of 8 MiB at most, which no compression makes smaller.
      writeFolder(
        m.project,
        { web: built() },
        {
          Dockerfile: DOCKERFILE,
          "data.bin": randomBytes(17 * MiB),
        }
      )
      const stand = relay(m.deps)
      const first = await deployFrom(m, { app: "shop" }, { live: () => {} })
      expect(first.result).toMatchObject({ outcome: "started", sequence: 1 })
      const pieces = first.plan.build!.builds[0]!.pack.pieces
      expect(pieces).toHaveLength(3)
      expect([...stand.pieces()].sort()).toEqual(
        pieces.map((piece) => piece.fingerprint).sort()
      )
      expect(stand.commands()).toEqual([
        ...["version", "status", "builder", "builds", "records", "deploy"],
        ...["pack", "pack", "pack", "deploy"],
      ])
      const [sent, again] = stand.inputs("deploy") as { envelope: Envelope }[]
      expect(again!.envelope).toEqual(sent!.envelope)
      expect(buildsRun(m)).toBe(1)
      expect(historyOf(m).map((entry) => entry.outcome)).toEqual(["started"])

      // D2's values: from nothing to the total, never down, the total the sealed pieces' bytes; never D3.
      const total = stand.bytes()
      expect(first.live.every((line) => line.id === "D2")).toBe(true)
      const sentValues = first.live.map((line) =>
        line.id === "D2" ? line.sent : -1
      )
      expect(sentValues[0]).toBe(0)
      expect(sentValues.at(-1)).toBe(total)
      expect(
        sentValues.every(
          (value, at) => at === 0 || value >= sentValues[at - 1]!
        )
      ).toBe(true)
      expect(
        first.live.every((line) => line.id === "D2" && line.total === total)
      ).toBe(true)
      // The share of a line written shows between two answers: more values than pieces.
      expect(new Set(sentValues).size).toBeGreaterThan(pieces.length + 1)

      // Nothing changed: no `pack_missing`, no `pack`, no build; the stage row says Reused, and D6 names deploy 1.
      const before = stand.asked.length
      const second = await deployFrom(m, { app: "shop" }, { live: () => {} })
      expect(second.result).toMatchObject({ outcome: "started", sequence: 2 })
      expect(stand.commands().slice(before)).toEqual([
        ...["version", "status", "builder", "builds", "records", "deploy"],
      ])
      expect(second.live).toEqual([])
      expect(second.stages).toContain("reused")
      expect(second.stages).not.toContain("building")
      expect(second.lines).toContainEqual({
        id: "D6",
        service: "web",
        deploy: 1,
      })
      expect(buildsRun(m)).toBe(1)
    },
    TEST_MS
  )

  test(
    "`zekno secret set` of a secret the build does not read, then a deploy: no `pack_missing`, no `pack`, no build, Reused, and the app sees the new value (US5)",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, {
        web: built({}, { variables: { secrets: ["GREETING"] } }),
      })
      m.typing("hello-first")
      expect(await m.zekno("secret", "set", "GREETING", ...WHERE)).toBe(0)
      const stand = relay(m.deps)
      expect(await m.zekno("deploy", ...WHERE)).toBe(0)
      expect(stand.commands()).toContain("pack")
      expect(lastUp(m)!.env.GREETING).toBe("hello-first")
      expect(buildsRun(m)).toBe(1)

      m.typing("hello-second")
      expect(await m.zekno("secret", "set", "GREETING", ...WHERE)).toBe(0)
      const before = stand.asked.length
      const again = await deployFrom(m, { app: "shop" })
      expect(again.result).toMatchObject({ outcome: "started" })
      const asked = stand.commands().slice(before)
      expect(asked.filter((command) => command === "deploy")).toHaveLength(1)
      expect(asked).not.toContain("pack")
      expect(again.stages).toContain("reused")
      expect(buildsRun(m)).toBe(1)
      expect(lastUp(m)!.env.GREETING).toBe("hello-second")
    },
    TEST_MS
  )

  test(
    "`zekno deploy --fresh`, then a deploy with only such a secret changed: the fresh image's key is signed and that image runs (US5 sc4, SC-019)",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, {
        web: built({}, { variables: { secrets: ["GREETING"] } }),
      })
      m.typing("one")
      expect(await m.zekno("secret", "set", "GREETING", ...WHERE)).toBe(0)
      const stand = relay(m.deps)
      expect(await m.zekno("deploy", ...WHERE)).toBe(0)
      expect(await m.zekno("deploy", ...WHERE, "--fresh")).toBe(0)
      expect(buildsRun(m)).toBe(2)
      const keyOf = (input: unknown) =>
        payloadOf((input as { envelope: Envelope }).envelope).builds[0]!
      const [plain, fresh] = [
        stand.inputs("deploy")[0],
        stand.inputs("deploy").at(-1),
      ].map(keyOf)
      expect(fresh!.fresh).toBe(2)
      expect(fresh!.key).not.toBe(plain!.key)

      m.typing("two")
      expect(await m.zekno("secret", "set", "GREETING", ...WHERE)).toBe(0)
      expect(await m.zekno("deploy", ...WHERE)).toBe(0)
      const signed = keyOf(stand.inputs("deploy").at(-1))
      expect(signed).toMatchObject({ key: fresh!.key, fresh: 2 })
      expect(buildsRun(m)).toBe(2)
      const running = readFileSync(
        join(m.runnerHome, "apps/shop/compose.yaml"),
        "utf8"
      )
      expect(running).toContain(builtImageName("shop", fresh!.key))
      expect(running).not.toContain(builtImageName("shop", plain!.key))
      expect(lastUp(m)!.env.GREETING).toBe("two")
    },
    TEST_MS
  )
})

describe("what stops the upload", () => {
  test(
    "a runner that keeps answering `pack_missing`: three rounds, then D20, exit status 1, no number used",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      const stand = relay(m.deps, {
        answer: (asked) =>
          asked.command === "deploy" ? lacking(asked.input) : undefined,
      })
      m.err.length = 0
      expect(await m.zekno("deploy", ...WHERE)).toBe(1)
      expect(m.lastErr()).toBe(lineText({ id: "D20", server: "dev" }))
      const asked = stand.commands()
      expect(asked.filter((command) => command === "deploy")).toHaveLength(4)
      expect(asked.filter((command) => command === "pack")).toHaveLength(3)
      expect(historyOf(m)).toEqual([])
      expect(stateOf(m).lastSequence.shop).toBeUndefined()
      expect(buildsRun(m)).toBe(0)
    },
    TEST_MS
  )

  test(
    "the same through the operations: the stop holds D20, and D3 names the later rounds",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      relay(m.deps, {
        answer: (asked) =>
          asked.command === "deploy" ? lacking(asked.input) : undefined,
      })
      const done = await deployFrom(m, { app: "shop" }, { live: () => {} })
      expect(done.result).toBeInstanceOf(BuildStop)
      expect((done.result as BuildStop).line).toEqual({
        id: "D20",
        server: "dev",
      })
      const ids = [...new Set(done.live.map((line) => line.id))]
      expect(ids).toEqual(["D2", "D3"])
      expect(done.live.filter((line) => line.id === "D3")[0]).toMatchObject({
        server: "dev",
        sent: 0,
      })
    },
    TEST_MS
  )

  test(
    "`low_disk` to a `pack` is R14, with the free disk and the floor; nothing more is sent",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      const disk = { free: 1_400_000_000, floor: 3_221_225_472 }
      const stand = relay(m.deps, {
        answer: (asked) =>
          asked.command === "pack"
            ? [{ result: { outcome: "refused", reason: "low_disk", disk } }]
            : undefined,
      })
      m.err.length = 0
      expect(await m.zekno("deploy", ...WHERE)).toBe(1)
      expect(m.lastErr()).toBe(lineText({ id: "R14", server: "dev", ...disk }))
      expect(stand.commands().slice(-2)).toEqual(["deploy", "pack"])
      expect(historyOf(m)).toEqual([])
    },
    TEST_MS
  )

  test(
    "`too_large` to a `pack` is said as today",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      relay(m.deps, {
        answer: (asked) =>
          asked.command === "pack"
            ? [{ result: { outcome: "refused", reason: "too_large" } }]
            : undefined,
      })
      m.err.length = 0
      expect(await m.zekno("deploy", ...WHERE)).toBe(1)
      expect(m.lastErr()).toBe(explain("too_large"))
      expect(historyOf(m)).toEqual([])
    },
    TEST_MS
  )
})

/** A `pack_missing` to the rollback's `deploy`, naming the images `images` gives from the builds it signed. */
const missingTo =
  (images: (keys: string[]) => { key: string; state: string }[]) =>
  (asked: { command: string; input?: unknown }) => {
    if (asked.command !== "deploy") return undefined
    const { envelope } = asked.input as { envelope: Envelope }
    const keys = payloadOf(envelope).builds.map((build) => build.key)
    const missing = { pieces: [], images: images(keys) }
    return [{ result: { outcome: "refused", reason: "pack_missing", missing } }]
  }

describe("a rollback sends no piece", () => {
  test.each([
    ["gone", "G43"],
    ["changed", "G44"],
  ] as const)(
    "`pack_missing` naming a build of the rollback %s is %s, found by the runner; no `pack`, no number used",
    async (state, id) => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      expect(await m.zekno("deploy", ...WHERE)).toBe(0)
      expect(await m.zekno("deploy", ...WHERE)).toBe(0)
      const stand = relay(m.deps, {
        answer: missingTo((keys) => [{ key: keys[0]!, state }]),
      })
      m.err.length = 0
      expect(await m.zekno("rollback", ...WHERE)).toBe(1)
      expect(m.lastErr()).toBe(
        lineText({ id, server: "dev", deploy: 1, found: "runner" })
      )
      expect(stand.commands()).not.toContain("pack")
      expect(historyOf(m).map((entry) => entry.outcome)).toEqual([
        "started",
        "started",
      ])
    },
    TEST_MS
  )

  test.each([
    ["a rollback to a deploy that built", { web: built() }, undefined],
    [
      "a rollback that signs no build",
      { web: { source: { image: "nginx:1" } } },
      {},
    ],
  ] as const)(
    "%s: `pack_missing` naming only a build it did not sign is G47's rollback form, never G43 or G44",
    async (_what, services, files) => {
      const m = await buildingMachine()
      writeFolder(m.project, services, files)
      expect(await m.zekno("deploy", ...WHERE)).toBe(0)
      expect(await m.zekno("deploy", ...WHERE)).toBe(0)
      const other = "a".repeat(64)
      relay(m.deps, {
        answer: missingTo(() => [{ key: other, state: "changed" }]),
      })
      m.err.length = 0
      expect(await m.zekno("rollback", ...WHERE)).toBe(1)
      expect(m.lastErr()).toBe(
        lineText({ id: "G47", server: "dev", to: "rollback" })
      )
      expect(historyOf(m).map((entry) => entry.outcome)).toEqual([
        "started",
        "started",
      ])
    },
    TEST_MS
  )
})
