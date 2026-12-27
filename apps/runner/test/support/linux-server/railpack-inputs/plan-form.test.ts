/**
 * `plan-form.ts` (specs/016-build-from-source, T220; contracts/cli.md
 * CL10, "The plan"): the committed macOS plan of `node-railpack` put in the
 * form the checks build, against the committed pin; and where a name or a
 * value stands in a plan. Pure.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { pinnedPlan, placesOf, placesWords, withCacheNamed } from "./plan-form"

const FIXTURE = join(import.meta.dir, "../fixtures/node-railpack")
const PIN = join(
  import.meta.dir,
  "../../../../../cli/src/railpack/railpack-release.json"
)
const committed = readFileSync(join(FIXTURE, "plan.macos.json"), "utf8")
const pin = JSON.parse(readFileSync(PIN, "utf8")) as {
  images: { tag: string; digest: string }[]
}

describe("pinnedPlan", () => {
  test("rewrites each image tag the pin holds to the tag and its digest, keys sorted at every depth, no spaces, arrays kept in order", () => {
    const form = pinnedPlan(committed, pin.images)
    expect(form.unpinned).toEqual([])
    const value = JSON.parse(form.text)
    const steps = value.steps as {
      name: string
      inputs?: { image?: string }[]
    }[]
    expect(steps.map((step) => step.name)).toEqual([
      "packages:mise",
      "install",
      "build",
      "packages:apt:runtime",
    ])
    const images = steps.flatMap((step) =>
      (step.inputs ?? []).flatMap((input) => input.image ?? [])
    )
    expect(images).toEqual(
      pin.images.map((image) => `${image.tag}@${image.digest}`)
    )
    expect(form.text).toBe(JSON.stringify(value))
    expect(Object.keys(value)).toEqual([...Object.keys(value)].sort())
    expect(Object.keys(steps[0]!)).toEqual([
      "assets",
      "commands",
      "inputs",
      "name",
      "variables",
    ])
    expect(form.text.includes("\n")).toBe(false)
    // The same plan in the same form, whatever order its keys came in.
    const reversed = (item: unknown): unknown =>
      Array.isArray(item)
        ? item.map(reversed)
        : item !== null && typeof item === "object"
          ? Object.fromEntries(
              Object.entries(item)
                .reverse()
                .map(([key, each]) => [key, reversed(each)])
            )
          : item
    const shuffled = JSON.stringify(reversed(JSON.parse(committed)), null, 1)
    expect(shuffled).not.toBe(committed)
    expect(pinnedPlan(shuffled, pin.images).text).toBe(form.text)
  })

  test("leaves an image the pin does not hold as it is and lists it; refuses a plan that is not an object, and a digest that is not sha256", () => {
    const form = pinnedPlan(committed, pin.images.slice(0, 1))
    expect(form.unpinned).toEqual([pin.images[1]!.tag])
    expect(form.text).toContain(`"image":"${pin.images[1]!.tag}"`)
    expect(() => pinnedPlan("[]", pin.images)).toThrow("not a JSON object")
    expect(() => pinnedPlan("{", pin.images)).toThrow()
    expect(() =>
      pinnedPlan(committed, [{ tag: "a", digest: "md5:abc" }])
    ).toThrow("is not sha256")
  })
})

describe("withCacheNamed", () => {
  const PLAN = JSON.stringify({
    caches: {
      "node-modules": { directory: "/app/node_modules/.cache", type: "shared" },
      "npm-install": { directory: "/root/.npm", type: "shared" },
    },
    steps: [
      { name: "install", caches: ["npm-install"] },
      { name: "build", caches: ["node-modules"], commands: [] },
      { name: "packages:mise" },
    ],
  })

  test("the cache under its new name, in the plan's list and in each step that mounts it; the rest as it was, in one form", () => {
    expect(
      JSON.parse(withCacheNamed(PLAN, "node-modules", "fix-node-modules"))
    ).toEqual({
      caches: {
        "fix-node-modules": {
          directory: "/app/node_modules/.cache",
          type: "shared",
        },
        "npm-install": { directory: "/root/.npm", type: "shared" },
      },
      steps: [
        { name: "install", caches: ["npm-install"] },
        { name: "build", caches: ["fix-node-modules"], commands: [] },
        { name: "packages:mise" },
      ],
    })
    expect(withCacheNamed(PLAN, "node-modules", "fix-node-modules")).toBe(
      '{"caches":{"fix-node-modules":{"directory":"/app/node_modules/.cache","type":"shared"},"npm-install":{"directory":"/root/.npm","type":"shared"}},"steps":[{"caches":["npm-install"],"name":"install"},{"caches":["fix-node-modules"],"commands":[],"name":"build"},{"name":"packages:mise"}]}'
    )
  })

  test("a plan with no such cache, one that holds the new name already, and one no step mounts are each refused", () => {
    expect(() => withCacheNamed(PLAN, "other", "x")).toThrow(
      "the plan has no cache named other"
    )
    expect(() => withCacheNamed(PLAN, "node-modules", "npm-install")).toThrow(
      "the plan has a cache named npm-install already"
    )
    expect(() =>
      withCacheNamed(
        JSON.stringify({ caches: { a: {} }, steps: [{ name: "build" }] }),
        "a",
        "b"
      )
    ).toThrow("no step of the plan mounts the cache a")
    expect(() => withCacheNamed("[]", "a", "b")).toThrow(
      "the plan is not a JSON object"
    )
  })
})

describe("placesOf", () => {
  test("names each key equal to the text and each text holding it, by its path", () => {
    const plan = JSON.stringify({
      secrets: ["API_URL"],
      steps: [{ variables: { API_URL: "zekno-value" }, name: "build" }],
      "odd key": "a zekno-value b",
    })
    expect(placesOf(plan, "API_URL")).toEqual([
      "secrets[0]",
      "steps[0].variables.API_URL (a key)",
    ])
    expect(placesOf(plan, "zekno-value")).toEqual([
      "steps[0].variables.API_URL",
      '["odd key"]',
    ])
    expect(placesOf("not json", "a")).toEqual([])
    expect(() => placesOf(plan, "")).toThrow()
  })

  test("placesWords: at most four, then how many more; nowhere for none", () => {
    expect(placesWords([])).toBe("nowhere")
    expect(placesWords(["a", "b"])).toBe("at a, b")
    expect(placesWords(["a", "b", "c", "d", "e", "f"])).toBe(
      "at a, b, c, d and 2 more"
    )
  })
})
