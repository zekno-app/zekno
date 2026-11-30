/**
 * The terminal's deploy block for a deploy that builds while it runs
 * (specs/016-build-from-source, design/lines.md part D; boards `BuildDeploy`
 * and `BuildNewLines`; tasks T144, T153), drawn at 100 columns and compared,
 * line for line, with the boards' frames from the stage row on (the panel
 * above it is B28's, T141): the stage row for each state of the build stage,
 * the live line for one build and for two, what is sent and the wait for
 * another app's build, a build reused, the result's time, D9 and D15. A
 * deploy that does not build draws today's stage row. A failed build:
 * deploy-build-failed.test.tsx.
 */
import { describe, expect, test } from "bun:test"

import type { BuildLine } from "../../../src/shared/build-lines"
import type { DeployProgress } from "../../../src/shared/deploy"
import {
  DEPLOY,
  draw,
  FAILED,
  failureOf,
  row,
  said,
} from "./deploy-build-frames"

describe("D1 and D7: the stage row of a deploy that builds, state by state (T144)", () => {
  test.each([
    [
      "while the code is sent",
      { stage: "sent" },
      "✔ Checked  ✔ Signed  ⠹ Sent  ○ Building  ○ Starting",
    ],
    [
      "while it builds",
      { stage: "building" },
      "✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting",
    ],
    [
      "built, while the app starts",
      { stage: "starting" },
      "✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ⠹ Starting",
    ],
    [
      "the deploy ended well",
      { stage: "started", running: false, outcome: "started" },
      "✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started",
    ],
    [
      "every build reused",
      {
        stage: "started",
        running: false,
        outcome: "started",
        build: { reused: [], settled: "reused" },
      },
      "✔ Checked  ✔ Signed  ✔ Sent  ✔ Reused  ✔ Started",
    ],
    [
      "the build failed",
      { stage: "build_failed", running: false, outcome: "build_failed" },
      "✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting",
    ],
    [
      "the build worked and the app did not start",
      { stage: "failed", running: false, outcome: "start_failed" },
      "✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✖ Starting",
    ],
    [
      "refused by the runner once sent (R11) or the wait ran out at Building (E15)",
      { stage: "sent", running: false, outcome: "error" },
      "✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting",
    ],
    [
      "stopped before its code was all sent (D14, D20)",
      {
        stage: "sent",
        running: false,
        outcome: "error",
        build: { reused: [], unsent: true },
      },
      "✔ Checked  ✔ Signed  ✖ Sent  ○ Building  ○ Starting",
    ],
    [
      "with a health check, six stages",
      {
        stage: "started",
        running: false,
        outcome: "started",
        health: { timeout: 60, services: [{ service: "web" }] },
      },
      "✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started  ✔ Healthy",
    ],
  ] as [string, Partial<DeployProgress>, string][])(
    "%s",
    (_, change, wanted) => {
      expect(row({ ...DEPLOY, ...change })).toBe(wanted)
    }
  )

  test("E13: the build ended well and the team list no longer lets the signer start it", () => {
    const failure = failureOf(
      { id: "E13", ...FAILED, team: 3, signer: "Ada", deploy: 7 },
      { reason: "team_changed" }
    )
    expect(
      row({
        ...DEPLOY,
        stage: "build_failed",
        running: false,
        outcome: "build_failed",
        build: { reused: [], failure },
      })
    ).toBe("✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✖ Starting")
  })

  test("a deploy that does not build draws today's stage row, with and without a health check", () => {
    const today: DeployProgress = {
      server: "prod-1",
      app: "shop",
      sequence: 7,
      lines: [],
      running: false,
      since: 0,
      stage: "started",
      outcome: "started",
    }
    expect(row(today)).toBe("✔ Checked  ✔ Signed  ✔ Sent  ✔ Started")
    expect(
      row({ ...today, health: { timeout: 60, services: [{ service: "web" }] } })
    ).toBe("✔ Checked  ✔ Signed  ✔ Sent  ✔ Started  ✔ Healthy")
    expect(
      row({ ...today, stage: "sent", running: true, outcome: undefined })
    ).toBe("✔ Checked  ✔ Signed  ✔ Sent  ⠹ Starting")
  })

  test("drawn by the block as the board writes it", () => {
    expect(draw({ deploy: { ...DEPLOY, stage: "building" } })[0]).toBe(
      "✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting"
    )
  })
})

