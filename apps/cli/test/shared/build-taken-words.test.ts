/**
 * The words for an image a stage built copies from or mounts by tag
 * (specs/016-build-from-source, security-review.md S2-1, decided on
 * 2026-11-30; design/lines.md, "Written on 2026-11-29", part C): H3 (a) in
 * the summary of a build that reads a secret, with its dim line; H4a (a) in
 * H4's block, after H4a's lines for the bases and before H5; B14 (a) in a
 * build that reads no secret, with H3 (a)'s dim line. Each written with
 * lines.md's stand-in values (`web`, `NPM_TOKEN`, `ghcr.io/acme/tools:1.0`,
 * `ghcr.io/acme/helper:1`) and pinned word for word against its row, read
 * from lines.md itself (test/support/build-rows.ts). None ends a run.
 */
import { describe, expect, test } from "bun:test"

import { B14, H3 } from "../../src/dockerfile/words"
import {
  exitStatusOf,
  lineText,
  type LineOf,
} from "../../src/shared/build-lines"
import { H4a, H5, secretBlock } from "../../src/shared/build-words"
import { pins } from "../support/build-rows"

const TOOLS = { image: "ghcr.io/acme/tools:1.0", use: "copy" } as const
const HELPER = { image: "ghcr.io/acme/helper:1", use: "mount" } as const

describe("H3 (a): a build that reads a secret, in the summary", () => {
  test("a COPY --from and a mount, each after its mark, then its dim line", () => {
    for (const taken of [TOOLS, HELPER]) {
      const line: LineOf<"H3"> = {
        id: "H3",
        service: "web",
        secrets: ["NPM_TOKEN"],
        ...taken,
      }
      const { text, dim } = H3(line)
      pins("H3", `! ${text}`)
      pins("H3", dim)
      expect(lineText(line)).toBe(`${text} ${dim}`)
    }
    expect(
      H3({ id: "H3", service: "web", secrets: ["NPM_TOKEN"], ...TOOLS })
    ).toEqual({
      text: "The Dockerfile of web copies files from ghcr.io/acme/tools:1.0 by tag: whoever controls that tag can read NPM_TOKEN during the build.",
      dim: "To pin it, write ghcr.io/acme/tools:1.0@sha256:<digest> in that COPY line.",
    })
    expect(
      H3({ id: "H3", service: "web", secrets: ["NPM_TOKEN"], ...HELPER })
    ).toEqual({
      text: "The Dockerfile of web mounts ghcr.io/acme/helper:1 by tag in a step: whoever controls that tag can read NPM_TOKEN during the build.",
      dim: "To pin it, write ghcr.io/acme/helper:1@sha256:<digest> in that RUN line.",
    })
  })

  test("the base's form is as it was, with B14's dim line", () => {
    const base = H3({
      id: "H3",
      service: "web",
      image: "node:22-slim",
      secrets: ["NPM_TOKEN"],
    })
    pins("H3", `! ${base.text}`)
    expect(base.dim).toBe(
      "To pin it, write node:22-slim@sha256:<digest> in its FROM line."
    )
  })

  test("several build secrets joined as H3's row for several secrets joins them", () => {
    const secrets = ["NPM_TOKEN", "SENTRY_AUTH_TOKEN"]
    for (const taken of [TOOLS, HELPER])
      expect(
        H3({ id: "H3", service: "web", secrets, ...taken }).text
      ).toEndWith(
        "whoever controls that tag can read NPM_TOKEN and SENTRY_AUTH_TOKEN during the build."
      )
  })
})

describe("B14 (a): a build that reads no secret names them too", () => {
  test("a COPY --from and a mount, each after its mark, with H3 (a)'s dim line", () => {
    for (const taken of [TOOLS, HELPER]) {
      const line: LineOf<"B14"> = { id: "B14", service: "web", ...taken }
      const { text, dim } = B14(line)
      pins("B14", `! ${text}`)
      pins("H3", dim)
      expect(dim).toBe(
        H3({ id: "H3", service: "web", secrets: ["NPM_TOKEN"], ...taken }).dim
      )
      expect(lineText(line)).toBe(`${text} ${dim}`)
    }
    expect(B14({ id: "B14", service: "web", ...TOOLS }).text).toBe(
      "The Dockerfile of web copies files from ghcr.io/acme/tools:1.0, a tag that can point to another image at any time."
    )
    expect(B14({ id: "B14", service: "web", ...HELPER }).text).toBe(
      "The Dockerfile of web mounts ghcr.io/acme/helper:1 in a step, a tag that can point to another image at any time."
    )
  })
})

describe("H4a (a): the same images in H4's block", () => {
  const H4_LINE: LineOf<"H4"> = {
    id: "H4",
    service: "web",
    secret: "NPM_TOKEN",
    images: ["node:22-slim"],
    taken: [TOOLS, HELPER],
  }

  test("each in its row's words", () => {
    for (const taken of [TOOLS, HELPER])
      pins("H4a", H4a({ id: "H4a", secret: "NPM_TOKEN", ...taken }))
    expect(H4a({ id: "H4a", secret: "NPM_TOKEN", ...TOOLS })).toBe(
      "It copies files from ghcr.io/acme/tools:1.0 by tag: whoever controls that tag can read NPM_TOKEN during the build."
    )
    expect(H4a({ id: "H4a", secret: "NPM_TOKEN", ...HELPER })).toBe(
      "It mounts ghcr.io/acme/helper:1 by tag in a step: whoever controls that tag can read NPM_TOKEN during the build."
    )
  })

  test("after H4a's lines for the bases, before H5; with no base, they come first", () => {
    const base = H4a({ id: "H4a", secret: "NPM_TOKEN", image: "node:22-slim" })
    const copies = H4a({ id: "H4a", secret: "NPM_TOKEN", ...TOOLS })
    const mounts = H4a({ id: "H4a", secret: "NPM_TOKEN", ...HELPER })
    expect(secretBlock(H4_LINE).under).toEqual([
      { text: base },
      { text: copies },
      { text: mounts },
      { text: H5, dim: true },
    ])
    expect(secretBlock({ ...H4_LINE, images: [] }).under).toEqual([
      { text: copies },
      { text: mounts },
      { text: H5, dim: true },
    ])
    // The question itself never names them.
    expect(lineText(H4_LINE)).toBe(secretBlock(H4_LINE).question)
    expect(lineText(H4_LINE)).not.toContain("ghcr.io")
  })

  test("none ends a run", () => {
    for (const id of ["B14", "H3", "H4", "H4a"] as const)
      expect(exitStatusOf(id)).toBeUndefined()
  })
})
