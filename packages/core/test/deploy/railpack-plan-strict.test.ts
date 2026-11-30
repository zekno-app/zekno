/**
 * Railpack's plan read strictly: its keys (specs/016-build-from-source,
 * T225; contracts/core.md CO15; pick 4 of 2026-12-01). Every key the plan
 * format of Railpack 0.44.0 allows at every depth, and no other. A key it
 * does not know, an `image` anywhere but the four fields, a known key in
 * another case, a key spelled twice: each is `"unreadable"`, so no field this
 * reading does not look at can name an image both zekno and the runner miss.
 * What each key may hold, and the bytes, are in
 * railpack-plan-values.test.ts. Hostile plans, made here from the pinned
 * plan.
 */
import { describe, expect, test } from "bun:test"

import {
  changed,
  commandsOf as commands,
  deployOf,
  HIDDEN as IMAGE,
  imagesOf,
  imagesOfText,
  type JsonObject,
  layersOf as layers,
  PINNED_IMAGES,
  stepNamed,
} from "../support/railpack-plan"

/**
 * A plan holding every key the format allows, each in its place: the
 * committed plan's, R7's top-level `secrets`, and every key `railpack schema`
 * gives at the same place of a plan.
 */
function everyKey(): JsonObject {
  const layer = { include: ["/a"], exclude: ["b"] }
  return {
    $schema: "https://schema.railpack.com",
    provider: "node",
    buildAptPackages: ["git"],
    packages: { node: "22" },
    caches: { npm: { directory: "/root/.npm", type: "shared" } },
    secrets: ["API_URL"],
    exclude: ["node_modules"],
    steps: [
      {
        name: "one",
        inputs: [
          { step: "two", ...layer },
          { image: PINNED_IMAGES[0]!, ...layer },
          { local: true, ...layer },
        ],
        commands: [
          { cmd: "npm ci", customName: "install" },
          { path: "/app/bin" },
          { src: "/a", dest: "/b", image: PINNED_IMAGES[1]! },
          { path: "/etc", name: "asset", mode: 420, customName: "file" },
        ],
        secrets: ["*"],
        assets: { asset: "text" },
        variables: { CI: "true" },
        caches: ["npm"],
        deployOutputs: [layer],
      },
    ],
    deploy: {
      aptPackages: ["libatomic1"],
      base: { image: PINNED_IMAGES[0]!, ...layer },
      inputs: [{ step: "one", ...layer }],
      startCommand: "npm start",
      variables: { NODE_ENV: "production" },
      paths: ["/app/bin"],
    },
  }
}

