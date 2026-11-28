/**
 * Where a deploy that builds is, for Ctrl-C and a dropped connection
 * (specs/016-build-from-source, contracts/cli.md CL7, "The answer"; FR-045;
 * tasks T133): the build stage, from the `build` events of the builds this
 * deploy signed. It begins with the first that runs and ends once each ended
 * or one failed: Ctrl-C is D15 during it and as today after it, and a
 * dropped connection D16 during it and as today after it. A `build` event
 * for a key this deploy did not sign moves nothing. The session is a
 * stand-in that sends the events a test gives and then drops.
 */
import { describe, expect, test } from "bun:test"

import type { SessionEvent } from "@workspace/core"

import { CliError } from "../../src/cli/errors"
import type { Interrupted } from "../../src/ops/deploy-drops"
import type { Going } from "../../src/ops/deploy-send"
import { carryDeploy, type Carrying } from "../../src/ops/deploy-upload"
import { ENDED } from "../../src/server/session"
import { BuildStop } from "../../src/shared/build-lines"

const WEB = "a".repeat(64)
const WORKER = "b".repeat(64)
const OTHER = "c".repeat(64)

/** A step of the stand-in: an event sent, or a Ctrl-C pressed, its answer kept. */
type Step = SessionEvent | "press"

const build = (key: string, state: string) =>
  ({ event: "build", key, state }) as SessionEvent

/**
 * A deploy of shop to dev, number 7, signing the builds of web and worker,
 * whose `deploy` sends `steps` and then drops. Gives back what each Ctrl-C
 * became and how the deploy ended.
 */
async function carried(steps: readonly Step[]) {
  let taken: (() => Interrupted) | undefined
  const became: Interrupted[] = []
  const session = {
    mode: "session",
    runner: { version: "0.1.2", protocol: 6 },
    request(
      _command: string,
      _schema: unknown,
      options: { onEvent: (event: SessionEvent) => unknown }
    ) {
      for (const step of steps)
        if (step === "press") became.push(taken!())
        else options.onEvent(step)
      return Promise.reject(new CliError(ENDED))
    },
    close: async () => 0,
  }
  const going = {
    session,
    plan: {
      app: "shop",
      server: { name: "dev" },
      build: {
        builds: [
          { services: ["web"], pack: { pieces: [] } },
          { services: ["worker"], pack: { pieces: [] } },
        ],
      },
    },
    callbacks: {
      interrupts: {
        listen(listener: () => Interrupted) {
          taken = listener
          return () => (taken = undefined)
        },
      },
    },
  } as unknown as Going
  const carrying = {
    going,
    info: { app: "shop", server: "dev", sequence: 7 },
    envelope: {},
    input: {},
    signed: [WEB, WORKER].map((key) => ({ key, pack: { chunks: [] } })),
    onEvent: () => undefined,
  } as unknown as Carrying
  const ended = await carryDeploy(carrying).catch((error: unknown) => error)
  return { became, ended }
}

const goingOn = (service: string): Interrupted => ({
  kind: "going_on",
  line: { id: "D15", server: "dev", service, deploy: 7 },
})
const AS_TODAY: Interrupted = { kind: "as_today" }

/** A connection that dropped as today: the session's own sentence, no line of a build. */
const asToday = (ended: unknown) => {
  expect(ended).not.toBeInstanceOf(BuildStop)
  expect((ended as CliError).message).toBe(ENDED)
}

describe("the build stage of a deploy of two builds (CL7, The answer)", () => {
  test("Ctrl-C: as today before it; D15 while each builds and between them, naming the build that runs or comes next; as today once both were built", async () => {
    const { became } = await carried([
      "press",
      build(WEB, "building"),
      "press",
      build(WEB, "built"),
      "press",
      build(WORKER, "building"),
      "press",
      build(WORKER, "built"),
      "press",
    ])
    expect(became).toEqual([
      AS_TODAY,
      goingOn("web"),
      goingOn("worker"),
      goingOn("worker"),
      AS_TODAY,
    ])
  })

  test("a connection that drops once both builds ended is as today, not D16; while the second builds, D16 names it", async () => {
    asToday(
      (
        await carried([
          build(WEB, "building"),
          build(WEB, "built"),
          build(WORKER, "reused"),
        ])
      ).ended
    )
    const during = await carried([
      build(WEB, "building"),
      build(WEB, "built"),
      build(WORKER, "building"),
    ])
    expect((during.ended as BuildStop).line).toEqual({
      id: "D16",
      server: "dev",
      service: "worker",
      deploy: 7,
    })
  })

  test("a build that failed ends the stage: Ctrl-C and a dropped connection as today", async () => {
    const { became, ended } = await carried([
      build(WEB, "building"),
      build(WEB, "failed"),
      "press",
    ])
    expect(became).toEqual([AS_TODAY])
    asToday(ended)
  })

  test("a build this deploy did not sign moves nothing: Ctrl-C and a dropped connection as today", async () => {
    const { became, ended } = await carried([build(OTHER, "building"), "press"])
    expect(became).toEqual([AS_TODAY])
    asToday(ended)
  })

  test("every build reused: never the build stage", async () => {
    const { became, ended } = await carried([
      build(WEB, "reused"),
      "press",
      build(WORKER, "reused"),
      "press",
    ])
    expect(became).toEqual([AS_TODAY, AS_TODAY])
    asToday(ended)
  })
})
