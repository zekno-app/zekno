/**
 * The settings of a Railpack build (specs/016-build-from-source, step 2;
 * contracts/cli.md CL1; data-model.md, "The settings' Build section";
 * tasks T239): `builder: railpack` read (F5 goes) and set, as G12 says it
 * from an image; and at `zekno settings set`, exit status 2, G21 for no
 * network, G49 for a Dockerfile or a stage, H16 for a build secret, and I38
 * for a plain variable named `RAILPACK_…` or `MISE_…` in any case (pick 3).
 * What the file sets that a Railpack build cannot take is read, and stops
 * the deploy (I36, H15, I37: test/ops/deploy-railpack.test.ts). Each line by
 * its id, and says its row's words (T243, T245).
 */
import { describe, expect, test } from "bun:test"

import { applyChange, parseSettingPath } from "../../src/settings/change"
import { checkSettings, isSettings } from "../../src/settings/schema"
import { settingsText } from "../../src/settings/text"
import type {
  Change,
  ServiceSettings,
  SettingPath,
  Settings,
} from "../../src/settings/types"
import { exitStatusOf, lineText } from "../../src/shared/build-lines"

const IMAGE = "ghcr.io/acme/web:1.4.2"

const app = (web: ServiceSettings): Settings => ({
  version: 1,
  services: [
    ["web", web],
    ["db", { image: "postgres:16" }],
  ],
})
const RAILPACK = app({ build: { builder: "railpack" }, port: 3000 })
const DOCKERFILE = app({ build: { builder: "dockerfile" }, port: 3000 })
const IMAGED = app({ image: IMAGE, port: 3000 })

const path = (text: string): SettingPath => {
  const parsed = parseSettingPath(text)
  if (!("service" in parsed)) throw new Error(`no setting ${text}`)
  return parsed
}

function change(settings: Settings, name: string, value?: string): Change {
  const got = applyChange(settings, path(name), value)
  if ("refused" in got) throw new Error(`refused: ${got.refused}`)
  return got
}

function refusal(settings: Settings, name: string, value?: string) {
  const got = applyChange(settings, path(name), value)
  if (!("refused" in got)) throw new Error("expected a refusal")
  return got
}

const web = (settings: Settings) => settings.services[0]![1]

describe("reading: builder railpack is read, F5 goes", () => {
  test("a Railpack service reads, with what a deploy then refuses kept as written", () => {
    const text = JSON.stringify({
      zekno: 1,
      services: {
        web: {
          build: {
            builder: "railpack",
            dockerfile: "Dockerfile",
            stage: "runner",
            network: "none",
            secrets: ["NPM_TOKEN"],
            timeout: 600,
          },
          variables: { plain: { RAILPACK_BUILD_CMD: "make" } },
        },
      },
    })
    const read = checkSettings(text, "zekno.app.json")
    expect(isSettings(read)).toBe(true)
    if (!isSettings(read)) return
    expect(web(read).build).toEqual({
      builder: "railpack",
      dockerfile: "Dockerfile",
      stage: "runner",
      network: "none",
      secrets: ["NPM_TOKEN"],
      timeout: 600,
    })
  })

  test("written back, it reads the same", () => {
    const read = checkSettings(settingsText(RAILPACK), "zekno.app.json")
    expect(read).toEqual(RAILPACK)
  })
})

