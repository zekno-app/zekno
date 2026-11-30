/**
 * The images a stage built takes in by tag, other than its base
 * (specs/016-build-from-source, security-review.md S2-1, decided on
 * 2026-11-30; design/lines.md, "Written on 2026-11-29", part C, H3 (a),
 * H4a (a) and B14 (a); FR-037f, FR-042a): each image named without a digest
 * in a `COPY --from` or a mount's `from` of the stages built, once for each
 * way it is taken in (2026-12-01), in the order the Dockerfile names it,
 * with how the build takes it in. A stage, a
 * digest, `scratch` and a stage that is not built name none; an `ONBUILD`
 * line is not read (plan.md item 17). Only the lists are checked, never
 * words.
 */
import { describe, expect, test } from "bun:test"

import { checkImages } from "../../src/dockerfile/images"
import { readDockerfile } from "../../src/dockerfile/instructions"

const HEX = "c".repeat(64)

const check = (text: string, stage: string | null = null) =>
  checkImages({
    service: "web",
    reading: readDockerfile(new TextEncoder().encode(text), "Dockerfile"),
    given: new Map(),
    stage,
  })

describe("S2-1: the images a step copies from or mounts by tag", () => {
  test("the review's probe: the base by digest, a COPY --from by tag, a mount by tag; both listed, the base not", () => {
    const read = check(
      `FROM node@sha256:${HEX}\nCOPY --from=docker.io/acme/tools:1.0 /bin/install /usr/local/bin/install\nRUN --mount=from=docker.io/acme/helper:latest,target=/h --mount=type=secret,id=NPM_TOKEN /h/run.sh && install\n`
    )
    expect(read.unpinned).toEqual([])
    expect(read.taken).toEqual([
      { image: "docker.io/acme/tools:1.0", use: "copy" },
      { image: "docker.io/acme/helper:latest", use: "mount" },
    ])
  })

  test("lines.md's example: a tool copied from an image by tag, a helper mounted by tag, after the base", () => {
    const read = check(
      "FROM node:22-slim\nCOPY --from=ghcr.io/acme/tools:1.0 /bin/tool /usr/local/bin/tool\nRUN --mount=type=bind,from=ghcr.io/acme/helper:1,target=/h /h/run.sh\n"
    )
    expect(read.unpinned.map(({ image }) => image)).toEqual(["node:22-slim"])
    expect(read.taken).toEqual([
      { image: "ghcr.io/acme/tools:1.0", use: "copy" },
      { image: "ghcr.io/acme/helper:1", use: "mount" },
    ])
  })

  test("a stage, by its name in any case or its number, and scratch: none", () => {
    expect(
      check(
        `FROM node@sha256:${HEX} AS deps\nFROM alpine@sha256:${HEX} AS tools\nFROM node@sha256:${HEX}\nCOPY --from=DEPS /a /b\nCOPY --from=0 /a /b\nCOPY --from=scratch /a /b\nRUN --mount=from=tools,target=/t true\n`
      ).taken
    ).toEqual([])
  })

  test("an image named by digest: none", () => {
    expect(
      check(
        `FROM node@sha256:${HEX}\nCOPY --from=ghcr.io/acme/tools:1.0@sha256:${HEX} /a /b\nRUN --mount=from=ghcr.io/acme/helper@sha256:${HEX},target=/h true\n`
      ).taken
    ).toEqual([])
  })

  test("a repeat: once for each way it is taken in, one line for each place to pin, in the order of the file (2026-12-01)", () => {
    expect(
      check(
        `FROM node@sha256:${HEX} AS deps\nRUN --mount=from=ghcr.io/acme/tools:1.0,target=/t true\nFROM node@sha256:${HEX}\nCOPY --from=deps /a /b\nCOPY --from=ghcr.io/acme/tools:1.0 /c /d\nRUN --mount=from=ghcr.io/acme/tools:1.0,target=/t true\nCOPY --from=ghcr.io/acme/helper:1 /e /f\nCOPY --from=ghcr.io/acme/helper:1 /g /h\n`
      ).taken
    ).toEqual([
      { image: "ghcr.io/acme/tools:1.0", use: "mount" },
      { image: "ghcr.io/acme/tools:1.0", use: "copy" },
      { image: "ghcr.io/acme/helper:1", use: "copy" },
    ])
  })

  test("an image used only in a stage that is not built: none", () => {
    const text = `FROM node@sha256:${HEX} AS dev\nCOPY --from=ghcr.io/acme/tools:1.0 /a /b\nRUN --mount=from=ghcr.io/acme/helper:1,target=/h true\nFROM node@sha256:${HEX} AS prod\n`
    expect(check(text).taken).toEqual([])
    expect(check(text, "dev").taken).toEqual([
      { image: "ghcr.io/acme/tools:1.0", use: "copy" },
      { image: "ghcr.io/acme/helper:1", use: "mount" },
    ])
  })

  test("a stage built because the target copies from it, or mounts it, is read too", () => {
    expect(
      check(
        `FROM node@sha256:${HEX} AS tools\nCOPY --from=ghcr.io/acme/tools:1.0 /a /b\nFROM node@sha256:${HEX}\nRUN --mount=from=tools,target=/t true\n`
      ).taken
    ).toEqual([{ image: "ghcr.io/acme/tools:1.0", use: "copy" }])
  })

  test("an image that is also a base is listed in both: each line says how the build takes it in", () => {
    const read = check(
      "FROM node:22-slim\nCOPY --from=node:22-slim /usr/local/bin/node /n\n"
    )
    expect(read.unpinned.map(({ image }) => image)).toEqual(["node:22-slim"])
    expect(read.taken).toEqual([{ image: "node:22-slim", use: "copy" }])
  })

  test("an image both copied from and mounted, neither a base: one for each (2026-12-01)", () => {
    expect(
      check(
        `FROM node@sha256:${HEX}\nCOPY --from=node:22-slim /usr/local/bin/node /n\nRUN --mount=from=node:22-slim,target=/m true\n`
      ).taken
    ).toEqual([
      { image: "node:22-slim", use: "copy" },
      { image: "node:22-slim", use: "mount" },
    ])
  })

  test("two --from flags, or a mount's from after a space: the image listed, whichever BuildKit would take (review of 2026-11-30; how BuildKit reads them is not checked)", () => {
    expect(
      check(
        `FROM node@sha256:${HEX} AS deps\nFROM node@sha256:${HEX}\nCOPY --from=deps --from=ghcr.io/acme/tools:1.0 /a /b\n`
      ).taken
    ).toEqual([{ image: "ghcr.io/acme/tools:1.0", use: "copy" }])
    expect(
      check(
        `FROM node@sha256:${HEX}\nRUN --mount=type=bind,\\ from=ghcr.io/acme/helper:1 true\n`
      ).taken
    ).toEqual([{ image: "ghcr.io/acme/helper:1", use: "mount" }])
  })

  test("a COPY --from inside an ONBUILD line is not read (plan.md item 17)", () => {
    expect(
      check(
        `FROM node@sha256:${HEX}\nONBUILD COPY --from=ghcr.io/acme/tools:1.0 /a /b\n`
      ).taken
    ).toEqual([])
  })

  test("a name resolved per platform: one for each, in the order of the platforms", () => {
    expect(
      check(
        // From scratch: a base image's own environment could set the name, so zekno would not know it (C11).
        "FROM scratch\nARG TARGETARCH\nCOPY --from=ghcr.io/acme/tools:1.0-${TARGETARCH} /a /b\n"
      ).taken
    ).toEqual([
      { image: "ghcr.io/acme/tools:1.0-amd64", use: "copy" },
      { image: "ghcr.io/acme/tools:1.0-arm64", use: "copy" },
    ])
  })
})
