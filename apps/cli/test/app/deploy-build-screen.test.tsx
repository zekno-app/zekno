/**
 * The app's deploy screen for a deploy that builds (specs/016-build-from-source,
 * design/lines.md J1 to J9; board `BuildAppDeploy`; tasks T148, T150), drawn
 * from the reducer's events as the app's effects send them
 * (test/app/build-screen-values.ts holds lines.md's example values): the
 * panel's `builds` and `sends` rows after `from` (J1); the build stage in the
 * stage row (J2); each live line under it (J3); the summary's block above
 * the panel, whole in a tall window and cut by J4's rule in a short one, one
 * group for each folder sent (J4); `o` (J5); a failed build's lead, panel and
 * line of what to do (J6, J7); the header's time (J8); and J9's line. Every
 * window is 100 columns wide, as the board draws it, unless it says so.
 * Lines are compared with the words files' own functions by their ids,
 * never typed by hand (FR-092).
 */
import { describe, expect, test } from "bun:test"
import { renderToString } from "ink"

import { AppView } from "../../src/app/app"
import {
  blockUnits,
  fitUnits,
  leadLines,
  unitRows,
} from "../../src/app/screens/deploy-build"
import type { AppEvent } from "../../src/app/state/events"
import type { State } from "../../src/app/state/types"
import { failedWords, E4, E6 } from "../../src/shared/build-failed-words"
import { lineText, type BuildLine } from "../../src/shared/build-lines"
import { D19Live } from "../../src/shared/build-words"
import type { BuildFailure, FailedLead } from "../../src/shared/deploy-build"
import { withoutBackticks } from "../../src/ui/ink/marks"
import {
  FACTS,
  FOLDER,
  onHome,
  play,
  said,
  stage,
  stagesTo,
  started,
  summaryOf,
} from "./build-screen-values"

const WIDE = { columns: 100, rows: 30 }
const TALL = { columns: 100, rows: 50 }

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

/** The spinner's frames, any one of which the stage in progress shows. */
const SPIN = "[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]"

/** The window's lines, and the index of the first holding `text`. */
const lineOf = (screen: string, text: string) =>
  screen.split("\n").findIndex((line) => line.includes(text))

/** A deploy of shop that builds, in a window of `size`, after `events`. */
const deployed = (size: typeof WIDE, ...events: AppEvent[]) =>
  play(onHome(size), [started(), ...events])

const ended = (
  outcome: "started" | "build_failed",
  text: string,
  failure?: BuildFailure
): AppEvent => ({
  type: "deploy-ended",
  outcome,
  notice: { tone: outcome === "started" ? "success" : "error", text },
  at: Date.now(),
  ...(failure === undefined ? {} : { failure }),
})

