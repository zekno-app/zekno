/**
 * The terminal's deploy block for a build that failed
 * (specs/016-build-from-source, design/lines.md part E; boards
 * `BuildFailed`, `BuildFailedWhy` and `BuildNewLines`; tasks T145, T154),
 * drawn at 100 columns and compared, line for line, with the boards' frames
 * from the stage row on: the lead after `✖`, the number used, the panel
 * "Docker said" with E4 first, the step and the error on two labelled rows
 * and the builder's last 40 lines, then E6; and for E7 to E13 and E20 each
 * lead with its own line of what to do, in E6's place.
 */
import { describe, expect, test } from "bun:test"

import { lineText } from "../../../src/shared/build-lines"
import type { FailedLead } from "../../../src/shared/deploy-build"
import {
  DEPLOY,
  draw,
  FAILED,
  failedWith,
  failureOf,
} from "./deploy-build-frames"

describe("E1 to E6: a failed build, the panel past 40 lines (T145)", () => {
  const lines = Array.from({ length: 40 }, (_, at) => `#9 ${at + 1}.000 npm`)
  const failure = failureOf(
    { id: "E1", ...FAILED },
    {
      step: "RUN npm ci  (Dockerfile, line 9)",
      error:
        'process "/bin/sh -c npm ci" did not complete successfully: exit code: 1',
      lines,
      total: 1252,
    }
  )

  test("the lead, the number, the panel with E4 first, its two rows and the last 40 lines, then E6 at the left edge", () => {
    expect(failedWith(failure)).toEqual([
      "✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting",
      "✖ The build of web failed on prod-1. shop still runs deploy 6.",
      "  Number 7 is used, so the next deploy will be 8.",
      "╭─ Docker said ────────────────────────────────────────────────╮",
      "│ Showing the last 40 of the builder's 1,252 lines.            │",
      "│ step   RUN npm ci  (Dockerfile, line 9)                      │",
      '│ error  process "/bin/sh -c npm ci" did not complete          │',
      "│        successfully: exit code: 1                            │",
      ...lines.map((line) => `│ ${line.padEnd(60)} │`),
      "╰──────────────────────────────────────────────────────────────╯",
      "Read the whole output with zekno logs --build. Fix the build, then run zekno deploy again.",
    ])
  })

  test("E2: nothing runs yet; no E4 when every line the builder wrote is shown", () => {
    const drawn = failedWith(
      {
        ...failure,
        lead: { id: "E2", service: "web", server: "prod-1", app: "shop" },
        lines: lines.slice(0, 3),
        total: 3,
      },
      1
    )
    expect(drawn.slice(1, 3)).toEqual([
      "✖ The build of web failed on prod-1. shop has no deploy running yet.",
      "  Number 1 is used, so the next deploy will be 2.",
    ])
    expect(drawn.some((line) => line.includes("Showing the last"))).toBe(false)
  })
})

describe("E7 to E13 and E20: each lead and its line of what to do, in E6's place (T145, T154)", () => {
  test.each([
    [
      { id: "E7", ...FAILED, path: ".env", kind: "secrets" },
      [
        "✖ The build of web failed on prod-1. shop still runs deploy 6.",
        "  Number 7 is used, so the next deploy will be 8.",
        "Its Dockerfile copies .env, which zekno left out: it looks like it holds secrets. Remove that COPY",
        "line, and run zekno secret import .env to give its values to the running app.",
      ],
    ],
    [
      { id: "E8", ...FAILED },
      [
        "✖ The build of web ran out of memory on prod-1 and was stopped.",
        "  Number 7 is used, so the next deploy will be 8.",
        "A build shares prod-1's memory, processor and disk with the apps running there, and one that runs",
        "out of memory can make prod-1 stop other programs, shop among them. zekno status shows whether shop",
        "still runs deploy 6. Give prod-1 more memory or swap space, then run zekno deploy again.",
      ],
    ],
    [
      { id: "E9", ...FAILED, limit: 1800 },
      [
        "✖ The build of web was stopped on prod-1 at its time limit of 30 minutes. shop still runs deploy 6.",
        "  Number 7 is used, so the next deploy will be 8.",
        "Raise the limit with zekno settings set web.build-timeout <seconds>, up to 7200, or make the build",
        "faster.",
      ],
    ],
    [
      { id: "E10", ...FAILED },
      [
        "✖ The build of web was stopped on prod-1: free disk fell below 2 GB. shop still runs deploy 6.",
        "  Number 7 is used, so the next deploy will be 8.",
        "Free some space on prod-1, then run zekno deploy again.",
      ],
    ],
    [
      { id: "E11", ...FAILED, image: "arm64", host: "amd64" },
      [
        "✖ The image built for web is for ARM64, and prod-1 is x86-64. shop still runs deploy 6.",
        "  Number 7 is used, so the next deploy will be 8.",
        "Remove --platform from the FROM lines of the Dockerfile, then run zekno deploy again.",
      ],
    ],
    [
      { id: "E12", ...FAILED },
      [
        "✖ The fresh build of web used a cached step, so it counts as failed. shop still runs deploy 6.",
        "  Number 7 is used, so the next deploy will be 8.",
        "Run zekno deploy --fresh again. If it says so again, run zekno doctor.",
      ],
    ],
    [
      { id: "E13", ...FAILED, team: 3, signer: "Ada", deploy: 7 },
      [
        "✖ prod-1 built web, but team list v3 no longer lets Ada deploy there. shop still runs deploy 6.",
        "  Number 7 is used, so the next deploy will be 8.",
        "Deploy 7 was not started. A member whom team list v3 lets deploy to prod-1 can run zekno deploy",
        "again.",
      ],
    ],
    [
      { id: "E20", ...FAILED },
      [
        "✖ The build of web named an image built for another app, so it failed. shop still runs deploy 6.",
        "  Number 7 is used, so the next deploy will be 8.",
        "One of its base images names an image under zekno.invalid, such as in an ONBUILD line. Start from",
        "other base images, then run zekno deploy again.",
      ],
    ],
  ] as [FailedLead, string[]][])("%o", (lead, wanted) => {
    const failure = failureOf(lead, {
      reason: lead.id === "E13" ? "team_changed" : "step_failed",
    })
    expect(failedWith(failure).slice(1)).toEqual(wanted)
  })
})

describe("a build reused beside the one that failed (T144, T145)", () => {
  test("no D6 under the stage row once the build failed, as the app draws it", () => {
    const failure = failureOf({ id: "E1", ...FAILED })
    const d6 = lineText({ id: "D6", service: "worker", deploy: 6 })
    const drawn = draw({
      deploy: {
        ...DEPLOY,
        stage: "build_failed",
        running: false,
        outcome: "build_failed",
        build: { reused: [{ service: "worker", deploy: 6 }], failure },
      },
    })
    expect(drawn.some((line) => line.includes(d6))).toBe(false)
    expect(drawn.slice(1, 2)).toEqual([
      "✖ The build of web failed on prod-1. shop still runs deploy 6.",
    ])
  })
})
