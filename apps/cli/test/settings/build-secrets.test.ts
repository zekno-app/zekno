/**
 * Build secrets in the settings (specs/016-build-from-source, step 1b;
 * contracts/cli.md CL1; data-model.md, `build.secrets`; FR-037a, FR-037b;
 * tasks T200): `zekno settings set` and `unset` of `<service>.build-secrets`,
 * the whole list comma-separated; each refusal by its id and exit status,
 * H11 and H14 at `set` (status 2), C31 when the file is read (status 1);
 * the value read back as the file holds it, in the Build section (G9), its
 * row on the settings screen (J16), piped (G11) and in the file zekno
 * writes. H11, H14 and C31 are said in their rows' words (T203), each on
 * one line with no terminal, as board `BuildSecrets` draws them. H1, G7,
 * G9, G11 and G18 are pinned word for word against lines.md
 * (test/support/build-rows.ts). A temporary folder and
 * `ZEKNO_HOME`; no keychain, no server, no secret value.
 */
import { describe, expect, test } from "bun:test"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { type Build, builtImageName } from "@workspace/core"

import { buildRows } from "../../src/settings/build-rows"
import { composeText, deployedSettings } from "../../src/settings/compose"
import { checkSettings, isSettings } from "../../src/settings/schema"
import type { ServiceSettings, Settings } from "../../src/settings/types"
import { exitStatusOf, lineText } from "../../src/shared/build-lines"
import { pins } from "../support/build-rows"
import { machine } from "../support/helpers"
import { shows, terminal } from "../support/terminal"

type Machine = ReturnType<typeof machine>

/** A settings file of one built service, `web`, with `build` added to its Build section. */
const fileOf = (build: Record<string, unknown> = {}): string =>
  `${JSON.stringify(
    {
      zekno: 1,
      services: {
        web: {
          build: { builder: "dockerfile", ...build },
          networking: { port: 3000 },
        },
        db: { source: { image: "postgres:17" } },
      },
    },
    null,
    2
  )}\n`

/** A machine whose folder holds that settings file. */
function folder(build: Record<string, unknown> = {}): Machine {
  const m = machine()
  writeFileSync(join(m.project, "zekno.app.json"), fileOf(build))
  return m
}

const settingsText = (m: Machine): string =>
  readFileSync(join(m.project, "zekno.app.json"), "utf8")

/** The Build section the file holds now for `web`. */
const buildOf = (m: Machine): Record<string, unknown> =>
  (
    JSON.parse(settingsText(m)) as {
      services: { web: { build: Record<string, unknown> } }
    }
  ).services.web.build

/** Runs `zekno <args>` with no terminal, with what it wrote. */
async function piped(m: Machine, ...args: string[]) {
  m.out.length = 0
  m.err.length = 0
  const code = await m.zekno(...args)
  return { code, out: [...m.out], err: [...m.err] }
}

/** 33 names, one past the bound (data-model.md). */
const MANY = Array.from({ length: 33 }, (_, at) => `TOKEN_${at}`)