describe("J1, J2, J3: the panel's rows, the build stage and the live line", () => {
  test("while it builds: builds and sends after from, ⠹ Building between Sent and Starting, the builder's latest line (D4)", () => {
    const line: BuildLine = { id: "D4", line: "#9 [build 4/7] RUN npm ci" }
    const screen = draw(deployed(WIDE, ...stagesTo("building"), said(line)))
    const rows = screen.split("\n")
    const from = lineOf(screen, "from      ~/code/shop/zekno.app.json")
    expect(rows[from + 1]).toContain(
      "builds    web and worker, one build with Dockerfile"
    )
    expect(rows[from + 2]).toContain("sends     1,204 files, 18 MB")
    expect(rows[from + 3]).toContain("secrets   2 (DATABASE_URL, SESSION_KEY)")
    expect(screen).toMatch(
      new RegExp(
        `✔ Checked   ✔ Signed   ✔ Sent   ${SPIN} Building   ○ Starting`
      )
    )
    const live = lineOf(screen, lineText(line))
    expect(live).toBe(lineOf(screen, "Building") + 2)
    // J9, kept, at the foot.
    expect(screen).toContain(
      "Leaving this screen does not cancel the deploy. Quitting zekno waits for it to finish."
    )
  })

  test("each live line in turn, in the live line's place under the stage row (D2, D3, D19, D4, D5, D6)", () => {
    const cases: [AppEvent[], BuildLine, string, string][] = [
      [
        stagesTo("sent"),
        { id: "D2", sent: 6e6, total: 18e6 },
        "Sent",
        "○ Building",
      ],
      [
        stagesTo("sent"),
        { id: "D3", server: "prod-1", sent: 6e6, total: 12e6 },
        "Sent",
        "○ Building",
      ],
      [
        stagesTo("building"),
        { id: "D19", server: "prod-1", app: "blog", seconds: 240, limit: 1800 },
        "Building",
        "✔ Sent",
      ],
      [
        stagesTo("building"),
        { id: "D4", line: "#9 [build 4/7] RUN npm ci" },
        "Building",
        "✔ Sent",
      ],
      [
        stagesTo("building"),
        { id: "D5", service: "web", line: "#9 [build 4/7] RUN npm ci" },
        "Building",
        "✔ Sent",
      ],
      [
        stagesTo("building"),
        { id: "D6", service: "web", deploy: 6 },
        "Building",
        "✔ Sent",
      ],
    ]
    for (const [stages, line, active, beside] of cases) {
      const screen = draw(deployed(WIDE, ...stages, said(line)))
      const text = line.id === "D19" ? D19Live(line) : lineText(line)
      expect({ line: line.id, live: lineOf(screen, text) }).toEqual({
        line: line.id,
        live: lineOf(screen, "○ Starting") + 2,
      })
      expect(screen).toMatch(new RegExp(`${SPIN} ${active}`))
      expect(screen).toContain(beside)
    }
  })

  test("the app starting takes the live line back for Docker's own line", () => {
    const screen = draw(
      deployed(
        WIDE,
        ...stagesTo("built"),
        said({ id: "D4", line: "#12 exporting to image" }),
        stage("starting"),
        { type: "deploy-progress", lines: ["Container shop-web-1  Starting"] }
      )
    )
    expect(screen).toContain("Container shop-web-1  Starting")
    expect(screen).not.toContain("#12 exporting to image")
    expect(screen).toMatch(new RegExp(`✔ Built   ${SPIN} Starting`))
  })

  test("every build reused, once it ended: ✔ Reused, and D6 stays dim under the stage row", () => {
    const line: BuildLine = { id: "D6", service: "web", deploy: 6 }
    const screen = draw(
      deployed(
        WIDE,
        ...stagesTo("sent"),
        said(line),
        stage("reused"),
        stage("starting"),
        stage("started"),
        ended("started", "shop is live on prod-1 in 6.1s")
      )
    )
    expect(screen).toMatch(
      /✔ Checked {3}✔ Signed {3}✔ Sent {3}✔ Reused {3}✔ Started/
    )
    expect(lineOf(screen, lineText(line))).toBe(lineOf(screen, "✔ Reused") + 2)
    expect(lineOf(screen, "✔ shop is live on prod-1 in 6.1s")).toBe(
      lineOf(screen, lineText(line)) + 2
    )
  })
})

