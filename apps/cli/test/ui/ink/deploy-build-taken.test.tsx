/**
 * The summary's warnings for the images a stage built copies from or mounts
 * by tag, at a stand-in terminal 100 columns wide and with no terminal
 * (specs/016-build-from-source, security-review.md S2-1, decided on
 * 2026-11-30; design/lines.md, "Written on 2026-11-29", part C, H3 (a) and
 * B14 (a)): after the base's warning, one for each image, its sentence after
 * `!` and its dim line under it, as the summary draws every image warning;
 * with no terminal, each sentence then its line on standard error (B29).
 * From lines.md's example (test/support/facts-example.ts) and its stand-in
 * images `ghcr.io/acme/tools:1.0` and `ghcr.io/acme/helper:1`.
 */
import { describe, expect, test } from "bun:test"

import { factsOf, type FactsInput } from "../../../src/pack/facts"
import { buildSummaryOf } from "../../../src/shared/build-summary"
import { plainUi } from "../../../src/ui/plain/plain"
import { example, shopBuild } from "../../support/facts-example"
import { shows, terminal } from "../../support/terminal"

const TAKEN = [
  { image: "ghcr.io/acme/tools:1.0", use: "copy" },
  { image: "ghcr.io/acme/helper:1", use: "mount" },
] as const

const input = (secrets: string[]): FactsInput => ({
  ...example,
  builds: [{ ...shopBuild, secrets, taken: TAKEN }],
})

/** H3 for the base, then H3 (a) for the image copied from and the one mounted, each with its dim line. */
const WITH_SECRET = [
  "! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read",
  "  NPM_TOKEN during the build.",
  "  To pin it, write node:22-slim@sha256:<digest> in its FROM line.",
  "! The Dockerfile of web copies files from ghcr.io/acme/tools:1.0 by tag: whoever controls that tag",
  "  can read NPM_TOKEN during the build.",
  "  To pin it, write ghcr.io/acme/tools:1.0@sha256:<digest> in that COPY line.",
  "! The Dockerfile of web mounts ghcr.io/acme/helper:1 by tag in a step: whoever controls that tag can",
  "  read NPM_TOKEN during the build.",
  "  To pin it, write ghcr.io/acme/helper:1@sha256:<digest> in that RUN line.",
]

/** B14 for the base, then B14 (a) for each, with H3 (a)'s dim line. */
const WITHOUT_SECRET = [
  "! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.",
  "  To pin it, write node:22-slim@sha256:<digest> in its FROM line.",
  "! The Dockerfile of web copies files from ghcr.io/acme/tools:1.0, a tag that can point to another",
  "  image at any time.",
  "  To pin it, write ghcr.io/acme/tools:1.0@sha256:<digest> in that COPY line.",
  "! The Dockerfile of web mounts ghcr.io/acme/helper:1 in a step, a tag that can point to another",
  "  image at any time.",
  "  To pin it, write ghcr.io/acme/helper:1@sha256:<digest> in that RUN line.",
]

describe("at a terminal 100 columns wide", () => {
  test("H3 for the base then H3 (a) for each image; with no secret, B14 then B14 (a); each with its dim line", async () => {
    for (const [secrets, drawn] of [
      [["NPM_TOKEN"], WITH_SECRET],
      [[], WITHOUT_SECRET],
    ] as const) {
      const t = terminal(100, 60)
      t.ui.buildSummary(buildSummaryOf(factsOf(input([...secrets]))))
      await shows(t, drawn.at(-1)!)
      const lines = t.lines()
      const at = lines.indexOf(drawn[0]!)
      expect(at).toBeGreaterThan(-1)
      expect(lines.slice(at, at + drawn.length)).toEqual([...drawn])
      await t.ui.close()
    }
  })
})

describe("with no terminal (B29)", () => {
  test("each sentence, then its line, on standard error; nothing on standard output", () => {
    for (const secrets of [["NPM_TOKEN"], []]) {
      const plain = buildSummaryOf(factsOf(input(secrets))).plain
      const err: string[] = []
      const out: string[] = []
      const ui = plainUi(
        (line) => out.push(line),
        (line) => err.push(line)
      )
      ui.buildSummary(buildSummaryOf(factsOf(input(secrets))))
      expect(out).toEqual([])
      expect(err).toEqual([...plain])
      const reads =
        secrets.length > 0
          ? (image: string, how: string) =>
              `The Dockerfile of web ${how} ${image} by tag${how === "mounts" ? " in a step" : ""}: whoever controls that tag can read NPM_TOKEN during the build.`
          : (image: string, how: string) =>
              `The Dockerfile of web ${how} ${image}${how === "mounts" ? " in a step" : ""}, a tag that can point to another image at any time.`
      const copies = plain.indexOf(
        reads("ghcr.io/acme/tools:1.0", "copies files from")
      )
      expect(copies).toBeGreaterThan(-1)
      expect(plain.slice(copies, copies + 4)).toEqual([
        reads("ghcr.io/acme/tools:1.0", "copies files from"),
        "To pin it, write ghcr.io/acme/tools:1.0@sha256:<digest> in that COPY line.",
        reads("ghcr.io/acme/helper:1", "mounts"),
        "To pin it, write ghcr.io/acme/helper:1@sha256:<digest> in that RUN line.",
      ])
      // After the base's two lines.
      expect(plain[copies - 1]).toBe(
        "To pin it, write node:22-slim@sha256:<digest> in its FROM line."
      )
    }
  })
})
