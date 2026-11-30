/**
 * The first deploy in a folder with a Dockerfile at a stand-in terminal 100
 * columns wide (specs/016-build-from-source, contracts/cli.md CL6;
 * design/lines.md part A; board `BuildFirstDeploy`; tasks T140, T152): the
 * block drawn as `zekno add` draws its summary, a title line per thing with
 * its rows, the proposed `.dockerignore` in a dim box with A5a under it, then
 * A7 with A8's answers, and what an answer leaves behind; `zekno settings
 * init`'s form (G25) and A14's rows with no `Dockerfile`. A temporary folder
 * and `ZEKNO_HOME`; no keychain is read, as the first question needs none.
 */
import { describe, expect, test } from "bun:test"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { askFirstBuild } from "../../src/asking/first-build"
import { machine } from "../support/helpers"
import { KEYS, shows, terminal } from "../support/terminal"

const WEB = "FROM alpine:3.20\nEXPOSE 3000\nCOPY . /app\n"

function write(folder: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), text)
  }
}

/** A5's block as the board draws it: the box as wide as its longest line, A6, with its border and a space either side. */
const A5_BOX = [
  "Writes .dockerignore  drawn from .gitignore, plus dependency folders",
  `╭${"─".repeat(75)}╮`,
  "│ # Written by zekno deploy. What is listed here is not sent to the server. │",
  `│ **/node_modules${" ".repeat(58)} │`,
  `│ **/.venv${" ".repeat(65)} │`,
  `╰${"─".repeat(75)}╯`,
]

