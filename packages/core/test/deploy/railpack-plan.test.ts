/**
 * The images a Railpack plan names (specs/016-build-from-source, T225;
 * contracts/core.md CO15; FR-049a, FR-060; item 23; pick 4 of 2026-12-01).
 * `railpackPlanImages` reads exactly the four fields check R5 saw the
 * frontend pull a named image from (2026-12-01, the floor, the containerd
 * store, the Mac's stand-in): a step's input, a copy command, the deploy's
 * base and a deploy input. Every image by digest, sorted, each once, at most
 * eight. zekno (after rewriting each tag to its pinned digest) and the runner
 * call this one function. What it refuses as a plan it cannot read strictly
 * is in railpack-plan-strict.test.ts.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  PLAN_FORMAT_VERSION,
  railpackPlanImages,
} from "../../src/deploy/railpack-plan"
import { LIMITS } from "../../src/protocol/limits"
import {
  deployOf,
  fixture,
  fixtureBytes,
  imagesOf,
  type JsonObject,
  pinned,
  PINNED_IMAGES,
  ref,
  stepNamed,
} from "../support/railpack-plan"

/** R5's images, in the digest form of `plan.r5-fields.json`, by field. */
const R5 = {
  "step input": "check/railpack-step-input",
  copy: "check/railpack-copy",
  "deploy base": "check/railpack-deploy-base",
  "deploy input": "check/railpack-deploy-input",
  "unknown key": "check/railpack-unknown-key",
} as const

const r5Image = (plan: JsonObject, repository: string): string => {
  const found = JSON.stringify(plan).match(
    new RegExp(
      `127\\.0\\.0\\.1:5000/${repository}:by-digest@sha256:[0-9a-f]{64}`
    )
  )
  if (found === null) throw new Error(`no image of ${repository}`)
  return found[0]
}

describe("the committed plan (Railpack 0.44.0, made on the Mac on 2026-12-01)", () => {
  test("as Railpack wrote it, its images are tags with no digest: unreadable", () => {
    expect(railpackPlanImages(fixtureBytes("plan.macos.json"))).toBe(
      "unreadable"
    )
  })

  test("pinned, as zekno signs it: its two images, by digest, sorted", () => {
    expect(railpackPlanImages(fixtureBytes("plan.pinned.json"))).toEqual(
      PINNED_IMAGES
    )
  })

  test("the pinned fixture is the committed plan with its two tags rewritten, keys sorted, no spaces", () => {
    const raw = fixture("plan.macos.json") as JsonObject
    const digests = new Map(
      PINNED_IMAGES.map((image) => [image.split("@")[0]!, image])
    )
    for (const step of raw.steps as JsonObject[])
      for (const input of (step.inputs ?? []) as JsonObject[])
        if (typeof input.image === "string")
          input.image = digests.get(input.image)!
    const sorted = (value: unknown): unknown =>
      Array.isArray(value)
        ? value.map(sorted)
        : value !== null && typeof value === "object"
          ? Object.fromEntries(
              Object.keys(value)
                .sort()
                .map((key) => [
                  key,
                  sorted((value as Record<string, unknown>)[key]),
                ])
            )
          : value
    expect(JSON.stringify(sorted(raw))).toBe(
      readFileSync(
        join(import.meta.dir, "../fixtures/railpack/plan.pinned.json"),
        "utf8"
      )
    )
  })

  test("the same plan in another form names the same images: the form is zekno's, not this reading's", () => {
    const text = JSON.stringify(pinned(), null, 2)
    expect(railpackPlanImages(new TextEncoder().encode(text))).toEqual(
      PINNED_IMAGES
    )
  })

  test("it names its images in two steps' inputs, and reads a plan's other keys as the format has them", () => {
    const plan = pinned()
    expect(Object.keys(plan)).toEqual([
      "$schema",
      "caches",
      "deploy",
      "exclude",
      "steps",
    ])
    expect(stepNamed(plan, "packages:mise").inputs).toEqual([
      { image: PINNED_IMAGES[0]! },
    ])
    expect(stepNamed(plan, "packages:apt:runtime").inputs).toEqual([
      { image: PINNED_IMAGES[1]! },
    ])
    expect(stepNamed(plan, "build").secrets).toEqual(["*"])
  })
})

describe("check R5's two plans (2026-12-01)", () => {
  test("an image in each of the four fields: every one of them, with the pinned two, sorted", () => {
    const plan = fixture("plan.r5-fields.json") as JsonObject
    const fields = [
      R5["step input"],
      R5.copy,
      R5["deploy base"],
      R5["deploy input"],
    ].map((repository) => r5Image(plan, repository))
    expect(railpackPlanImages(fixtureBytes("plan.r5-fields.json"))).toEqual(
      [...PINNED_IMAGES, ...fields].sort()
    )
  })

  test("the four fields are where R5 put them", () => {
    const plan = fixture("plan.r5-fields.json") as JsonObject
    const build = stepNamed(plan, "build")
    expect((build.inputs as JsonObject[]).at(-1)!.image).toBe(
      r5Image(plan, R5["step input"])
    )
    expect((build.commands as JsonObject[]).at(-1)).toEqual({
      dest: "/zekno-check-copied",
      image: r5Image(plan, R5.copy),
      src: "/bin/busybox",
    })
    expect(deployOf(plan).base).toEqual({
      image: r5Image(plan, R5["deploy base"]),
    })
    expect((deployOf(plan).inputs as JsonObject[]).at(-1)!.image).toBe(
      r5Image(plan, R5["deploy input"])
    )
  })

  test("its by-tag form: an image without its digest in any one field is unreadable", () => {
    const text = new TextDecoder().decode(fixtureBytes("plan.r5-fields.json"))
    for (const repository of Object.values(R5).slice(0, 4)) {
      const byTag = text.replace(
        new RegExp(`(5000/${repository}:by-)digest@sha256:[0-9a-f]{64}`),
        "$1tag"
      )
      expect(byTag).not.toBe(text)
      expect([
        repository,
        railpackPlanImages(new TextEncoder().encode(byTag)),
      ]).toEqual([repository, "unreadable"])
    }
  })

  test("one unknown key holding an image, which the frontend did not pull: unreadable", () => {
    expect(railpackPlanImages(fixtureBytes("plan.r5-unknown.json"))).toBe(
      "unreadable"
    )
    const plan = fixture("plan.r5-unknown.json") as JsonObject
    expect(plan.zeknoCheckUnknown).toEqual({
      image: r5Image(plan, R5["unknown key"]),
    })
    // Whatever the unknown key holds.
    for (const held of [{}, null, "x", [], 1])
      expect(imagesOf({ ...pinned(), zeknoCheckUnknown: held })).toBe(
        "unreadable"
      )
  })
})

