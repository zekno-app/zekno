/**
 * The `zekno settings` commands through `run`, piped and at a terminal
 * (specs/010-app-settings, contracts/commands.md; board `CmdSettings`;
 * tasks T039). Plain output goes through the plain interface; a terminal is
 * the stand-in of test/support/terminal.ts.
 *
 * This file: zekno settings set and unset (T051). zekno settings is in
 * settings.test.tsx.
 */
import { describe, expect, test } from "bun:test"
import {
  chmodSync,
  lstatSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { G16, G18 } from "../../src/settings/build-words"
import { checkSettings } from "../../src/settings/schema"
import type { ServiceSettings, Settings } from "../../src/settings/types"
import { CS1, CS10, CS13, CS14, CS2, CS6, SH1 } from "../../src/settings/words"
import { machine, ready } from "../support/helpers"
import { DESIGN_FILE, DESIGN_SETTINGS } from "../support/settings-files"
import { shows, terminal } from "../support/terminal"
import { atTerminal, piped, type Machine } from "./settings-helpers"

/** The help line a `UsageError` ends with. */
const HELP_LINE = "\nRun `zekno --help` for the list of commands."

/** A machine with no profile whose folder holds `file` as zekno.app.json, a keychain and every connection failing whatever touches them. */
function settingsHere(file = DESIGN_FILE) {
  const m = machine()
  writeFileSync(join(m.project, "zekno.app.json"), file)
  const no = (what: string) => () => {
    throw new Error(what)
  }
  m.deps.keyStore = {
    get: no("the keychain was read"),
    set: no("the keychain was written"),
    delete: no("the keychain was written"),
  }
  m.deps.connect = no("a connection was made")
  return m
}

const fileOf = (m: Machine): string =>
  readFileSync(join(m.project, "zekno.app.json"), "utf8")

/** design.md's settings with one field of web changed. */
const webWith = (service: Partial<ServiceSettings>): Settings => ({
  ...DESIGN_SETTINGS,
  services: DESIGN_SETTINGS.services.map(([name, each]) =>
    name === "web" ? [name, { ...each, ...service }] : [name, each]
  ),
})

/** For each setting of contracts/commands.md's table: a good value and the settings it gives, and a value refused with its CS7. */
const TABLE: {
  setting: string
  good: string
  gives: Partial<ServiceSettings>
  refused: string
  says: string
}[] = [
  {
    setting: "image",
    good: "ghcr.io/acme/demo-web:1.5.0",
    gives: { image: "ghcr.io/acme/demo-web:1.5.0" },
    refused: "ACME/web",
    says: "That is not an image reference. Use one such as ghcr.io/acme/web:1.4.2.",
  },
  {
    setting: "start",
    good: "bun run serve",
    gives: { start: "bun run serve" },
    refused: "a && b",
    says: "That is not a start command zekno can run. It runs without a shell, so put ; & | < > ( ) $ and backquotes in quotes. To use a shell, start it with sh -c.",
  },
  {
    setting: "restart",
    good: "always",
    gives: { restart: "always" },
    refused: "sometimes",
    says: "That is not a restart rule. Use no, on-failure or always.",
  },
  {
    setting: "memory",
    good: "2g",
    gives: { memory: "2g" },
    refused: "lots",
    says: "That is not a memory limit. Use a size such as 512m or 1g.",
  },
  {
    setting: "cpus",
    good: "0.5",
    gives: { cpus: "0.5" },
    refused: "1.234",
    says: "That is not a processor limit. Use a number of processors, such as 0.5 or 2.",
  },
  {
    setting: "port",
    good: "8080",
    gives: { port: 8080 },
    refused: "70000",
    says: "That is not a port. Use a port from 1 to 65535.",
  },
  {
    setting: "publish",
    good: "8080",
    gives: { publish: 8080 },
    refused: "0",
    says: "That is not a port. Use a port from 1 to 65535.",
  },
  {
    setting: "secrets",
    good: "DATABASE_URL, SESSION_KEY ,API_KEY",
    gives: { secrets: ["DATABASE_URL", "SESSION_KEY", "API_KEY"] },
    refused: "1A",
    says: "That is not a list of secret names. A secret name uses letters, digits and underscore, does not start with a digit, and is not one zekno keeps for itself.",
  },
  {
    setting: "plain.NODE_ENV",
    good: "development",
    gives: { plain: [["NODE_ENV", "development"]] },
    refused: "a\u0007b",
    says: "That is not a value zekno can write. Use one line with no control character, at most 4096 characters.",
  },
  {
    setting: "volumes.uploads",
    good: "/srv/uploads",
    gives: { volumes: [["uploads", "/srv/uploads"]] },
    refused: "data",
    says: "That is not a mount path. Use an absolute path in the container, such as /data.",
  },
]

describe("zekno settings set and unset (T051)", () => {
  test("at a terminal: the board's lines for set web.memory 1g answered y; the file holds the change, one line of it", async () => {
    const before = DESIGN_FILE.replace('"1g"', '"512m"')
    const m = settingsHere(before)
    const t = terminal(100, 30)
    m.deps.ui = t.ui
    const setting = m.zekno("settings", "set", "web.memory", "1g")
    const question =
      "? Write this to zekno.app.json? Nothing is deployed until you deploy. (y/N)"
    await shows(t, question)
    t.keys("y")
    expect(await setting).toBe(0)
    await t.ui.close()
    expect(t.lines()).toEqual([
      "  web · memory limit  512m → 1g",
      `${question} yes`,
      "✔ Written  Run zekno deploy to use it.",
    ])
    expect(fileOf(m)).toBe(DESIGN_FILE)
    const changed = before
      .split("\n")
      .filter((line, at) => line !== DESIGN_FILE.split("\n")[at])
    expect(changed).toEqual(['        "memory": "512m",'])
  })

  test("at a terminal: a value not allowed is its two sentences, status 2, no help line, the file untouched", async () => {
    const m = settingsHere()
    const run = await atTerminal(m, "settings", "set", "web.memory", "lots")
    expect(run.code).toBe(2)
    expect(run.screen).toEqual([
      "✖ That is not a memory limit.",
      "  Use a size such as 512m or 1g.",
    ])
    expect(fileOf(m)).toBe(DESIGN_FILE)
  })

  test("n, Esc and Ctrl-C: Nothing was done., status 1, the file unchanged byte for byte", async () => {
    for (const key of ["n", "\x1b", "\x03"]) {
      const m = settingsHere()
      const t = terminal(100, 30)
      m.deps.ui = t.ui
      const setting = m.zekno("settings", "set", "web.memory", "2g")
      await shows(
        t,
        "? Write this to zekno.app.json? Nothing is deployed until you deploy. (y/N)"
      )
      t.keys(key)
      expect(await setting).toBe(1)
      await t.ui.close()
      expect(t.lines().at(-1)).toBe("✖ Nothing was done.")
      expect(fileOf(m)).toBe(DESIGN_FILE)
    }
  })

  test("--yes at a terminal asks nothing", async () => {
    const m = settingsHere()
    const run = await atTerminal(
      m,
      "settings",
      "set",
      "web.memory",
      "2g",
      "--yes"
    )
    expect(run.code).toBe(0)
    expect(run.screen).toEqual([
      "  web · memory limit  1g → 2g",
      "✔ Written  Run zekno deploy to use it.",
    ])
  })

  test("piped: with --yes the two lines and status 0; without, the change line, CS10 on standard error and status 1, nothing written", async () => {
    const m = settingsHere()
    expect(await piped(m, "settings", "set", "web.memory", "2g")).toEqual({
      code: 1,
      out: ["web · memory limit  1g → 2g"],
      err: [CS10("zekno.app.json")],
    })
    expect(fileOf(m)).toBe(DESIGN_FILE)
    expect(
      await piped(m, "settings", "set", "web.memory", "2g", "--yes")
    ).toEqual({
      code: 0,
      out: [
        "web · memory limit  1g → 2g",
        "Written  Run zekno deploy to use it.",
      ],
      err: [],
    })
    expect(await piped(m, "settings", "unset", "web.memory", "--yes")).toEqual({
      code: 0,
      out: [
        "web · memory limit  2g → no limit",
        "Written  Run zekno deploy to use it.",
      ],
      err: [],
    })
    expect(fileOf(m)).toBe(DESIGN_FILE.replace('        "memory": "1g",\n', ""))
  })

  test("every setting of the table, by its short and its long name: a good value changes that setting only; a refused one is CS7, status 2, nothing written", async () => {
    const long: Record<string, string> = {
      image: "source.image",
      start: "deploy.start",
      restart: "deploy.restart",
      memory: "deploy.memory",
      cpus: "deploy.cpus",
      port: "networking.port",
      publish: "networking.publish",
      secrets: "variables.secrets",
      "plain.NODE_ENV": "variables.plain.NODE_ENV",
      "volumes.uploads": "volumes.uploads",
    }
    for (const row of TABLE) {
      for (const name of [row.setting, long[row.setting]!]) {
        const m = settingsHere()
        const good = await piped(
          m,
          "settings",
          "set",
          `web.${name}`,
          row.good,
          "--yes"
        )
        expect({ name, code: good.code, err: good.err }).toEqual({
          name,
          code: 0,
          err: [],
        })
        expect({
          name,
          settings: checkSettings(fileOf(m), "zekno.app.json"),
        }).toEqual({ name, settings: webWith(row.gives) })
      }
      const m = settingsHere()
      expect(
        await piped(m, "settings", "set", `web.${row.setting}`, row.refused)
      ).toEqual({ code: 2, out: [], err: [row.says] })
      expect(fileOf(m)).toBe(DESIGN_FILE)
    }
  })

  test("a new plain variable and a new volume are added last; unset removes them", async () => {
    const m = settingsHere()
    expect(
      (await piped(m, "settings", "set", "web.plain.LOG", "debug", "--yes"))
        .code
    ).toBe(0)
    expect(
      (
        await piped(
          m,
          "settings",
          "set",
          "web.volumes.cache",
          "/cache",
          "--yes"
        )
      ).code
    ).toBe(0)
    expect(checkSettings(fileOf(m), "zekno.app.json")).toEqual(
      webWith({
        plain: [
          ["NODE_ENV", "production"],
          ["LOG", "debug"],
        ],
        volumes: [
          ["uploads", "/data/uploads"],
          ["cache", "/cache"],
        ],
      })
    )
    expect(
      (await piped(m, "settings", "unset", "web.plain.LOG", "--yes")).code
    ).toBe(0)
    expect(
      (await piped(m, "settings", "unset", "web.volumes.cache", "--yes")).code
    ).toBe(0)
    expect(fileOf(m)).toBe(DESIGN_FILE)
  })

  test("a value that starts with a hyphen is given after `--`, as for any command", async () => {
    const m = settingsHere()
    const run = await piped(
      m,
      "settings",
      "set",
      "--yes",
      "web.plain.FLAGS",
      "--",
      "-v"
    )
    expect(run.code).toBe(0)
    expect(run.out[0]).toBe("web · FLAGS  none → -v")
    expect(checkSettings(fileOf(m), "zekno.app.json")).toEqual(
      webWith({
        plain: [
          ["NODE_ENV", "production"],
          ["FLAGS", "-v"],
        ],
      })
    )
  })

  test("the words and the setting: CS1 and CS2 with the help line, a word too many, CS5 and CS6 without it", async () => {
    const m = settingsHere()
    expect(await piped(m, "settings", "set")).toEqual({
      code: 2,
      out: [],
      err: [`${CS1("set")}${HELP_LINE}`],
    })
    expect(await piped(m, "settings", "unset")).toEqual({
      code: 2,
      out: [],
      err: [`${CS1("unset")}${HELP_LINE}`],
    })
    expect(await piped(m, "settings", "set", "web.memory")).toEqual({
      code: 2,
      out: [],
      err: [`${CS2}${HELP_LINE}`],
    })
    expect(
      await piped(m, "settings", "set", "web.memory", "1g", "extra")
    ).toEqual({
      code: 2,
      out: [],
      err: [`Unexpected "extra" after \`zekno settings set\`.${HELP_LINE}`],
    })
    // specs/016-build-from-source, CL1: no such setting is G18, in its words, without the help line (CS5 changed, plan item 21 (a); T146).
    expect(await piped(m, "settings", "set", "web.memroy", "1g")).toEqual({
      code: 2,
      out: [],
      err: [G18],
    })
    // Domains are a setting since specs/015-domains-https (CL1); replicas are still a later one.
    expect(await piped(m, "settings", "set", "web.replicas", "2")).toEqual({
      code: 2,
      out: [],
      err: [CS6("replicas")],
    })
    expect(fileOf(m)).toBe(DESIGN_FILE)
  })

  test("the file and what the change would make: SH1, CS4, CS8, CS15 (G16 since specs/016-build-from-source, T146), CS16, CS17, each with its status", async () => {
    expect(
      await piped(machine(), "settings", "set", "web.memory", "1g")
    ).toEqual({ code: 1, out: [], err: [SH1] })
    const m = settingsHere()
    expect(await piped(m, "settings", "set", "api.memory", "1g")).toEqual({
      code: 2,
      out: [],
      err: ["zekno.app.json has no service api. Its services are web, worker."],
    })
    expect(await piped(m, "settings", "set", "web.memory", "1g")).toEqual({
      code: 0,
      out: ["web · memory limit is 1g already. Nothing was written."],
      err: [],
    })
    expect(await piped(m, "settings", "unset", "web.image")).toEqual({
      code: 2,
      out: [],
      err: [G16({ id: "G16", service: "web" })],
    })
    expect(await piped(m, "settings", "unset", "worker.memory")).toEqual({
      code: 0,
      out: ["worker · memory limit is not set. Nothing was written."],
      err: [],
    })
    expect(await piped(m, "settings", "set", "worker.publish", "80")).toEqual({
      code: 2,
      out: [],
      err: [
        "That change cannot be written. worker, networking.publish: set networking.port too, the port it reaches.",
      ],
    })
    expect(fileOf(m)).toBe(DESIGN_FILE)
  })

  test("CS12: the file changed while the question was open is not overwritten", async () => {
    const m = settingsHere()
    const theirs = DESIGN_FILE.replace('"always"', '"no"')
    m.deps.ui = {
      ...m.deps.ui,
      asks: true,
      confirm: async () => {
        writeFileSync(join(m.project, "zekno.app.json"), theirs)
        return true
      },
    }
    m.err.length = 0
    expect(await m.zekno("settings", "set", "web.memory", "2g")).toBe(1)
    expect(m.err).toEqual([
      "zekno.app.json changed since zekno read it, so nothing was written. Try again.",
    ])
    expect(fileOf(m)).toBe(theirs)
  })

  test("CS13: a settings file that is a symbolic link is never written through, even to a file in this folder", async () => {
    const m = settingsHere()
    rmSync(join(m.project, "zekno.app.json"))
    writeFileSync(join(m.project, "real.json"), DESIGN_FILE)
    symlinkSync(join(m.project, "real.json"), join(m.project, "zekno.app.json"))
    expect(
      await piped(m, "settings", "set", "web.memory", "2g", "--yes")
    ).toEqual({ code: 1, out: [], err: [CS13("zekno.app.json")] })
    expect(readFileSync(join(m.project, "real.json"), "utf8")).toBe(DESIGN_FILE)
    expect(lstatSync(join(m.project, "zekno.app.json")).isSymbolicLink()).toBe(
      true
    )
  })

  test("CS14: a folder that cannot be written; the file as it was, and no file left behind", async () => {
    const m = settingsHere()
    chmodSync(m.project, 0o555)
    try {
      expect(
        await piped(m, "settings", "set", "web.memory", "2g", "--yes")
      ).toEqual({
        code: 1,
        out: ["web · memory limit  1g → 2g"],
        err: [CS14("zekno.app.json")],
      })
    } finally {
      chmodSync(m.project, 0o755)
    }
    expect(fileOf(m)).toBe(DESIGN_FILE)
    expect(readdirSync(m.project)).toEqual(["zekno.app.json"])
  })

  test("in a linked folder with a team, set and unset never read the keychain and never connect", async () => {
    const m = await ready()
    rmSync(join(m.project, "compose.yaml"))
    writeFileSync(join(m.project, "zekno.app.json"), DESIGN_FILE)
    expect(await m.zekno("link", "--app", "demo", "--server", "dev")).toBe(0)
    const no = (what: string) => () => {
      throw new Error(what)
    }
    m.deps.keyStore = {
      get: no("the keychain was read"),
      set: no("the keychain was written"),
      delete: no("the keychain was written"),
    }
    m.deps.connect = no("a connection was made")
    expect(
      (await piped(m, "settings", "set", "web.memory", "2g", "--yes")).code
    ).toBe(0)
    expect(
      (await piped(m, "settings", "unset", "web.cpus", "--yes")).code
    ).toBe(0)
    expect(m.docker.calls()).toEqual([])
  }, 60_000)
})
