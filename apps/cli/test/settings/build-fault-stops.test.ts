/**
 * The faults of a build's settings that had no row until 2026-11-30, through
 * the commands (specs/016-build-from-source, design/lines.md, "Written on
 * 2026-11-29" part A: C39 to C45, F5a, H22, H23; tasks T156). Read from the
 * file by `zekno settings`: exit status 1, with no terminal one line on
 * standard error, at a terminal `✖` and today's first sentence bold, the
 * place and the rule under it. Refused by `zekno settings set`: exit status
 * 2, one line on standard error, nothing written. The words are pinned
 * against lines.md in test/settings/build-fault-words.test.ts; here each run
 * says them, never the fault's id. A temporary folder and `ZEKNO_HOME`; no
 * keychain, no server.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { spanWith } from "../support/build-rows"
import { machine } from "../support/helpers"
import { shows, terminal } from "../support/terminal"

type Machine = ReturnType<typeof machine>

/** A settings file of `web`, given `web`'s fields, and `db`, which runs an image. */
const fileOf = (web: Record<string, unknown>): string =>
  `${JSON.stringify(
    {
      zekno: 1,
      services: {
        web: { networking: { port: 3000 }, ...web },
        db: { source: { image: "postgres:17" } },
      },
    },
    null,
    2
  )}\n`

/** A machine whose folder holds that settings file. */
function folder(web: Record<string, unknown>): Machine {
  const m = machine()
  writeFileSync(join(m.project, "zekno.app.json"), fileOf(web))
  return m
}

const settingsText = (m: Machine): string =>
  readFileSync(join(m.project, "zekno.app.json"), "utf8")

/** Runs `zekno <args>` with no terminal, with what it wrote. */
async function piped(m: Machine, ...args: string[]) {
  m.out.length = 0
  m.err.length = 0
  const code = await m.zekno(...args)
  return { code, out: [...m.out], err: [...m.err] }
}

const built = (build: Record<string, unknown> = {}) => ({
  build: { builder: "dockerfile", ...build },
})

/** Each fault read from the file: web's fields, and the row's sentence it says. */
const READ: [string, Record<string, unknown>, string][] = [
  [
    "C39",
    { source: { image: "nginx:1", root: "apps/web" } },
    spanWith("C39", "sends a folder"),
  ],
  [
    "C40",
    { source: { include: ["../certs/server.key"] }, ...built() },
    spanWith("C40", "could not be read"),
  ],
  [
    "C41",
    {
      source: {
        include: Array.from({ length: 65 }, (_, at) => `k${at}.pem`),
      },
      ...built(),
    },
    spanWith("C41", "could not be read"),
  ],
  [
    "C42",
    { source: { include: ["a.pem", "a.pem"] }, ...built() },
    spanWith("C42", "could not be read"),
  ],
  [
    "H22",
    built({ secrets: ["NPM-TOKEN"] }),
    spanWith("H22", "could not be read"),
  ],
  [
    "H23",
    built({ secrets: ["NPM_TOKEN", "NPM_TOKEN"] }),
    spanWith("H23", "could not be read"),
  ],
  ["C43", { build: { dockerfile: "Dockerfile" } }, spanWith("C43", "builder")],
  [
    "C44",
    { source: { root: "/srv/app" }, ...built() },
    spanWith("C44", "relative path"),
  ],
  ["C45", built({ stage: "-runner" }), spanWith("C45", "AS")],
  [
    "F5a",
    built({ builder: "nixpacks" }),
    `${spanWith("F5a", "builds web")} ${spanWith("F5a", "Use dockerfile")}`,
  ],
]

