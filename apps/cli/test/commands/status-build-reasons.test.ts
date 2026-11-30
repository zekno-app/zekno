/**
 * `zekno status` for an app whose latest build failed for a reason G30's
 * approved row gave no words for (specs/016-build-from-source,
 * design/lines.md, "Written on 2026-11-28": G30, approved by the maintainer
 * on 2026-11-30; tasks T147): at a terminal, set in by two under the app's
 * line, the deploy in the text colour, then how it ended after a red `✖`,
 * `build failed: a step failed`, where it said the row's id; with no
 * terminal the G32 line, unchanged, its reason as `--json` names it. The
 * words of every reason are pinned in test/shared/build-forms.test.ts.
 *
 * The server is this repository's runner on this machine with the stand-in
 * for Docker (test/support/build-machine.ts): deploy 1 builds, deploy 2's
 * build fails at a step. A temporary `ZEKNO_HOME` and `memoryKeyStore()`.
 */
import { describe, expect, test } from "bun:test"

import type { Cell } from "../../src/ui/types"
import {
  APP,
  buildingMachine,
  codeAt,
  deployVersions,
  WHERE,
} from "../support/build-machine"
import { terminal } from "../support/terminal"

describe("a built app whose latest build failed at a step (G30, G32)", () => {
  test("at a terminal `build failed: a step failed` after a red ✖; plain, the G32 line as before", async () => {
    const m = await buildingMachine()
    await deployVersions(m, [1])
    m.docker.script({ nextBuilds: [{ fail: "step" }] })
    codeAt(m, 2)
    expect(await m.zekno("deploy", ...WHERE)).toBe(1)

    const plainUi = m.deps.ui
    const t = terminal(100)
    const drawn: (readonly Cell[])[] = []
    const draw = t.ui.line
    t.ui.line = (plain, cells, setIn) => {
      if (cells !== undefined) drawn.push(cells)
      draw(plain, cells, setIn)
    }
    m.deps.ui = t.ui
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    await t.ui.close()
    m.deps.ui = plainUi
    const lines = t.lines().map((line) => line.trimEnd())
    expect(lines).toContain("  deploy 2  ✖ build failed: a step failed")
    expect(lines.some((line) => /\bG30\b/.test(line))).toBe(false)
    expect(drawn.at(-1)).toEqual([
      { text: "deploy 2 ", style: "plain" },
      { text: "build failed: a step failed", mark: "✖", tone: "danger" },
    ])

    const from = m.out.length
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    expect(m.out.slice(from)).toContain(
      `build\t${APP}\tweb\t2\tfailed\tstep_failed`
    )
  }, 120_000)
})