describe("every key the format allows, and no other", () => {
  test("a plan holding every key, each in its place, reads", () => {
    expect(imagesOf(everyKey())).toEqual(PINNED_IMAGES)
  })

  test("one unknown key at the top, in a step, in the deploy and in its base: unreadable", () => {
    for (const [where, change] of [
      ["the top", (plan) => (plan.zekno = 1)],
      ["a step", (plan) => (stepNamed(plan, "build").zekno = 1)],
      ["the deploy", (plan) => (deployOf(plan).zekno = 1)],
      [
        "the deploy's base",
        (plan) => ((deployOf(plan).base as JsonObject).zekno = 1),
      ],
      [
        "a step's input",
        (plan) => (layers(plan, "packages:mise")[0]!.zekno = 1),
      ],
      [
        "a deploy input",
        (plan) => ((deployOf(plan).inputs as JsonObject[])[0]!.zekno = 1),
      ],
      ["a command", (plan) => (commands(plan, "install")[0]!.zekno = 1)],
      [
        "a cache",
        (plan) => (((plan.caches as JsonObject).apt as JsonObject).zekno = 1),
      ],
      [
        "a deploy output",
        (plan) =>
          (stepNamed(plan, "build").deployOutputs = [
            { include: ["/"], zekno: 1 },
          ]),
      ],
    ] as const satisfies readonly [string, (plan: JsonObject) => void][])
      expect([where, changed(change)]).toEqual([where, "unreadable"])
  })

  test("a key named image anywhere but the four fields: unreadable", () => {
    for (const [where, change] of [
      ["the top", (plan) => (plan.image = IMAGE)],
      ["a step", (plan) => (stepNamed(plan, "build").image = IMAGE)],
      ["the deploy", (plan) => (deployOf(plan).image = IMAGE)],
      [
        "a cache",
        (plan) =>
          (((plan.caches as JsonObject).apt as JsonObject).image = IMAGE),
      ],
      [
        "a run command",
        (plan) => commands(plan, "install").push({ cmd: "true", image: IMAGE }),
      ],
      [
        "a path command",
        (plan) => commands(plan, "install").push({ path: "/x", image: IMAGE }),
      ],
      [
        "a file command",
        (plan) =>
          commands(plan, "install").push({
            path: "/x",
            name: "a",
            image: IMAGE,
          }),
      ],
      [
        "a deploy output",
        (plan) => (stepNamed(plan, "build").deployOutputs = [{ image: IMAGE }]),
      ],
      [
        "a step's input that names a step",
        (plan) => layers(plan, "install").push({ step: "build", image: IMAGE }),
      ],
      [
        "a local input",
        (plan) => layers(plan, "build").push({ local: true, image: IMAGE }),
      ],
      [
        "the deploy's base as a step and an image",
        (plan) =>
          (deployOf(plan).base = { step: "packages:mise", image: IMAGE }),
      ],
      [
        "an object in a cache's place",
        (plan) => (plan.caches = { x: { image: IMAGE } }),
      ],
    ] as const satisfies readonly [string, (plan: JsonObject) => void][])
      expect([where, changed(change)]).toEqual([where, "unreadable"])
  })

  test("a known key in another case, as Go's reader would match it: unreadable", () => {
    for (const [where, change] of [
      ["Image", (plan) => layers(plan, "install").push({ Image: IMAGE })],
      ["IMAGE", (plan) => (deployOf(plan).base = { IMAGE: IMAGE })],
      [
        "image and Image",
        (plan) =>
          (deployOf(plan).base = { image: PINNED_IMAGES[0]!, Image: IMAGE }),
      ],
      ["Steps", (plan) => (plan.Steps = [])],
      ["Deploy", (plan) => (plan.Deploy = {})],
      // The long s, which Go's case folding matches to s.
      ["ſteps", (plan) => (plan["ſteps"] = [])],
      ["Inputs", (plan) => (deployOf(plan).Inputs = [])],
    ] as const satisfies readonly [string, (plan: JsonObject) => void][])
      expect([where, changed(change)]).toEqual([where, "unreadable"])
  })

  test("a key of one place in another: unreadable", () => {
    for (const [where, change] of [
      [
        "startCommand in a step",
        (plan) => (stepNamed(plan, "build").startCommand = "x"),
      ],
      ["name in the deploy", (plan) => (deployOf(plan).name = "x")],
      ["include at the top", (plan) => (plan.include = [])],
      [
        "cmd in a layer",
        (plan) => layers(plan, "build").push({ step: "x", cmd: "y" }),
      ],
      [
        "src in a layer",
        (plan) => layers(plan, "build").push({ step: "x", src: "y" }),
      ],
      [
        "directory in a step",
        (plan) => (stepNamed(plan, "build").directory = "/"),
      ],
      ["assets in the deploy", (plan) => (deployOf(plan).assets = {})],
      [
        "aptPackages in a step",
        (plan) => (stepNamed(plan, "build").aptPackages = []),
      ],
      ["paths in a step", (plan) => (stepNamed(plan, "build").paths = [])],
      [
        "deployOutputs in the deploy",
        (plan) => (deployOf(plan).deployOutputs = []),
      ],
      [
        "provider in a step",
        (plan) => (stepNamed(plan, "build").provider = "node"),
      ],
      [
        "customName in a copy",
        (plan) =>
          commands(plan, "install").push({
            src: "a",
            dest: "b",
            customName: "c",
          }),
      ],
      [
        "customName in a path command",
        (plan) =>
          commands(plan, "install").push({ path: "/a", customName: "c" }),
      ],
    ] as const satisfies readonly [string, (plan: JsonObject) => void][])
      expect([where, changed(change)]).toEqual([where, "unreadable"])
  })

  test("__proto__ is a key like any other: unreadable where the format has no such key", () => {
    for (const text of [
      `{"__proto__":{"image":"${IMAGE}"}}`,
      `{"deploy":{"base":{"__proto__":{"image":"${IMAGE}"},"step":"a"}}}`,
      `{"deploy":{"variables":{"__proto__":{"image":"${IMAGE}"}}}}`,
      `{"steps":[{"name":"a","__proto__":[]}]}`,
    ])
      expect([text, imagesOfText(text)]).toEqual([text, "unreadable"])
  })
})

describe("a key spelled twice in one object", () => {
  test("unreadable, whichever value comes last and however the key is written", () => {
    const one = PINNED_IMAGES[0]!
    for (const text of [
      `{"deploy":{"base":{"image":"${one}","image":"${IMAGE}"}}}`,
      `{"deploy":{"base":{"image":"${IMAGE}","image":"${one}"}}}`,
      `{"deploy":{"base":{"image":"${one}","\\u0069mage":"${one}"}}}`,
      `{"steps":[],"steps":[{"name":"a","inputs":[{"image":"${IMAGE}"}]}]}`,
      `{"deploy":{"variables":{"A":"1","A":"2"}}}`,
      `{"caches":{"a":{"type":"shared"},"a":{"type":"locked"}}}`,
    ])
      expect([text, imagesOfText(text)]).toEqual([text, "unreadable"])
  })

  test("the same key in different objects is not spelled twice", () => {
    expect(
      imagesOfText(
        `{"steps":[{"name":"a","inputs":[{"image":"${PINNED_IMAGES[0]}"}]},{"name":"b","inputs":[{"image":"${PINNED_IMAGES[1]}"}]}],"deploy":{"variables":{"name":"x"}}}`
      )
    ).toEqual(PINNED_IMAGES)
    // A text value that reads as a key is not one.
    expect(
      imagesOfText(
        `{"deploy":{"startCommand":"image","variables":{"image":"\\"image\\""}}}`
      )
    ).toEqual([])
  })
})
