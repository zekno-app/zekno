/**
 * Ctrl-C and dropped connections during a deploy that builds
 * (specs/016-build-from-source, contracts/cli.md CL7 step 12, "The answer"
 * and CL11; FR-045; the edge case "Ctrl-C or a dropped connection during
 * the upload" as changed on 2026-11-27; tasks T133), against this
 * repository's runner, whose stand-in for Docker builds
 * (test/support/upload-runner.ts). A connection cut during the upload is
 * opened again, at most twice, and only what the runner lacks is sent;
 * cut three times, D14. Ctrl-C at a terminal is a stand-in here (`taken`, as
 * ops/deploy-drops.ts hands it to the caller): during the upload or the
 * wait, D14; during the build, D15, and the build ends on the runner. A drop
 * during the build is D16. Lines are checked by id and values (FR-092).
 */
import { describe, expect, test } from "bun:test"
import { randomBytes } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { CliError } from "../../src/cli/errors"
import type { Interrupted, Interrupts } from "../../src/ops/deploy-drops"
import { ENDED } from "../../src/server/session"
import { BuildStop, lineText, type LineOf } from "../../src/shared/build-lines"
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
const TEST_MS = 120_000

/** This machine's history of shop on dev. */
function historyOf(m: Machine) {
  const profile = JSON.parse(
    readFileSync(join(m.home, "profile.json"), "utf8")
  ) as { servers: { serverId: string }[] }
  try {
    return JSON.parse(
      readFileSync(
        join(m.home, "history", profile.servers[0]!.serverId, "shop.json"),
        "utf8"
      )
    ) as { outcome: string }[]
  } catch {
    return []
  }
}

/** A Ctrl-C a test presses: `press` calls what the deploy listens with, and gives back what it became. */
function ctrlC() {
  let taken: (() => Interrupted) | undefined
  const listening: boolean[] = []
  const interrupts: Interrupts = {
    listen(listener) {
      taken = listener
      listening.push(true)
      return () => {
        taken = undefined
        listening.push(false)
      }
    },
  }
  return {
    interrupts,
    listening,
    press: (): Interrupted | undefined => taken?.(),
  }
}

describe("a connection that drops during the upload", () => {
  test(
    "cut after half the pieces: the session is opened again, only what the runner lacks is sent (D3), and the deploy goes on",
    async () => {
      const m = await buildingMachine()
      // Four pieces: three of 8 MiB, and the rest.
      writeFolder(
        m.project,
        { web: built() },
        {
          Dockerfile: DOCKERFILE,
          "data.bin": randomBytes(25 * MiB),
        }
      )
      // The third `pack` of the first connection is cut as its line starts to come in.
      const stand = relay(m.deps, {
        cutAt: ({ command, connection }, count) =>
          command === "pack" && connection === 1 && count === 2,
      })
      const done = await deployFrom(m, { app: "shop" }, { live: () => {} })
      expect(done.result).toMatchObject({ outcome: "started", sequence: 1 })
      const pieces = done.plan.build!.builds[0]!.pack.pieces.map(
        (piece) => piece.fingerprint
      )
      expect(pieces).toHaveLength(4)
      expect(stand.connections()).toBe(2)
      expect(stand.on(1)).toEqual([
        ...["version", "status", "builder", "builds", "records", "deploy"],
        ...["pack", "pack"],
      ])
      // The version and the server's identity first, then the same envelope, then what it lacks.
      expect(stand.on(2)).toEqual([
        "version",
        "status",
        "deploy",
        "pack",
        "pack",
        "deploy",
      ])
      // Each piece once, in the order `pack_missing` names them.
      const sent = stand.asked.filter((each) => each.command === "pack")
      expect(sent.map((each) => each.piece).sort()).toEqual([...pieces].sort())
      const [first, again] = stand.inputs("deploy") as { envelope: unknown }[]
      expect(again!.envelope).toEqual(first!.envelope)
      const rest = sent.filter((each) => each.connection === 2)
      const restBytes = rest.reduce((sum, each) => sum + each.bytes!, 0)
      const later = done.live.filter((line) => line.id === "D3")
      expect(later[0]).toEqual({
        id: "D3",
        server: "dev",
        sent: 0,
        total: restBytes,
      })
      expect(later.at(-1)).toEqual({
        id: "D3",
        server: "dev",
        sent: restBytes,
        total: restBytes,
      })
      expect(historyOf(m).map((entry) => entry.outcome)).toEqual(["started"])
      expect(m.docker.model().builds).toHaveLength(1)
    },
    TEST_MS
  )

  test(
    "cut three times: D14, exit status 1, no number used",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      const stand = relay(m.deps, {
        cutAt: ({ command }) => command === "pack",
      })
      m.err.length = 0
      expect(await m.zekno("deploy", "--app", "shop", "--server", "dev")).toBe(
        1
      )
      expect(m.lastErr()).toBe(lineText({ id: "D14" }))
      expect(stand.connections()).toBe(3)
      expect(stand.on(2)).toEqual(["version", "status", "deploy"])
      expect(stand.on(3)).toEqual(["version", "status", "deploy"])
      expect(historyOf(m)).toEqual([])
      expect(stateOf(m).lastSequence.shop).toBeUndefined()
      expect(m.docker.model().builds).toHaveLength(0)
    },
    TEST_MS
  )
})