describe("set and unset (H1, G15)", () => {
  test("set: H1's change line, the name written under build, and no answer kept: --yes writes the setting only", async () => {
    const m = folder()
    const run = await piped(
      m,
      "settings",
      "set",
      "web.build-secrets",
      "NPM_TOKEN",
      "--yes"
    )
    expect(run.code).toBe(0)
    expect(run.out[0]).toBe("web · build secrets  none → NPM_TOKEN")
    pins("H1", run.out[0]!)
    expect(buildOf(m)).toEqual({
      builder: "dockerfile",
      secrets: ["NPM_TOKEN"],
    })
    // The file is in zekno's form, the list last in the Build section.
    expect(settingsText(m)).toContain(
      '"build": { "builder": "dockerfile", "secrets": ["NPM_TOKEN"] },'
    )
    // FR-037f: naming a secret for a build is not the yes to give it, and no option gives it.
    expect(existsSync(join(m.home, "agreed.json"))).toBe(false)
  })

  test("the whole list, comma-separated, spaces around each name dropped; its place in the file names it too", async () => {
    const m = folder({ secrets: ["NPM_TOKEN"] })
    const run = await piped(
      m,
      "settings",
      "set",
      "web.build.secrets",
      " NPM_TOKEN , SENTRY_AUTH ",
      "--yes"
    )
    expect(run.code).toBe(0)
    expect(run.out[0]).toBe(
      "web · build secrets  NPM_TOKEN → NPM_TOKEN, SENTRY_AUTH"
    )
    expect(buildOf(m).secrets).toEqual(["NPM_TOKEN", "SENTRY_AUTH"])
  })

  test("the same list again changes nothing, exit status 0 (CS8)", async () => {
    const m = folder({ secrets: ["NPM_TOKEN"] })
    const before = settingsText(m)
    const run = await piped(
      m,
      "settings",
      "set",
      "web.build-secrets",
      "NPM_TOKEN",
      "--yes"
    )
    expect(run.code).toBe(0)
    expect(settingsText(m)).toBe(before)
  })

  test("unset: the list goes, its change line ends in none; unset again is CS16, exit status 0", async () => {
    const m = folder({ secrets: ["NPM_TOKEN", "SENTRY_AUTH"] })
    const run = await piped(
      m,
      "settings",
      "unset",
      "web.build-secrets",
      "--yes"
    )
    expect(run.code).toBe(0)
    expect(run.out[0]).toBe(
      "web · build secrets  NPM_TOKEN, SENTRY_AUTH → none"
    )
    expect(buildOf(m)).toEqual({ builder: "dockerfile" })
    const again = await piped(
      m,
      "settings",
      "unset",
      "web.build-secrets",
      "--yes"
    )
    expect(again.code).toBe(0)
    expect(buildOf(m)).toEqual({ builder: "dockerfile" })
  })
})

describe("refused by set, exit status 2, the file unchanged", () => {
  /** Runs one refused `set` of `web.build-secrets` and checks the file stayed as it was. */
  async function refused(m: Machine, value: string, service = "web") {
    const before = settingsText(m)
    const run = await piped(
      m,
      "settings",
      "set",
      `${service}.build-secrets`,
      value,
      "--yes"
    )
    expect(settingsText(m)).toBe(before)
    return run
  }

  test("H11: a credential name, whatever the case of its letters (FR-037b)", async () => {
    for (const name of [
      "GIT_AUTH_TOKEN",
      "git_auth_header",
      "HTTP_AUTH_TOKEN_github_com",
      "http_auth_header_registry",
    ]) {
      const run = await refused(folder(), `NPM_TOKEN,${name}`)
      expect({ name, code: run.code, err: run.err }).toEqual({
        name,
        code: 2,
        err: [lineText({ id: "H11", name })],
      })
    }
    const run = await refused(folder(), "GIT_AUTH_TOKEN")
    expect(run.err).toEqual([
      "GIT_AUTH_TOKEN cannot be given to a build: the builder would send it to the hosts it fetches from. Set it under another name.",
    ])
    expect(exitStatusOf("H11")).toBe(2)
  })

  test("a name that only looks like one is a build secret like any other", async () => {
    const m = folder()
    for (const name of ["GIT_AUTH_TOKENS", "MY_GIT_AUTH_TOKEN", "HTTP_AUTH"]) {
      const run = await piped(
        m,
        "settings",
        "set",
        "web.build-secrets",
        name,
        "--yes"
      )
      expect({ name, code: run.code }).toEqual({ name, code: 0 })
      expect(buildOf(m).secrets).toEqual([name])
    }
  })

  test("H14: 33 names; 32 is written", async () => {
    const run = await refused(folder(), MANY.join(","))
    expect(run).toMatchObject({
      code: 2,
      err: [lineText({ id: "H14", service: "web" })],
    })
    expect(run.err).toEqual([
      "That change cannot be written. web, build.secrets: at most 32 names.",
    ])
    expect(exitStatusOf("H14")).toBe(2)
    const m = folder()
    expect(
      (
        await piped(
          m,
          "settings",
          "set",
          "web.build-secrets",
          MANY.slice(0, 32).join(","),
          "--yes"
        )
      ).code
    ).toBe(0)
    expect(buildOf(m).secrets).toEqual(MANY.slice(0, 32))
  })

  test("a name that is not a secret's name, an empty one, or a name twice: ids of their own, said by H22 and H23 (T156)", async () => {
    const form =
      "That is not a list of secret names. A secret name uses letters, digits and underscore, does not start with a digit, and is at most 128 characters."
    const twice =
      "That change cannot be written. web, build.secrets: a name is there twice."
    for (const [value, said] of [
      ["1NPM", form],
      ["NPM-TOKEN", form],
      ["NPM_TOKEN,", form],
      [`${"A".repeat(129)}`, form],
      ["NPM_TOKEN, NPM_TOKEN", twice],
    ] as const) {
      const run = await refused(folder(), value)
      expect({ value, code: run.code, err: run.err }).toEqual({
        value,
        code: 2,
        err: [said],
      })
    }
  })

  test("a service with no build: needs_build, as every setting of the Build section, said by C39 (T156)", async () => {
    const run = await refused(folder(), "NPM_TOKEN", "db")
    expect(run).toMatchObject({
      code: 2,
      err: [
        "db runs an image, so build.secrets cannot be set. To build it instead, run `zekno settings set db.builder dockerfile`.",
      ],
    })
  })
})

