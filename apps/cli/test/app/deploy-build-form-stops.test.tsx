/**
 * The stops before signing whose forms were said with a row's id or a
 * sentence not quite true, approved by the maintainer on 2026-11-30
 * (specs/016-build-from-source, design/lines.md, "Written on 2026-11-29"
 * part B; "Written on 2026-11-28": G43), in the app's deploy panel, drawn
 * from the reducer's events as the app's effects send them
 * (app/effects/deploy-build.ts `stoppedBeforeSigning`), as part C's stops
 * are: `✖ Checked` with the stages after it not reached, and the stop's
 * sentence under the stage row, its commands without their backticks. G47
 * comes after signing, from the runner's answer, and is said as every
 * refusal of the runner is.
 */
import { describe, expect, test } from "bun:test"
import { renderToString } from "ink"

import { AppView } from "../../src/app/app"
import { stoppedBeforeSigning } from "../../src/app/effects/deploy-build"
import type { AppEvent } from "../../src/app/state/events"
import { initialState, update } from "../../src/app/state/state"
import type { State, TeamView } from "../../src/app/state/types"
import { withoutBackticks } from "../../src/ui/ink/marks"
import { FORM_STOPS } from "../support/build-form-stops"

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

const WHERE = {
  server: "prod-1",
  app: "shop",
  from: "~/code/shop/zekno.app.json",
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

describe("a stop before signing in its form of 2026-11-29, in the app", () => {
  test("the panel, ✖ Checked ○ Signed ○ Sent ○ Starting, and the stop's sentence under them", () => {
    for (const stop of FORM_STOPS.filter((each) => each.line.id !== "G47")) {
      const events = stoppedBeforeSigning(WHERE, stop, 0)!
      const screen = draw(
        play(initialState({ kind: "team", team: TEAM }, SIZE), events)
      )
      expect(screen).toMatch(/✖ Checked +○ Signed +○ Sent +○ Starting/)
      expect(words(screen)).toContain(`✖ ${withoutBackticks(stop.message)}`)
    }
  })

  test("C18 reads as its row writes it, the command without its backticks", () => {
    const c18 = FORM_STOPS.find((each) => each.line.id === "C18")!
    const screen = draw(
      play(
        initialState({ kind: "team", team: TEAM }, SIZE),
        stoppedBeforeSigning(WHERE, c18, 0)!
      )
    )
    expect(words(screen)).toContain(
      "✖ The Dockerfile of web has no stage named release. None of its stages has a name. Name one with AS in its FROM line, or remove the setting with zekno settings unset web.stage. Nothing was signed."
    )
  })
})
