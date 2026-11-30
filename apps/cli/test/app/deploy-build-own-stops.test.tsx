/**
 * The stops before signing that had no row until 2026-11-30, and C1a, in the
 * app's deploy panel (specs/016-build-from-source, design/lines.md, "Written
 * on 2026-11-29" part A, "in the app the checked panel's sentence": C32 to
 * C38; "Written on 2026-11-28": C1a; tasks T156, T152): each drawn from the
 * reducer's events as the app's effects send them
 * (app/effects/deploy-build.ts `stoppedBeforeSigning`), as part C's stops
 * are (test/app/deploy-build-stops-screen.test.tsx): the panel, `✖ Checked`
 * with the stages after it not reached, and the stop's sentence under the
 * stage row, its commands without their backticks. A fault of the settings
 * file with no row before stays a notice, as today's faults do.
 */
import { describe, expect, test } from "bun:test"
import { renderToString } from "ink"

import { AppView } from "../../src/app/app"
import { stoppedBeforeSigning } from "../../src/app/effects/deploy-build"
import type { AppEvent } from "../../src/app/state/events"
import { initialState, update } from "../../src/app/state/state"
import type { State, TeamView } from "../../src/app/state/types"
import { ImageNameStop } from "../../src/dockerfile/images"
import { DockerfileStop } from "../../src/dockerfile/lex"
import { IgnoreStop } from "../../src/pack/ignore"
import { buildStop } from "../../src/settings/build-faults"
import { BuildStop } from "../../src/shared/build-lines"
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

/** Each stop, with lines.md's example values. */
const STOPS: Error[] = [
  new IgnoreStop({
    id: "ignore_pattern",
    why: "escape",
    file: ".dockerignore",
    at: 4,
  }),
  new IgnoreStop({
    id: "ignore_file",
    why: "line",
    file: ".dockerignore",
    at: 12,
  }),
  new DockerfileStop({
    id: "dockerfile_size",
    why: "lines",
    file: "Dockerfile",
  }),
  new DockerfileStop({
    id: "dockerfile_directive",
    why: "escape",
    name: "escape",
    file: "Dockerfile",
    at: 1,
  }),
  new DockerfileStop({ id: "dockerfile_heredoc", file: "Dockerfile", at: 12 }),
  new ImageNameStop({
    id: "dockerfile_reference",
    service: "web",
    name: "Node:22",
    line: 1,
  }),
  new ImageNameStop({ id: "dockerfile_no_stage", service: "web" }),
  new BuildStop({ id: "C1a", pieces: 76, bound: 64, folders: 3 }),
  // lines.md's long build.dockerfile path: the first sentence shortened by C7's rule (2026-12-01).
  new IgnoreStop({
    id: "ignore_pattern",
    why: "class",
    file: "services/payments/api/docker/production.Dockerfile.dockerignore",
    at: 4,
  }),
  new DockerfileStop({
    id: "dockerfile_heredoc",
    file: "services/payments/api/docker/production.Dockerfile",
    at: 12,
  }),
]

describe("a stop before signing with a row since 2026-11-30, in the app", () => {
  test("the panel, ✖ Checked ○ Signed ○ Sent ○ Starting, and the stop's sentence under them", () => {
    for (const stop of STOPS) {
      const events = stoppedBeforeSigning(WHERE, stop, 0)
      expect({ stop: stop.message, drawn: events !== undefined }).toEqual({
        stop: stop.message,
        drawn: true,
      })
      const screen = draw(
        play(initialState({ kind: "team", team: TEAM }, SIZE), events!)
      )
      expect(screen).toMatch(/╭─ Deploy ─+╮/)
      expect(screen).toMatch(/✖ Checked +○ Signed +○ Sent +○ Starting/)
      expect(words(screen)).toContain(`✖ ${withoutBackticks(stop.message)}`)
      const lines = screen.split("\n")
      expect(
        lines.findIndex((each) =>
          each.includes(`✖ ${stop.message.slice(0, 20)}`)
        )
      ).toBeGreaterThan(lines.findIndex((each) => each.includes("✖ Checked")))
    }
  })

  test("C37 reads as its row writes it, the command without its backticks", () => {
    const events = stoppedBeforeSigning(WHERE, STOPS[6]!, 0)!
    expect(
      words(
        draw(play(initialState({ kind: "team", team: TEAM }, SIZE), events))
      )
    ).toContain(
      "✖ The Dockerfile of web has no FROM line, so it has nothing to build. Check that build.dockerfile names the Dockerfile, or set it with zekno settings set web.dockerfile <path>. Nothing was signed."
    )
  })

  test("a fault of the settings file with no row before is not drawn in the panel: it stays a notice", () => {
    for (const fault of [
      { id: "include_twice", service: "web" },
      { id: "builder_unknown", service: "web" },
    ] as const)
      expect(
        stoppedBeforeSigning(WHERE, buildStop(fault, "zekno.app.json"))
      ).toBeUndefined()
  })
})