describe("read from the file, exit status 1", () => {
  test("C31: more than 32 names, at `zekno settings` and `zekno settings compose`", async () => {
    const m = folder({ secrets: MANY })
    for (const args of [["settings"], ["settings", "compose"]]) {
      const run = await piped(m, ...args)
      expect({ args, code: run.code, err: run.err }).toEqual({
        args,
        code: 1,
        err: [lineText({ id: "C31", file: "zekno.app.json", service: "web" })],
      })
      expect(run.err).toEqual([
        "zekno.app.json could not be read as settings. web, build.secrets: at most 32 names.",
      ])
    }
    expect(exitStatusOf("C31")).toBe(1)
  })

  test("a list that is not of names, an empty name, or a name twice: H22 and H23 (T156)", async () => {
    const form =
      'zekno.app.json could not be read as settings. web, build.secrets: use a list of secret names, such as ["NPM_TOKEN"]. A name uses letters, digits and underscore, does not start with a digit, and is at most 128 characters.'
    const twice =
      "zekno.app.json could not be read as settings. web, build.secrets: a name is there twice."
    for (const [secrets, said] of [
      ["NPM_TOKEN", form],
      [["NPM-TOKEN"], form],
      [[""], form],
      [[7], form],
      [["NPM_TOKEN", "NPM_TOKEN"], twice],
    ] as const) {
      const run = await piped(folder({ secrets }), "settings")
      expect({ secrets, code: run.code, err: run.err }).toEqual({
        secrets,
        code: 1,
        err: [said],
      })
    }
  })

  test("a credential name reads, so the file can be shown and changed: the deploy refuses it (H10)", async () => {
    const m = folder({ secrets: ["GIT_AUTH_TOKEN"] })
    expect((await piped(m, "settings")).code).toBe(0)
    expect(
      (await piped(m, "settings", "unset", "web.build-secrets", "--yes")).code
    ).toBe(0)
    expect(buildOf(m).secrets).toBeUndefined()
  })

  test("an empty list is left out, as the file's other lists are", () => {
    const checked = checkSettings(fileOf({ secrets: [] }), "zekno.app.json")
    expect(isSettings(checked)).toBe(true)
    if (isSettings(checked))
      expect(checked.services[0]![1].build).toEqual({ builder: "dockerfile" })
  })
})