describe("read from the file by zekno settings: exit status 1, one line on standard error", () => {
  test.each(READ)("%s", async (_, web, said) => {
    const m = folder(web)
    expect(await piped(m, "settings")).toEqual({
      code: 1,
      out: [],
      err: [said],
    })
  })

  test("C39's form for source.include, the same start as its row's read form", async () => {
    const m = folder({ source: { image: "nginx:1", include: [".env"] } })
    const run = await piped(m, "settings")
    expect(run.code).toBe(1)
    const start = "zekno.app.json could not be read as settings. "
    expect(run.err).toHaveLength(1)
    expect(run.err[0]).toStartWith(start)
    expect(`… ${run.err[0]!.slice(start.length)}`).toBe(
      spanWith("C39", "sends files")
    )
  })

  test("at a terminal: ✖ and today's first sentence, the place and the rule dim under it", async () => {
    const m = folder({ source: { root: "/srv/app" }, ...built() })
    const t = terminal(100, 30)
    m.deps.ui = t.ui
    expect(await m.zekno("settings")).toBe(1)
    await shows(t, "✖ zekno.app.json could not be read as settings.")
    expect(t.lines()).toEqual([
      "✖ zekno.app.json could not be read as settings.",
      "  web, source.root: use a relative path with / between its folders, such as apps/web.",
    ])
    await t.ui.close()
  })

  test("F5a at a terminal: its first sentence bold on one line, the rest under it", async () => {
    const m = folder(built({ builder: "nixpacks" }))
    const t = terminal(100, 30)
    m.deps.ui = t.ui
    expect(await m.zekno("settings")).toBe(1)
    await shows(
      t,
      "✖ zekno.app.json builds web with a builder this version of zekno does not know."
    )
    expect(t.lines()).toEqual([
      "✖ zekno.app.json builds web with a builder this version of zekno does not know.",
      "  Use dockerfile, or update zekno to use another.",
    ])
    await t.ui.close()
  })
})

/** Each value `zekno settings set` refuses: the setting, the value, the row and the row's sentence. */
const SET: [string, string, string, string][] = [
  ["web.include", "../certs/server.key", "C40", spanWith("C40", "That is")],
  [
    "web.include",
    Array.from({ length: 65 }, (_, at) => `k${at}.pem`).join(","),
    "C41",
    spanWith("C41", "That change"),
  ],
  ["web.include", "a.pem, a.pem", "C42", spanWith("C42", "That change")],
  ["web.build-secrets", "NPM-TOKEN", "H22", spanWith("H22", "That is")],
  [
    "web.build-secrets",
    "NPM_TOKEN,NPM_TOKEN",
    "H23",
    spanWith("H23", "That change"),
  ],
]

describe("refused by zekno settings set: exit status 2, one line on standard error, nothing written", () => {
  test.each(SET)("%s %s (%s)", async (key, value, _, said) => {
    const m = folder(built())
    const before = settingsText(m)
    expect(await piped(m, "settings", "set", key, value, "--yes")).toEqual({
      code: 2,
      out: [],
      err: [said],
    })
    expect(settingsText(m)).toBe(before)
  })

  test("C39: web runs an image, so source.root cannot be set (its row's example)", async () => {
    const m = folder({ source: { image: "nginx:1" } })
    const before = settingsText(m)
    expect(
      await piped(m, "settings", "set", "web.root", "apps/web", "--yes")
    ).toEqual({ code: 2, out: [], err: [spanWith("C39", "runs an image")] })
    expect(settingsText(m)).toBe(before)
  })

  test("C39 names each key of the Build section by its place in the file", async () => {
    const m = folder(built())
    for (const [key, value, place] of [
      ["db.include", ".env", "source.include"],
      ["db.dockerfile", "Dockerfile", "build.dockerfile"],
      ["db.stage", "runner", "build.stage"],
      ["db.build-timeout", "60", "build.timeout"],
      ["db.build-network", "none", "build.network"],
      ["db.build-secrets", "NPM_TOKEN", "build.secrets"],
    ] as const) {
      const run = await piped(m, "settings", "set", key, value, "--yes")
      expect({ key, code: run.code, err: run.err }).toEqual({
        key,
        code: 2,
        err: [
          `db runs an image, so ${place} cannot be set. To build it instead, run \`zekno settings set db.builder dockerfile\`.`,
        ],
      })
    }
  })

  test("at a terminal: ✖ and the first sentence bold, the rest under it, the command without its backticks", async () => {
    const m = folder(built())
    const t = terminal(100, 30)
    m.deps.ui = t.ui
    expect(
      await m.zekno("settings", "set", "db.root", "apps/web", "--yes")
    ).toBe(2)
    await shows(t, "✖ db runs an image, so source.root cannot be set.")
    expect(t.lines()).toEqual([
      "✖ db runs an image, so source.root cannot be set.",
      "  To build it instead, run zekno settings set db.builder dockerfile.",
    ])
    await t.ui.close()
  })
})
