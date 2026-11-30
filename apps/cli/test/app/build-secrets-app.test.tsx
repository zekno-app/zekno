/**
 * Build secrets in the full-screen app (specs/016-build-from-source, step
 * 1b; design/lines.md J12, J16, J18, part H; board `BuildAppScreens`, "Step
 * 1b"; tasks T203): H4 in the panel of "Remember this folder?", its title
 * the question and its body H4's own block (what it means, H4a, then H5
 * dim), never the summary; the settings screen's Build section ending with
 * the `secrets` row, `none` dim while not set, and its question `Build
 * secrets`; step 1b's stops before signing in the deploy panel under
 * `✖ Checked`, as part C's stops are; and C31, a fault of the settings file,
 * a notice as today's faults. Each drawn from the reducer's events, as the
 * app's effects send them.
 */
import { describe, expect, test } from "bun:test"
import { renderToString } from "ink"
import { join } from "node:path"

import { AppView } from "../../src/app/app"
import { stoppedBeforeSigning } from "../../src/app/effects/deploy-build"
import { boxLines } from "../../src/app/screens/settings-change"
import { valuePieces } from "../../src/app/screens/settings-layout"
import { top } from "../../src/app/state/reading"
import { initialState } from "../../src/app/state/state"
import type { State } from "../../src/app/state/types"
import {
  BuildStop,
  lineText,
  type LineOf,
  type StopId,
} from "../../src/shared/build-lines"
import { screenRows } from "../../src/settings/rows"
import type { Settings } from "../../src/settings/types"
import { withoutBackticks } from "../../src/ui/ink/marks"
import { themeFor } from "../../src/ui/terminal/theme"
import { drawnInColour, plainOf, wordRuns } from "../support/colour"
import {
  K,
  opened,
  play as playSettings,
  settingsRead,
  typing,
} from "../support/settings-view"
import { onHome, play, summaryOf, TEAM } from "./build-screen-values"

const SIZES = [
  { columns: 100, rows: 30 },
  { columns: 80, rows: 24 },
] as const

const draw = (state: State) =>
  renderToString(
    <AppView
      state={state}
      columns={state.size.columns}
      rows={state.size.rows}
    />,
    { columns: state.size.columns }
  )

const words = (screen: string) =>
  screen.replace(/[│╭╮╰╯─]/g, " ").replace(/\s+/g, " ")

/** H4 for `web` and NPM_TOKEN, the build starting from node:22-slim by tag. */
const H4_LINE: LineOf<"H4"> = {
  id: "H4",
  service: "web",
  secret: "NPM_TOKEN",
  images: ["node:22-slim"],
}

const askedH4 = (size: { columns: number; rows: number }) =>
  play(onHome(size), [
    {
      type: "ask-build-yes",
      server: "prod-1",
      app: "shop",
      line: H4_LINE,
      summary: summaryOf().summary,
    },
  ])

describe("J12: H4 in the panel of Remember this folder?", () => {
  test("at 100 by 30, as the board draws it: the question as the title, then H4's block, then the keys", () => {
    const panel = draw(askedH4({ columns: 100, rows: 30 }))
      .split("\n")
      .filter((line) => /[│╭╰]/.test(line))
      .map((line) => line.trim())
    expect(panel).toEqual([
      "╭─ Give NPM_TOKEN to the build of web? ────────────────────────────────────╮",
      "│ A build that reads a secret and reaches the internet can send it         │",
      "│ anywhere, and no signature prevents it.                                  │",
      "│                                                                          │",
      "│ It starts from node:22-slim by tag: whoever controls that tag can read   │",
      "│ NPM_TOKEN during the build.                                              │",
      "│                                                                          │",
      "│ zekno asks once on this machine for each secret, service, app and        │",
      "│ server.                                                                  │",
      "│                                                                          │",
      "│ y deploy  n do not deploy                                                │",
      "╰──────────────────────────────────────────────────────────────────────────╯",
    ])
  })

  test("never the summary's block, at either size; the keys also as the hints", () => {
    for (const size of SIZES) {
      const screen = draw(askedH4(size))
      expect(screen).not.toContain("Sends this folder")
      expect(screen).not.toContain("starts from node:22-slim, a tag")
      expect(words(screen)).toContain(
        "zekno asks once on this machine for each secret, service, app and server."
      )
      expect(
        screen
          .split("\n")
          .filter((line) => line.includes("y deploy  n do not deploy"))
      ).toHaveLength(2)
    }
  })

  test("H5 is dim, the rest in the text colour", () => {
    const { question } = play(onHome({ columns: 100, rows: 30 }), [
      {
        type: "ask-build-yes",
        server: "prod-1",
        app: "shop",
        line: H4_LINE,
      },
    ])
    const lines = drawnInColour(
      join(import.meta.dir, "../../src/app/screens/deploy-questions.tsx"),
      "BuildYesScreen",
      { question, columns: 100, rows: 30 }
    ).split("\n")
    const runsAt = (text: string) =>
      wordRuns(lines.find((line) => plainOf(line).includes(text))!).filter(
        (run) => !/^[│]+$/.test(run.text)
      )
    expect(runsAt("zekno asks once").every((run) => run.dim)).toBe(true)
    expect(runsAt("It starts from").some((run) => run.dim)).toBe(false)
    expect(runsAt("A build that reads").some((run) => run.dim)).toBe(false)
  })

  test("S2-1: H4a (a) for each image a step copies from or mounts by tag, with H4a's lines for the bases, before H5", () => {
    const panel = draw(
      play(onHome({ columns: 100, rows: 30 }), [
        {
          type: "ask-build-yes",
          server: "prod-1",
          app: "shop",
          line: {
            ...H4_LINE,
            taken: [
              { image: "ghcr.io/acme/tools:1.0", use: "copy" },
              { image: "ghcr.io/acme/helper:1", use: "mount" },
            ],
          },
        },
      ])
    )
      .split("\n")
      .filter((line) => /[│╭╰]/.test(line))
      .map((line) => line.trim())
    expect(panel.slice(4, 12)).toEqual([
      "│ It starts from node:22-slim by tag: whoever controls that tag can read   │",
      "│ NPM_TOKEN during the build.                                              │",
      "│ It copies files from ghcr.io/acme/tools:1.0 by tag: whoever controls     │",
      "│ that tag can read NPM_TOKEN during the build.                            │",
      "│ It mounts ghcr.io/acme/helper:1 by tag in a step: whoever controls that  │",
      "│ tag can read NPM_TOKEN during the build.                                 │",
      "│                                                                          │",
      "│ zekno asks once on this machine for each secret, service, app and        │",
    ])
    expect(panel.at(-2)).toBe(
      "│ y deploy  n do not deploy                                                │"
    )
  })
})

