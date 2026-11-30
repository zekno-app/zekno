/**
 * The Build section's words in `zekno settings`, `set` and `unset`
 * (specs/016-build-from-source, design/lines.md part G; board
 * `BuildSettings`; contracts/cli.md CL1; tasks T146): each setting's set
 * name, row, change label, question and words when not set (G1 to G6, G8),
 * values as the rows read them (G10), the change lines (G12 to G14), today's
 * question and result (G15), the refusals (G16 to G20 in their step-1 forms),
 * and G22's image lines; each pinned word for word against its row, read from
 * lines.md itself (test/support/build-rows.ts), with lines.md's example
 * values (`web`, `ghcr.io/example/shop-web:1.4.2`). Then `zekno settings`
 * for a built service at a stand-in terminal, piped and with `--json` (G9,
 * G11), and each change line at a terminal and with no terminal. A temporary
 * folder and `ZEKNO_HOME`; no keychain, no server.
 */
import { describe, expect, test } from "bun:test"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { builtImageName } from "@workspace/core"

import type { BuildSettingName } from "../../src/settings/build-faults"
import {
  BUILD_SETTING_WORDS,
  G16,
  G17,
  G18,
  G20,
} from "../../src/settings/build-words"
import { applyChange, parseSettingPath } from "../../src/settings/change"
import { composeText } from "../../src/settings/compose"
import type { Change, Settings } from "../../src/settings/types"
import { CS11, CS9 } from "../../src/settings/words"
import { exitStatusOf, lineText } from "../../src/shared/build-lines"
import { plainUi } from "../../src/ui/plain/plain"
import { pins, pinsRefusal, rowsOf, spanWith } from "../support/build-rows"
import { machine } from "../support/helpers"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"
import { shows, terminal } from "../support/terminal"

const IMAGE = "ghcr.io/example/shop-web:1.4.2"

/** The cells of the row `id` of the table of G1 to G8, in their order: set name, file, row, change label, question, not set. */
function settingCells(id: string): string[] {
  const [row] = rowsOf(id)
  return row!
    .split(" | ")
    .slice(2, 8)
    .map((cell) => cell.replace(/^`|`$/g, ""))
}

/** Each setting and its row. */
const ROWS: [BuildSettingName, string][] = [
  ["root", "G1"],
  ["builder", "G2"],
  ["dockerfile", "G3"],
  ["stage", "G4"],
  ["build-timeout", "G5"],
  ["build-network", "G6"],
  ["build-secrets", "G7"],
  ["include", "G8"],
]

/** A settings file of one service, `web`, built as `build` with `extra`. */
const built = (
  build: Record<string, unknown>,
  extra: Record<string, unknown> = {}
): Settings => ({
  version: 1,
  services: [
    [
      "web",
      {
        build: { builder: "dockerfile", ...build },
        port: 3000,
        ...extra,
      } as Settings["services"][number][1],
    ],
  ],
})
const IMAGED: Settings = {
  version: 1,
  services: [["web", { image: IMAGE, port: 3000 }]],
}

/** The change, or the test fails with the refusal. */
function change(settings: Settings, name: string, value?: string): Change {
  const path = parseSettingPath(name)
  if (!("service" in path)) throw new Error(`no setting ${name}`)
  const got = applyChange(settings, path, value)
  if ("refused" in got) throw new Error(`refused: ${got.refused}`)
  return got
}

/** A change line as plain output prints it (`ui/plain/plain.ts`). */
const lineOf = (got: Change): string =>
  `web · ${got.label}  ${got.now} → ${got.next}`

describe("G1 to G8: each setting's words, G7 since step 1b (T200)", () => {
  test("its set name and place in the file, its row, change label and question, and its words when not set", () => {
    for (const [key, id] of ROWS) {
      const [name, file, row, label, question, notSet] = settingCells(id)
      expect({ id, path: parseSettingPath(`web.${name}`) }).toEqual({
        id,
        path: { service: "web", key },
      })
      expect({ id, path: parseSettingPath(`web.${file}`) }).toEqual({
        id,
        path: { service: "web", key },
      })
      const words = BUILD_SETTING_WORDS[key]
      expect({ id, row: words.row, label: words.label }).toEqual({
        id,
        row: row!,
        label: label!,
      })
      expect({ id, question: words.question }).toEqual({
        id,
        question: question!,
      })
      // G2 and G3 have none: a file that leaves either out reads as the value that takes effect.
      if (notSet!.startsWith("none:")) expect(words.notSet).toBe("Dockerfile")
      else expect({ id, notSet: words.notSet }).toEqual({ id, notSet: notSet! })
    }
  })
})

