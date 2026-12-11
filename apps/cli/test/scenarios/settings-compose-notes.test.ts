/**
 * `zekno settings compose` for a built service, with its notes
 * (specs/016-build-from-source, design/lines.md G22; board `BuildNewLines`;
 * contracts/cli.md CL1; tasks T153): piped, the Compose text alone on
 * standard output, byte for byte, and G22's note on standard error; at a
 * stand-in terminal, the text, then an empty line and the note, dim and set
 * in by two, going on under itself at 100 columns. A temporary
 * `ZEKNO_HOME`, `memoryKeyStore()` and this repository's runner with the
 * stand-in for Docker, which no command here reaches. Step 1b's note, for a
 * build that reads secrets, with the placeholder (board `BuildNewLinesLater`;
 * T204). Step 2's note, for a build with Railpack, the same placeholder
 * (T244): nothing of Railpack is fetched or run to say it.
 */
import { describe, expect, test } from "bun:test"
import { rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { composeForFolder } from "../../src/ops/settings"
import { ready } from "../support/helpers"
import { terminal } from "../support/terminal"

const NOTE =
  "web's image name comes from the code in this folder. A fresh build, made from any machine, changes it."
/** G22's note for a build with Railpack, approved on 2026-11-28 (board `BuildNewLinesLater`, panel 14). */
const RAILPACK_NOTE =
  "web's image name is made at deploy, from Railpack's plan."

/** A folder with a settings file whose `web` is built from its Dockerfile, `build` added to its Build section, linked to shop on dev. */
async function builtFolder(build: Record<string, unknown> = {}) {
  const m = await ready()
  rmSync(join(m.project, "compose.yaml"))
  writeFileSync(
    join(m.project, "Dockerfile"),
    "FROM alpine:3.20\nCOPY . /app\n"
  )
  writeFileSync(
    join(m.project, "zekno.app.json"),
    `${JSON.stringify(
      {
        zekno: 1,
        services: {
          web: {
            build: { builder: "dockerfile", ...build },
            networking: { port: 3000 },
          },
        },
      },
      null,
      2
    )}\n`
  )
  if ((await m.zekno("link", "--app", "shop", "--server", "dev")) !== 0)
    throw new Error(m.lastErr())
  return m
}

describe("zekno settings compose says G22's note (T153)", () => {
  test("piped: the text on standard output, byte for byte; the note on standard error", async () => {
    const m = await builtFolder()
    const { text } = await composeForFolder(m.deps)
    const before = { out: m.out.length, err: m.err.length }
    expect(await m.zekno("settings", "compose")).toBe(0)
    expect(`${m.out.slice(before.out).join("\n")}\n`).toBe(text)
    expect(m.err.slice(before.err)).toEqual([NOTE])
  }, 60_000)

  test("at a terminal: the text, an empty line, then the note set in by two", async () => {
    const m = await builtFolder()
    const t = terminal(100, 40)
    const plain = m.deps.ui
    m.deps.ui = { ...t.ui, askSecret: plain.askSecret }
    expect(await m.zekno("settings", "compose")).toBe(0)
    await t.ui.close()
    const screen = t.screen().map((line) => line.trimEnd())
    const at = screen.indexOf(
      "  web's image name comes from the code in this folder. A fresh build, made from any machine, changes"
    )
    expect(at).toBeGreaterThan(0)
    expect(screen[at - 1]).toBe("")
    expect(screen[at + 1]).toBe("  it.")
    expect(screen.some((line) => line.startsWith("! "))).toBe(false)
  }, 60_000)

  test("a build that reads secrets (step 1b, T204): the placeholder, and the note naming the server of zekno.json", async () => {
    const m = await builtFolder({ secrets: ["NPM_TOKEN"] })
    const before = { out: m.out.length, err: m.err.length }
    expect(await m.zekno("settings", "compose")).toBe(0)
    expect(m.out.slice(before.out)).toContain(
      '    image: "zekno.invalid/shop:<made at deploy>"'
    )
    expect(m.err.slice(before.err)).toEqual([
      "web's image name is made at deploy, from the versions of its build secrets on dev.",
    ])
  }, 60_000)

  test("a build with Railpack (step 2, T244): the placeholder, and the note that the name comes from Railpack's plan, piped and at a terminal", async () => {
    const m = await builtFolder({ builder: "railpack" })
    // A folder Railpack would build: no Dockerfile, the app's own files.
    rmSync(join(m.project, "Dockerfile"))
    writeFileSync(join(m.project, "package.json"), '{"name":"shop"}\n')
    const before = { out: m.out.length, err: m.err.length }
    expect(await m.zekno("settings", "compose")).toBe(0)
    expect(m.out.slice(before.out)).toContain(
      '    image: "zekno.invalid/shop:<made at deploy>"'
    )
    expect(m.err.slice(before.err)).toEqual([RAILPACK_NOTE])

    const t = terminal(100, 40)
    const plain = m.deps.ui
    m.deps.ui = { ...t.ui, askSecret: plain.askSecret }
    expect(await m.zekno("settings", "compose")).toBe(0)
    await t.ui.close()
    const screen = t.screen().map((line) => line.trimEnd())
    const at = screen.indexOf(`  ${RAILPACK_NOTE}`)
    expect(at).toBeGreaterThan(0)
    expect(screen[at - 1]).toBe("")
    expect(screen.some((line) => line.startsWith("! "))).toBe(false)
  }, 60_000)
})