describe("read back (G9, G11, J16)", () => {
  test("piped: one line, the names joined with `,` as the file holds them (G11)", async () => {
    const m = folder({ secrets: ["NPM_TOKEN"] })
    const run = await piped(m, "settings")
    expect(run.code).toBe(0)
    expect(run.out).toContain("web\tbuild.secrets\tNPM_TOKEN")
    pins("G11", "web<TAB>build.secrets<TAB>NPM_TOKEN")
    const two = await piped(
      folder({ secrets: ["NPM_TOKEN", "SENTRY_AUTH"] }),
      "settings"
    )
    expect(two.out).toContain("web\tbuild.secrets\tNPM_TOKEN,SENTRY_AUTH")
  })

  test("with --json, the same facts", async () => {
    const run = await piped(
      folder({ secrets: ["NPM_TOKEN"] }),
      "settings",
      "--json"
    )
    expect(run.code).toBe(0)
    expect(JSON.stringify(JSON.parse(run.out[0]!))).toContain("NPM_TOKEN")
  })

  test("at a terminal: the secrets row last in the Build section, with lines.md's example (G9)", async () => {
    const m = machine()
    writeFileSync(
      join(m.project, "zekno.app.json"),
      `${JSON.stringify({
        zekno: 1,
        services: {
          web: {
            source: { root: "." },
            build: {
              builder: "dockerfile",
              dockerfile: "Dockerfile",
              stage: "runner",
              timeout: 3600,
              secrets: ["NPM_TOKEN"],
            },
            networking: { port: 3000 },
          },
        },
      })}\n`
    )
    const t = terminal(100, 30)
    m.deps.ui = t.ui
    expect(await m.zekno("settings")).toBe(0)
    await shows(t, "  Networking    port        3000, not published")
    const lines = t.lines()
    const at = lines.indexOf("  Build         builder     Dockerfile")
    expect(lines.slice(at, at + 6)).toEqual([
      "  Build         builder     Dockerfile",
      "                dockerfile  Dockerfile",
      "                stage       runner",
      "                time limit  60 minutes",
      "                secrets     NPM_TOKEN",
      "  Networking    port        3000, not published",
    ])
    pins("G9", lines[at + 4]!.trim())
    await t.ui.close()
  })
})

describe("changed, not deployed: the names compared with the build signed, in any order", () => {
  const service = (secrets?: string[]): ServiceSettings => ({
    build: { builder: "dockerfile", ...(secrets ? { secrets } : {}) },
  })
  const deployed = (secrets?: string[]): Settings => ({
    version: 1,
    services: [["web", service(secrets)]],
  })
  const marked = (now?: string[], then?: string[]) =>
    buildRows(["web", service(now)], deployed(then), false).find(
      (row) => row.path.key === "build-secrets"
    )?.changed

  test("the same names, in another order: not marked, since the build signs them sorted", () => {
    expect(
      marked(["SENTRY_AUTH", "NPM_TOKEN"], ["NPM_TOKEN", "SENTRY_AUTH"])
    ).toBeUndefined()
  })

  test("a name added, taken off, or all of them: marked, with what was deployed", () => {
    expect(marked(["NPM_TOKEN", "SENTRY_AUTH"], ["NPM_TOKEN"])).toEqual({
      was: "NPM_TOKEN",
    })
    expect(marked(["NPM_TOKEN"], ["NPM_TOKEN", "SENTRY_AUTH"])).toEqual({
      was: "NPM_TOKEN, SENTRY_AUTH",
    })
    expect(marked(undefined, ["NPM_TOKEN"])).toEqual({ was: "NPM_TOKEN" })
    expect(marked(["NPM_TOKEN"], undefined)).toEqual({})
  })
})

test("a deploy's build read back from this machine's history holds its secrets, as signed", () => {
  const key = "c".repeat(64)
  const build: Build = {
    key,
    pack: { hash: "d".repeat(64), size: 10, chunks: ["e".repeat(64)] },
    builder: { name: "dockerfile", dockerfile: "Dockerfile", target: null },
    args: [],
    secrets: ["NPM_TOKEN", "SENTRY_AUTH"],
    network: "default",
    timeout: 1800,
    fresh: null,
  }
  const settings: Settings = {
    version: 1,
    services: [
      [
        "web",
        {
          build: {
            builder: "dockerfile",
            secrets: ["SENTRY_AUTH", "NPM_TOKEN"],
          },
        },
      ],
    ],
  }
  const text = composeText(
    settings,
    new Map([["web", builtImageName("shop", key)]])
  )
  expect(deployedSettings(text, [build])?.services[0]![1].build).toEqual({
    builder: "dockerfile",
    dockerfile: "Dockerfile",
    timeout: 1800,
    network: "internet",
    secrets: ["NPM_TOKEN", "SENTRY_AUTH"],
  })
})
