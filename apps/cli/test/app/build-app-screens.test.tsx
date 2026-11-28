/**
 * The app's other screens when an app builds (specs/016-build-from-source,
 * design/lines.md J10 to J19; board `BuildAppScreens`; tasks T149), each
 * drawn from the reducer's events at 100 by 30, as the board draws it, and
 * at the narrow width of 80 by 24: `d` in a folder that needs `zekno deploy`
 * once (J10), the first-time questions in the panel of "Remember this
 * folder?" (J12), a deploy whose build failed and the built services on the
 * app screen (J13, J14), and the settings screen's Source and Build rows
 * with the changed mark (J15 to J17) and the image emptied (J19). Home does
 * not change (J20): its own tests are as they were.
 */
import { describe, expect, test } from "bun:test"
import { renderToString } from "ink"

import { AppView } from "../../src/app/app"
import { builtWith, J10, J13, J19 } from "../../src/app/build-words"
import { questionParts } from "../../src/app/screens/deploy-questions"
import { valuePieces } from "../../src/app/screens/settings-layout"
import type { AppEvent } from "../../src/app/state/events"
import type { AppDeployRow, State } from "../../src/app/state/types"
import { lineText, type LineOf } from "../../src/shared/build-lines"
import { screenRows } from "../../src/settings/rows"
import type { Settings } from "../../src/settings/types"
import { withoutBackticks } from "../../src/ui/ink/marks"
import {
  K,
  opened,
  play as playSettings,
  settingsRead,
} from "../support/settings-view"
import { onHome, play, summaryOf } from "./build-screen-values"

const SIZES = [
  { columns: 100, rows: 30 },
  { columns: 80, rows: 24 },
] as const

/** The window as the app draws it. */
const draw = (state: State) =>
  renderToString(
    <AppView
      state={state}
      columns={state.size.columns}
      rows={state.size.rows}
    />,
    { columns: state.size.columns }
  )

/** All the text, box lines and runs of spaces taken out, for wording that may wrap. */
const words = (screen: string) =>
  screen.replace(/[│╭╮╰╯─]/g, " ").replace(/\s+/g, " ")

const lineOf = (screen: string, text: string) =>
  screen.split("\n").findIndex((line) => line.includes(text))

describe("J10: d in a folder with a Dockerfile and no settings file", () => {
  test("a notice above the hints: its first sentence bold after ✖, the rest under it, the command without its backticks", () => {
    for (const size of SIZES) {
      const screen = draw(
        play(onHome(size), [
          { type: "notice", notice: { tone: "error", text: J10 } },
        ])
      )
      const first = lineOf(
        screen,
        "✖ This folder has a Dockerfile and no settings file."
      )
      expect(first).toBeGreaterThan(-1)
      expect(screen.split("\n")[first + 1]).toContain(
        "  Run zekno deploy here once to set it up."
      )
    }
  })
})

describe("J12: the first-time questions in the panel of Remember this folder?", () => {
  const { summary } = summaryOf()
  const B24: LineOf<"B24"> = { id: "B24", server: "prod-1" }
  const B26: LineOf<"B26"> = {
    id: "B26",
    server: "prod-1",
    file: "zekno.app.json",
    path: "certs/server.key",
    kind: "private_key",
  }
  const asked = (
    size: { columns: number; rows: number },
    line: LineOf<"B24" | "B26">
  ) =>
    draw(
      play(onHome(size), [
        { type: "ask-build-yes", server: "prod-1", app: "shop", line, summary },
      ])
    )

  test("the question splits at its last question mark: its title, then what it means", () => {
    expect(questionParts(lineText(B24))).toEqual({
      title: "Send this folder to prod-1 and build it there?",
      rest: "zekno asks once for each folder on this machine.",
    })
    expect(questionParts(lineText(B26))).toEqual({
      title: "Send certs/server.key to prod-1?",
      rest: "It looks like a private key, and zekno.app.json names it.",
    })
  })

  test("B24 and B26: the question as the panel's title, the summary's block and its warning, what it means, then y deploy  n do not deploy, also as the hints", () => {
    for (const line of [B24, B26])
      for (const size of SIZES) {
        const screen = asked(size, line)
        const { title, rest } = questionParts(lineText(line))
        expect(screen).toMatch(
          new RegExp(`╭─ ${title.replace(/[?.]/g, "\\$&")} ─+╮`)
        )
        // At 80 columns the header's place is cut, as today's questions' are.
        if (size.columns === 100) expect(screen).toContain("› deploy")
        const text = words(screen)
        expect(text).toContain(
          "Sends this folder to prod-1 sealed, so only prod-1 can open it files 1,204 files, 18 MB largest src 9 MB, public 6 MB, prisma 1 MB left out node_modules, .next (.dockerignore) .git (zekno's own rule) .env, .env.local (they look like they hold secrets) builds web and worker, one build with Dockerfile"
        )
        expect(text).toContain(
          "! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time. To pin it, write node:22-slim@sha256:<digest> in its FROM line."
        )
        // The notes follow on the deploy screen, never in the question.
        expect(text).not.toContain(".env was left out")
        expect(text).not.toContain("This signature does not cover")
        expect(lineOf(screen, rest)).toBeGreaterThan(
          lineOf(screen, "To pin it")
        )
        const keys = screen
          .split("\n")
          .filter((each) => each.includes("y deploy  n do not deploy"))
        expect(keys).toHaveLength(2)
        expect(screen.trimEnd().split("\n").at(-1)).toContain(
          "y deploy  n do not deploy"
        )
      }
  })

  test("at 100 by 30, as the board draws it: every row of the block; in a shorter window, its last rows give way and the warning stays", () => {
    const wide = words(asked({ columns: 100, rows: 30 }, B24))
    expect(wide).toContain("reads API_URL (a plain variable)")
    const short = words(asked({ columns: 100, rows: 24 }, B24))
    expect(short).not.toContain("reads API_URL")
    expect(short).toContain("! The Dockerfile of web starts from node:22-slim")
    expect(short).toContain("zekno asks once for each folder on this machine.")
  })

  test("a title too long for the panel's top line is said in full first", () => {
    const path = `assets/keys/${"deploy-key-".repeat(6)}server.pem`
    const screen = asked({ columns: 100, rows: 30 }, { ...B26, path })
    // Cut on the panel's top line, then said whole under it, a word longer than the panel going on on the next line.
    expect(screen).toMatch(/╭─ ?Send assets\/keys\/[a-z-]+ ─*╮/)
    expect(screen.replace(/[│ ]*\n[│ ]*/g, "")).toContain(
      `Send ${path} to prod-1?`
    )
  })
})