describe("G10: values as the rows read them", () => {
  test("the builder, the network, and a time limit in minutes when whole, else in seconds", () => {
    // The value now, as the change line of an unset reads it.
    const now = (build: Record<string, unknown>, key: string) =>
      change(built(build), `web.${key}`, undefined)
    expect(now({ timeout: 1800 }, "build-timeout").now).toBe("30 minutes")
    expect(now({ timeout: 3600 }, "build-timeout").now).toBe("60 minutes")
    expect(now({ timeout: 90 }, "build-timeout").now).toBe("90 seconds")
    expect(now({ network: "none" }, "build-network").now).toBe("none")
    pins("G10", "Dockerfile")
    pins("G10", "30 minutes")
    pins("G10", "90 seconds")
  })
})

describe("G12 to G15: the change lines, and today's question and result", () => {
  test("G12 and G13: one line labelled source, from an image to a build and back", () => {
    const g12 = change(IMAGED, "web.builder", "dockerfile")
    pins("G12", lineOf(g12))
    expect(lineText(g12.line!)).toBe(lineOf(g12))
    const g13 = change(built({}), "web.image", IMAGE)
    pins("G13", lineOf(g13))
    expect(lineText(g13.line!)).toBe(lineOf(g13))
  })

  test("G14: the other changes, in today's form", () => {
    pins(
      "G14",
      lineOf(change(built({}), "web.dockerfile", "docker/web.Dockerfile"))
    )
    pins("G14", lineOf(change(built({}), "web.build-timeout", "3600")))
    pins("G14", lineOf(change(built({}), "web.build-network", "none")))
  })

  test("G15, kept: CS9's question and CS11's result", () => {
    pins("G15", `? ${CS9("zekno.app.json")} (y/N)`)
    pins("G15", `✔ ${CS11.text}  ${CS11.detail}`)
  })

  test("at a terminal: the service and label dim, the old value, the arrow, the new value; with no terminal one line on standard output", async () => {
    const g12 = change(IMAGED, "web.builder", "dockerfile")
    const g14 = change(built({}), "web.build-timeout", "3600")
    const t = terminal(100, 20)
    for (const got of [g12, g14])
      t.ui.settingChange({
        service: "web",
        label: got.label,
        now: got.now,
        next: got.next,
      })
    await shows(t, "  web · build time limit  30 minutes → 60 minutes")
    expect(t.lines()).toEqual([
      "  web · source  ghcr.io/example/shop-web:1.4.2 → built with Dockerfile",
      "  web · build time limit  30 minutes → 60 minutes",
    ])
    await t.ui.close()
    const out: string[] = []
    const ui = plainUi(
      (line) => out.push(line),
      () => {}
    )
    for (const got of [g12, g14])
      ui.settingChange({
        service: "web",
        label: got.label,
        now: got.now,
        next: got.next,
      })
    expect(out).toEqual([lineOf(g12), lineOf(g14)])
  })
})

