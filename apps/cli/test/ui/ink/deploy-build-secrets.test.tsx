/**
 * A deploy whose build reads a named secret, at a stand-in terminal 100
 * columns wide (specs/016-build-from-source, step 1b; design/lines.md H2,
 * H3, H7, R12b; boards `BuildSecrets` and `BuildNewLinesLater`; tasks T203,
 * T204): the summary's `reads` row with the build secret under the plain
 * variable, H3 in B14's place with B14's dim line under it, H7 among the
 * notes; the same as sentences with no terminal (B29, which has no form
 * that names a build secret); and the runner's `docker_unchecked`, R12b,
 * under `✖ Building`. From lines.md's example (test/support/facts-example.ts).
 */
import { describe, expect, test } from "bun:test"

import { factsOf, type FactsInput } from "../../../src/pack/facts"
import { lineText } from "../../../src/shared/build-lines"
import { buildSummaryOf } from "../../../src/shared/build-summary"
import { R12b } from "../../../src/shared/build-words"
import type { HistoryBuild } from "../../../src/shared/history"
import type { DeployInfo } from "../../../src/shared/deploy"
import type { Build } from "@workspace/core"
import { example, shopBuild, shopFolder } from "../../support/facts-example"
import { shows, terminal } from "../../support/terminal"

/** lines.md's example, `web`'s build naming NPM_TOKEN, set again since the latest accepted deploy (H7). */
const INPUT: FactsInput = {
  ...example,
  folders: [
    {
      ...shopFolder,
      walk: {
        ...shopFolder.walk,
        leftOut: shopFolder.walk.leftOut.slice(0, 5),
      },
    },
  ],
  builds: [
    {
      ...shopBuild,
      secrets: ["NPM_TOKEN"],
      onlyApp: shopBuild.onlyApp.slice(0, 1),
    },
  ],
  history: [
    {
      build: {
        ...({} as Build),
        args: [...shopBuild.args],
        secrets: ["NPM_TOKEN"],
      },
      services: ["web", "worker"],
    } satisfies HistoryBuild,
  ],
  listed: [{ name: "NPM_TOKEN", hash: "1".repeat(64) }],
  hashes: new Map([["NPM_TOKEN", "2".repeat(64)]]),
}

/** The board's block from its `builds` row: the reads row with the build secret, then H3 with B14's dim line. */
const BOARD = [
  "  builds    web and worker, one build with Dockerfile",
  "  reads     API_URL (a plain variable)",
  "            NPM_TOKEN (a build secret)",
  "! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read",
  "  NPM_TOKEN during the build.",
  "  To pin it, write node:22-slim@sha256:<digest> in its FROM line.",
]
const H7_NOTE =
  "  NPM_TOKEN was set again, and the build of web reads it, so web is sent and built again."

describe("the summary of a build that reads a named secret (board `BuildSecrets`)", () => {
  test("at a terminal: H2's rows in the block, H3 with B14's dim line, H7 among the notes", async () => {
    const t = terminal(100, 60)
    t.ui.buildSummary(buildSummaryOf(factsOf(INPUT)))
    await shows(t, BOARD[0]!)
    await shows(t, H7_NOTE)
    const lines = t.lines()
    const at = lines.indexOf(BOARD[0]!)
    expect(lines.slice(at, at + BOARD.length)).toEqual(BOARD)
    expect(lines.indexOf(H7_NOTE)).toBeGreaterThan(at + BOARD.length - 1)
    expect(lines[0]).toBe(
      "Sends this folder to prod-1  sealed, so only prod-1 can open it"
    )
    await t.ui.close()
  })

  test("with no terminal: B10's sentence with the build secret after the plain variable (B29's form approved on 2026-11-30), H3 and its line, H7", () => {
    const plain = buildSummaryOf(factsOf(INPUT)).plain
    expect(plain).toContain(
      "The build of web reads API_URL and the build secret NPM_TOKEN."
    )
    expect(plain).not.toContain("The build of web reads API_URL.")
    const from = plain.indexOf(
      "The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN during the build."
    )
    expect(plain[from + 1]).toBe(
      "To pin it, write node:22-slim@sha256:<digest> in its FROM line."
    )
    expect(plain).toContain(H7_NOTE.trim())
    expect(plain.filter((line) => line.includes("(a build secret)"))).toEqual(
      []
    )
  })
})

describe("R12b: the runner's docker_unchecked (board `BuildNewLinesLater`)", () => {
  test("under the stage row at ✖ Building: its first sentence after ✖, the rest under it", async () => {
    const t = terminal(100, 60)
    const view = t.ui.deploy({
      app: "shop",
      server: "prod-1",
      flags: "",
      from: { file: "zekno.app.json", detail: "2 services: web, worker" },
      buildRows: [
        { label: "builds", value: "web and worker, one build with Dockerfile" },
        { label: "sends", value: "1,204 files, 18 MB" },
      ],
    })
    const info: DeployInfo = {
      app: "shop",
      server: "prod-1",
      sequence: 7,
      secrets: 3,
      secretNames: ["DATABASE_URL", "NPM_TOKEN", "SESSION_KEY"],
      format: 2,
      build: {
        builds: [
          { key: "3f9a1c2b7d4e".padEnd(64, "0"), services: ["web", "worker"] },
        ],
      },
    }
    for (const stage of ["checked", "signed", "sent"] as const)
      view.stage(stage, info)
    await view.end({ outcome: "error", line: { id: "R12b" } })
    await shows(t, "✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting")
    // The run then says the stop under the block, as `run` says every stop (cli/cli.ts).
    t.ui.error(lineText({ id: "R12b" }))
    await shows(t, "  newer one is out.")
    const lines = t.lines()
    const at = lines.indexOf(
      "✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting"
    )
    expect(at).toBeGreaterThan(-1)
    expect(lines.slice(at + 1)).toEqual([
      "✖ The server's Docker is newer than this runner was checked with for build secrets.",
      "  Nothing of this deploy ran. Run zekno doctor to see its version, and update the runner once a",
      "  newer one is out.",
    ])
    expect(lines.some((line) => line.includes("Number"))).toBe(false)
    expect(R12b.startsWith("The server's Docker is newer")).toBe(true)
    await t.ui.close()
  })
})
