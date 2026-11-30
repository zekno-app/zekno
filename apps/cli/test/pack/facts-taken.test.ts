/**
 * The summary's warnings for the images a stage built copies from or mounts
 * by tag (specs/016-build-from-source, security-review.md S2-1, decided on
 * 2026-11-30; design/lines.md, "Written on 2026-11-29", part C, H3 (a) and
 * B14 (a)): for each build, its lines for the bases first, then one line
 * for each such image, in H3's form for a build that reads a secret and in
 * B14's for one that reads none. From lines.md's example
 * (test/support/facts-example.ts).
 */
import { describe, expect, test } from "bun:test"

import { factsOf } from "../../src/pack/facts"
import { example, flat, shopBuild } from "../support/facts-example"

const TAKEN = [
  { image: "ghcr.io/acme/tools:1.0", use: "copy" },
  { image: "ghcr.io/acme/helper:1", use: "mount" },
] as const

/** The image warnings, H3 and B14, in their order. */
const imageLines = (warnings: readonly { id: string }[]): unknown[] =>
  warnings.filter((line) => line.id === "H3" || line.id === "B14")

describe("H3 (a) and B14 (a) in the summary's warnings", () => {
  test("a build that reads a secret: H3 for the base, then H3 for each image it copies from or mounts", () => {
    const { warnings } = flat(
      factsOf({
        ...example,
        builds: [{ ...shopBuild, secrets: ["NPM_TOKEN"], taken: TAKEN }],
      })
    )
    const read = { service: "web", secrets: ["NPM_TOKEN"] }
    expect(imageLines(warnings)).toEqual([
      { id: "H3", ...read, image: "node:22-slim" },
      { id: "H3", ...read, ...TAKEN[0] },
      { id: "H3", ...read, ...TAKEN[1] },
    ])
  })

  test("a build that reads no secret: B14 for each, the base first", () => {
    const { warnings } = flat(
      factsOf({ ...example, builds: [{ ...shopBuild, taken: TAKEN }] })
    )
    expect(imageLines(warnings)).toEqual([
      { id: "B14", service: "web", image: "node:22-slim" },
      { id: "B14", service: "web", ...TAKEN[0] },
      { id: "B14", service: "web", ...TAKEN[1] },
    ])
  })

  test("two builds: each build's lines together, in the builds' order; none when it takes in none", () => {
    const api = {
      ...shopBuild,
      services: ["api"],
      key: "c".repeat(64),
      unpinned: [],
      taken: [TAKEN[0]],
      secrets: ["NPM_TOKEN"],
    }
    const { warnings } = flat(
      factsOf({ ...example, builds: [{ ...shopBuild, taken: [] }, api] })
    )
    expect(imageLines(warnings)).toEqual([
      { id: "B14", service: "web", image: "node:22-slim" },
      { id: "H3", service: "api", secrets: ["NPM_TOKEN"], ...TAKEN[0] },
    ])
  })
})
