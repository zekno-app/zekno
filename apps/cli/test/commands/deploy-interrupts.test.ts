/**
 * `zekno deploy` at a terminal, for a deploy that builds
 * (specs/016-build-from-source, contracts/cli.md CL7, "The answer", and
 * CL11; FR-002c, FR-045; tasks T133): Ctrl-C heard through stand-in signals
 * (`interruptsOf`): D14 stops the deploy by itself, D15 is said and the run
 * then ends by the signal (exit status 130), any other press ends it as
 * today; and D9 after the deploy whose first question wrote the settings
 * file, for each built service with a port and no domain. Against this
 * repository's runner, whose stand-in for Docker builds
 * (test/support/upload-runner.ts). Lines by id (FR-092): D9 and D15's words
 * are T144's.
 */
import { describe, expect, test } from "bun:test"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  interruptsOf,
  portsUnreached,
  send,
  type Signals,
} from "../../src/commands/deploy"
import type { Interrupted } from "../../src/ops/deploy-drops"
import { prepareDeploy } from "../../src/ops/deploy"
import { A8 } from "../../src/settings/build-words"
import type { Settings } from "../../src/settings/types"
import { lineText, type LineOf } from "../../src/shared/build-lines"
import { answering } from "../support/helpers"
import {
  buildingMachine,
  built,
  DOCKERFILE,
  relay,
  writeFolder,
} from "../support/upload-runner"

const TEST_MS = 120_000

/** Signals a test sends: `press` calls the listener there is, `ends` counts the runs ended by the signal. */
function signals() {
  let listener: (() => void) | undefined
  const said: string[] = []
  let ends = 0
  const stand: Signals = {
    onInterrupt(heard) {
      listener = heard
      said.push("listening")
      return () => {
        listener = undefined
        said.push("quiet")
      }
    },
    end: () => void ends++,
  }
  return {
    stand,
    said,
    press: () => listener?.(),
    ends: () => ends,
    listening: () => listener !== undefined,
  }
}

/** The panel of a deploy of shop on dev, as `zekno deploy` starts it. */
const START = { app: "shop", server: "dev", flags: "" }

const D15: LineOf<"D15"> = {
  id: "D15",
  server: "dev",
  service: "web",
  deploy: 7,
}

describe("interruptsOf: what each Ctrl-C becomes", () => {
  test.each([
    [{ kind: "stopped" }, [], 0, true],
    [{ kind: "going_on", line: D15 }, [D15], 1, false],
    [{ kind: "as_today" }, [], 1, false],
  ] as [Interrupted, LineOf<"D15">[], number, boolean][])(
    "%o: said %o, the run ended by the signal %i times, still listening %p",
    async (became, wanted, ended, still) => {
      const key = signals()
      const lines: LineOf<"D15">[] = []
      const interrupts = interruptsOf(key.stand, async (line) => {
        lines.push(line)
      })
      const quiet = interrupts.listen(() => became)
      expect(key.listening()).toBe(true)
      key.press()
      await Bun.sleep(10)
      expect(lines).toEqual(wanted)
      expect(key.ends()).toBe(ended)
      expect(key.listening()).toBe(still)
      quiet()
      expect(key.listening()).toBe(false)
    }
  )

  test("D15 is said before the run ends, never after", async () => {
    const key = signals()
    const order: string[] = []
    const interrupts = interruptsOf(
      { ...key.stand, end: () => void order.push("end") },
      async () => {
        await Bun.sleep(20)
        order.push("said")
      }
    )
    interrupts.listen(() => ({ kind: "going_on", line: D15 }))
    key.press()
    await Bun.sleep(60)
    expect(order).toEqual(["said", "end"])
  })
})

describe("portsUnreached: D9's services", () => {
  test("each built service with a port and no domain; not an image's, not one without a port, not one with a domain", () => {
    const settings: Settings = {
      version: 1,
      services: [
        ["web", { build: { builder: "dockerfile" }, port: 3000 }],
        [
          "api",
          {
            build: { builder: "dockerfile" },
            port: 8080,
            domains: ["api.example.com"],
          },
        ],
        ["worker", { build: { builder: "dockerfile" } }],
        ["cache", { image: "redis:7", port: 6379 }],
      ],
    }
    expect(portsUnreached({ build: { settings } as never }, "prod-1")).toEqual([
      { id: "D9", service: "web", port: 3000, server: "prod-1" },
    ])
    expect(portsUnreached({}, "prod-1")).toEqual([])
  })
})

describe("send at a terminal", () => {
  test(
    "Ctrl-C during the build: D15 is said, then the run ends by the signal; the listener is gone once the deploy answered",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      m.docker.script({ build: { pauseMs: 200 } })
      relay(m.deps)
      answering(m, [])
      const key = signals()
      // The view the plain interface gives, which presses Ctrl-C once the stage row reaches Building.
      const plainDeploy = m.deps.ui.deploy
      m.deps.ui.deploy = (start) => {
        const view = plainDeploy(start)
        return {
          ...view,
          stage(stage, info) {
            view.stage(stage, info)
            if (stage === "building") key.press()
          },
        }
      }
      const plan = await prepareDeploy(m.deps, { app: "shop", server: "dev" })
      m.err.length = 0
      // With stand-in signals the run is not ended here: the deploy is followed to its end, which the build reaches.
      expect(await send(m.deps, plan, {}, START, key.stand)).toBe(0)
      expect(m.err).toContain(lineText({ ...D15, deploy: 1 }))
      expect(key.ends()).toBe(1)
      expect(key.said).toEqual(["listening", "quiet"])
    },
    TEST_MS
  )

  test(
    "with no terminal, Ctrl-C is not the deploy's: nothing listens",
    async () => {
      const m = await buildingMachine()
      writeFolder(m.project, { web: built() })
      relay(m.deps)
      const key = signals()
      const plan = await prepareDeploy(m.deps, { app: "shop", server: "dev" })
      expect(await send(m.deps, plan, {}, START, key.stand)).toBe(0)
      expect(key.said).toEqual([])
    },
    TEST_MS
  )
})

describe("D9 after the deploy whose first question wrote the settings file", () => {
  test(
    "said once that deploy started, for web on port 3000; not after a later deploy",
    async () => {
      const m = await buildingMachine()
      // Only a Dockerfile: the first question writes the settings file.
      writeFileSync(join(m.project, "Dockerfile"), `${DOCKERFILE}EXPOSE 3000\n`)
      relay(m.deps)
      const d9 = lineText({
        id: "D9",
        service: "web",
        port: 3000,
        server: "dev",
      })
      answering(m, [
        { choose: A8(3000).port.label },
        { type: "shop" },
        { yes: false },
      ])
      m.err.length = 0
      expect(await m.zekno("deploy")).toBe(0)
      expect(m.err.filter((line) => line === d9)).toHaveLength(1)

      answering(m, [])
      m.err.length = 0
      expect(await m.zekno("deploy", "--app", "shop", "--server", "dev")).toBe(
        0
      )
      expect(m.err).not.toContain(d9)
    },
    TEST_MS
  )
})
