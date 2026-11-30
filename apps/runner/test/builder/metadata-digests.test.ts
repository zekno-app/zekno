/**
 * A base named by the digest of an image a runner built (specs/016-build-
 * from-source, security review S1-1; contracts/runner.md RB11 third bullet;
 * FR-031a, item 17 (a)): the source policy and the name check go by
 * `zekno.invalid/`, so `FROM docker.io/library/busybox@sha256:<A's digest>`
 * passed both. A material whose digest is one the state records for an
 * image, under `images` or `drop` of any app, fails the build as
 * `reserved_image`, but those of the build's own key. Whether Docker takes
 * such a base from its local store is not known (unverified, a Linux check
 * beside L9); the runner refuses it either way.
 */
import { describe, expect, test } from "bun:test"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { builtDigests, readMeta } from "../../src/builder/metadata"
import { tempDir } from "../support/helpers"

const hex = (char: string) => char.repeat(64)
const digest = (char: string) => `sha256:${hex(char)}`
const KEY = hex("e")
const OTHER_KEY = hex("f")

/** A work folder holding `meta.json` with these materials, SLSA 0.2's or 1.0's. */
function work(materials: unknown[], slsa: "0.2" | "1.0" = "0.2"): string {
  const dir = tempDir("meta-digests")
  const provenance =
    slsa === "0.2"
      ? { materials }
      : { buildDefinition: { resolvedDependencies: materials } }
  writeFileSync(
    join(dir, "meta.json"),
    JSON.stringify({
      "buildx.build.provenance": provenance,
      "containerimage.digest": digest("a"),
      "containerimage.config.digest": digest("c"),
    })
  )
  return dir
}

const material = (uri: string, sha256?: string) => ({
  uri,
  ...(sha256 === undefined ? {} : { digest: { sha256 } }),
})

/** Another app's image, `1` and `2`; one waiting for removal, `3` and `4`. */
const BUILT = new Set([digest("1"), digest("2"), digest("3"), digest("4")])

describe("readMeta: a material by the digest of a built image (S1-1)", () => {
  test("by its digest, under another name, is reserved", () => {
    for (const each of [
      material(`pkg:docker/library/busybox@sha256:${hex("1")}`, hex("1")),
      material("pkg:docker/busybox@latest?platform=linux%2Famd64", hex("2")),
      material(`pkg:docker/ghcr.io/acme/base@1`, hex("3")),
    ]) {
      expect(readMeta(work([each]), BUILT).reserved).toBe(true)
      expect(readMeta(work([each], "1.0"), BUILT).reserved).toBe(true)
    }
  })

  test("the digest written in the name counts, whatever digest the material gives", () => {
    const named = material(
      `pkg:docker/library/busybox@sha256%3A${hex("4")}?platform=linux%2Famd64`,
      hex("9")
    )
    expect(readMeta(work([named]), BUILT).reserved).toBe(true)
    const source = material(`docker-image://docker.io/library/x@${digest("2")}`)
    expect(readMeta(work([source]), BUILT).reserved).toBe(true)
  })

  test("past the 16 bases kept still counts", () => {
    const twenty = Array.from({ length: 20 }, (_, index) =>
      material(`pkg:docker/example.com/base${index}@1`, hex("9"))
    )
    const meta = readMeta(
      work([...twenty, material("pkg:docker/alpine@3", hex("1"))]),
      BUILT
    )
    expect(meta.bases).toHaveLength(16)
    expect(meta.reserved).toBe(true)
  })

  test("a base by a digest no built image has is not reserved; with no digests given, nothing is", () => {
    const base = material(`pkg:docker/library/busybox@1`, hex("7"))
    expect(readMeta(work([base]), BUILT).reserved).toBeUndefined()
    const used = material(`pkg:docker/library/busybox@1`, hex("1"))
    expect(readMeta(work([used])).reserved).toBeUndefined()
  })
})

describe("builtDigests: what the state records, but this build's own key", () => {
  const image = (key: string, manifest: string, config: string) => ({
    key,
    manifest: digest(manifest),
    config: digest(config),
  })
  const builds = {
    api: {
      images: [image(OTHER_KEY, "1", "2")],
      drop: [image(hex("d"), "3", "4")],
    },
    web: {
      images: [image(KEY, "5", "6"), image(OTHER_KEY, "7", "8")],
      drop: [],
    },
  }

  test("both digests of every image kept or to remove, of every app", () => {
    expect([...builtDigests(builds, "web", KEY)].sort()).toEqual(
      ["1", "2", "3", "4", "7", "8"].map(digest)
    )
  })

  test("the same key under another app still counts", () => {
    expect([...builtDigests(builds, "api", KEY)].sort()).toEqual(
      ["1", "2", "3", "4", "5", "6", "7", "8"].map(digest)
    )
  })

  test("no builds recorded: none", () => {
    expect(builtDigests({}, "web", KEY).size).toBe(0)
  })
})
