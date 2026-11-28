/**
 * `zekno deploy` at a stand-in terminal for a deploy that builds
 * (specs/016-build-from-source, design/lines.md parts D and E; tasks T144,
 * T145, T153, T154): the live view (ui/ink/deploy-live.ts) told the stages
 * and the lines said while it runs, as ops/deploy.ts tells them, and the
 * frame each ending leaves: a build that started, a failed build, D14 at
 * `✖ Sent`, D15 under the block as it stood. A line the block does not draw
 * is a warning above it. Nothing here reaches a real terminal.
 */
import { describe, expect, test } from "bun:test"

import { lineText, type BuildLine } from "../../../src/shared/build-lines"
import type { DeployInfo, DeployStage } from "../../../src/shared/deploy"
import { shows, terminal, type Terminal } from "../../support/terminal"

const START = {
  app: "shop",
  server: "prod-1",
  flags: "",
  from: { file: "zekno.app.json", detail: "2 services: web, worker" },
  buildRows: [
    { label: "builds", value: "web and worker, one build with Dockerfile" },
    { label: "sends", value: "1,204 files, 18 MB" },
  ],
}

const INFO: DeployInfo = {
  app: "shop",
  server: "prod-1",
  sequence: 7,
  secrets: 2,
  secretNames: ["DATABASE_URL", "SESSION_KEY"],
  format: 2,
  build: {
    builds: [
      { key: "3f9a1c2b7d4e".padEnd(64, "0"), services: ["web", "worker"] },
    ],
  },
}

