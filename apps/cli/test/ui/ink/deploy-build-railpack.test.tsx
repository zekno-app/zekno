/**
 * The summary of a deploy built with Railpack at a stand-in terminal 100
 * columns wide (specs/016-build-from-source, design/lines.md I9, I10, I12,
 * I14 and I16; board `BuildRailpack`, "the short plan in the summary"; tasks
 * T238, T243): the plan a block of its own after the block of what is sent,
 * its title bold, its rows set in by two with their labels in a column, I10
 * dim under them; then I14 and I16 after `!`, and the notes, I12 among them.
 * Each line is the board's, with lines.md's example values.
 */
import { describe, expect, test } from "bun:test"

import type { Facts } from "../../../src/pack/facts"
import { buildSummaryOf } from "../../../src/shared/build-summary"
import { shows, terminal } from "../../support/terminal"

const FACTS: Facts = {
  folders: [
    {
      rows: [
        { id: "B1", server: "prod-1" },
        { id: "B3", files: 1204, bytes: 18_000_000 },
      ],
      warnings: [],
      notes: [],
    },
  ],
  rows: [
    { id: "B9", builds: [{ services: ["web"], railpack: "0.43.1" }] },
    {
      id: "I9",
      services: ["web"],
      node: { version: "22.23.6", tool: "npm" },
      start: "npm run start",
      images: [
        "ghcr.io/railwayapp/railpack-builder:mise-2026.11.12@sha256:1f0b",
        "ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12@sha256:9a2c",
      ],
    },
    { id: "I10" },
  ],
  warnings: [
    { id: "I14", server: "prod-1" },
    { id: "I16", service: "web", name: "GIT_AUTH_TOKEN" },
  ],
  notes: [{ id: "I12", service: "web", now: "22.23.6", was: "22.23.5" }],
  panel: [],
  said: [],
}

/** The board's lines, from the plan's title to the last note. */
const DRAWN = [
  "Railpack's plan for web",
  "  language  Node 22.23.6, with npm",
  "  start     npm run start",
  "  images    railpack-builder and railpack-runtime, pinned by this zekno",
  "  Run zekno settings plan to read the whole plan.",
  "! This folder has no lockfile, so prod-1 may install package versions you have not tested. Run npm",
  "  install and commit package-lock.json.",
  "! The build of web is not given GIT_AUTH_TOKEN: the builder would send it to the hosts it fetches",
  "  from.",
  "  Railpack now picks Node 22.23.6 (was 22.23.5), so web is sent and built again.",
]

describe("the short plan at a terminal (T238)", () => {
  test("after the block of what is sent: the plan, I10 under it, the warnings, then the notes", async () => {
    const t = terminal(100, 60)
    t.ui.buildSummary(buildSummaryOf(FACTS))
    await shows(t, DRAWN.at(-1)!)
    const lines = t.lines()
    const at = lines.indexOf(DRAWN[0]!)
    expect(at).toBeGreaterThan(0)
    expect(lines[at - 1]).toStartWith("  builds")
    expect(lines.slice(at, at + DRAWN.length)).toEqual(DRAWN)
    await t.ui.close()
  })
})
