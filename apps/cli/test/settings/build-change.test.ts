/**
 * `zekno settings set` and `unset` for the Build section
 * (specs/016-build-from-source, contracts/cli.md CL1, "Keys" and "Values
 * refused by set"; FR-011, FR-071b; tasks T112, T146): each key set and
 * unset, each refusal by its line, its words and its exit status, G12 and
 * G13 one change line labelled `source`, and nothing written on a refusal.
 * The words are pinned against lines.md in build-setting-words.test.ts; a
 * rule with no row yet (T156) is still said by its id.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { WrongInput } from "../../src/cli/errors"
import { prepareSettingChange } from "../../src/ops/settings"
import { ownRefusedText } from "../../src/settings/build-fault-words"
import { applyChange, parseSettingPath } from "../../src/settings/change"
import { settingsText } from "../../src/settings/text"
import type {
  Change,
  ServiceSettings,
  SettingPath,
  Settings,
} from "../../src/settings/types"
import {
  BuildValueRefused,
  exitStatusOf,
  lineText,
} from "../../src/shared/build-lines"

const IMAGE = "ghcr.io/acme/web:1.4.2"

/** An app of `web` and `db`, `web` as given. */
const app = (web: ServiceSettings): Settings => ({
  version: 1,
  services: [
    ["web", web],
    ["db", { image: "postgres:16" }],
  ],
})
const BUILT = app({ build: { builder: "dockerfile" }, port: 3000 })
const IMAGED = app({ image: IMAGE, port: 3000 })

const path = (text: string): SettingPath => {
  const parsed = parseSettingPath(text)
  if (!("service" in parsed)) throw new Error(`no setting ${text}`)
  return parsed
}

/** The change, or the test fails with the refusal. */
function change(
  settings: Settings,
  name: string,
  value: string | undefined,
  settingsFile?: string
): Change {
  const got = applyChange(settings, path(name), value, undefined, settingsFile)
  if ("refused" in got) throw new Error(`refused: ${got.refused}`)
  return got
}

/** The refusal, or the test fails. */
function refusal(
  settings: Settings,
  name: string,
  value: string | undefined,
  settingsFile?: string
) {
  const got = applyChange(settings, path(name), value, undefined, settingsFile)
  if (!("refused" in got)) throw new Error("expected a refusal")
  return got
}

const web = (settings: Settings): ServiceSettings =>
  settings.services.find(([name]) => name === "web")![1]

describe("parseSettingPath: the keys of the Build section, with and without their place in the file", () => {
  test("every key", () => {
    for (const [short, long, key] of [
      ["web.root", "web.source.root", "root"],
      ["web.include", "web.source.include", "include"],
      ["web.builder", "web.build.builder", "builder"],
      ["web.dockerfile", "web.build.dockerfile", "dockerfile"],
      ["web.stage", "web.build.stage", "stage"],
      ["web.build-timeout", "web.build.timeout", "build-timeout"],
      ["web.build-network", "web.build.network", "build-network"],
      // Step 1b (T200).
      ["web.build-secrets", "web.build.secrets", "build-secrets"],
    ] as const) {
      expect(parseSettingPath(short)).toEqual({ service: "web", key })
      expect(parseSettingPath(long)).toEqual({ service: "web", key })
    }
  })

  test("G18: a setting not known; G19: `web.build`, today's later setting; both exit status 2", () => {
    for (const [text, id] of [
      ["web.memroy", "G18"],
      ["web.build-secret", "G18"],
      ["nodot", "G18"],
      ["web.build", "G19"],
      ["web.source.build", "G19"],
    ] as const) {
      let thrown: unknown
      try {
        parseSettingPath(text)
      } catch (error) {
        thrown = error
      }
      expect(thrown).toBeInstanceOf(BuildValueRefused)
      expect(thrown).toBeInstanceOf(WrongInput)
      expect((thrown as BuildValueRefused).line).toEqual({ id })
      // G19 says the G18 sentence (T146).
      expect((thrown as Error).message).toStartWith(
        "There is no such setting. The settings are image, root, builder, "
      )
      expect(exitStatusOf(id)).toBe(2)
    }
    expect(parseSettingPath("web.replicas")).toEqual({ later: "replicas" })
  })
})

