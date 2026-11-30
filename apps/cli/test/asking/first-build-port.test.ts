/**
 * A11 at a stand-in terminal, 100 columns wide (specs/016-build-from-source,
 * design/lines.md A11; board `BuildFirstDeploy`, "the other answers"): a
 * port refused at `Build, another port` says today's two sentences for a
 * port, `That is not a port.` then `Use a port from 1 to 65535.`, as
 * `settingWords("port")` gives them, and the port stays as typed. Found by
 * the walkthrough of step 1 (T185). A temporary folder and `ZEKNO_HOME`.
 */
import { describe, expect, test } from "bun:test"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { askFirstBuild } from "../../src/asking/first-build"
import { machine } from "../support/helpers"
import { KEYS, shows, terminal } from "../support/terminal"

describe("A11: the port asked after `Build, another port`", () => {
  test("80800 is refused with both sentences; 8080 then leaves `✔ Build  port 8080`", async () => {
    const m = machine()
    writeFileSync(
      join(m.project, "Dockerfile"),
      "FROM alpine:3.20\nEXPOSE 3000\nCOPY . /app\n"
    )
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
    t.keys("80800")
    t.keys(KEYS.enter)
    await shows(t, "  That is not a port. Use a port from 1 to 65535.")
    expect(t.lines()).toContain("? Port › 80800")
    for (let n = 0; n < 5; n++) t.keys(KEYS.backspace)
    t.keys("8080")
    t.keys(KEYS.enter)
    expect(await asked).toMatchObject({ kind: "build", port: 8080 })
    await shows(t, "✔ Build  port 8080")
    await t.ui.close()
  }, 30_000)
})
