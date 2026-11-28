/**
 * `zekno status` for an app built from source, at a terminal and plain
 * (specs/016-build-from-source, contracts/cli.md CL9; board `BuildStatus`;
 * tasks T147): under the app's line (G27, today's), set in by two, the
 * service and how it was built (G28), the record dim as the server's word
 * (G29), which goes on under its first word when it is wider than the
 * window, and how the latest build ended after a red `✖` (G30); with no
 * terminal, the G32 lines. A server with no built app prints today's lines.
 *
 * The server is this repository's runner on this machine with the stand-in
 * for Docker (test/support/build-machine.ts): deploy 1 builds, deploy 2's
 * build runs out of memory. The record the runner answers is given
 * lines.md's example values (test/support/build-session.ts), so the lines
 * are the board's. A temporary `ZEKNO_HOME` and `memoryKeyStore()`.
 */
import { describe, expect, test } from "bun:test"
import type { AppBuildsAnswer, BuildRecord } from "@workspace/core"

import type { Cell } from "../../src/ui/types"
import {
  APP,
  buildingMachine,
  codeAt,
  deployVersions,
  WHERE,
} from "../support/build-machine"
import { standInSessions } from "../support/build-session"
import { ready } from "../support/helpers"
import { terminal } from "../support/terminal"

/** The record's fields as lines.md's example gives them, built today at 10:28 in this machine's time zone. */
function example(): Partial<BuildRecord> {
  const today = new Date()
  return {
    config: `sha256:3f9a1c2b7d4e${"0".repeat(52)}`,
    docker: { engine: "29.8.2", buildx: "0.34.1", buildkit: "0.31.1" },
    cache: true,
    bases: [`docker.io/library/node:22-slim@sha256:4c2e${"5".repeat(56)}9a1f`],
    built: new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
      10,
      28
    ).toISOString(),
  }
}

/** The runner's `builds` answers, the app's records given `change`. */
const withRecords =
  (change: Partial<BuildRecord>) =>
  (result: unknown): unknown => {
    const answer = result as { apps?: Record<string, AppBuildsAnswer> }
    if (answer.apps === undefined || !Object.hasOwn(answer.apps, APP))
      return result
    const app = answer.apps[APP]!
    return {
      apps: {
        ...answer.apps,
        [APP]: {
          ...app,
          records: app.records.map((record) => ({ ...record, ...change })),
        },
      },
    }
  }

describe("a built app whose latest build ran out of memory (G27 to G30, G32)", () => {
  test("at a terminal the board's lines under the app's line; plain, the G32 lines", async () => {
    const m = await buildingMachine()
    await deployVersions(m, [1])
    m.docker.script({ nextBuilds: [{ fail: "no_memory" }] })
    codeAt(m, 2)
    expect(await m.zekno("deploy", ...WHERE)).toBe(1)
    const values = example()
    standInSessions(m.deps, { rewrite: { builds: withRecords(values) } })

    // At a terminal 100 columns wide.
    const plainUi = m.deps.ui
    const t = terminal(100)
    const drawn: { cells: readonly Cell[]; setIn?: number }[] = []
    const draw = t.ui.line
    t.ui.line = (plain, cells, setIn) => {
      if (cells !== undefined) drawn.push({ cells, setIn })
      draw(plain, cells, setIn)
    }
    m.deps.ui = t.ui
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    await t.ui.close()
    m.deps.ui = plainUi
    const lines = t.lines().map((line) => line.trimEnd())
    const at = lines.findIndex((line) => line.startsWith(`${APP}  deploy 2`))
    expect(at).toBeGreaterThan(-1)
    expect(lines.slice(at + 1, at + 5)).toEqual([
      "  web  built today 10:28 with Dockerfile",
      "  dev says: image 3f9a1c2b7d4e, Docker 29.8.2 with BuildKit 0.31.1, cache used, base",
      "  node:22-slim@sha256:4c2e…9a1f",
      "  deploy 2  ✖ build failed: out of memory",
    ])

    // Their looks: G28 in the text colour, G29 dim, G30's deploy in the text colour then `✖` and how it ended in red.
    expect(drawn.slice(1)).toEqual([
      {
        cells: [
          { text: "web  built today 10:28 with Dockerfile", style: "plain" },
        ],
        setIn: 2,
      },
      {
        cells: [
          {
            text: "dev says: image 3f9a1c2b7d4e, Docker 29.8.2 with BuildKit 0.31.1, cache used, base node:22-slim@sha256:4c2e…9a1f",
            style: "quiet",
          },
        ],
        setIn: 2,
      },
      {
        cells: [
          { text: "deploy 2 ", style: "plain" },
          { text: "build failed: out of memory", mark: "✖", tone: "danger" },
        ],
        setIn: 2,
      },
    ])

    // Plain: today's app line, then one line a build and one for the build that failed.
    const from = m.out.length
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    expect(m.out.slice(from)).toEqual([
      "dev: team list version 2",
      `${APP}\tdeploy 2\tstopped`,
      `build\t${APP}\tweb\t1\tbuilt\tdockerfile\t${values.built!}\t3f9a1c2b7d4e\t29.8.2\tcached`,
      `build\t${APP}\tweb\t2\tfailed\tout_of_memory`,
    ])
  }, 120_000)
})

describe("a server with no built app (G27, CL14)", () => {
  test("at a terminal, nothing under the app's line", async () => {
    const m = await ready()
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    const t = terminal(100)
    m.deps.ui = t.ui
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    await t.ui.close()
    const lines = t.lines().map((line) => line.trimEnd())
    expect(lines.at(-1)).toBe(`${APP}  deploy 1  ● stopped`)
  }, 60_000)
})