describe("Ctrl-C at a terminal", () => {
  test(
    "during the upload: D14 at once, no number used, nothing more sent",
    async () => {
      const m = await buildingMachine()
      writeFolder(
        m.project,
        { web: built() },
        {
          Dockerfile: DOCKERFILE,
          "data.bin": randomBytes(9 * MiB),
        }
      )
      const stand = relay(m.deps)
      const key = ctrlC()
      const became: (Interrupted | undefined)[] = []
      const done = await deployFrom(
        m,
        { app: "shop" },
        {
          interrupts: key.interrupts,
          // Pressed as the first piece is being sent.
          live: (line) => {
            if (line.id === "D2" && line.sent > 0 && became.length === 0)
              became.push(key.press())
          },
        }
      )
      expect(became).toEqual([{ kind: "stopped" }])
      expect(done.result).toBeInstanceOf(BuildStop)
      expect((done.result as BuildStop).line).toEqual({ id: "D14" })
      expect(stand.commands().filter((each) => each === "deploy")).toHaveLength(
        1
      )
      expect(stand.pieces().length).toBeLessThanOrEqual(1)
      expect(historyOf(m)).toEqual([])
      expect(stateOf(m).lastSequence.shop).toBeUndefined()
      expect(key.listening).toEqual([true, false])
    },
    TEST_MS
  )

  test(
    "while the session is opened again after a drop: D14 at once, the opening stopped",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      const key = ctrlC()
      const became: (Interrupted | undefined)[] = []
      // The first `pack` is cut; on the connection opened again the runner never answers `status`, and Ctrl-C comes then.
      const stand = relay(m.deps, {
        cutAt: ({ command, connection }) =>
          command === "pack" && connection === 1,
        answer: (asked) => {
          if (asked.command !== "status" || asked.connection !== 2)
            return undefined
          setTimeout(() => became.push(key.press()), 50)
          return []
        },
      })
      const done = await Promise.race([
        deployFrom(m, { app: "shop" }, { interrupts: key.interrupts }),
        Bun.sleep(20_000).then(() => "still waiting after 20 s"),
      ])
      expect(typeof done).not.toBe("string")
      const { result } = done as Awaited<ReturnType<typeof deployFrom>>
      expect(became).toEqual([{ kind: "stopped" }])
      expect((result as BuildStop).line).toEqual({ id: "D14" })
      expect(stand.on(2)).toEqual(["version", "status"])
      expect(historyOf(m)).toEqual([])
      expect(stateOf(m).lastSequence.shop).toBeUndefined()
      expect(key.listening).toEqual([true, false])
    },
    TEST_MS
  )

  test(
    "once the build ended and the app starts: as today, not D15",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      relay(m.deps)
      const key = ctrlC()
      const became: (Interrupted | undefined)[] = []
      const done = await deployFrom(
        m,
        { app: "shop" },
        {
          interrupts: key.interrupts,
          onStage: (stage) => {
            if (stage === "built") became.push(key.press())
          },
        }
      )
      expect(became).toEqual([{ kind: "as_today" }])
      expect(done.result).toMatchObject({ outcome: "started", sequence: 1 })
    },
    TEST_MS
  )

  test(
    "during the wait for another app's build: D14 at once, the pause ended",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      relay(m.deps, {
        answer: (asked) =>
          asked.command === "deploy"
            ? [
                {
                  result: {
                    outcome: "refused",
                    reason: "busy",
                    building: {
                      app: "blog",
                      seconds: 60,
                      limit: 1800,
                      phase: "building",
                    },
                  },
                },
              ]
            : undefined,
      })
      const key = ctrlC()
      const became: (Interrupted | undefined)[] = []
      const done = await deployFrom(
        m,
        { app: "shop" },
        {
          interrupts: key.interrupts,
          // A pause that never ends by itself: only Ctrl-C ends it.
          clock: { now: () => Date.now(), sleep: () => new Promise(() => {}) },
          onStage: (stage) => {
            if (stage === "building")
              setTimeout(() => became.push(key.press()), 50)
          },
        }
      )
      expect(became).toEqual([{ kind: "stopped" }])
      expect((done.result as BuildStop).line).toEqual({ id: "D14" })
      expect(done.lines.filter((line) => line.id === "D19")).toHaveLength(1)
      expect(historyOf(m)).toEqual([])
    },
    TEST_MS
  )

  test(
    "during the build: D15, and the build goes on to its end on the runner; before it, as today",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      m.docker.script({ build: { pauseMs: 300 } })
      relay(m.deps)
      const key = ctrlC()
      const became: (Interrupted | undefined)[] = []
      const done = await deployFrom(
        m,
        { app: "shop" },
        {
          interrupts: key.interrupts,
          onStage: (stage) => {
            // The first deploy is in flight: nothing of it takes Ctrl-C. Once the build began: D15.
            if (stage === "sent") became.push(key.press())
            if (stage === "building") became.push(key.press())
          },
        }
      )
      const d15: LineOf<"D15"> = {
        id: "D15",
        server: "dev",
        service: "web",
        deploy: 1,
      }
      expect(became).toEqual([
        { kind: "as_today" },
        { kind: "going_on", line: d15 },
      ])
      // The caller ends the run (exit status 130); here the deploy is followed to its end, which the build reached.
      expect(done.result).toMatchObject({ outcome: "started", sequence: 1 })
      expect(m.docker.model().builds[0]!.ended).toBe("built")
      expect(stateOf(m).lastSequence.shop).toBe(1)
    },
    TEST_MS
  )
})