describe("zekno settings set builder", () => {
  test("railpack on a service that runs an image: the image goes, one change line G12 that says Railpack", () => {
    const got = change(IMAGED, "web.builder", "railpack")
    expect(web(got.settings)).toEqual({
      build: { builder: "railpack" },
      port: 3000,
    })
    expect(got.line).toEqual({
      id: "G12",
      service: "web",
      image: IMAGE,
      dockerfile: "Railpack",
    })
  })

  test("from dockerfile to railpack and back: the builder changes, the rest stays", () => {
    const got = change(
      app({ build: { builder: "dockerfile", timeout: 600 } }),
      "web.builder",
      "railpack"
    )
    expect(web(got.settings).build).toEqual({
      builder: "railpack",
      timeout: 600,
    })
    expect(got.now).toBe("Dockerfile")
    expect(got.next).toBe("Railpack")
    expect(web(change(RAILPACK, "web.builder", "dockerfile").settings)).toEqual(
      { build: { builder: "dockerfile" }, port: 3000 }
    )
  })

  test("railpack on a Railpack service changes nothing (status 0); another word is G20's builder form", () => {
    expect(refusal(RAILPACK, "web.builder", "railpack").status).toBe(0)
    expect(refusal(DOCKERFILE, "web.builder", "nixpacks").line).toEqual({
      id: "G20",
      refused: "builder",
    })
  })

  test("an image set on a Railpack service: G13, from Railpack", () => {
    const got = change(RAILPACK, "web.image", IMAGE)
    expect(got.line).toEqual({
      id: "G13",
      service: "web",
      dockerfile: "Railpack",
      image: IMAGE,
    })
  })
})

describe("zekno settings set on a Railpack service: refused, exit status 2", () => {
  test.each([
    ["web.build-network", "none", { id: "G21", service: "web" }],
    [
      "web.dockerfile",
      "Dockerfile",
      { id: "G49", service: "web", setting: "dockerfile" },
    ],
    ["web.stage", "runner", { id: "G49", service: "web", setting: "stage" }],
    ["web.build-secrets", "NPM_TOKEN", { id: "H16", service: "web" }],
    [
      "web.plain.RAILPACK_BUILD_CMD",
      "make",
      { id: "I38", service: "web", name: "RAILPACK_BUILD_CMD" },
    ],
    [
      "web.plain.mise_env",
      "x",
      { id: "I38", service: "web", name: "mise_env" },
    ],
    [
      "web.variables.plain.Railpack_X",
      "x",
      { id: "I38", service: "web", name: "Railpack_X" },
    ],
  ] as const)("%s %s", (name, value, line) => {
    const got = refusal(RAILPACK, name, value)
    expect(got.status).toBe(2)
    expect(got.line).toEqual(line)
    expect(exitStatusOf(line.id)).toBe(2)
    // Its row's words (T243, T245; test/shared/build-words-step2.test.ts pins them against lines.md).
    expect(got.refused).toBe(lineText(line))
    expect(got.refused).not.toBe(line.id)
  })

  test("what a Railpack build may take is set as for any build", () => {
    expect(
      web(change(RAILPACK, "web.build-network", "internet").settings).build
    ).toEqual({ builder: "railpack", network: "internet" })
    expect(
      web(change(RAILPACK, "web.build-timeout", "600").settings).build
    ).toEqual({ builder: "railpack", timeout: 600 })
    expect(
      web(change(RAILPACK, "web.plain.API_URL", "https://x").settings).plain
    ).toEqual([["API_URL", "https://x"]])
    // A name that only holds RAILPACK_ later is any other name.
    expect(
      web(change(RAILPACK, "web.plain.MY_RAILPACK_X", "1").settings).plain
    ).toEqual([["MY_RAILPACK_X", "1"]])
  })

  test("what the file set before is unset, so a deploy can go on (I36)", () => {
    const set = app({
      build: { builder: "railpack", dockerfile: "Dockerfile", network: "none" },
    })
    expect(web(change(set, "web.dockerfile").settings).build).toEqual({
      builder: "railpack",
      network: "none",
    })
    expect(web(change(set, "web.build-network").settings).build).toEqual({
      builder: "railpack",
      dockerfile: "Dockerfile",
    })
  })

  test("on a Dockerfile service each is taken, RAILPACK_ names among them", () => {
    expect(
      web(change(DOCKERFILE, "web.plain.RAILPACK_BUILD_CMD", "make").settings)
        .plain
    ).toEqual([["RAILPACK_BUILD_CMD", "make"]])
    expect(
      web(change(DOCKERFILE, "web.build-network", "none").settings).build
    ).toEqual({ builder: "dockerfile", network: "none" })
    // A service that runs an image is today's: the name is a plain variable like any other.
    expect(web(change(IMAGED, "web.plain.MISE_X", "1").settings).plain).toEqual(
      [["MISE_X", "1"]]
    )
  })
})
