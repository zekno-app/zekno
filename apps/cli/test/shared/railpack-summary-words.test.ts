/**
 * The words of a Railpack build in the summary before signing
 * (specs/016-build-from-source, design/lines.md I9 to I14 and I30, and their
 * rows of 2026-12-01, step 2, group C; board `BuildRailpack`; tasks T238,
 * T243): I9's title and rows as the board draws them, each left out as its
 * row says; I9 as one sentence with no terminal, in B29's pattern; I10, I12,
 * I13, I14 and I30, each pinned word for word against lines.md; and the
 * summary itself: the plan a block of its own after the block of what is
 * sent, I10 under its rows, and the sentences with no terminal in B29's
 * order.
 */
import { describe, expect, test } from "bun:test"

import type { Facts } from "../../src/pack/facts"
import { lineText, type LineOf } from "../../src/shared/build-lines"
import { buildSummaryOf } from "../../src/shared/build-summary"
import {
  I10,
  I12,
  I13,
  I14,
  I30,
  I9Plain,
  I9Rows,
  I9Title,
  imageName,
} from "../../src/shared/railpack-summary-words"
import { drawnRow, pins } from "../support/build-rows"
import { pinsIn } from "../support/build-rows-sections"
import { keepsTheHabits } from "../support/line-rules"

const STEP_2 = "## Written on 2026-12-01, step 2"

const IMAGES = [
  "ghcr.io/railwayapp/railpack-builder:mise-2026.11.12@sha256:1f0b",
  "ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12@sha256:9a2c",
]

const I9: LineOf<"I9"> = {
  id: "I9",
  services: ["web"],
  node: { version: "22.23.5", tool: "npm" },
  start: "npm run start",
  images: IMAGES,
}

describe("I9, the short form of the plan (T238)", () => {
  test("its title, for one service and for two that share the build", () => {
    pins("I9", I9Title(I9))
    pinsIn(STEP_2, "I9", I9Title({ services: ["web", "worker"] }))
  })

  test("its rows as the board draws them: language, start and images", () => {
    for (const row of I9Rows(I9)) pins("I9", drawnRow(row))
    expect(I9Rows(I9).map(({ label }) => label)).toEqual([
      "language",
      "start",
      "images",
    ])
  })

  test("language with no tool; left out with no version; start left out with none", () => {
    const noTool = I9Rows({ ...I9, node: { version: "22.23.5" } })
    expect(noTool[0]).toEqual({ label: "language", value: "Node 22.23.5" })
    const none = I9Rows({ ...I9, node: null, start: null })
    expect(none.map(({ label }) => label)).toEqual(["images"])
  })

  test("an image by the last part of its repository, each once", () => {
    expect(imageName(IMAGES[0]!)).toBe("railpack-builder")
    expect(imageName("registry.example:5000/a/b/tool:1@sha256:00")).toBe("tool")
    expect(
      I9Rows({ ...I9, images: [IMAGES[0]!, `${IMAGES[0]!}0`] }).at(-1)
    ).toEqual({
      label: "images",
      value: "railpack-builder, pinned by this zekno",
    })
  })

  test("with no terminal: one sentence in B29's pattern, then I10's sentence", () => {
    pinsIn(STEP_2, "B29", I9Plain(I9))
    pinsIn(STEP_2, "B29", I10)
    expect(lineText(I9)).toBe(I9Plain(I9))
    expect(I9Plain({ ...I9, node: null, start: null })).toBe(
      "Railpack's plan for web: images railpack-builder and railpack-runtime, pinned by this zekno."
    )
  })
})

describe("why it builds again, and the lockfile (T238)", () => {
  test("I10, I12, I13 and I30 as notes, I14 as a warning after its mark", () => {
    const said = [
      I10,
      I12({ id: "I12", service: "web", now: "22.23.6", was: "22.23.5" }),
      I13({ id: "I13", service: "web", deploy: 6 }),
      I30({ id: "I30", service: "web", now: "0.44.0", was: "0.43.1" }),
    ]
    pins("I10", said[0]!)
    pins("I12", said[1]!)
    pins("I13", said[2]!)
    pins("I30", said[3]!)
    const warning = I14({ id: "I14", server: "prod-1" })
    pins("I14", `! ${warning}`)
    for (const text of [...said, warning]) keepsTheHabits(text)
  })
})

describe("the summary of a Railpack build (T238; board BuildRailpack)", () => {
  const facts: Facts = {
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
      I9,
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

  test("the plan is a block of its own after the block of what is sent, I10 under its rows", () => {
    const summary = buildSummaryOf(facts)
    expect(summary.blocks).toHaveLength(2)
    expect(summary.blocks[1]).toEqual({
      title: "Railpack's plan for web",
      rows: I9Rows(I9),
      notes: [I10],
    })
    // The block of what is sent keeps B9's row, and no row of the plan.
    expect(summary.blocks[0]!.rows.map(({ label }) => label)).toEqual([
      "files",
      "builds",
    ])
    expect(summary.warnings.map(({ text }) => text)).toEqual([
      I14({ id: "I14", server: "prod-1" }),
      lineText({ id: "I16", service: "web", name: "GIT_AUTH_TOKEN" }),
    ])
    expect(summary.notes).toEqual([
      I12({ id: "I12", service: "web", now: "22.23.6", was: "22.23.5" }),
    ])
  })

  test("with no terminal: B29's sentence of the build, then I9's and I10's, then the warnings and the notes", () => {
    const { plain } = buildSummaryOf(facts)
    const at = plain.indexOf("web is built with Railpack 0.43.1.")
    expect(at).toBeGreaterThanOrEqual(0)
    expect(plain.slice(at + 1, at + 3)).toEqual([I9Plain(I9), I10])
    expect(plain.at(-1)).toBe(
      I12({ id: "I12", service: "web", now: "22.23.6", was: "22.23.5" })
    )
  })
})
