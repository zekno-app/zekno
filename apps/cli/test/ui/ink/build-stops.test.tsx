/**
 * The stops before signing a deploy that builds, at a stand-in terminal 100
 * columns wide (specs/016-build-from-source, design/lines.md part C; boards
 * `BuildStops` and `BuildSettingsFaults`; tasks T142): `✖`, the first
 * sentence bold on one line with its mark, the rest dim under it, set in by
 * two, commands without their backticks; with no terminal, one line on
 * standard error with its backticks. The stops written after the approval
 * of 2026-11-27 (C7's form for a path too long, C19's for `.git`, C21a to
 * C21c) the same way (tasks T152).
 */
import { describe, expect, test } from "bun:test"

import { lineText, type LineOf } from "../../../src/shared/build-lines"
import { plainUi } from "../../../src/ui/plain/plain"
import { shows, terminal } from "../../support/terminal"

const C1: LineOf<"C1"> = {
  id: "C1",
  bytes: 734_000_000,
  largest: [
    { folder: "node_modules", bytes: 612_000_000 },
    { folder: ".next", bytes: 98_000_000 },
  ],
}
const C18: LineOf<"C18"> = {
  id: "C18",
  service: "web",
  stage: "release",
  stages: ["deps", "build", "runner"],
}

describe("a stop at a terminal (board `BuildStops`)", () => {
  test("C1 and C18 as the board draws them", async () => {
    const t = terminal(100, 30)
    t.ui.error(lineText(C1))
    t.ui.error(lineText(C18))
    t.ui.error(lineText({ id: "C28", file: "zekno.app.json", service: "web" }))
    await shows(t, "✖ zekno.app.json could not be read as settings.")
    expect(t.lines()).toEqual([
      "✖ This deploy would send 734 MB, over the 537 MB a deploy can carry.",
      "  Largest: node_modules 612 MB, .next 98 MB. List them in .dockerignore, then deploy again. Nothing",
      "  was signed.",
      "✖ The Dockerfile of web has no stage named release.",
      "  Its stages are deps, build and runner. Set one with zekno settings set web.stage <stage>. Nothing",
      "  was signed.",
      "✖ zekno.app.json could not be read as settings.",
      "  web, build.network: use internet or none.",
    ])
    await t.ui.close()
  })

  test("with no terminal: one line on standard error, its backticks kept", () => {
    const err: string[] = []
    plainUi(
      () => {},
      (line) => err.push(line)
    ).error(lineText(C18))
    expect(err).toEqual([
      "The Dockerfile of web has no stage named release. Its stages are deps, build and runner. Set one with `zekno settings set web.stage <stage>`. Nothing was signed.",
    ])
  })
})

/** The stops of board `BuildNewLines`, written after the approval of 2026-11-27, with lines.md's example values (T152). */
const NEW_STOPS: LineOf<"C7" | "C19" | "C21a" | "C21b" | "C21c">[] = [
  {
    id: "C7",
    path: `public/fonts/${"a".repeat(150)}/inter-variable-latin-ext.woff2`,
    why: "too_long",
  },
  { id: "C19", file: "zekno.app.json", path: ".git" },
  {
    id: "C21a",
    file: "zekno.app.json",
    service: "web",
    dockerfiles: ["Dockerfile", "Dockerfile.prod", "api/Dockerfile"],
  },
  {
    id: "C21b",
    service: "web",
    folder: "/Users/ada",
    relation: "is",
    whose: "home",
  },
  {
    id: "C21b",
    service: "web",
    folder: "/Users/ada/.zekno",
    relation: "holds",
    whose: "zekno",
  },
  { id: "C21c", app: "shop-" },
]

describe("the stops written after the approval of 2026-11-27 (board `BuildNewLines`; T152)", () => {
  test("at a terminal: `✖`, the first sentence alone on its line, the rest under it set in by two, commands without their backticks", async () => {
    const t = terminal(100, 30)
    for (const line of NEW_STOPS) t.ui.error(lineText(line))
    await shows(
      t,
      "✖ The app shop- cannot be built, since an image name cannot end with a hyphen."
    )
    expect(t.lines()).toEqual([
      "✖ public/fonts/…/inter-variable-latin-ext.woff2 cannot be sent: its path is too long.",
      "  Rename it, or list it in .dockerignore. Nothing was signed.",
      "✖ zekno.app.json names .git to send, and no one said yes to that on this machine.",
      "  Run zekno deploy once at a terminal to answer. Nothing was signed.",
      "✖ zekno.app.json names no Dockerfile for web, and the folder sent holds several.",
      "  They are Dockerfile, Dockerfile.prod and api/Dockerfile. Set one with zekno settings set",
      "  web.dockerfile <path>. Nothing was signed.",
      "✖ The source.root of web is your home folder, /Users/ada.",
      "  zekno never sends your home folder or its own. Set the project's folder with zekno settings set",
      "  web.root <folder>. Nothing was signed.",
      "✖ The source.root of web holds zekno's own folder, /Users/ada/.zekno.",
      "  zekno never sends your home folder or its own. Set the project's folder with zekno settings set",
      "  web.root <folder>. Nothing was signed.",
      "✖ The app shop- cannot be built, since an image name cannot end with a hyphen.",
      "  Deploy it under a name that ends with a letter or a digit, with zekno deploy --app <app>. Nothing",
      "  was signed.",
    ])
    await t.ui.close()
  })

  test("with no terminal: one line each on standard error, its backticks kept, nothing on standard output", () => {
    const out: string[] = []
    const err: string[] = []
    const ui = plainUi(
      (line) => out.push(line),
      (line) => err.push(line)
    )
    for (const line of NEW_STOPS) ui.error(lineText(line))
    expect(err).toEqual(NEW_STOPS.map(lineText))
    expect(err[2]).toBe(
      "zekno.app.json names no Dockerfile for web, and the folder sent holds several. They are Dockerfile, Dockerfile.prod and api/Dockerfile. Set one with `zekno settings set web.dockerfile <path>`. Nothing was signed."
    )
    expect(out).toEqual([])
  })
})