describe("D2 to D6 and D19: the live line under the stage row (T144, T153)", () => {
  test("D2 while the code is sent, D3 for what prod-1 lacks, sent again", () => {
    expect(
      draw({
        deploy: {
          ...DEPLOY,
          stage: "sent",
          build: said([{ id: "D2", sent: 6e6, total: 18e6 }]),
        },
      })
    ).toEqual([
      "✔ Checked  ✔ Signed  ⠹ Sent  ○ Building  ○ Starting",
      "  sending the code  6 of 18 MB",
    ])
    expect(
      draw({
        deploy: {
          ...DEPLOY,
          stage: "sent",
          build: said([
            { id: "D2", sent: 18e6, total: 18e6 },
            { id: "D3", server: "prod-1", sent: 6e6, total: 12e6 },
          ]),
        },
      }).at(-1)
    ).toBe("  sending what prod-1 lacks  6 of 12 MB")
  })

  test("D4 for one build; D5 for two, the service first", () => {
    const line = "#9 [build 4/7] RUN npm ci"
    expect(
      draw({
        deploy: {
          ...DEPLOY,
          stage: "building",
          build: said([
            { id: "D2", sent: 18e6, total: 18e6 },
            { id: "D4", line },
          ]),
        },
      })
    ).toEqual([
      "✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting",
      "  #9 [build 4/7] RUN npm ci",
    ])
    expect(
      draw({
        deploy: {
          ...DEPLOY,
          stage: "building",
          build: said([{ id: "D5", service: "web", line }]),
        },
      }).at(-1)
    ).toBe("  web  #9 [build 4/7] RUN npm ci")
  })

  test("D19 while zekno waits for blog's build, in D2's place, at ✔ Sent and ⠹ Building", () => {
    expect(
      draw({
        deploy: {
          ...DEPLOY,
          stage: "building",
          build: said([
            { id: "D2", sent: 18e6, total: 18e6 },
            {
              id: "D19",
              server: "prod-1",
              app: "blog",
              seconds: 240,
              limit: 1800,
            },
          ]),
        },
      })
    ).toEqual([
      "✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting",
      "  waiting for prod-1 to finish building blog  4 of 30 minutes",
    ])
  })

  test("a round sent while zekno waits says what it sends (D3), until the wait is said again", () => {
    const wait: BuildLine = {
      id: "D19",
      server: "prod-1",
      app: "blog",
      seconds: 240,
      limit: 1800,
    }
    const again: BuildLine = {
      id: "D3",
      server: "prod-1",
      sent: 6e6,
      total: 12e6,
    }
    const live = (lines: BuildLine[]) =>
      draw({
        deploy: { ...DEPLOY, stage: "building", build: said(lines) },
      }).at(-1)
    expect(live([wait, again])).toBe("  sending what prod-1 lacks  6 of 12 MB")
    expect(live([wait, again, { ...wait, seconds: 250 }])).toBe(
      "  waiting for prod-1 to finish building blog  4 of 30 minutes"
    )
  })

  test("D6 and D7: every build reused; D6 stays dim under the stage row once the deploy ended", () => {
    const build = {
      ...said([{ id: "D6", service: "web", deploy: 6 }]),
      settled: "reused" as const,
    }
    expect(draw({ deploy: { ...DEPLOY, stage: "reused", build } }).at(-1)).toBe(
      "  web  reused the build of deploy 6, nothing sent"
    )
    expect(
      draw({
        deploy: {
          ...DEPLOY,
          stage: "started",
          running: false,
          outcome: "started",
          build,
        },
        ms: 4200,
      })
    ).toEqual([
      "✔ Checked  ✔ Signed  ✔ Sent  ✔ Reused  ✔ Started",
      "  web  reused the build of deploy 6, nothing sent",
      "✔ shop is live on prod-1 in 4.2s",
      "  zekno logs to watch it, zekno rollback to undo",
    ])
  })
})

describe("D8, D9 and D15 (T144)", () => {
  const ended: DeployProgress = {
    ...DEPLOY,
    sequence: 1,
    secrets: 0,
    stage: "started",
    running: false,
    outcome: "started",
    build: { reused: [], settled: "built" },
  }

  test("D8: past one minute in minutes and seconds, under one minute today's form", () => {
    expect(draw({ deploy: ended, ms: 48_200 })).toContain(
      "✔ shop is live on prod-1 in 48.2s"
    )
    expect(draw({ deploy: ended, ms: 72_400 })).toContain(
      "✔ shop is live on prod-1 in 1m 12s"
    )
  })

  test("D9 under the result's faint line, as a note set in by two, commands without their backticks", () => {
    expect(
      draw({
        deploy: ended,
        ms: 72_400,
        unreached: [
          "web listens on port 3000, but nothing outside prod-1 can reach it yet. Give it a domain with `zekno domain add <domain>`, then run `zekno deploy` again.",
        ],
      })
    ).toEqual([
      "✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started",
      "✔ shop is live on prod-1 in 1m 12s",
      "  zekno logs to watch it, zekno rollback to undo",
      "  web listens on port 3000, but nothing outside prod-1 can reach it yet. Give it a domain with zekno",
      "  domain add <domain>, then run zekno deploy again.",
    ])
  })

  test("D15: the stage row and the live line as they were, then the warning under them", () => {
    expect(
      draw({
        deploy: {
          ...DEPLOY,
          stage: "building",
          build: said([{ id: "D4", line: "#9 [build 4/7] RUN npm ci" }]),
        },
        goingOn:
          "Ctrl-C does not stop this deploy: prod-1 goes on building web, and starts deploy 7 if the build succeeds. Run `zekno status` to see how it ends.",
      })
    ).toEqual([
      "✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting",
      "  #9 [build 4/7] RUN npm ci",
      "! Ctrl-C does not stop this deploy: prod-1 goes on building web, and starts deploy 7 if the build",
      "  succeeds. Run zekno status to see how it ends.",
    ])
  })
})
