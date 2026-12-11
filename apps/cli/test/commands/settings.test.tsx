/**
 * The `zekno settings` commands through `run`, piped and at a terminal
 * (specs/010-app-settings, contracts/commands.md; board `CmdSettings`;
 * tasks T039). Plain output goes through the plain interface; a terminal is
 * the stand-in of test/support/terminal.ts.
 *
 * This file: zekno settings. set and unset are in settings-set.test.tsx.
 */
import { describe, expect, test } from "bun:test"
import { rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { settingsText } from "../../src/settings/text"
import type { Settings } from "../../src/settings/types"
import { SH1, SH2 } from "../../src/settings/words"
import { COMPOSE_V1, machine, ready } from "../support/helpers"
import { DESIGN_FILE, SENTINEL } from "../support/settings-files"
import {
  SECRET_VALUE,
  PIPED,
  JSON_LINE,
  ROWS,
  atTerminal,
  piped,
} from "./settings-helpers"

describe("zekno settings", () => {
  test("piped: one line per setting, as contracts/commands.md writes them; status 0", async () => {
    const m = machine()
    writeFileSync(join(m.project, "zekno.app.json"), DESIGN_FILE)
    expect(await piped(m, "settings")).toEqual({
      code: 0,
      out: PIPED,
      err: [],
    })
  })

  test("--json: exactly the object of the contract, on one line", async () => {
    const m = machine()
    writeFileSync(join(m.project, "zekno.app.json"), DESIGN_FILE)
    expect(await piped(m, "settings", "--json")).toEqual({
      code: 0,
      out: [JSON_LINE],
      err: [],
    })
  })

  test("SH1 and SH2 on standard error, status 1, nothing else printed", async () => {
    const m = machine()
    expect(await piped(m, "settings")).toEqual({
      code: 1,
      out: [],
      err: [SH1],
    })
    m.compose(COMPOSE_V1)
    expect(await piped(m, "settings")).toEqual({
      code: 1,
      out: [],
      err: [SH2("compose.yaml")],
    })
    expect(await piped(m, "settings", "--json")).toEqual({
      code: 1,
      out: [],
      err: [SH2("compose.yaml")],
    })
  })

  test("a fault: its sentence, status 1, nothing of the file said", async () => {
    const m = machine()
    writeFileSync(
      join(m.project, "zekno.app.json"),
      DESIGN_FILE.replace('"bun run start"', `"${SENTINEL} && x"`)
    )
    const run = await piped(m, "settings")
    expect(run).toEqual({
      code: 1,
      out: [],
      err: [
        "zekno.app.json could not be read as settings. web, deploy.start: it runs without a shell, so put ; & | < > ( ) $ and backquotes in quotes. To use a shell, start it with sh -c.",
      ],
    })
    expect(run.err.join("\n")).not.toContain(SENTINEL)
  })

  test("a word too many: status 2, with the help line", async () => {
    const m = machine()
    writeFileSync(join(m.project, "zekno.app.json"), DESIGN_FILE)
    const run = await piped(m, "settings", "extra")
    expect(run.code).toBe(2)
    expect(run.out).toEqual([])
    expect(run.err).toEqual([
      'Unknown command "settings extra".\nRun `zekno --help` for the list of commands.',
    ])
  })

  test("at a terminal with no profile: no A3, the settings shown, the file alone on the first line", async () => {
    const m = machine()
    writeFileSync(join(m.project, "zekno.app.json"), DESIGN_FILE)
    const run = await atTerminal(m, "settings")
    expect(run.code).toBe(0)
    expect(run.screen).toEqual([
      "  zekno.app.json",
      ...ROWS.map((line) =>
        line.replace("  ! changed, not deployed (was 512m)", "")
      ),
    ])
  })

  test("at a terminal in a linked folder, last deployed with memory 512m: the board's left column, line by line", async () => {
    const m = await ready()
    rmSync(join(m.project, "compose.yaml"))
    writeFileSync(
      join(m.project, "zekno.app.json"),
      DESIGN_FILE.replace('"1g"', '"512m"')
    )
    expect(await m.zekno("link", "--app", "demo", "--server", "dev")).toBe(0)
    expect(await m.zekno("deploy")).toBe(0)
    writeFileSync(join(m.project, "zekno.app.json"), DESIGN_FILE)
    const run = await atTerminal(m, "settings")
    expect(run.code).toBe(0)
    expect(run.screen).toEqual(["  demo  from zekno.app.json", ...ROWS])
  }, 60_000)

  test("what the next deploy removes (security review S3): marked at a terminal, after a real deploy; piped and --json as before", async () => {
    const m = await ready()
    rmSync(join(m.project, "compose.yaml"))
    const before: Settings = {
      version: 1,
      services: [
        [
          "web",
          {
            image: "ghcr.io/acme/web:1",
            plain: [
              ["NODE_ENV", "production"],
              ["REQUIRE_AUTH", "1"],
            ],
            volumes: [
              ["data", "/data"],
              ["audit", "/var/audit"],
            ],
          },
        ],
        ["auth", { image: "ghcr.io/acme/auth:1" }],
      ],
    }
    const after: Settings = {
      version: 1,
      services: [
        [
          "web",
          {
            image: "ghcr.io/acme/web:1",
            plain: [["NODE_ENV", "production"]],
            volumes: [["data", "/data"]],
          },
        ],
      ],
    }
    writeFileSync(join(m.project, "zekno.app.json"), settingsText(before))
    expect(await m.zekno("link", "--app", "demo", "--server", "dev")).toBe(0)
    expect(await m.zekno("deploy")).toBe(0)
    writeFileSync(join(m.project, "zekno.app.json"), settingsText(after))
    const run = await atTerminal(m, "settings")
    expect(run.code).toBe(0)
    expect(run.screen).toEqual([
      "  demo  from zekno.app.json",
      "",
      "  web",
      "  Source        image     ghcr.io/acme/web:1",
      "  Variables     plain     NODE_ENV=production",
      "                          none  ! removed, not deployed (was REQUIRE_AUTH=1)",
      "  Volumes       data      /data",
      "                audit     none  ! removed, not deployed (was /var/audit; its data stays)",
      "",
      "  auth  ! removed, not deployed (was ghcr.io/acme/auth:1)",
    ])
    expect(await piped(m, "settings")).toEqual({
      code: 0,
      out: [
        "web\tsource.image\tghcr.io/acme/web:1",
        "web\tvariables.plain.NODE_ENV\tproduction",
        "web\tvolumes.data\t/data",
      ],
      err: [],
    })
    expect((await piped(m, "settings", "--json")).out).toEqual([
      JSON.stringify(JSON.parse(settingsText(after))),
    ])
  }, 60_000)

  test("no secret value appears in any output, piped, as JSON or at a terminal (SC-004)", async () => {
    const m = await ready()
    rmSync(join(m.project, "compose.yaml"))
    writeFileSync(join(m.project, "zekno.app.json"), DESIGN_FILE)
    m.typing(SECRET_VALUE)
    expect(
      await m.zekno(
        "secret",
        "set",
        "DATABASE_URL",
        "--app",
        "demo",
        "--server",
        "dev"
      )
    ).toBe(0)
    expect(await m.zekno("link", "--app", "demo", "--server", "dev")).toBe(0)
    expect(await m.zekno("deploy")).toBe(0)
    const plainRun = await piped(m, "settings")
    const jsonRun = await piped(m, "settings", "--json")
    const drawn = await atTerminal(m, "settings")
    expect(plainRun.code).toBe(0)
    expect(jsonRun.code).toBe(0)
    expect(drawn.code).toBe(0)
    const everything = [
      ...plainRun.out,
      ...plainRun.err,
      ...jsonRun.out,
      ...jsonRun.err,
      drawn.raw,
    ].join("\n")
    expect(everything).toContain("DATABASE_URL")
    expect(everything).not.toContain(SECRET_VALUE)
  }, 60_000)
})