describe("each key set and unset on a built service", () => {
  test("root, include, dockerfile, stage, build-timeout and build-network: set, then unset", () => {
    for (const [name, value, field] of [
      ["web.root", "apps/web", { root: "apps/web" }],
      [
        "web.include",
        "certs/server.key, .env",
        { include: ["certs/server.key", ".env"] },
      ],
      [
        "web.dockerfile",
        "docker/web.Dockerfile",
        {
          build: { builder: "dockerfile", dockerfile: "docker/web.Dockerfile" },
        },
      ],
      [
        "web.stage",
        "runner",
        { build: { builder: "dockerfile", stage: "runner" } },
      ],
      [
        "web.build-timeout",
        "3600",
        { build: { builder: "dockerfile", timeout: 3600 } },
      ],
      [
        "web.build-network",
        "none",
        { build: { builder: "dockerfile", network: "none" } },
      ],
    ] as const) {
      const set = change(BUILT, name, value)
      expect({ name, web: web(set.settings) }).toEqual({
        name,
        web: { build: { builder: "dockerfile" }, port: 3000, ...field },
      })
      // The other service is as it was.
      expect(set.settings.services[1]).toEqual(BUILT.services[1]!)
      const unset = change(set.settings, name, undefined)
      expect({ name, web: web(unset.settings) }).toEqual({
        name,
        web: web(BUILT),
      })
    }
  })

  test("each change's label is its row's (G1 to G8, G14), its values as G10 reads them, a setting not set by its row's words (T146)", () => {
    const timeout = change(BUILT, "web.build-timeout", "3600")
    expect([timeout.label, timeout.now, timeout.next]).toEqual([
      "build time limit",
      "30 minutes",
      "60 minutes",
    ])
    expect(change(BUILT, "web.build-timeout", "90").next).toBe("90 seconds")
    const root = change(BUILT, "web.root", "..")
    expect([root.label, root.now, root.next]).toEqual([
      "root directory",
      ". (the folder of zekno.app.json)",
      "..",
    ])
    expect(change(BUILT, "web.include", ".env").label).toBe(
      "files sent although they look like secrets"
    )
    const dockerfile = change(BUILT, "web.dockerfile", "docker/web.Dockerfile")
    expect([dockerfile.label, dockerfile.now, dockerfile.next]).toEqual([
      "Dockerfile path",
      "Dockerfile",
      "docker/web.Dockerfile",
    ])
    const network = change(BUILT, "web.build-network", "none")
    expect([network.label, network.now, network.next]).toEqual([
      "build network",
      "internet",
      "none",
    ])
    const stage = change(BUILT, "web.stage", "runner")
    expect([stage.label, stage.now]).toEqual([
      "Dockerfile stage",
      "the last stage",
    ])
  })

  test("the same value, and a setting not set, write nothing: exit status 0, as today", () => {
    expect(refusal(BUILT, "web.builder", "dockerfile")).toMatchObject({
      status: 0,
    })
    expect(refusal(BUILT, "web.stage", undefined)).toMatchObject({ status: 0 })
    const staged = change(BUILT, "web.stage", "runner").settings
    expect(refusal(staged, "web.stage", "runner")).toMatchObject({ status: 0 })
  })

  test("G17: the builder of a service with no image cannot be unset", () => {
    expect(refusal(BUILT, "web.builder", undefined)).toEqual({
      refused:
        "A service needs an image or a build, so build.builder cannot be unset. To run an image instead, run `zekno settings set web.image <image>`.",
      status: 2,
      line: { id: "G17", service: "web" },
    })
  })
})

