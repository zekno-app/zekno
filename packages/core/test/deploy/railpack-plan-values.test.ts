/**
 * Railpack's plan read strictly: what each key holds, and the bytes
 * (specs/016-build-from-source, T225; contracts/core.md CO15; pick 4 of
 * 2026-12-01). A layer is one of three forms and a command one of four,
 * each an object; each key holds the type the format gives it; an image
 * field holds a reference by digest that CO3 reads; the plan is at most
 * 256 KiB of UTF-8 holding one JSON object. Anything else is
 * `"unreadable"`. Its keys are in railpack-plan-strict.test.ts. Hostile
 * plans, made here from the pinned plan.
 */
import { describe, expect, test } from "bun:test"

import { railpackPlanImages } from "../../src/deploy/railpack-plan"
import { LIMITS } from "../../src/protocol/limits"
import {
  changed,
  commandsOf as commands,
  deployOf,
  fixtureBytes,
  HIDDEN as IMAGE,
  imagesOf,
  imagesOfText,
  type Json,
  type JsonObject,
  layersOf as layers,
  PINNED_IMAGES,
  stepNamed,
} from "../support/railpack-plan"

describe("what each key holds", () => {
  test("a layer is a step, an image or the local files, exactly one of them", () => {
    for (const layer of [
      { step: "a" },
      { image: IMAGE },
      { local: true },
      { local: false },
    ])
      expect([layer, imagesOf({ deploy: { base: layer } })]).not.toEqual([
        layer,
        "unreadable",
      ])
    for (const layer of [
      {},
      { include: ["."] },
      { step: "a", local: true },
      { step: "a", image: IMAGE },
      { image: IMAGE, local: true },
    ])
      expect([layer, imagesOf({ deploy: { base: layer } })]).toEqual([
        layer,
        "unreadable",
      ])
  })

  test("a command is a run, a path, a copy or a file, exactly one of them", () => {
    for (const command of [
      { path: "/a", cmd: "b" },
      { src: "/a" },
      { dest: "/a" },
      { name: "a" },
      { cmd: "a", name: "b" },
      {},
    ])
      expect([
        command,
        imagesOf({ steps: [{ name: "a", commands: [command] }] }),
      ]).toEqual([command, "unreadable"])
  })

  test("the forms a railpack.json may write as text are not a plan's: unreadable", () => {
    // The plan Railpack writes holds objects; how it would read a text here is not held by this reading.
    for (const [where, change] of [
      [
        "a step's input '.'",
        (plan) => (stepNamed(plan, "build").inputs as Json[]).push("."),
      ],
      [
        "a deploy input '...'",
        (plan) => (deployOf(plan).inputs as Json[]).push("..."),
      ],
      ["the deploy's base '.'", (plan) => (deployOf(plan).base = ".")],
      [
        "a command as text",
        (plan) =>
          (stepNamed(plan, "install").commands as Json[]).push("npm ci"),
      ],
    ] as const satisfies readonly [string, (plan: JsonObject) => void][])
      expect([where, changed(change)]).toEqual([where, "unreadable"])
  })

  test("each key holds what the format says, or the plan is unreadable", () => {
    for (const [where, change] of [
      ["steps not a list", (plan) => (plan.steps = {})],
      ["a step not an object", (plan) => (plan.steps as Json[]).push([])],
      ["a step with no name", (plan) => delete stepNamed(plan, "build").name],
      ["a step's name a number", (plan) => (stepNamed(plan, "build").name = 1)],
      ["inputs not a list", (plan) => (stepNamed(plan, "build").inputs = {})],
      [
        "include of numbers",
        (plan) => layers(plan, "build").push({ step: "a", include: [1] }),
      ],
      [
        "exclude as text",
        (plan) => layers(plan, "build").push({ step: "a", exclude: "x" }),
      ],
      [
        "local as text",
        (plan) => layers(plan, "build").push({ local: "true" }),
      ],
      [
        "a variable's value a number",
        (plan) => (deployOf(plan).variables = { A: 1 }),
      ],
      [
        "an asset's value null",
        (plan) => (stepNamed(plan, "packages:mise").assets = { a: null }),
      ],
      [
        "a cache of another type",
        (plan) => (plan.caches = { a: { type: "private" } }),
      ],
      [
        "a cache's directory a list",
        (plan) => (plan.caches = { a: { directory: [] } }),
      ],
      [
        "a file's mode as text",
        (plan) =>
          commands(plan, "install").push({
            path: "/a",
            name: "b",
            mode: "0644",
          }),
      ],
      [
        "a file's mode not whole",
        (plan) =>
          commands(plan, "install").push({ path: "/a", name: "b", mode: 1.5 }),
      ],
      [
        "a file's mode below 0",
        (plan) =>
          commands(plan, "install").push({ path: "/a", name: "b", mode: -1 }),
      ],
      ["secrets not a list", (plan) => (plan.secrets = "API_URL")],
      [
        "a step's secrets of numbers",
        (plan) => (stepNamed(plan, "build").secrets = [1]),
      ],
      ["$schema a number", (plan) => (plan.$schema = 1)],
      ["a provider not in the format", (plan) => (plan.provider = "nixpacks")],
      ["deploy a list", (plan) => (plan.deploy = [])],
      [
        "startCommand a list",
        (plan) => (deployOf(plan).startCommand = ["npm", "start"]),
      ],
      ["paths of objects", (plan) => (deployOf(plan).paths = [{}])],
      [
        "deploy outputs of text",
        (plan) => (stepNamed(plan, "build").deployOutputs = ["/"]),
      ],
    ] as const satisfies readonly [string, (plan: JsonObject) => void][])
      expect([where, changed(change)]).toEqual([where, "unreadable"])
  })
})