describe("J4: the summary's block above the panel", () => {
  const units = (facts = FACTS, columns = 94) =>
    blockUnits(summaryOf(facts).summary, columns, "yellow")

  test("in a window of 50 rows, whole: the title, its rows, B14's warning, then every note, above the panel", () => {
    const screen = draw(
      deployed(TALL, ...stagesTo("building"), said({ id: "D4", line: "#9" }))
    )
    const text = words(screen)
    expect(text).toContain(
      "Sends this folder to prod-1 sealed, so only prod-1 can open it files 1,204 files, 18 MB largest src 9 MB, public 6 MB, prisma 1 MB left out node_modules, .next (.dockerignore) .git (zekno's own rule) .env, .env.local (they look like they hold secrets) builds web and worker, one build with Dockerfile reads API_URL (a plain variable) ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time. To pin it, write node:22-slim@sha256:<digest> in its FROM line."
    )
    for (const note of [...FOLDER.notes, ...FACTS.notes])
      expect(text).toContain(withoutBackticks(lineText(note)))
    // The order: title, rows, warning, notes; then the panel.
    expect(lineOf(screen, "! The Dockerfile")).toBeGreaterThan(
      lineOf(screen, "reads     API_URL")
    )
    expect(lineOf(screen, ".env was left out")).toBeGreaterThan(
      lineOf(screen, "To pin it")
    )
    expect(lineOf(screen, "╭─ Deploy 7")).toBeGreaterThan(
      lineOf(screen, "named by tag and packages")
    )
    // Drawn as the board draws it: rows set in by two, labels in a column of ten, notes set in by two.
    expect(screen).toContain(
      "   Sends this folder to prod-1  sealed, so only prod-1 can open it\n     files     1,204 files, 18 MB\n"
    )
    expect(screen).toContain("               .git (zekno's own rule)\n")
    expect(screen).toMatch(/\n {3}! The Dockerfile of web starts/)
    expect(screen).toMatch(/\n {5}\.env was left out:/)
  })

  test("in a window of 30 rows: the notes are left out first, then the block's last rows, and B14's warning is kept", () => {
    const screen = draw(
      deployed(WIDE, ...stagesTo("building"), said({ id: "D4", line: "#9" }))
    )
    const text = words(screen)
    expect(text).toContain(
      "Sends this folder to prod-1 sealed, so only prod-1 can open it files 1,204 files, 18 MB largest src 9 MB, public 6 MB, prisma 1 MB ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time. To pin it, write node:22-slim@sha256:<digest> in its FROM line."
    )
    expect(text).not.toContain("left out node_modules")
    expect(text).not.toContain("reads API_URL")
    expect(text).not.toContain(".env was left out")
    expect(text).not.toContain("This signature does not cover")
    // Nothing is pressed out: the panel, the stage row, the live line and J9's line are all drawn.
    expect(screen).toContain("╭─ Deploy 7")
    expect(screen).toContain("replaces  deploy 6")
    expect(screen).toContain("Building")
    expect(screen).toContain("Leaving this screen does not cancel the deploy.")
  })

  test("the rule itself: notes first, then rows and titles from the end, warnings last; a note only once every row is kept", () => {
    const all = units()
    const rows = (kind: string, kept: typeof all) =>
      kept.filter((unit) => unit.kind === kind).length
    expect(fitUnits(all, unitRows(all))).toEqual(all)
    // One row short: the last note goes, and no row.
    const short = fitUnits(all, unitRows(all) - 1)
    expect(rows("note", short)).toBe(rows("note", all) - 1)
    expect(rows("row", short)).toBe(rows("row", all))
    // Room for the warning and two rows: the title and files, never a note in place of `largest`.
    const warning = all.find((unit) => unit.kind === "warning")!
    const tight = fitUnits(all, warning.lines.length + 2)
    expect(tight.map((unit) => unit.kind)).toEqual(["title", "row", "warning"])
    // Less room than the warning takes: it gives way, and the block's first rows take what is left.
    expect(fitUnits(all, 2).map((unit) => unit.kind)).toEqual(["title", "row"])
    expect(fitUnits(all, 0)).toEqual([])
  })

  test("the warning in the warning colour after !, notes dim; a reason dim after its value", () => {
    const all = units()
    const warning = all.find((unit) => unit.kind === "warning")!
    expect(warning.lines[0]![0]).toEqual({ text: "!", color: "yellow" })
    expect(warning.lines.at(-1)!.at(-1)!.dim).toBe(true)
    for (const note of all.filter((unit) => unit.kind === "note"))
      for (const line of note.lines)
        expect(line.slice(1).every((piece) => piece.dim === true)).toBe(true)
    const leftOut = all.find((unit) =>
      unit.lines[0]!.some((piece) => piece.text.startsWith("left out"))
    )!
    expect(leftOut.lines).toHaveLength(3)
    expect(leftOut.lines[0]!.at(-1)).toEqual({
      text: " (.dockerignore)",
      dim: true,
    })
  })

  test("several folders sent: one group for each, each with its title and rows, then the rows said once", () => {
    const api = {
      ...FOLDER,
      rows: [
        { id: "B2", server: "prod-1", root: "../api", top: false },
        { id: "B3", files: 40, bytes: 2_000_000 },
      ],
      notes: [],
    } as typeof FOLDER
    const facts = { ...FACTS, folders: [FOLDER, api], notes: [] }
    const screen = draw(
      play(onHome(TALL), [
        started(41_600, facts),
        ...stagesTo("building"),
        said({ id: "D4", line: "#9" }),
      ])
    )
    const first = lineOf(screen, "Sends this folder to prod-1")
    const second = lineOf(screen, "Sends ../api to prod-1")
    expect(first).toBeGreaterThan(-1)
    expect(second).toBeGreaterThan(first)
    expect(lineOf(screen, "files     40 files, 2 MB")).toBe(second + 1)
    expect(lineOf(screen, "builds    web and worker")).toBeGreaterThan(second)
  })

  test("B30, said once the session answered, joins the block's warnings", () => {
    const line: BuildLine = {
      id: "B30",
      server: "prod-1",
      service: "web",
      reported: 3,
      signed: 5,
    }
    const state = deployed(TALL, ...stagesTo("signed"), said(line))
    expect(state.deploy!.summary!.warnings.at(-1)).toEqual({
      text: lineText(line),
    })
    expect(words(draw(state))).toContain(`! ${lineText(line)}`)
  })

  test("J5: o shows Docker's output, the builder's lines among them, in the block's rows; o again brings the block back", () => {
    const building = deployed(
      WIDE,
      ...stagesTo("building"),
      {
        type: "deploy-progress",
        lines: ["#6 [build 1/7] FROM docker.io/library/node:22-slim"],
      },
      said({
        id: "D4",
        line: "#6 [build 1/7] FROM docker.io/library/node:22-slim",
      })
    )
    const o = { type: "key", key: { kind: "text", text: "o" } } as const
    const shown = draw(play(building, [o]))
    expect(shown).toContain("╭─ Docker's output")
    expect(shown).toContain(
      "#6 [build 1/7] FROM docker.io/library/node:22-slim"
    )
    expect(shown).not.toContain("Sends this folder to prod-1")
    expect(shown).toContain("o hide Docker's output")
    expect(draw(play(building, [o, o]))).toContain(
      "Sends this folder to prod-1"
    )
  })
})

