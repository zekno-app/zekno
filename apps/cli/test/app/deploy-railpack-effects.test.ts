/**
 * The full-screen app's part of a deploy built with Railpack
 * (specs/016-build-from-source, step 2; design/lines.md, "Where a line
 * shows", and part I with its rows of 2026-12-01; tasks T243, T245):
 * Railpack's steps on this machine as notices, each line as plain output
 * words it, I17 a warning and the rest information; and a stop of Railpack's
 * fetch, run or plan drawn in the deploy panel with `✖ Checked`, as part C's
 * stops are.
 */
import { describe, expect, test } from "bun:test"

import {
  railpackNotices,
  stoppedBeforeSigning,
} from "../../src/app/effects/deploy-build"
import { RailpackStop } from "../../src/railpack/lines"
import { I40 } from "../../src/railpack/words"

describe("Railpack's steps in the app (T243)", () => {
  test("each step a notice, in the order a deploy says them; I17 a warning", async () => {
    const said: [string, string][] = []
    const say = railpackNotices((tone, text) => said.push([tone, text]))
    const railpack = { program: "railpack", version: "0.43.1" } as const
    await say.step!({ id: "I5", ...railpack }, async () => {})
    say.line!({ id: "I6", ...railpack, bytes: 24_000_000 })
    say.line!({ id: "I17", program: "mise" })
    await say.running!(async () => {})
    say.waiting!()
    say.found!({ language: "node", version: "22.23.5", tool: "npm" })
    expect(said).toEqual([
      ["info", "Fetching Railpack 0.43.1"],
      [
        "info",
        "Railpack 0.43.1 fetched  24 MB from Railpack's release on GitHub, checksum verified",
      ],
      [
        "warning",
        "The copy of mise on this machine changed since zekno checked it, so zekno fetches it again.",
      ],
      ["info", "Running Railpack"],
      [
        "info",
        "Another zekno on this machine is running Railpack. zekno waits for it to end.",
      ],
      ["info", "Railpack found a Node app  Node 22.23.5, npm"],
    ])
  })

  test("a stop of Railpack's is drawn in the panel with its sentence, as part C's stops are (T245)", () => {
    const where = { server: "dev", app: "shop", from: "~/code/shop" }
    expect(
      stoppedBeforeSigning(where, new RailpackStop({ id: "I40" }), 1)
    ).toEqual([
      { type: "deploy-started", ...where, at: 1 },
      {
        type: "deploy-ended",
        outcome: "error",
        notice: { tone: "error", text: I40 },
        at: 1,
      },
    ])
  })
})