describe("a connection that drops during the build", () => {
  test(
    "D16, exit status 1; the runner goes on with the deploy and starts it",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      m.docker.script({ build: { pauseMs: 300 } })
      const stand = relay(m.deps, {
        cutAfter: (frame) =>
          frame.event === "build" && frame.state === "building",
      })
      const done = await deployFrom(m, { app: "shop" })
      expect(done.result).toBeInstanceOf(BuildStop)
      expect((done.result as BuildStop).line).toEqual({
        id: "D16",
        server: "dev",
        service: "web",
        deploy: 1,
      })
      // The number may be in use: the entry stays `sent`, as a dropped deploy's does today.
      expect(historyOf(m).map((entry) => entry.outcome)).toEqual(["sent"])
      await stand.exited()
      expect(m.docker.model().builds[0]!.ended).toBe("built")
      expect(stateOf(m).lastSequence.shop).toBe(1)
      expect(
        m.docker
          .calls()
          .some(
            (call) =>
              call.args.startsWith("compose ") && call.args.includes(" up ")
          )
      ).toBe(true)
    },
    TEST_MS
  )

  test(
    "once the build ended and the app starts: as today, not D16; the entry stays `sent`",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      const stand = relay(m.deps, {
        cutAfter: (frame) => frame.event === "build" && frame.state === "built",
      })
      const done = await deployFrom(m, { app: "shop" })
      expect(done.result).not.toBeInstanceOf(BuildStop)
      expect(done.result).toBeInstanceOf(CliError)
      expect((done.result as CliError).message).toBe(ENDED)
      expect(historyOf(m).map((entry) => entry.outcome)).toEqual(["sent"])
      await stand.exited()
    },
    TEST_MS
  )
})