describe("J6, J7: a failed build", () => {
  const lead = (
    id: FailedLead["id"],
    more: Record<string, unknown> = {}
  ): FailedLead =>
    ({
      id,
      service: "web",
      server: "prod-1",
      app: "shop",
      running: 6,
      ...more,
    }) as FailedLead
  const failure = (failed: FailedLead, total = 1252): BuildFailure => ({
    key: "a".repeat(64),
    reason: "step_failed",
    lead: failed,
    step: "RUN npm ci  (Dockerfile, line 9)",
    error:
      'process "/bin/sh -c npm ci" did not complete successfully: exit code: 1',
    lines: Array.from({ length: 40 }, (_, at) => `#9 12.${at} npm ERR! ${at}`),
    total,
  })
  const failedScreen = (failed: BuildFailure) =>
    draw(
      play(onHome(WIDE), [
        started(108_000),
        ...stagesTo("building"),
        stage("build_failed"),
        ended("build_failed", lineText(failed.lead), failed),
      ])
    )

  test("E1: ✖ Building, the whole lead on one line, E5, the panel with E4, step, error and the last lines, then E6 dim; the block gives its rows", () => {
    const failed = failure(lead("E1"))
    const screen = failedScreen(failed)
    expect(screen).toMatch(/✔ Sent {3}✖ Building {3}○ Starting/)
    const words_ = failedWords(failed.lead)
    const at = lineOf(screen, `✖ ${words_.first} ${words_.runs}`)
    expect(at).toBe(lineOf(screen, "✖ Building") + 2)
    expect(screen.split("\n")[at + 1]).toContain(
      "  Number 7 is used, so the next deploy will be 8."
    )
    const panel = lineOf(screen, "╭─ Docker said")
    expect(panel).toBe(at + 3)
    const rows = screen.split("\n")
    expect(rows[panel + 1]).toContain(E4({ id: "E4", shown: 40, total: 1252 }))
    expect(rows[panel + 2]).toContain("step   RUN npm ci  (Dockerfile, line 9)")
    expect(rows[panel + 3]).toContain(
      'error  process "/bin/sh -c npm ci" did not complete successfully: exit code: 1'
    )
    // The last of the builder's lines that fit, never the first.
    expect(rows[panel + 4]).toContain("#9 12.39 npm ERR! 39")
    expect(screen).not.toContain("npm ERR! 0\n")
    expect(lineOf(screen, withoutBackticks(E6))).toBeGreaterThan(panel + 4)
    expect(screen).not.toContain("Sends this folder to prod-1")
    // J8: past one minute, the header's time in minutes and seconds.
    expect(screen).toMatch(/› deploy +1m 4[78]s/)
  })

  test("the lead after ✖ in the error colour, its first sentence alone bold, which deploy runs after it in the text colour", () => {
    const lines = leadLines(failure(lead("E1")), 94, "red")
    expect(lines).toHaveLength(1)
    const words_ = failedWords(lead("E1"))
    expect(lines[0]).toEqual([
      { text: "✖", color: "red" },
      { text: " " },
      { text: words_.first, bold: true },
      { text: ` ${words_.runs}` },
    ])
  })

  test("E4 is left out when the builder wrote no more than the lines kept; each other lead brings its own line of what to do in E6's place", () => {
    const fewer = failedScreen(failure(lead("E1"), 40))
    expect(fewer).not.toContain("Showing the last")
    for (const failed of [
      lead("E2", { running: undefined }),
      lead("E8"),
      lead("E9", { limit: 1800 }),
      lead("E12"),
      lead("E20"),
    ]) {
      const screen = failedScreen(failure(failed))
      const text = words(screen)
      const words_ = failedWords(failed)
      expect(text).toContain(
        `✖ ${words_.first}${words_.runs === undefined ? "" : ` ${words_.runs}`}`
      )
      expect(text).toContain(withoutBackticks(words_.next ?? E6))
      if (words_.next !== undefined)
        expect(text).not.toContain(withoutBackticks(E6))
    }
  })

  test("a build reused beside the one that failed: no D6 once it ended, as the terminal draws it", () => {
    const failed = failure(lead("E1"))
    const d6: BuildLine = { id: "D6", service: "worker", deploy: 6 }
    const screen = draw(
      play(onHome(WIDE), [
        started(108_000),
        ...stagesTo("building"),
        said(d6),
        stage("build_failed"),
        ended("build_failed", lineText(failed.lead), failed),
      ])
    )
    expect(screen).toMatch(/✔ Sent {3}✖ Building {3}○ Starting/)
    expect(screen).not.toContain(lineText(d6))
  })
})

describe("J8: the header's time", () => {
  test("under one minute today's form, past one minute in minutes and seconds", () => {
    const at = (ms: number) =>
      draw(
        play(onHome(WIDE), [
          {
            ...(started(ms) as Extract<AppEvent, { type: "deploy-started" }>),
            at: 0,
          },
          ...stagesTo("started"),
          {
            ...(ended("started", "x") as Extract<
              AppEvent,
              { type: "deploy-ended" }
            >),
            at: ms,
          },
        ])
      )
    expect(at(48_200)).toMatch(/› deploy +48\.2s/)
    expect(at(72_400)).toMatch(/› deploy +1m 12s/)
  })
})