describe("the image fields hold a reference by digest that CO3 reads", () => {
  test("a tag, a name alone, a host Docker would guess, the reserved registry, anything but text: unreadable", () => {
    for (const image of [
      "ghcr.io/railwayapp/railpack-builder:mise-2026.11.12",
      "ghcr.io/railwayapp/railpack-builder",
      `library/node@sha256:${"a".repeat(64)}`,
      `node@sha256:${"a".repeat(64)}`,
      `zekno.invalid/web@sha256:${"a".repeat(64)}`,
      `ZEKNO.INVALID:5000/web@sha256:${"a".repeat(64)}`,
      `ghcr.io/Railway/x@sha256:${"a".repeat(64)}`,
      `ghcr.io/x@sha256:${"A".repeat(64)}`,
      `ghcr.io/x@sha512:${"a".repeat(128)}`,
      `ghcr.io/${"x".repeat(240)}@sha256:${"a".repeat(64)}`,
      ` ${PINNED_IMAGES[0]}`,
      "",
      1,
      null,
      true,
      [PINNED_IMAGES[0]!],
      { ref: PINNED_IMAGES[0]! },
    ] as Json[])
      for (const [field, plan] of [
        ["a step's input", { steps: [{ name: "a", inputs: [{ image }] }] }],
        [
          "a copy",
          {
            steps: [{ name: "a", commands: [{ src: "a", dest: "b", image }] }],
          },
        ],
        ["the deploy's base", { deploy: { base: { image } } }],
        ["a deploy input", { deploy: { inputs: [{ image }] } }],
      ] as const)
        expect([field, image, imagesOf(plan)]).toEqual([
          field,
          image,
          "unreadable",
        ])
  })
})

describe("the bytes: at most LIMITS.planBytes, UTF-8, one JSON object", () => {
  const encoder = new TextEncoder()
  const text = () => new TextDecoder().decode(fixtureBytes("plan.pinned.json"))

  test("256 KiB reads; 256 KiB and one byte do not", () => {
    expect(LIMITS.planBytes).toBe(256 * 1024)
    const plan = text()
    const at = (size: number) =>
      railpackPlanImages(encoder.encode(plan + " ".repeat(size - plan.length)))
    expect(at(LIMITS.planBytes)).toEqual(PINNED_IMAGES)
    expect(at(LIMITS.planBytes + 1)).toBe("unreadable")
  })

  test("bytes that are not UTF-8, or start with a byte order mark: unreadable", () => {
    const bytes = fixtureBytes("plan.pinned.json")
    const at = bytes.indexOf("n".charCodeAt(0), 40)
    for (const wrong of [
      [0xff],
      [0xc0, 0xaf],
      [0xed, 0xa0, 0x80],
      [0xe2, 0x82],
    ]) {
      const changed = new Uint8Array([
        ...bytes.subarray(0, at),
        ...wrong,
        ...bytes.subarray(at + 1),
      ])
      expect([wrong, railpackPlanImages(changed)]).toEqual([
        wrong,
        "unreadable",
      ])
    }
    expect(
      railpackPlanImages(new Uint8Array([0xef, 0xbb, 0xbf, ...bytes]))
    ).toBe("unreadable")
  })

  test("text that is not one JSON object: unreadable", () => {
    for (const wrong of [
      "",
      " ",
      "{",
      "not a plan",
      `${text()},`,
      `${text()}{}`,
      `${text()}\u0000`,
      '{"steps":[],}',
      "{'steps':[]}",
      "[]",
      '"plan"',
      "1",
      "null",
      "true",
      `[${text()}]`,
    ])
      expect([wrong.slice(0, 20), imagesOfText(wrong)]).toEqual([
        wrong.slice(0, 20),
        "unreadable",
      ])
  })

  test("anything but bytes: unreadable", () => {
    for (const wrong of [text(), null, undefined, [123, 125], {}, 1])
      expect(railpackPlanImages(wrong as unknown as Uint8Array)).toBe(
        "unreadable"
      )
  })

  test("a value nested deep in a key the format allows: unreadable, without running out of stack", () => {
    const deep = (depth: number) =>
      `{"deploy":{"variables":{"A":${"[".repeat(depth)}${"]".repeat(depth)}}}}`
    expect(imagesOfText(deep(10))).toBe("unreadable")
    expect(imagesOfText(deep(120_000))).toBe("unreadable")
  })
})
