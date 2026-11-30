/**
 * The full-screen app's logic for what tasks T130, T131 and T133 added to a
 * deploy that builds (specs/016-build-from-source, design/lines.md J2, J3,
 * J13, J14; contracts/cli.md CL7 step 12; tasks T137): the bytes sent (D2),
 * the wait while another app builds (D19, then E15), and the rounds of
 * sending what the server lacks (D20), each through the app's effects and
 * reducer as app.tsx makes them, against this repository's runner whose
 * stand-in for Docker builds, with a relay that answers in its place where a
 * test says (test/support/upload-runner.ts); then a deploy whose build
 * failed, as the app screen's list reads it from this machine's history.
 * Each state is drawn at 100 by 30 from the events the effects sent. Lines
 * are compared with the words files' functions by their ids (FR-092). A
 * temporary `ZEKNO_HOME` and `memoryKeyStore()`; nothing reaches a network.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { renderToString } from "ink"

import type { Envelope } from "@workspace/core"

import { waitFor } from "../../../runner/test/support/helpers"
import { AppView, createStore } from "../../src/app/app"
import { builtWith } from "../../src/app/build-words"
import { createEffects, type Effects } from "../../src/app/effects/effects"
import { loadStart } from "../../src/app/effects/profile"
import type { AppEvent } from "../../src/app/state/events"
import { initialState, update } from "../../src/app/state/state"
import type { State } from "../../src/app/state/types"
import {
  lineText,
  type BuildLine,
  type LineOf,
} from "../../src/shared/build-lines"
import { E6, failedWords } from "../../src/shared/build-failed-words"
import { D19Live } from "../../src/shared/build-words"
import { withoutBackticks } from "../../src/ui/ink/marks"
import {
  answer,
  built as builtService,
  folderWith,
  server,
} from "../support/build-events"
import { payloadOf } from "../support/build-session"
import {
  buildingMachine,
  built,
  relay,
  writeFolder,
} from "../support/upload-runner"

const SIZE = { columns: 100, rows: 30 }
const WHERE = ["--app", "shop", "--server", "dev"]
/** A deploy, a build and the runner's steps around them, on a loaded machine. */
const TEST_MS = 120_000

/** The effects of every app a test opened: closed after each test, so no runner it reached is left running. */
const opened: Effects[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((effects) => effects.close()))
})

type Deps = Parameters<typeof createEffects>[0]

/** The app on `deps`, made as app.tsx makes it: every event its effects send is kept, in order, and goes to its reducer. */
async function appOn(deps: Deps) {
  const events: AppEvent[] = []
  const failures: unknown[] = []
  const start = await loadStart(deps)
  let effects: Effects | undefined
  const store = createStore(initialState(start, SIZE), (effect) => {
    if (effect.kind !== "exit") effects!.run(effect)
  })
  effects = createEffects(
    deps,
    (event) => {
      events.push(event)
      store.dispatch(event)
    },
    (error) => failures.push(error),
    undefined,
    {},
    start
  )
  opened.push(effects)
  return {
    events,
    failures,
    get state() {
      return store.get()
    },
    /** `d`, the first-time yes (B24), and the deploy to its end. */
    async deploy() {
      await effects!.run({ kind: "deploy", server: "dev", app: "shop" })
      await waitFor(() => store.get().question !== undefined, "the question")
      store.dispatch({ type: "key", key: { kind: "text", text: "y" } })
      await waitFor(
        () => store.get().deploy?.running === false,
        "the deploy to end"
      )
    },
  }
}

/** The lines said while the deploy ran, in order. */
const linesOf = (events: readonly AppEvent[]): BuildLine[] =>
  events.flatMap((event) => (event.type === "deploy-build" ? event.lines : []))

/**
 * The deploy screen as it stood once the reducer took in the event that
 * said `line`, from the deploy's start: the events its effects sent, played
 * again on Home.
 */