const SPINNER = /[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/g

/** The lines on the screen, the spinner drawn as the boards draw it. */
const screen = (t: Terminal) =>
  t.lines().map((line) => line.replace(SPINNER, "⠹"))

/** A deploy told `stages` in order, on a stand-in terminal 100 columns wide. */
function running(stages: DeployStage[]) {
  const t = terminal(100, 60)
  const view = t.ui.deploy(START)
  for (const stage of stages) view.stage(stage, INFO)
  return { t, view }
}

describe("while it runs (D1 to D5, D19)", () => {
  test("D2 while the code is sent, then the builder's line under ⠹ Building", async () => {
    const { t, view } = running(["checked", "signed", "sent"])
    view.build?.({ id: "D2", sent: 6e6, total: 18e6 })
    await shows(t, "  sending the code  6 of 18 MB")
    expect(screen(t)).toContain(
      "✔ Checked  ✔ Signed  ⠹ Sent  ○ Building  ○ Starting"
    )
    view.stage("building", INFO)
    view.build?.({ id: "D4", line: "#9 [build 4/7] RUN npm ci" })
    await shows(t, "  #9 [build 4/7] RUN npm ci")
    expect(screen(t)).toContain(
      "✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting"
    )
    await view.end({ outcome: "error" })
    await t.ui.close()
  })

  test("D19 while zekno waits, and a line the block does not draw is a warning above it", async () => {
    const { t, view } = running(["checked", "signed", "sent", "building"])
    const b30: BuildLine = {
      id: "B30",
      server: "prod-1",
      service: "web",
      reported: null,
      signed: 5,
    }
    view.build?.(b30)
    view.build?.({
      id: "D19",
      server: "prod-1",
      app: "blog",
      seconds: 240,
      limit: 1800,
    })
    await shows(
      t,
      "  waiting for prod-1 to finish building blog  4 of 30 minutes"
    )
    expect(t.lines()[0]).toStartWith(`! ${lineText(b30).slice(0, 40)}`)
    await view.end({ outcome: "error" })
    await t.ui.close()
  })
})

describe("the frame each ending leaves", () => {
  test("a build that started: ✔ Built, the result in 1m 12s, D9 under what to run next", async () => {
    const { t, view } = running(["checked", "signed", "sent", "building"])
    view.stage("built", INFO)
    view.stage("starting", INFO)
    await view.end({
      outcome: "started",
      sequence: 7,
      app: "shop",
      server: "prod-1",
      secrets: 2,
      ms: 72_400,
      unreached: [{ id: "D9", service: "web", port: 3000, server: "prod-1" }],
    })
    await shows(t, "✔ shop is live on prod-1 in 1m 12s")
    const lines = screen(t)
    expect(
      lines.slice(lines.indexOf("✔ shop is live on prod-1 in 1m 12s") - 1)
    ).toEqual([
      "✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started",
      "✔ shop is live on prod-1 in 1m 12s",
      "  zekno logs to watch it, zekno rollback to undo",
      "  web listens on port 3000, but nothing outside prod-1 can reach it yet. Give it a domain with zekno",
      "  domain add <domain>, then run zekno deploy again.",
    ])
    await t.ui.close()
  })

  test("every build reused: ✔ Reused, and D6 kept under the stage row", async () => {
    const { t, view } = running(["checked", "signed", "sent"])
    view.build?.({ id: "D6", service: "web", deploy: 6 })
    view.stage("reused", INFO)
    view.stage("starting", INFO)
    await view.end({
      outcome: "started",
      sequence: 7,
      app: "shop",
      server: "prod-1",
      secrets: 2,
      ms: 4200,
    })
    await shows(t, "✔ shop is live on prod-1 in 4.2s")
    const lines = screen(t)
    expect(lines).toContain("✔ Checked  ✔ Signed  ✔ Sent  ✔ Reused  ✔ Started")
    expect(lines).toContain("  web  reused the build of deploy 6, nothing sent")
    await t.ui.close()
  })

  test("a failed build: ✖ Building, its lead, the number, the panel and E6", async () => {
    const { t, view } = running(["checked", "signed", "sent", "building"])
    view.stage("build_failed", INFO)
    await view.end({
      outcome: "build_failed",
      sequence: 7,
      app: "shop",
      server: "prod-1",
      secrets: 2,
      ms: 9000,
      failure: {
        key: INFO.build!.builds[0]!.key,
        reason: "step_failed",
        lead: {
          id: "E1",
          service: "web",
          server: "prod-1",
          app: "shop",
          running: 6,
        },
        step: "RUN npm ci  (Dockerfile, line 9)",
        error: "exit code: 1",
        lines: ["#9 ERROR"],
        total: 1,
      },
    })
    await shows(
      t,
      "Read the whole output with zekno logs --build. Fix the build, then run zekno deploy again."
    )
    const lines = screen(t)
    expect(lines).toContain(
      "✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting"
    )
    expect(lines).toContain(
      "✖ The build of web failed on prod-1. shop still runs deploy 6."
    )
    expect(lines).toContain("  Number 7 is used, so the next deploy will be 8.")
    expect(lines.some((line) => line.startsWith("│ step   RUN npm ci"))).toBe(
      true
    )
    expect(lines.some((line) => line.includes("is live"))).toBe(false)
    await t.ui.close()
  })

  test("D14 while the code is sent: ✖ Sent, no number; any other stop once sent: ✖ Building", async () => {
    const first = running(["checked", "signed", "sent"])
    first.view.build?.({ id: "D2", sent: 6e6, total: 18e6 })
    await first.view.end({ outcome: "error", line: { id: "D14" } })
    await shows(first.t, "✔ Checked  ✔ Signed  ✖ Sent  ○ Building  ○ Starting")
    expect(first.t.lines().some((line) => line.includes("Number"))).toBe(false)
    await first.t.ui.close()

    const second = running(["checked", "signed", "sent"])
    await second.view.end({ outcome: "error", line: { id: "R11" } })
    await shows(second.t, "✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting")
    await second.t.ui.close()
  })

  test("D15: the block as it stood, the builder's line, then the warning under it", async () => {
    const { t, view } = running(["checked", "signed", "sent", "building"])
    view.build?.({ id: "D4", line: "#9 [build 4/7] RUN npm ci" })
    await view.end({
      outcome: "error",
      line: { id: "D15", server: "prod-1", service: "web", deploy: 7 },
    })
    await shows(t, "  succeeds. Run zekno status to see how it ends.")
    const lines = screen(t)
    expect(lines.slice(-4)).toEqual([
      "✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting",
      "  #9 [build 4/7] RUN npm ci",
      "! Ctrl-C does not stop this deploy: prod-1 goes on building web, and starts deploy 7 if the build",
      "  succeeds. Run zekno status to see how it ends.",
    ])
    await t.ui.close()
  })
})
