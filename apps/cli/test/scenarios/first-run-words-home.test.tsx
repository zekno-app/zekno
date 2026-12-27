/**
 * The first run of zekno and adding a server: in the app, over SSH, and by the
 * commands; split by subject. This file: what Home says under a server of
 * another version, and one SSH needs an answer to reach. The other words are in
 * first-run-words.test.tsx; the rest in first-run.test.tsx,
 * first-run-ssh.test.tsx, first-run-questions.test.tsx and
 * first-run-commands.test.tsx.
 */
import { afterEach, describe, expect, test } from "bun:test"

import { needsAnswer } from "../../src/app/effects/servers"
import { homeHints } from "../../src/app/screens/home/hints"
import { wordsThatFit } from "../../src/app/screens/parts"
import { top } from "../../src/app/state/reading"
import { initialState, update } from "../../src/app/state/state"
import type { TeamView } from "../../src/app/state/types"
import { RUNNER_RELEASE } from "../../src/version/runner-release"
import {
  closeOpened,
  SIZE,
  key,
  text,
  draw,
  words,
  lastLine,
  fits,
} from "./first-run-helpers"

// ---------------------------------------------------------------------------
// Pure pieces

afterEach(closeOpened)

describe("what the screens say", () => {
  test("Home: `! older runner` or `! newer runner` under a server of another version, whole at 100 and at 80 columns; `u` and its question only for an older one", () => {
    const team: TeamView = {
      member: "ada",
      version: 2,
      servers: [
        {
          name: "prod",
          destination: "deploy@203.0.113.7",
          reachable: true,
          runner: {
            version: "0.1.0-dev.1",
            relation: "older",
            missing: "nothing",
          },
          apps: [],
        },
        {
          name: "staging",
          destination: "staging-box",
          reachable: true,
          runner: {
            version: "999999999.0.0-dev.999999999",
            relation: "newer",
            missing: "nothing",
          },
          apps: [],
        },
        {
          name: "edge",
          destination: "edge-box",
          reachable: true,
          runner: {
            version: RUNNER_RELEASE.version,
            relation: "same",
            missing: "nothing",
          },
          apps: [],
        },
      ],
    }
    const home = initialState({ kind: "team", team }, SIZE)
    for (const [columns, rows] of [
      [100, 30],
      [80, 24],
    ] as const) {
      const screen = draw({ ...home, size: { columns, rows } }, columns, rows)
      fits(screen, columns, rows)
      // Under the name, in place of ●, each whole inside the servers pane: 18 columns there at 100, 16 at 80.
      expect(screen).toMatch(/│ ❯ prod +│/)
      expect(screen).toMatch(/│ {3}! older runner +│/)
      expect(screen).toMatch(/│ {3}staging +│/)
      expect(screen).toMatch(/│ {3}! newer runner +│/)
      expect(screen).toMatch(/│ {3}edge +● +│/)
      expect(screen).not.toContain("runner…")
      // A version is never drawn on Home.
      expect(screen).not.toContain("0.1.0-dev.1")
      expect(screen).not.toContain("999999999")
    }
    expect(lastLine(draw(home))).toBe(
      "↑↓ move  ←→ pane  enter open  a add  u update runner  ? help  q quit"
    )
    for (const server of team.servers.slice(1))
      expect(homeHints(server).map(([k]) => k)).not.toContain("u")
    const onStaging = update(home, key({ kind: "down" })).state
    expect(lastLine(draw(onStaging))).toBe(
      "↑↓ move  ←→ pane  enter open  a add  ? help  q quit"
    )
    expect(update(onStaging, text("u"))).toEqual({
      state: onStaging,
      effects: [],
    })
    const onEdge = update(onStaging, key({ kind: "down" })).state
    expect(update(onEdge, text("u"))).toEqual({ state: onEdge, effects: [] })

    // The question on an older runner: its rows, then what does not work by what it lacks, then the dim line.
    for (const [missing, version, sentence] of [
      [
        "state and logs",
        undefined,
        "Deploys still work. Running state and logs need the newer runner.",
      ],
      [
        "some",
        "0.0.9",
        "Deploys still work. Some of what this zekno does needs the newer runner.",
      ],
      ["nothing", "0.1.0-dev.1", "Everything works with it."],
    ] as const) {
      const older: TeamView = {
        ...team,
        servers: [
          {
            ...team.servers[0]!,
            runner: { version, relation: "older", missing },
          },
          ...team.servers.slice(1),
        ],
      }
      const asked = update(
        initialState({ kind: "team", team: older }, SIZE),
        text("u")
      ).state
      expect(asked.question).toEqual({ kind: "update-runner", server: "prod" })
      for (const [columns, rows] of [
        [100, 30],
        [80, 24],
      ] as const) {
        const screen = draw(
          { ...asked, size: { columns, rows } },
          columns,
          rows
        )
        fits(screen, columns, rows)
        expect(screen).toContain("╭─ The runner on prod is out of date ─")
        expect(screen).toMatch(
          new RegExp(
            `on prod +${(version ?? "no version reported").replaceAll(".", "\\.")}`
          )
        )
        expect(screen).toContain(`this zekno    ${RUNNER_RELEASE.version}`)
        expect(words(screen)).toContain(
          `${sentence} Updating downloads the runner on prod and checks it before it replaces the old one. Your apps keep running.`
        )
        expect(lastLine(screen)).toBe("u update now  esc later")
      }
    }
    // Once it cannot be reached, its version is not known: no mark and no u.
    const gone = update(home, {
      type: "server-reached",
      server: "prod",
      reachable: false,
      problem: "gone",
    }).state
    expect(gone.team?.servers[0]?.runner).toBeUndefined()
    expect(draw(gone)).toMatch(/❯ prod +✖/)
    expect(draw(gone)).not.toContain("older runner")
  })

  test("Home: `!` and `SSH needs an answer` for a server SSH needs an answer to reach, at 100 and 80 columns; enter connects to it", () => {
    const team: TeamView = {
      member: "ada",
      version: 2,
      servers: [
        {
          name: "prod",
          destination: "deploy@203.0.113.7",
          reachable: true,
          apps: [{ name: "demo", deploy: 4, state: "running" }],
        },
        // Out of date as well: once SSH needs an answer, its runner cannot be known, and the SSH line is shown.
        {
          name: "staging",
          destination: "staging-box",
          reachable: true,
          runner: { version: "0.1.0", relation: "older", missing: "nothing" },
          apps: [{ name: "web", deploy: 7, state: "running" }],
        },
      ],
    }
    const sentence = needsAnswer("staging-box", "staging")
    expect(sentence).toBe(
      "SSH needs an answer to reach staging-box. Press enter on staging to connect. zekno never asks in the background."
    )
    const asking = update(initialState({ kind: "team", team }, SIZE), {
      type: "server-reached",
      server: "staging",
      reachable: false,
      asks: true,
      problem: sentence,
    }).state
    expect(asking.team?.servers[1]).toMatchObject({
      reachable: false,
      asks: true,
      problem: sentence,
      runner: undefined,
    })
    expect(asking.team?.servers[1]?.apps[0]?.state).toBe("unknown")
    const onStaging = update(asking, key({ kind: "down" })).state
    for (const [columns, rows] of [
      [100, 30],
      [80, 24],
    ] as const) {
      const screen = draw(
        { ...onStaging, size: { columns, rows } },
        columns,
        rows
      )
      fits(screen, columns, rows)
      expect(screen).toMatch(/│ ❯ staging +! │/)
      expect(screen).not.toContain("✖")
      expect(screen).not.toContain("older runner")
      // The line under the name, cut at a word where the pane is too narrow for all of it: 18 columns at 100, 16 at 80.
      expect(wordsThatFit("SSH needs an answer", 18)).toBe("SSH needs an")
      expect(screen).toMatch(/│ {3}needs an answer +│/)
      expect(screen).not.toMatch(/│ {3}needs an ?…/)
      expect(screen).toMatch(/❯ web +7 +● unknown/)
      expect(words(screen)).toContain(
        `! staging could not be reached. Numbers are from this machine's history. ${sentence}`
      )
      // The key hints, on two lines at 80 columns.
      expect(words(screen)).toContain("↑↓ move ←→ pane enter connect ")
      // With the apps pane in front, enter opens the app as ever.
      expect(
        words(
          draw(
            update(
              { ...onStaging, size: { columns, rows } },
              key({ kind: "right" })
            ).state,
            columns,
            rows
          )
        )
      ).toContain("↑↓ move ←→ pane enter open ")
    }
    expect(
      homeHints(onStaging.team!.servers[1], false, "servers").find(
        ([k]) => k === "enter"
      )
    ).toEqual(["enter", "connect"])
    expect(
      homeHints(onStaging.team!.servers[0], false, "servers").find(
        ([k]) => k === "enter"
      )
    ).toEqual(["enter", "open"])
    expect(
      homeHints(onStaging.team!.servers[1], false, "apps").find(
        ([k]) => k === "enter"
      )
    ).toEqual(["enter", "open"])

    // enter connects to it on purpose and stays where it is; on a server that answers, enter moves to its apps.
    expect(update(onStaging, key({ kind: "enter" }))).toEqual({
      state: onStaging,
      effects: [{ kind: "connect", server: "staging" }],
    })
    const onProd = update(asking, key({ kind: "enter" }))
    expect(onProd.effects).toEqual([])
    expect(top(onProd.state)).toMatchObject({ pane: "apps", server: 0 })
    // Nothing is read in the background while it shows (effects.ts), and nothing but a connection made on purpose clears it.
    const reached = update(onStaging, {
      type: "server-reached",
      server: "staging",
      reachable: true,
    }).state
    expect(reached.team?.servers[1]?.asks).toBeUndefined()
    expect(draw(reached)).toMatch(/❯ staging +●/)
    expect(draw(reached)).not.toContain("needs an answer")
    // A server that is simply down is not reached, with ✖, and asks nothing.
    const down = update(onStaging, {
      type: "server-reached",
      server: "staging",
      reachable: false,
      problem: "staging-box could not be reached over SSH.",
    }).state
    expect(down.team?.servers[1]?.asks).toBeUndefined()
    expect(draw(down)).toMatch(/❯ staging +✖/)
    expect(draw(down)).not.toContain("needs an answer")
    expect(lastLine(draw(down))).toStartWith("↑↓ move  ←→ pane  enter open  ")
    expect(update(down, key({ kind: "enter" })).effects).toEqual([])
  })
})