describe("J16, J18: the Build section's secrets row", () => {
  const BUILT: Settings = {
    version: 1,
    services: [
      [
        "web",
        {
          build: { builder: "dockerfile", dockerfile: "Dockerfile" },
          port: 3000,
        },
      ],
    ],
  }
  /** Source's root and include, then Build's builder to network: the secrets row is the eighth. */
  const SECRETS_ROW = 7
  const onSecrets = (size: { columns: number; rows: number }) =>
    playSettings(
      opened(size),
      settingsRead(BUILT),
      ...Array.from({ length: SECRETS_ROW }, () => K.down)
    ).state

  test("the last row of the Build section, `secrets  none`, dim while not set", () => {
    for (const size of SIZES) {
      const screen = draw(onSecrets(size))
      expect(screen).toMatch(/network {5}internet/)
      expect(screen).toMatch(/❯ secrets {5}none/)
    }
    const rows = screenRows(BUILT.services[0]!, undefined, undefined)
    const secrets = rows.find((row) => row.label === "secrets")!
    expect(rows.indexOf(secrets)).toBe(
      rows.findIndex((row) => row.label === "network") + 1
    )
    expect(valuePieces(secrets, "yellow")[0]).toMatchObject({
      text: "none",
      dim: true,
    })
  })

  test("enter: the panel names it `build secrets` and asks `Build secrets`; a list typed goes on to the question", () => {
    const state = playSettings(
      onSecrets({ columns: 100, rows: 30 }),
      K.enter
    ).state
    const screen = draw(state)
    expect(screen).toContain("Change a setting  web · build secrets")
    expect(screen).toContain("? Build secrets ›")
    const asking = playSettings(state, ...typing("NPM_TOKEN"), K.enter).state
    const screenNow = top(asking)
    if (screenNow.name !== "settings")
      throw new Error(`on ${screenNow.name}, not the settings screen`)
    expect(screenNow.change).toMatchObject({
      stage: "asking",
      next: { value: "NPM_TOKEN" },
    })
    const drawn = boxLines("web", screenNow.change!, themeFor("dark"), 92).map(
      (line) => line.map((piece) => piece.text).join("")
    )
    expect(drawn.some((line) => line.endsWith("web · build secrets"))).toBe(
      true
    )
  })
})

describe("step 1b's stops in the app", () => {
  const WHERE = {
    server: "prod-1",
    app: "shop",
    from: "~/code/shop/zekno.app.json",
  }
  const STOPS: LineOf<StopId>[] = [
    { id: "H10", name: "GIT_AUTH_TOKEN" },
    {
      id: "H12",
      service: "web",
      secret: "NPM_TOKEN",
      app: "shop",
      server: "prod-1",
    },
    { id: "H13", service: "web", secret: "NPM_TOKEN", app: "shop" },
    {
      id: "H20",
      service: "web",
      secrets: ["NPM_TOKEN"],
      line: 1,
      server: "prod-1",
    },
    {
      id: "F4b",
      server: "prod-1",
      part: "engine",
      version: "29.12.0",
      service: "web",
      secrets: ["NPM_TOKEN"],
    },
  ]
  const SIZE = { columns: 100, rows: 30 }

  test("each in the deploy panel under ✖ Checked, in its row's words, its commands without their backticks", () => {
    for (const line of STOPS) {
      const events = stoppedBeforeSigning(WHERE, new BuildStop(line), 0)!
      const screen = draw(
        play(initialState({ kind: "team", team: TEAM }, SIZE), events)
      )
      expect(screen).toMatch(/✖ Checked +○ Signed +○ Sent +○ Starting/)
      expect(words(screen)).toContain(`✖ ${withoutBackticks(lineText(line))}`)
      expect(lineText(line)).not.toBe(line.id)
    }
  })

  test("C31, a fault of the settings file: a notice, not the panel, as today's faults", () => {
    const c31 = new BuildStop({
      id: "C31",
      file: "zekno.app.json",
      service: "web",
    })
    expect(stoppedBeforeSigning(WHERE, c31)).toBeUndefined()
    expect(c31.message).toBe(
      "zekno.app.json could not be read as settings. web, build.secrets: at most 32 names."
    )
  })
})
