/**
 * The stops before signing a deploy that builds, in the app's deploy panel
 * (specs/016-build-from-source, design/lines.md part C: "the app shows its
 * panel with `✖ Checked`", as 015's stops do; tasks T152, T154): the stops
 * written after the approval of 2026-11-27 (C7's form for a path too long,
 * C19's for `.git`, C21a to C21c) and B15's refusal, each drawn from the
 * reducer's events as the app's effects send them
 * (app/effects/deploy-build.ts `stoppedBeforeSigning`): the panel, `✖ Checked`
 * with the stages after it not reached, and the sentence under the stage row
 * in the error colour, its commands without their backticks. The same through
 * the effects is test/app/deploy-build-effects.test.ts.
 */
import { describe, expect, test } from "bun:test"
import { renderToString } from "ink"

import { AppView } from "../../src/app/app"
import { stoppedBeforeSigning } from "../../src/app/effects/deploy-build"
import type { AppEvent } from "../../src/app/state/events"
import { initialState, update } from "../../src/app/state/state"
import type { State, TeamView } from "../../src/app/state/types"
import {
  BuildStop,
  lineText,
  type LineOf,
  type StopId,
} from "../../src/shared/build-lines"
import { withoutBackticks } from "../../src/ui/ink/marks"

const SIZE = { columns: 100, rows: 30 }

const TEAM: TeamView = {
  member: "ada",
  version: 2,
  servers: [
    {
      name: "prod-1",
      destination: "deploy@203.0.113.7",
      reachable: true,
      apps: [{ name: "shop", deploy: 6, state: "unknown" }],
    },
  ],
}

const play = (state: State, events: AppEvent[]): State =>
  events.reduce((current, event) => update(current, event).state, state)

/** The window as the app draws it. */
const draw = (state: State) =>
  renderToString(
    <AppView state={state} columns={SIZE.columns} rows={SIZE.rows} />,
    { columns: SIZE.columns }
  )

/** All the text, with the box lines and runs of spaces taken out, for wording that may wrap. */
const words = (screen: string) =>
  screen.replace(/[│╭╮╰╯─]/g, " ").replace(/\s+/g, " ")

/** Each stop, with lines.md's example values. */
const STOPS: LineOf<StopId>[] = [
  { id: "B15", service: "web", line: 1, server: "prod-1" },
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
    relation: "holds",
    whose: "home",
  },
  { id: "C21c", app: "shop-" },
]

const WHERE = {
  server: "prod-1",
  app: "shop",
  from: "~/code/shop/zekno.app.json",
}

describe("a stop before signing a deploy that builds, in the app (lines.md part C)", () => {
  test("the panel, ✖ Checked ○ Signed ○ Sent ○ Starting, and the stop's sentence under them", () => {
    for (const line of STOPS) {
      const events = stoppedBeforeSigning(WHERE, new BuildStop(line), 0)!
      const screen = draw(
        play(initialState({ kind: "team", team: TEAM }, SIZE), events)
      )
      expect(screen).toMatch(/╭─ Deploy ─+╮/)
      expect(screen).toMatch(/✖ Checked +○ Signed +○ Sent +○ Starting/)
      expect(words(screen)).toContain(`✖ ${withoutBackticks(lineText(line))}`)
      expect(screen).not.toContain("is used")
      const lines = screen.split("\n")
      expect(
        lines.findIndex((each) =>
          each.includes(`✖ ${lineText(line).slice(0, 20)}`)
        )
      ).toBeGreaterThan(lines.findIndex((each) => each.includes("✖ Checked")))
    }
  })

  test("C21b in the app reads as its row writes it, the command without its backticks", () => {
    const events = stoppedBeforeSigning(WHERE, new BuildStop(STOPS[4]!), 0)!
    const said = words(
      draw(play(initialState({ kind: "team", team: TEAM }, SIZE), events))
    )
    expect(said).toContain(
      "✖ The source.root of web holds your home folder, /Users/ada. zekno never sends your home folder or its own. Set the project's folder with zekno settings set web.root <folder>. Nothing was signed."
    )
  })

  test("a fault of the settings file is not drawn in the panel: it stays a notice, as today's faults", () => {
    const fault = new BuildStop({
      id: "C27",
      file: "zekno.app.json",
      service: "web",
    })
    expect(stoppedBeforeSigning(WHERE, fault)).toBeUndefined()
    expect(stoppedBeforeSigning(WHERE, new Error("other"))).toBeUndefined()
  })
})
