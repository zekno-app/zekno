/**
 * What a session gives a deploy that builds (specs/016-build-from-source,
 * contracts/cli.md CL7 step 12; contracts/core.md CO10, CO12): a request
 * line sent in 64 KiB pieces, each once the one before has left, with the
 * bytes written told after each (server/line-pieces.ts), as `pack` sends a
 * piece of up to 8 MiB; and a refusal that keeps `missing` and `building`
 * (server/refused.ts). The runner here is a stand-in in this process, which
 * answers each line once all of it came.
 */
import { describe, expect, test } from "bun:test"
import {
  RUNNER_PROTOCOL,
  RunnerPackSchema,
  RunnerReportSchema,
} from "@workspace/core"

import { RunnerRefused } from "../../src/cli/errors"
import { LINE_PIECE_BYTES } from "../../src/server/line-pieces"
import { Refused } from "../../src/server/refused"
import { ENDED, openSession } from "../../src/server/session"
import type { RunnerProcess, Transport } from "../../src/server/transport"

const VERSION = { version: "0.1.0", protocol: RUNNER_PROTOCOL }
const STAGED = { staged: "c".repeat(64) }

/**
 * A runner in this process: `answer` gives the result of each request but
 * `version`, or undefined for none, which ends its output, as a dropped
 * connection does. Each `send` takes a turn before its bytes arrive, and
 * the stand-in notes its size and whether another was still in flight.
 */
function standIn(answer: (request: { command: string }) => unknown) {
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
  const writer = writable.getWriter()
  const encoder = new TextEncoder()
  const sends: number[] = []
  const written: string[] = []
  let overlapped = false
  let inFlight = 0
  let pending = ""
  let ended = false
  const { promise: exited, resolve: exit } = Promise.withResolvers<number>()
  const finish = () => {
    if (ended) return
    ended = true
    void writer.close().catch(() => {})
    exit(0)
  }
  const take = (text: string) => {
    if (ended) return
    pending += text
    for (
      let end = pending.indexOf("\n");
      end !== -1;
      end = pending.indexOf("\n")
    ) {
      const request = JSON.parse(pending.slice(0, end)) as { command: string }
      pending = pending.slice(end + 1)
      const result = request.command === "version" ? VERSION : answer(request)
      if (result === undefined) return finish()
      void writer.write(encoder.encode(`${JSON.stringify({ result })}\n`))
    }
  }
  const child: RunnerProcess = {
    output: readable,
    write: (text) => {
      written.push(text)
      take(text)
    },
    async send(bytes) {
      inFlight++
      if (inFlight > 1) overlapped = true
      sends.push(bytes.length)
      await Bun.sleep(0)
      inFlight--
      take(new TextDecoder().decode(bytes))
    },
    end: finish,
    kill: finish,
    exited,
    errorsRead: Promise.resolve(),
  }
  const transport = {
    run: async () => ({ exitCode: 0, stdout: "" }),
    open: () => child,
  } as unknown as Transport
  return { transport, sends, written, overlapped: () => overlapped, finish }
}

/** A `pack` input whose line is a little over `bytes` long. */
const packOf = (bytes: number) => ({
  envelope: { payload: "e30" },
  piece: "A".repeat(bytes),
})

describe("a line sent in pieces (`written`)", () => {
  test("in pieces of 64 KiB, each once the one before has left, the bytes written told after each", async () => {
    const runner = standIn(() => STAGED)
    const session = await openSession(runner.transport)
    const told: [number, number][] = []
    const answer = await session.request("pack", RunnerPackSchema, {
      input: packOf(300_000),
      written: (bytes, total) => told.push([bytes, total]),
    })
    expect(answer).toEqual(STAGED)
    const total = told[0]![1]
    expect(total).toBeGreaterThan(300_000)
    expect(
      runner.sends.slice(0, -1).every((size) => size === LINE_PIECE_BYTES)
    ).toBe(true)
    expect(runner.sends.reduce((sum, size) => sum + size, 0)).toBe(total)
    expect(runner.sends).toHaveLength(Math.ceil(total / LINE_PIECE_BYTES))
    expect(runner.overlapped()).toBe(false)
    expect(told.map(([bytes]) => bytes)).toEqual(
      runner.sends.map((_, at) => Math.min((at + 1) * LINE_PIECE_BYTES, total))
    )
    expect(told.every(([, of]) => of === total)).toBe(true)
    // Only `version` was written whole.
    expect(runner.written).toHaveLength(1)
    await session.close()
  })

  test("without it, a line is written whole, as before", async () => {
    const runner = standIn(() => STAGED)
    const session = await openSession(runner.transport)
    expect(
      await session.request("pack", RunnerPackSchema, { input: packOf(1000) })
    ).toEqual(STAGED)
    expect(runner.sends).toEqual([])
    expect(runner.written).toHaveLength(2)
    await session.close()
  })

  test("a session that ended sends no more pieces", async () => {
    // A line ten pieces long whose runner goes away once two have come: the rest is not sent.
    const runner = standIn(() => STAGED)
    const session = await openSession(runner.transport)
    const sending = session.request("pack", RunnerPackSchema, {
      input: packOf(10 * LINE_PIECE_BYTES),
      written: (bytes) => {
        if (bytes >= 2 * LINE_PIECE_BYTES) runner.finish()
      },
    })
    await expect(sending).rejects.toThrow(ENDED)
    expect(runner.sends.length).toBeLessThan(10)
    await session.close()
  })
})

describe("a refusal keeps what its report carried", () => {
  test("`pack_missing` with `missing`, `busy` with `building`, `low_disk` with `disk`: each a RunnerRefused", async () => {
    const missing = {
      pieces: ["a".repeat(64)],
      images: [{ key: "b".repeat(64), state: "gone" as const }],
    }
    const building = {
      app: "blog",
      seconds: 240,
      limit: 1800,
      phase: "building" as const,
    }
    const disk = { free: 1, floor: 2 }
    const answers = [
      { outcome: "refused", reason: "pack_missing", missing },
      { outcome: "refused", reason: "busy", building },
      { outcome: "refused", reason: "low_disk", disk },
      { outcome: "refused", reason: "busy" },
    ]
    const runner = standIn(() => answers.shift())
    const session = await openSession(runner.transport)
    const refusals: Refused[] = []
    for (let count = 0; count < 4; count++)
      refusals.push(
        await session
          .request("deploy", RunnerReportSchema)
          .then(() => {
            throw new Error("answered")
          })
          .catch((error: Refused) => error)
      )
    for (const refusal of refusals) {
      expect(refusal).toBeInstanceOf(Refused)
      expect(refusal).toBeInstanceOf(RunnerRefused)
    }
    expect(refusals.map((each) => each.reason)).toEqual([
      "pack_missing",
      "busy",
      "low_disk",
      "busy",
    ])
    expect(refusals[0]!.missing).toEqual(missing)
    expect(refusals[1]!.building).toEqual(building)
    expect(refusals[2]!.disk).toEqual(disk)
    expect(refusals[3]!.building).toBeUndefined()
    expect(refusals[3]!.missing).toBeUndefined()
    await session.close()
  })
})