function screenAt(events: readonly AppEvent[], line: BuildLine) {
  const from = events.map((event) => event.type).lastIndexOf("deploy-started")
  const to = events.findIndex(
    (event) => event.type === "deploy-build" && event.lines.includes(line)
  )
  const state = events
    .slice(from, to + 1)
    .reduce(
      (current, event) => update(current, event).state,
      initialState(
        { kind: "team", team: { member: "ada", version: 2, servers: [] } },
        SIZE
      )
    )
  return { state, screen: draw(state) }
}

const draw = (state: State) =>
  renderToString(
    <AppView state={state} columns={SIZE.columns} rows={SIZE.rows} />,
    {
      columns: SIZE.columns,
    }
  )

const lineOf = (screen: string, text: string) =>
  screen.split("\n").findIndex((line) => line.includes(text))

/** The spinner's frames, any one of which the stage in progress shows. */
const SPIN = "[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]"

/** A ready machine whose runner builds, and whose folder holds one built service, linked to shop on dev. */
async function buildingFolder() {
  const m = await buildingMachine()
  writeFolder(m.project, { web: built() })
  if ((await m.zekno("link", ...WHERE)) !== 0) throw new Error(m.lastErr())
  return m
}

describe("the code sent (D2)", () => {
  test(
    "each piece's bytes become the build's progress and the live line, under ⠹ Sent; the deploy goes on and starts",
    async () => {
      const m = await buildingFolder()
      const app = await appOn(m.deps)
      await app.deploy()
      expect(app.failures).toEqual([])
      expect(app.state.deploy?.outcome).toBe("started")
      const sent = linesOf(app.events).filter(
        (line): line is LineOf<"D2"> => line.id === "D2"
      )
      expect(sent.length).toBeGreaterThan(1)
      expect(sent[0]!.sent).toBe(0)
      const last = sent.at(-1)!
      expect(last.sent).toBe(last.total)
      const { state, screen } = screenAt(app.events, last)
      expect(state.deploy?.build?.sent).toEqual({
        bytes: last.total,
        total: last.total,
        again: false,
      })
      expect(state.deploy?.live).toEqual(last)
      expect(screen).toMatch(new RegExp(`✔ Signed   ${SPIN} Sent   ○ Building`))
      expect(lineOf(screen, lineText(last))).toBe(
        lineOf(screen, "○ Starting") + 2
      )
      // Once the build ran, the bytes sent are over.
      expect(app.state.deploy?.build?.sent).toBeUndefined()
    },
    TEST_MS
  )
})

describe("the wait while another app builds (D19)", () => {
  test(
    "the pieces are sent, the stage row goes to ⠹ Building with D19 as the live line, and once the bound runs out E15 ends it at ✖ Building",
    async () => {
      const m = await buildingFolder()
      // blog builds with one second of its limit left, at every answer: the bound runs out after one pause.
      const building = {
        app: "blog",
        seconds: 29,
        limit: 30,
        phase: "building",
      }
      const stand = relay(m.deps, {
        answer: (asked) =>
          asked.command === "deploy"
            ? [{ result: { outcome: "refused", reason: "busy", building } }]
            : undefined,
      })
      const app = await appOn(m.deps)
      await app.deploy()
      expect(app.failures).toEqual([])
      expect(stand.commands()).toContain("pack")
      const waited = linesOf(app.events).find(
        (line): line is LineOf<"D19"> => line.id === "D19"
      )!
      expect(waited).toEqual({
        id: "D19",
        server: "dev",
        app: "blog",
        seconds: 29,
        limit: 30,
      })
      const { state, screen } = screenAt(app.events, waited)
      expect(state.deploy?.build?.waiting).toMatchObject({
        app: "blog",
        seconds: 29,
        limit: 30,
      })
      expect(screen).toMatch(
        new RegExp(`✔ Sent   ${SPIN} Building   ○ Starting`)
      )
      expect(lineOf(screen, D19Live(waited))).toBe(
        lineOf(screen, "○ Starting") + 2
      )
      // E15, with its times from the runner's seconds and limit, as the result line; no number used.
      const stop: LineOf<"E15"> = {
        id: "E15",
        server: "dev",
        app: "blog",
        seconds: 29,
        limit: 30,
      }
      expect(app.state.deploy).toMatchObject({
        outcome: "error",
        result: { tone: "error", text: lineText(stop) },
      })
      const end = draw(app.state)
      expect(end).toMatch(/✔ Sent {3}✖ Building {3}○ Starting/)
      expect(end).not.toContain("is used")
    },
    TEST_MS
  )
})