describe("J13, J14: the app screen of an app that builds", () => {
  const at = new Date()
  at.setHours(10, 41, 0, 0)
  const deploys: AppDeployRow[] = [
    {
      sequence: 7,
      outcome: "start_failed",
      buildFailed: true,
      at: at.toISOString(),
      signer: "Ada",
      teamVersion: 2,
      services: [builtWith(["web", "worker"], "Dockerfile")],
      secrets: [
        { name: "DATABASE_URL", version: 1 },
        { name: "SESSION_KEY", version: 1 },
      ],
    },
    {
      sequence: 6,
      outcome: "started",
      at: at.toISOString(),
      signer: "Ada",
      teamVersion: 2,
      services: [builtWith(["web", "worker"], "Dockerfile")],
      secrets: [],
    },
  ]
  const onApp = (size: { columns: number; rows: number }) =>
    play(onHome(size), [
      { type: "key", key: { kind: "right" } },
      { type: "key", key: { kind: "enter" } },
      { type: "app-view", server: "prod-1", app: "shop", deploys, secrets: [] },
    ])

  test("✖ build failed in the list, and the selected deploy's services row says how it was built", () => {
    const wide = draw(onApp({ columns: 100, rows: 30 }))
    expect(wide).toMatch(/❯ 7 +✖ build failed +today 10:41/)
    expect(wide).toMatch(/ {3}6 +✔ started +today 10:41/)
    expect(wide).toContain("services  web, worker (built with Dockerfile)")
    expect(wide).toContain(`✖ ${J13}`)
    const narrow = draw(onApp({ columns: 80, rows: 24 }))
    expect(narrow).toMatch(/❯ 7 +✖ build failed/)
    expect(narrow).toContain("web, worker (built with Dockerfile), 2 secrets")
  })
})

describe("J15 to J17, J19: the settings screen of a built service", () => {
  const BUILT: Settings = {
    version: 1,
    services: [
      [
        "web",
        {
          build: { builder: "dockerfile", dockerfile: "Dockerfile.dev" },
          start: "bun run start",
          port: 3000,
        },
      ],
    ],
  }
  const DEPLOYED: Settings = {
    version: 1,
    services: [
      [
        "web",
        {
          build: { builder: "dockerfile", dockerfile: "Dockerfile" },
          start: "bun run start",
          port: 3000,
        },
      ],
    ],
  }

  test("root and include under Source, every Build row after it, the changed mark on the Dockerfile; no image row", () => {
    for (const size of SIZES) {
      const screen = draw(
        playSettings(
          opened(size),
          settingsRead(BUILT, { deployed: DEPLOYED }),
          K.down,
          K.down,
          K.down
        ).state
      )
      const rows = screen.split("\n")
      const source = lineOf(screen, "Source")
      expect(rows[source + 1]).toMatch(/ {2}root {8}\./)
      expect(rows[source + 2]).toMatch(/ {2}include {5}none/)
      expect(rows[source + 3]).toContain("Build")
      expect(rows[source + 4]).toMatch(/ {2}builder {5}Dockerfile/)
      expect(words(rows.slice(source + 5, source + 7).join(" "))).toContain(
        "❯ dockerfile Dockerfile.dev ! changed, not deployed (was Dockerfile)"
      )
      expect(screen).toMatch(/stage {7}the last stage/)
      expect(screen).toMatch(/time limit {2}30 minutes/)
      expect(screen).not.toMatch(/ image /)
    }
  })

  test("the rows not set are drawn dim", () => {
    const rows = screenRows(BUILT.services[0]!, DEPLOYED, undefined)
    const dim = (label: string) =>
      valuePieces(
        rows.find((row) => row.label === label)!,
        "yellow"
      )[0]!.dim
    expect(dim("stage")).toBe(true)
    expect(dim("time limit")).toBe(true)
    expect(dim("network")).toBe(true)
    expect(dim("builder")).toBe(false)
    expect(dim("dockerfile")).toBe(false)
  })

  test("J19: the image of a service with no build, emptied, says its rule in the box", () => {
    const image: Settings = {
      version: 1,
      services: [["web", { image: "ghcr.io/example/shop-web:1.4.2" }]],
    }
    const events: AppEvent[] = [
      settingsRead(image),
      K.enter,
      ...Array.from({ length: 40 }, () => K.backspace),
      K.enter,
    ]
    const screen = draw(playSettings(opened(), ...events).state)
    expect(screen).toContain("Change a setting  web · image")
    expect(screen).toContain(J19)
    expect(screen).not.toContain(withoutBackticks("A service needs an image."))
  })
})
