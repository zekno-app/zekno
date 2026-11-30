/**
 * `plans.ts` (specs/016-build-from-source, T219): the pin as the checks read
 * it, the fixture's app, the committed plan rewritten as zekno will sign
 * it, and R5's plans. Read from the committed files; nothing runs Docker.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"

import {
  FIELDS,
  fixtureCode,
  FORMS,
  imagesIn,
  loadPin,
  markerRef,
  PLAN_FILE,
  pinnedPlan,
  planText,
  readPin,
  REPOSITORIES,
  UNKNOWN_KEY,
  withImageFields,
  withUnknownKey,
} from "./plans"

const committed = JSON.parse(readFileSync(PLAN_FILE, "utf8")) as unknown
const D = (c: string) => `sha256:${c.repeat(64)}`

describe("the pin", () => {
  test("the committed pin gives its version, its frontend by digest and each image's tag and digest", () => {
    const pin = loadPin()
    expect(pin.version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(pin.frontend).toMatch(
      new RegExp(
        `^ghcr\\.io/railwayapp/railpack-frontend:v${pin.version.replaceAll(".", "\\.")}@sha256:[0-9a-f]{64}$`
      )
    )
    for (const [tag, ref] of pin.images)
      expect(ref).toMatch(
        new RegExp(`^${tag.replaceAll(".", "\\.")}@sha256:[0-9a-f]{64}$`)
      )
    // Every image the committed plan names is in the pin (T216 pinned the plan's two).
    for (const image of imagesIn(committed))
      expect(pin.images.has(image)).toBe(true)
  })

  test("a pin without a version, an image, a tag or a sha256 digest is refused with one line", () => {
    const good = {
      version: "0.44.0",
      frontend: { tag: "ghcr.io/a/f:v1", digest: D("f") },
      images: [{ tag: "ghcr.io/a/b:1", digest: D("b") }],
    }
    expect(readPin(good).images.get("ghcr.io/a/b:1")).toBe(
      `ghcr.io/a/b:1@${D("b")}`
    )
    expect(() => readPin({ ...good, version: "latest" })).toThrow("no version")
    expect(() => readPin({ ...good, images: [] })).toThrow("no image")
    expect(() =>
      readPin({ ...good, frontend: { tag: "f", digest: D("f") } })
    ).toThrow("no tag")
    expect(() =>
      readPin({ ...good, images: [{ tag: "ghcr.io/a/b:1", digest: "md5:x" }] })
    ).toThrow("no sha256 digest")
    expect(() =>
      readPin({
        ...good,
        images: [{ tag: "zekno.invalid/a:1", digest: D("b") }],
      })
    ).toThrow("not a reference CO3 reads")
  })
})

describe("the fixture", () => {
  test("its app is every file of node-railpack but the plan.* files", () => {
    expect(fixtureCode().map((file) => file.path)).toEqual([
      "package-lock.json",
      "package.json",
      "server.js",
    ])
  })

  test("the committed plan with each image by digest, as zekno signs it; an image the pin lacks throws", () => {
    const pin = loadPin()
    const pinned = pinnedPlan(committed, pin)
    expect(imagesIn(pinned)).toEqual(
      imagesIn(committed).map((tag) => pin.images.get(tag)!)
    )
    // Nothing else changes.
    const back = JSON.parse(
      JSON.stringify(pinned).replaceAll(/@sha256:[0-9a-f]{64}/g, "")
    ) as unknown
    expect(back).toEqual(committed)
    expect(planText(pinned)).not.toContain("\n")
    expect(() =>
      pinnedPlan({ steps: [{ inputs: [{ image: "ghcr.io/a/other:1" }] }] }, pin)
    ).toThrow("which the pin does not hold")
  })
})

describe("R5's plans", () => {
  const images = {
    "step input": "127.0.0.1:5000/check/railpack-step-input:by-tag",
    copy: "127.0.0.1:5000/check/railpack-copy:by-tag",
    "deploy base": "127.0.0.1:5000/check/railpack-deploy-base:by-tag",
    "deploy input": "127.0.0.1:5000/check/railpack-deploy-input:by-tag",
  }

  test("an image in each field: an input and a copy of the build step, the deploy's base and an input of the deploy", () => {
    const plan = withImageFields(committed, images) as {
      steps: { name: string; inputs: unknown[]; commands?: unknown[] }[]
      deploy: { base: unknown; inputs: unknown[] }
    }
    const build = plan.steps.find((step) => step.name === "build")!
    expect(build.inputs.at(-1)).toEqual({
      image: images["step input"],
      include: ["/bin/busybox"],
    })
    expect(build.commands?.at(-1)).toEqual({
      image: images.copy,
      src: "/bin/busybox",
      dest: "/zekno-check-copied",
    })
    expect(plan.deploy.base).toEqual({ image: images["deploy base"] })
    expect(plan.deploy.inputs.at(-1)).toEqual({
      image: images["deploy input"],
      include: ["/bin/busybox"],
    })
    for (const image of Object.values(images))
      expect(imagesIn(plan)).toContain(image)
    // The committed plan is left as it was.
    expect(committed).toEqual(JSON.parse(readFileSync(PLAN_FILE, "utf8")))
    expect(() => withImageFields({ steps: [] }, images)).toThrow(
      "no build step"
    )
  })

  test("one unknown key at the top, holding an image as a layer does", () => {
    const plan = withUnknownKey(
      committed,
      "127.0.0.1:5000/check/railpack-unknown-key:by-tag"
    ) as Record<string, unknown>
    expect(Object.keys(plan).at(-1)).toBe(UNKNOWN_KEY)
    expect(plan[UNKNOWN_KEY]).toEqual({
      image: "127.0.0.1:5000/check/railpack-unknown-key:by-tag",
    })
    expect(() => withUnknownKey(plan, "x")).toThrow(UNKNOWN_KEY)
    expect(() => withUnknownKey([], "x")).toThrow("not an object")
  })

  test("each field and the unknown key a repository of its own; the digest form names the pushed digest", () => {
    expect(Object.keys(REPOSITORIES)).toEqual([...FIELDS, "unknown key"])
    expect(new Set(Object.values(REPOSITORIES)).size).toBe(FIELDS.length + 1)
    expect(FORMS).toEqual(["by-tag", "by-digest"])
    expect(markerRef("check/railpack-copy", "by-tag")).toBe(
      "127.0.0.1:5000/check/railpack-copy:by-tag"
    )
    expect(markerRef("check/railpack-copy", "by-digest", D("e"))).toBe(
      `127.0.0.1:5000/check/railpack-copy:by-digest@${D("e")}`
    )
    expect(() => markerRef("check/railpack-copy", "by-digest")).toThrow(
      "pushed digest"
    )
  })
})