describe("the rounds of sending what the server lacks (D20)", () => {
  test(
    "after three rounds, D20 as the result line, and the stage row ends at ✖ Sent: the code was not all sent",
    async () => {
      const m = await buildingFolder()
      relay(m.deps, {
        answer: (asked) => {
          if (asked.command !== "deploy") return undefined
          const { envelope } = asked.input as { envelope: Envelope }
          const piece = payloadOf(envelope).builds[0]!.pack.chunks[0]!
          return [
            {
              result: {
                outcome: "refused",
                reason: "pack_missing",
                missing: { pieces: [piece], images: [] },
              },
            },
          ]
        },
      })
      const app = await appOn(m.deps)
      await app.deploy()
      expect(app.failures).toEqual([])
      expect(
        linesOf(app.events).filter((line) => line.id === "D3").length
      ).toBeGreaterThan(0)
      expect(app.state.deploy).toMatchObject({
        outcome: "error",
        result: { text: lineText({ id: "D20", server: "dev" }) },
        build: { unsent: true },
      })
      expect(draw(app.state)).toMatch(/✔ Signed {3}✖ Sent {3}○ Building/)
    },
    TEST_MS
  )
})

describe("J13, J14: a deploy whose build failed, on the app screen", () => {
  test(
    "the list reads it from this machine's history as build failed, its services named with the Dockerfile",
    async () => {
      const m = await folderWith({ web: builtService() })
      expect(await m.zekno("link", ...WHERE)).toBe(0)
      server(
        m,
        (signed) => [
          { event: "build", key: signed.keys[0]!, state: "building" },
          { event: "build_line", key: signed.keys[0]!, line: "npm ERR! 401" },
          {
            event: "build_error",
            key: signed.keys[0]!,
            step: "[2/2] RUN npm ci",
            error: "exit code: 1",
          },
          { event: "build", key: signed.keys[0]!, state: "failed" },
          answer(signed, {
            outcome: "build_failed",
            build: { key: signed.keys[0]!, reason: "step_failed" },
          }),
        ],
        { running: null }
      )
      const app = await appOn(m.deps)
      await app.deploy()
      expect(app.state.deploy?.outcome).toBe("build_failed")
      // The deploy screen as the board draws a failed build (J6, J7): E2's lead, the panel, E6.
      const screen = draw(app.state)
      const words = failedWords(app.state.deploy!.build!.failure!.lead)
      expect(words.runs).toBe("shop has no deploy running yet.")
      expect(screen).toContain(`✖ ${words.first} ${words.runs}`)
      expect(screen).toContain("╭─ Docker said")
      expect(screen).toContain("step   [2/2] RUN npm ci")
      expect(screen).toContain("error  exit code: 1")
      expect(screen).toContain("npm ERR! 401")
      expect(screen).toContain(withoutBackticks(E6))
      const view = app.events.filter(
        (event): event is Extract<AppEvent, { type: "app-view" }> =>
          event.type === "app-view"
      )
      expect(view.at(-1)!.deploys[0]).toMatchObject({
        sequence: 1,
        buildFailed: true,
        services: [builtWith(["web"], "Dockerfile")],
      })
    },
    TEST_MS
  )
})