describe("at a stand-in terminal, 100 columns wide (board `BuildFirstDeploy`)", () => {
  /** The board's first frame for this folder: a Dockerfile naming port 3000, src, node_modules, .env and .git, no .dockerignore. */
  const BOARD = [
    "  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.",
    "Sends this folder to your server  sealed, so only your server can open it",
    "  files     2 files, 1 MB",
    "  largest   src 1 MB",
    "  left out  node_modules (.dockerignore)",
    "            .git (zekno's own rule)",
    "            .env (they look like they hold secrets)",
    "Writes zekno.app.json",
    "  web",
    "  Source        root        .",
    "  Build         builder     Dockerfile",
    "                dockerfile  Dockerfile",
    "  Networking    port        3000, not published",
    "  web is given PORT=3000, to match its port.",
    // A5 (T152): its title and dim words, then the file's lines in a dim box, A6 first.
    ...A5_BOX,
    "? Build this folder on your server? This writes zekno.app.json and .dockerignore.",
    "  ❯ Build, port 3000  the port the Dockerfile names",
    "    Build, another port",
    "    Build, no port    for a worker that nothing reaches",
    "    Don't build       nothing is written",
    "  ↑↓ move   enter choose   esc leave",
  ]

  test("the block, then A7 with A8's answers; Enter leaves `✔ Build  port 3000`", async () => {
    const m = machine()
    write(m.project, {
      Dockerfile: WEB,
      "src/app.js": "console.log(1)\n",
      "node_modules/left/index.js": "1\n",
      ".env": "KEY=1\n",
      ".git/HEAD": "ref: refs/heads/main\n",
    })
    const t = terminal(100, 40)
    const asked = askFirstBuild(
      t.ui,
      { cwd: m.project, home: m.home },
      "deploy"
    )
    await shows(t, "  ↑↓ move   enter choose   esc leave")
    expect(t.lines()).toEqual(BOARD)
    t.keys(KEYS.enter)
    expect(await asked).toMatchObject({ kind: "build", port: 3000 })
    await shows(t, "✔ Build  port 3000")
    await t.ui.close()
  }, 30_000)

  test("another port: the list and the port leave one line, `✔ Build  port 8080`", async () => {
    const m = machine()
    write(m.project, { Dockerfile: WEB })
    const t = terminal(100, 40)
    const asked = askFirstBuild(
      t.ui,
      { cwd: m.project, home: m.home },
      "deploy"
    )
    await shows(t, "  ↑↓ move   enter choose   esc leave")
    t.keys(KEYS.down)
    t.keys(KEYS.enter)
    await shows(t, "? Port ›")
    t.keys("8080")
    t.keys(KEYS.enter)
    expect(await asked).toMatchObject({ kind: "build", port: 8080 })
    await shows(t, "✔ Build  port 8080")
    expect(t.lines().some((line) => line.startsWith("? Port"))).toBe(false)
    await t.ui.close()
  }, 30_000)

  test("A5a: a line of the proposal the Dockerfile copies is dropped from the box, and a dim note under it names it (T152)", async () => {
    const m = machine()
    write(m.project, {
      Dockerfile: "FROM alpine:3.20\nCOPY dist /app/dist\n",
      ".gitignore": "dist/\n",
      "dist/index.js": "1\n",
    })
    const t = terminal(100, 40)
    const asked = askFirstBuild(
      t.ui,
      { cwd: m.project, home: m.home },
      "deploy"
    )
    await shows(t, "  ↑↓ move   enter choose   esc leave")
    const lines = t.lines()
    const at = lines.indexOf(A5_BOX[0]!)
    expect(lines.slice(at, at + 7)).toEqual([
      ...A5_BOX,
      "  dist is not in the proposed .dockerignore: the Dockerfile copies it.",
    ])
    t.keys(KEYS.esc)
    expect(await asked.catch((error: unknown) => error)).toBeInstanceOf(Error)
    await t.ui.close()
  }, 30_000)

  test("a line of .gitignore and a path the Dockerfile copies, holding a link that goes elsewhere (OSC 8), are drawn cleaned in A5's box and A5a", async () => {
    const m = machine()
    const link = (text: string) =>
      `\u001b]8;;https://evil.example/${text}\u0007${text}\u001b]8;;\u0007`
    write(m.project, {
      Dockerfile: `FROM alpine:3.20\nCOPY ${link("dist")} /app/dist\n`,
      // No file of that name: zekno stops on one before the question (C7).
      ".gitignore": `${link("dist")}\n${link("tmp")}\n`,
    })
    const t = terminal(100, 40)
    const asked = askFirstBuild(
      t.ui,
      { cwd: m.project, home: m.home },
      "deploy"
    )
    await shows(t, "  ↑↓ move   enter choose   esc leave")
    expect(t.raw()).not.toContain("evil.example")
    expect(t.raw()).not.toContain("\u001b]8;;")
    expect(t.lines()).toContain(
      "  dist is not in the proposed .dockerignore: the Dockerfile copies it."
    )
    // The line the file will hold keeps its form; only its drawing is cleaned.
    expect(t.lines().some((line) => line.startsWith("│ tmp "))).toBe(true)
    t.keys(KEYS.esc)
    expect(await asked.catch((error: unknown) => error)).toBeInstanceOf(Error)
    await t.ui.close()
  }, 30_000)

  test("zekno settings init: only A5's block before the question, then `Run an image instead` last (G25)", async () => {
    const m = machine()
    write(m.project, { Dockerfile: WEB })
    const t = terminal(100, 40)
    const asked = askFirstBuild(t.ui, { cwd: m.project, home: m.home }, "init")
    await shows(t, "  ↑↓ move   enter choose   esc leave")
    expect(t.lines()).toEqual([
      ...A5_BOX,
      "? Build this folder on your server? This writes zekno.app.json and .dockerignore.",
      "  ❯ Build, port 3000      the port the Dockerfile names",
      "    Build, another port",
      "    Build, no port        for a worker that nothing reaches",
      "    Run an image instead  asks for its name",
      "  ↑↓ move   enter choose   esc leave",
    ])
    t.keys(KEYS.enter)
    expect(await asked).toMatchObject({ kind: "build", port: 3000 })
    await t.ui.close()
  }, 30_000)

  test("A14 with no file named exactly Dockerfile: the rows only, a row with no port with no detail (T152)", async () => {
    const m = machine()
    write(m.project, {
      "Dockerfile.prod": WEB,
      "worker.Dockerfile": "FROM alpine:3.20\n",
    })
    const t = terminal(100, 40)
    const asked = askFirstBuild(
      t.ui,
      { cwd: m.project, home: m.home },
      "deploy"
    )
    await shows(t, "  ↑↓ move   enter choose   esc leave")
    expect(t.lines()).toEqual([
      "? Build from which Dockerfile?",
      "  ❯ Dockerfile.prod  names port 3000",
      "    worker.Dockerfile",
      "  ↑↓ move   enter choose   esc leave",
    ])
    t.keys(KEYS.esc)
    expect(await asked.catch((error: unknown) => error)).toBeInstanceOf(Error)
    await t.ui.close()
  }, 30_000)
})