describe("G16 to G20: the refusals of set and unset, exit status 2", () => {
  test("G16 and G17", () => {
    pins("G16", G16({ id: "G16", service: "web" }))
    pins("G17", G17({ id: "G17", service: "web" }))
    for (const id of ["G16", "G17", "G18", "G19", "G20"] as const)
      expect(exitStatusOf(id)).toBe(2)
  })

  test("G18, the step-1b list, and G19 says it too (T200)", () => {
    // The row writes step 1's list and says step 1b's is the same with `build-secrets` after `build-network`.
    const stepOne = spanWith("G18", "There is no such setting.")
    expect(G18).toBe(
      stepOne.replace("build-network, ", "build-network, build-secrets, ")
    )
    expect(G18).not.toBe(stepOne)
    expect(rowsOf("G18")[0]).toContain(
      "(step 1b) the same with `build-secrets` after `build-network`"
    )
    expect(lineText({ id: "G18" })).toBe(G18)
    expect(lineText({ id: "G19" })).toBe(G18)
    fitsOneLine(G18)
  })

  test("G20's step-1 forms, in CS7's form; railpack in F5's words; the zekno.invalid form (T153)", () => {
    const forms = [
      "builder",
      "railpack",
      "dockerfile",
      "stage",
      "build-timeout",
      "build-network",
      "root",
    ] as const
    for (const refused of forms) {
      const said = G20({ id: "G20", refused })!
      pinsRefusal("G20", said)
      fitsOneLine(said)
      keepsTheHabits(said)
      expect(lineText({ id: "G20", refused })).toBe(said)
    }
    // T153: an image under zekno.invalid, its rule in C29's words (test/settings/build-compose-words.test.ts pins it).
    expect(lineText({ id: "G20", refused: "image" })).toBe(
      G20({ id: "G20", refused: "image" })!
    )
  })
})

describe("G22's image lines: the Compose text of a built service", () => {
  test("its image under zekno.invalid with the key whole, pull_policy never, and PORT, in today's quoted form", () => {
    const key = "3f9a1c2b7d4e".padEnd(64, "0")
    const text = composeText(
      built({}),
      new Map([["web", builtImageName("shop", key)]])
    )
    expect(text).toContain(`    image: "zekno.invalid/shop:${key}"\n`)
    expect(text).toContain('    pull_policy: "never"\n')
    expect(text).toContain('      "PORT": "3000"\n')
    // lines.md writes them without the quotes, the key cut after 12 characters.
    pins("G22", "image: zekno.invalid/shop:3f9a1c2b7d4e…")
    pins("G22", "pull_policy: never")
    pins("G22", 'PORT: "3000"')
  })
})

describe("zekno settings for a built service (G9, G11)", () => {
  const FILE = `${JSON.stringify(
    {
      zekno: 1,
      services: {
        web: {
          source: { root: "." },
          build: {
            builder: "dockerfile",
            dockerfile: "Dockerfile",
            stage: "runner",
            timeout: 3600,
          },
          networking: { port: 3000 },
        },
      },
    },
    null,
    2
  )}\n`

  test("at a terminal: the Build section between Source and the rest, labels 12 wide, only what is set", async () => {
    const m = machine()
    writeFileSync(join(m.project, "zekno.app.json"), FILE)
    const t = terminal(100, 30)
    m.deps.ui = t.ui
    expect(await m.zekno("settings")).toBe(0)
    await shows(t, "  Networking    port        3000, not published")
    const lines = t.lines()
    const at = lines.indexOf("  Source        root        .")
    expect(lines.slice(at, at + 6)).toEqual([
      "  Source        root        .",
      "  Build         builder     Dockerfile",
      "                dockerfile  Dockerfile",
      "                stage       runner",
      "                time limit  60 minutes",
      "  Networking    port        3000, not published",
    ])
    for (const line of lines.slice(at, at + 5)) pins("G9", line.trim())
    await t.ui.close()
  })

  test("piped, one line a setting, as the file holds it; with --json the same facts", async () => {
    const m = machine()
    writeFileSync(join(m.project, "zekno.app.json"), FILE)
    m.out.length = 0
    expect(await m.zekno("settings")).toBe(0)
    expect(m.out).toEqual([
      "web\tsource.root\t.",
      "web\tbuild.builder\tdockerfile",
      "web\tbuild.dockerfile\tDockerfile",
      "web\tbuild.stage\trunner",
      "web\tbuild.timeout\t3600",
      "web\tnetworking.port\t3000",
    ])
    for (const line of m.out.filter((each) => !each.includes("stage")))
      if (!line.includes("networking"))
        pins("G11", line.replaceAll("\t", "<TAB>"))
    m.out.length = 0
    expect(await m.zekno("settings", "--json")).toBe(0)
    const json = JSON.parse(m.out[0]!) as unknown
    expect(JSON.stringify(json)).toContain('"builder":"dockerfile"')
    expect(JSON.stringify(json)).toContain('"timeout":3600')
  })
})