describe("G12 and G13: one change line from an image to a build, and back", () => {
  test("G12: `set web.builder dockerfile` on a service that runs an image replaces the image", () => {
    const got = change(IMAGED, "web.builder", "dockerfile")
    expect(got.line).toEqual({
      id: "G12",
      service: "web",
      image: IMAGE,
      dockerfile: "Dockerfile",
    })
    expect(web(got.settings)).toEqual({
      build: { builder: "dockerfile" },
      port: 3000,
    })
    expect([got.label, got.now, got.next]).toEqual([
      "source",
      IMAGE,
      "built with Dockerfile",
    ])
  })

  test("G13: `set web.image <ref>` on a built service replaces the build, its root and its files to include", () => {
    const built = app({
      root: "apps/web",
      include: [".env"],
      build: { builder: "dockerfile", dockerfile: "web.Dockerfile" },
      port: 3000,
    })
    const got = change(built, "web.image", IMAGE)
    expect(got.line).toEqual({
      id: "G13",
      service: "web",
      dockerfile: "web.Dockerfile",
      image: IMAGE,
    })
    expect(web(got.settings)).toEqual({ image: IMAGE, port: 3000 })
    expect([got.label, got.now, got.next]).toEqual([
      "source",
      "built with web.Dockerfile",
      IMAGE,
    ])
  })

  test("both read back and write as one file a deploy reads", () => {
    for (const got of [
      change(IMAGED, "web.builder", "dockerfile"),
      change(BUILT, "web.image", IMAGE),
    ])
      expect(settingsText(got.settings)).not.toContain('"image": "zekno')
  })
})

describe("refused values, exit status 2, each by its line and words", () => {
  // Step 2 (T239): railpack is a builder, so G20's `railpack` form is no longer said (build-railpack.test.ts).
  test("G20's forms of step 1", () => {
    for (const [name, value, refused] of [
      ["web.builder", "nixpacks", "builder"],
      ["web.dockerfile", "../Dockerfile", "dockerfile"],
      ["web.dockerfile", "/srv/Dockerfile", "dockerfile"],
      ["web.dockerfile", "x".repeat(256), "dockerfile"],
      ["web.stage", "-runner", "stage"],
      ["web.build-timeout", "0", "build-timeout"],
      ["web.build-timeout", "7201", "build-timeout"],
      ["web.build-timeout", "30m", "build-timeout"],
      ["web.build-network", "host", "build-network"],
      ["web.root", "/srv/app", "root"],
      ["web.root", "a\\b", "root"],
    ] as const)
      expect({ name, value, got: refusal(BUILT, name, value) }).toEqual({
        name,
        value,
        got: {
          refused: lineText({ id: "G20", refused }),
          status: 2,
          line: { id: "G20", refused },
        },
      })
    expect(refusal(BUILT, "web.build-network", "host").refused).toBe(
      "That is not a build network. Use internet or none."
    )
    expect(exitStatusOf("G20")).toBe(2)
  })

  test("G20's form for an image under zekno.invalid, any case, any port, in its words (T153); an image that is no reference stays today's", () => {
    for (const image of ["zekno.invalid/web:1", "ZEKNO.INVALID:5000/web"])
      expect(refusal(IMAGED, "web.image", image)).toEqual({
        refused:
          "That is not an image name you can set. zekno.invalid is reserved for the images zekno builds.",
        status: 2,
        line: { id: "G20", refused: "image" },
      })
    const notReference = refusal(IMAGED, "web.image", "Not An Image")
    expect(notReference.status).toBe(2)
    expect(notReference).not.toHaveProperty("line")
  })

  test("G16: the image of a service with no build cannot be unset, also for an app that does not build", () => {
    expect(refusal(IMAGED, "web.image", undefined)).toEqual({
      refused:
        "A service needs an image or a build, so source.image cannot be unset. To build it instead, run `zekno settings set web.builder dockerfile`.",
      status: 2,
      line: { id: "G16", service: "web" },
    })
  })

  test("include: more than 64 paths, a path twice, not relative or outside the root: ids of their own, said by C41, C42 and C40 (T156)", () => {
    const many = Array.from({ length: 65 }, (_, at) => `k${at}.pem`).join(",")
    for (const [value, id] of [
      [many, "include_too_many"],
      [".env, .env", "include_twice"],
      ["../.env", "include_form"],
      ["/etc/passwd", "include_form"],
      ["certs/./x.key", "include_form"],
      ["", "include_form"],
      [".env,", "include_form"],
    ] as const)
      expect({ value, got: refusal(BUILT, "web.include", value) }).toEqual({
        value,
        got: {
          refused: ownRefusedText({ id, service: "web" }),
          status: 2,
          line: { id, service: "web" },
        },
      })
  })

  test("a setting of the Build section on a service with no build: an id of its own, said by C39 (T156)", () => {
    for (const [name, value, setting] of [
      ["web.root", ".", "root"],
      ["web.include", ".env", "include"],
      ["web.dockerfile", "Dockerfile", "dockerfile"],
      ["web.stage", "runner", "stage"],
      ["web.build-timeout", "60", "build-timeout"],
      ["web.build-network", "none", "build-network"],
    ] as const)
      expect({ name, got: refusal(IMAGED, name, value) }).toEqual({
        name,
        got: {
          refused: ownRefusedText({
            id: "needs_build",
            service: "web",
            setting,
          }),
          status: 2,
          line: { id: "needs_build", service: "web", setting },
        },
      })
  })

  test("a root beyond its reach, or through a link out, checked by build-reach.ts: G20's root form", () => {
    const base = realpathSync(mkdtempSync(join(tmpdir(), "zekno-build-set-")))
    try {
      const project = join(base, "project")
      mkdirSync(join(project, "app"), { recursive: true })
      mkdirSync(join(base, "outside"))
      symlinkSync(join(base, "outside"), join(project, "out"))
      const file = join(project, "zekno.app.json")
      expect(change(BUILT, "web.root", "app", file).settings).toBeTruthy()
      for (const root of ["..", "out"])
        expect(refusal(BUILT, "web.root", root, file)).toEqual({
          refused:
            "That is not a root directory. Use a folder inside this git repository, such as . or apps/web.",
          status: 2,
          line: { id: "G20", refused: "root" },
        })
    } finally {
      rmSync(base, { recursive: true, force: true })
    }
  })
})