describe("each of the four fields, alone", () => {
  const ONE = ref("one", 1)
  const FIELDS: readonly [string, (plan: JsonObject) => void][] = [
    [
      "steps[i].inputs[j].image",
      (plan) =>
        (stepNamed(plan, "install").inputs as JsonObject[]).push({
          image: ONE,
          include: ["/"],
        }),
    ],
    [
      "steps[i].commands[j].image",
      (plan) =>
        (stepNamed(plan, "install").commands as JsonObject[]).push({
          src: "/a",
          dest: "/b",
          image: ONE,
        }),
    ],
    ["deploy.base.image", (plan) => (deployOf(plan).base = { image: ONE })],
    [
      "deploy.inputs[j].image",
      (plan) =>
        (deployOf(plan).inputs as JsonObject[]).push({
          image: ONE,
          exclude: ["x"],
        }),
    ],
  ]

  test("an image in any of them is named", () => {
    for (const [field, put] of FIELDS) {
      const plan = pinned()
      put(plan)
      expect([field, imagesOf(plan)]).toEqual([
        field,
        [...PINNED_IMAGES, ONE].sort(),
      ])
    }
  })

  test("a copy command with no image copies from the build's own files and names none", () => {
    const plan = pinned()
    ;(stepNamed(plan, "install").commands as JsonObject[]).push({
      src: "/a",
      dest: "/b",
    })
    expect(imagesOf(plan)).toEqual(PINNED_IMAGES)
  })
})

describe("the list: by digest, sorted, each once, at most LIMITS.railpackImages", () => {
  /** The pinned plan with these images as inputs of the step `install`. */
  const withInputs = (images: readonly string[]) => {
    const plan = pinned()
    const install = stepNamed(plan, "install")
    install.inputs = [
      ...(install.inputs as JsonObject[]),
      ...images.map((image) => ({ image })),
    ]
    return plan
  }

  test("the same image in several fields is named once", () => {
    const plan = withInputs([PINNED_IMAGES[0]!, PINNED_IMAGES[1]!])
    deployOf(plan).base = { image: PINNED_IMAGES[0]! }
    expect(imagesOf(plan)).toEqual(PINNED_IMAGES)
  })

  test("sorted by its text whatever the plan's order", () => {
    const images = [ref("zz", 3), ref("aa", 2), ref("mm", 1)]
    expect(imagesOf(withInputs(images))).toEqual(
      [...PINNED_IMAGES, ...images].sort()
    )
    const listed = imagesOf(withInputs(images)) as string[]
    expect(
      listed.every((image, at) => at === 0 || listed[at - 1]! < image)
    ).toBe(true)
  })

  test("eight images read; nine are unreadable", () => {
    expect(LIMITS.railpackImages).toBe(8)
    const six = Array.from({ length: 6 }, (_, at) => ref(`extra-${at}`, at + 1))
    expect((imagesOf(withInputs(six)) as string[]).length).toBe(8)
    expect(imagesOf(withInputs([...six, ref("ninth", 9)]))).toBe("unreadable")
    // Nine fields holding eight distinct images still read.
    expect((imagesOf(withInputs([...six, six[0]!])) as string[]).length).toBe(8)
  })

  test("a plan that names no image gives an empty list", () => {
    expect(imagesOf({})).toEqual([])
    expect(imagesOf({ steps: [], deploy: {} })).toEqual([])
  })
})

describe("R7: the names railpack prepare writes into a plan", () => {
  test("a plan's top-level secrets, the names it was given, read; so do each step's", () => {
    expect(imagesOf({ ...pinned(), secrets: ["API_URL"] })).toEqual(
      PINNED_IMAGES
    )
    expect(imagesOf({ ...pinned(), secrets: [] })).toEqual(PINNED_IMAGES)
  })
})

describe("the version this reading is of", () => {
  test("Railpack 0.44.0, the version zekno pins", () => {
    expect(PLAN_FORMAT_VERSION).toBe("0.44.0")
    const pin = JSON.parse(
      readFileSync(
        join(
          import.meta.dir,
          "../../../../apps/cli/src/railpack/railpack-release.json"
        ),
        "utf8"
      )
    ) as { version: string }
    // A new pin needs this reading made again from its plans first.
    expect(pin.version).toBe(PLAN_FORMAT_VERSION)
  })
})
