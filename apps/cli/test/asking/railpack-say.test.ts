/**
 * How a single command says Railpack's steps on this machine
 * (specs/016-build-from-source, design/lines.md I5 to I7, I17, I19 and I34,
 * and their forms of 2026-12-01; board `BuildRailpack`; tasks T243): at a
 * stand-in terminal 100 columns wide, I34 as the live line under I7's
 * spinner, dim and set in by two, and I7 after its `✔` with its detail; with
 * no terminal, I6, I7 and I34 on standard error, their words and detail two
 * spaces apart, and nothing on standard output.
 */
import { describe, expect, test } from "bun:test"

import { railpackSay } from "../../src/asking/railpack-say"
import { plainUi } from "../../src/ui/plain/plain"
import { shows, showsStart, terminal } from "../support/terminal"

const NODE = { language: "node", version: "22.23.5", tool: "npm" } as const

describe("railpackSay (T243)", () => {
  test("at a terminal: I34 under I7's spinner while it waits, gone with it; then I7", async () => {
    const t = terminal(100, 20)
    const say = railpackSay(t.ui)
    let release = () => {}
    const run = say.running!(async () => {
      say.waiting!()
      await new Promise<void>((resolve) => {
        release = resolve
      })
    })
    await shows(
      t,
      "  waiting for another zekno on this machine to finish running Railpack"
    )
    expect(t.lines().some((line) => line.endsWith(" Running Railpack…"))).toBe(
      true
    )
    release()
    await run
    say.found!(NODE)
    await showsStart(t, "✔ Railpack found a Node app  Node 22.23.5, npm")
    await t.ui.close()
    expect(
      t.lines().some((line) => line.includes("waiting for another zekno"))
    ).toBe(false)
  })

  test("with no terminal: I6, I34 and I7 on standard error, nothing on standard output", async () => {
    const out: string[] = []
    const err: string[] = []
    const say = railpackSay(
      plainUi(
        (line) => out.push(line),
        (line) => err.push(line)
      )
    )
    say.line!({
      id: "I6",
      program: "mise",
      version: "2026.11.12",
      bytes: 38_000_000,
    })
    await say.running!(async () => say.waiting!())
    say.found!(NODE)
    say.found!({ language: null })
    expect(out).toEqual([])
    expect(err).toEqual([
      "mise 2026.11.12 fetched  38 MB from mise's release on GitHub, checksum verified",
      "Another zekno on this machine is running Railpack. zekno waits for it to end.",
      "Railpack found a Node app  Node 22.23.5, npm",
      "Railpack found how to build this folder",
    ])
  })
})