describe("nothing is written on a refusal", () => {
  let cwd: string
  let home: string
  beforeEach(() => {
    cwd = realpathSync(mkdtempSync(join(tmpdir(), "zekno-build-set-cwd-")))
    home = mkdtempSync(join(tmpdir(), "zekno-build-set-home-"))
  })
  afterEach(() => {
    rmSync(cwd, { recursive: true, force: true })
    rmSync(home, { recursive: true, force: true })
  })

  test("each refusal leaves the file byte for byte, with exit status 2 (WrongInput)", () => {
    const text = settingsText(BUILT)
    const file = join(cwd, "zekno.app.json")
    writeFileSync(file, text)
    // Each refusal's text: its row's words (T146; C39 and C42 since T156).
    const G18 = lineText({ id: "G18" })
    for (const [name, value, unset, id] of [
      [
        "web.builder",
        "nixpacks",
        false,
        lineText({ id: "G20", refused: "builder" }),
      ],
      // A root beyond its reach, checked against the file the command reads (build-reach.ts).
      ["web.root", "..", false, lineText({ id: "G20", refused: "root" })],
      ["web.builder", undefined, true, lineText({ id: "G17", service: "web" })],
      [
        "web.include",
        ".env,.env",
        false,
        "That change cannot be written. web, source.include: a path is there twice.",
      ],
      [
        "db.root",
        ".",
        false,
        "db runs an image, so source.root cannot be set. To build it instead, run `zekno settings set db.builder dockerfile`.",
      ],
      ["db.image", undefined, true, lineText({ id: "G16", service: "db" })],
      ["web.nope", "x", false, G18],
      ["web.build", "x", false, G18],
    ] as const) {
      let thrown: unknown
      try {
        prepareSettingChange({ cwd, home }, name, value, unset)
      } catch (error) {
        thrown = error
      }
      expect({ name, wrongInput: thrown instanceof WrongInput }).toEqual({
        name,
        wrongInput: true,
      })
      expect((thrown as Error).message).toBe(id)
      expect(readFileSync(file, "utf8")).toBe(text)
    }
  })
})
