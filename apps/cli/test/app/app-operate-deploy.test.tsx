/**
 * The app's screens for operating a server: Home, one app, a deploy in progress
 * and setting a secret, drawn from a state and run against a real runner; split
 * by subject. This file: the deploy screen, and what Home and the app screen
 * read from this machine's history. The rest is in app-operate.test.tsx,
 * app-operate-narrow.test.tsx, app-operate-runner.test.tsx and
 * app-operate-secrets.test.tsx.
 */
import { describe, expect, test } from "bun:test"
import type { AppEvent } from "../../src/app/state/events"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { lastLines } from "../../src/app/screens/deploy"
import { HINTS } from "../../src/app/screens/placeholder"
import type { DeployProgress } from "../../src/shared/deploy"
import { appDetails, appsOf, composeServices } from "../../src/shared/views"
import { openTeam } from "../../src/cli/context"
import { numberUsed, stagesOf } from "../../src/ui/parts/deploy-summary"
import { COMPOSE_V1, COMPOSE_V2, ready } from "../support/helpers"
import {
  play,
  text,
  draw,
  words,
  lastLine,
  fits,
  boardApp,
  boardDeploy,
} from "./app-operate-helpers"

/** The events of board "A deploy in progress" up to a failed start, for drawing at another size. */
function* failedEvents(): Generator<AppEvent> {
  yield {
    type: "deploy-started",
    server: "prod",
    app: "demo",
    at: Date.now(),
    from: "~/code/demo/compose.yaml",
    replaces: 4,
    secretNames: ["A"],
  }
  yield { type: "deploy-stage", stage: "failed", sequence: 5, secrets: 1 }
  for (let n = 0; n < 40; n++)
    yield {
      type: "deploy-progress",
      lines: [`Docker line ${n} ${"x".repeat(n * 3)}`],
    }
  yield {
    type: "deploy-ended",
    outcome: "start_failed",
    notice: {
      tone: "error",
      text: "prod accepted deploy 5, but the app did not start.",
    },
  }
}

describe("the deploy screen (board 'A deploy in progress')", () => {
  test("the summary panel, the stage row, the live line, and that leaving does not cancel", () => {
    const screen = draw(boardDeploy())
    const lines = screen.split("\n")
    expect(lines[2]).toContain("› prod › demo › deploy")
    expect(lines[2]!.trimEnd()).toMatch(/\d+\.\ds$/)
    expect(screen).toContain("╭─ Deploy 5 ─")
    expect(screen).toMatch(/app +demo/)
    expect(screen).toMatch(/server +prod/)
    expect(screen).toMatch(/from +~\/code\/demo\/compose\.yaml/)
    expect(screen).toMatch(/secrets +2 \(DATABASE_URL, SESSION_KEY\)/)
    expect(screen).toMatch(/replaces +deploy 4/)
    expect(screen).toMatch(/✔ Checked +✔ Signed +✔ Sent +[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏] Starting/)
    // One live line: the latest of Docker's lines.
    expect(screen).toContain("pulling caddy:2, 7.3 MB of 14 MB")
    expect(screen).not.toContain("pulled caddy:2")
    expect(screen).toContain(
      "Leaving this screen does not cancel the deploy. Quitting zekno waits for it to finish."
    )
    expect(lastLine(screen)).toBe(
      "o show Docker's output  esc back, deploy keeps going"
    )
    expect(HINTS.deploy.map(([k, does]) => `${k} ${does}`).join("  ")).toBe(
      lastLine(screen)
    )
    fits(screen, 100, 30)
  })

  test("o shows Docker's lines kept so far, and hides them again", () => {
    const shown = draw(play(boardDeploy(), text("o")))
    expect(shown).toContain("╭─ Docker's output ─")
    expect(shown).toContain("pulled caddy:2")
    expect(shown).toContain("pulling caddy:2, 7.3 MB of 14 MB")
    expect(lastLine(shown)).toBe(
      "o hide Docker's output  esc back, deploy keeps going"
    )
    expect(draw(play(boardDeploy(), text("o"), text("o")))).not.toContain(
      "Docker's output ─"
    )
  })

  test("a deploy that did not start: the failed stage, what Docker reported, and that the number is used", () => {
    const failed = play(
      boardDeploy(),
      {
        type: "deploy-progress",
        lines: [
          "pull access denied for example/web, repository does not exist or may require 'docker login'",
        ],
      },
      { type: "deploy-stage", stage: "failed", sequence: 5, secrets: 2 },
      {
        type: "deploy-ended",
        outcome: "start_failed",
        notice: {
          tone: "error",
          text: "prod accepted deploy 5, but the app did not start.",
        },
        at: Date.now(),
      }
    )
    const screen = draw(failed)
    expect(screen).toMatch(/✔ Checked +✔ Signed +✔ Sent +✖ Starting/)
    expect(screen).toContain(
      "✖ prod accepted deploy 5, but the app did not start."
    )
    expect(screen).toContain("Number 5 is used, so the next deploy will be 6.")
    expect(screen).toContain("╭─ Docker said ─")
    expect(words(screen)).toContain(
      "pull access denied for example/web, repository does not exist or may require 'docker login'"
    )
    // The result is drawn once, in the body, not again as a line below it.
    expect(screen.split("prod accepted deploy 5").length).toBe(2)
    expect(lastLine(screen)).toBe("o show Docker's output  esc back")
    fits(screen, 100, 30)
    fits(
      draw(
        play(boardApp({ columns: 80, rows: 24 }), ...[...failedEvents()]),
        80,
        24
      ),
      80,
      24
    )
  })

  test("a deploy that started: ✔ Started and the result line", () => {
    const done = play(
      boardDeploy(),
      { type: "deploy-stage", stage: "started", sequence: 5, secrets: 2 },
      {
        type: "deploy-ended",
        outcome: "started",
        notice: { tone: "success", text: "demo is live on prod in 6.1s" },
        at: Date.now(),
      }
    )
    const screen = draw(done)
    expect(screen).toMatch(/✔ Checked +✔ Signed +✔ Sent +✔ Started/)
    expect(screen).toContain("✔ demo is live on prod in 6.1s")
    expect(screen).not.toContain("Number 5 is used")
    expect(screen).not.toContain("Leaving this screen")
  })

  test("the stages, from before Checked to a refusal at any point", () => {
    const base: DeployProgress = {
      server: "prod",
      app: "demo",
      lines: [],
      running: true,
      since: 0,
    }
    const marks = (deploy: DeployProgress) =>
      stagesOf(deploy).map((stage) => `${stage.state} ${stage.label}`)
    expect(marks(base)).toEqual([
      "active Checked",
      "pending Signed",
      "pending Sent",
      "pending Starting",
    ])
    expect(marks({ ...base, stage: "signed", sequence: 5 })).toEqual([
      "done Checked",
      "done Signed",
      "active Sent",
      "pending Starting",
    ])
    expect(marks({ ...base, running: false, outcome: "error" })).toEqual([
      "failed Checked",
      "pending Signed",
      "pending Sent",
      "pending Starting",
    ])
    const refusedAtApply = {
      ...base,
      stage: "sent" as const,
      sequence: 5,
      running: false,
      outcome: "error" as const,
    }
    expect(marks(refusedAtApply)).toEqual([
      "done Checked",
      "done Signed",
      "done Sent",
      "failed Starting",
    ])
    // Signed means recorded as used: a refusal after that still used the number; before it, not.
    expect(numberUsed(refusedAtApply)).toBe(true)
    expect(numberUsed({ ...refusedAtApply, stage: "checked" })).toBe(false)
    expect(
      numberUsed({ ...refusedAtApply, outcome: "started", stage: "started" })
    ).toBe(false)
  })

  test("Docker's lines: the last that fit, whole, and the end of one too long by itself", () => {
    expect(lastLines(["a", "b", "c"], 2, 10)).toEqual(["b", "c"])
    expect(lastLines(["a", "b".repeat(15), "c"], 3, 10)).toEqual([
      "b".repeat(15),
      "c",
    ])
    expect(lastLines(["a", "b".repeat(15), "c"], 2, 10)).toEqual(["c"])
    expect(lastLines(["x".repeat(50)], 2, 10)).toEqual([`…${"x".repeat(19)}`])
    // Wide characters count double, so they are never thought to fit when they do not.
    expect(lastLines(["一二三四五六", "c"], 2, 10)).toEqual(["c"])
  })
})

describe("what Home and the app screen read from this machine's history", () => {
  test("only deploys signed for this team, server and app count; a file that is not an app's is not an app", async () => {
    const m = await ready()
    expect(await m.zekno("deploy", "--app", "demo", "--server", "dev")).toBe(0)
    m.compose(COMPOSE_V2)
    expect(await m.zekno("deploy", "--app", "demo", "--server", "dev")).toBe(0)
    expect(await m.zekno("deploy", "--app", "worker", "--server", "dev")).toBe(
      0
    )
    m.compose(COMPOSE_V1)
    expect(await m.zekno("deploy", "--app", "demo", "--server", "dev")).toBe(0)

    const serverId = JSON.parse(
      readFileSync(join(m.home, "profile.json"), "utf8")
    ).servers[0].serverId as string
    const folder = join(m.home, "history", serverId)
    const worker = JSON.parse(readFileSync(join(folder, "worker.json"), "utf8"))
    // A changed entry, and the worker's deploy 1 slipped into demo's history.
    m.tamper(`history/${serverId}/demo.json`, (entries) => [
      {
        ...entries[0],
        envelope: {
          ...entries[0].envelope,
          payload: Buffer.from("{}").toString("base64url"),
        },
      },
      worker[0],
      ...entries,
    ])
    // Files that are not an app's history.
    writeFileSync(join(folder, "Not-An-App.json"), "[]")
    writeFileSync(join(folder, "demo.json.0011223344556677.tmp"), "[]")
    mkdirSync(join(folder, "nested.json"))
    writeFileSync(join(folder, "broken.json"), "{ not json")

    const team = await openTeam(m.deps)
    const server = team.profile.servers[0]!
    const apps = appsOf(team, server, m.home)
    expect(apps.map((app) => app.name).sort()).toEqual(["demo", "worker"])
    expect(apps.find((app) => app.name === "demo")).toMatchObject({
      deploy: 3,
      outcome: "started",
      signer: "Ada",
      secrets: 0,
      previous: 2,
      state: "unknown",
    })

    const { deploys, secrets } = appDetails(team, server, "demo")
    expect(deploys.map((deploy) => deploy.sequence)).toEqual([3, 2, 1])
    // Deploy 3 runs deploy 1's definition again, not deploy 2's.
    expect(deploys.map((deploy) => deploy.rollbackTo)).toEqual([
      1,
      undefined,
      undefined,
    ])
    expect(deploys[0]).toMatchObject({
      signer: "Ada",
      teamVersion: 2,
      services: ["web (example/web:1)"],
      secrets: [],
    })
    expect(secrets).toEqual([])
  })

  test("a Compose file's services, as far as it can be read", () => {
    expect(
      composeServices(
        "services:\n  web:\n    image: caddy:2\n  worker:\n    build: .\n"
      )
    ).toEqual(["web (caddy:2)", "worker"])
    expect(composeServices("services: [")).toEqual([])
    expect(composeServices("services: 3")).toEqual([])
    expect(composeServices("")).toEqual([])
    expect(
      composeServices('services:\n  web:\n    image: "x\\u001b[2Jy"\n')
    ).toEqual(["web (xy)"])
    // Aliases that would expand without end are refused by the parser, not expanded.
    const bomb = [
      "a: &a [x,x,x,x,x,x,x,x,x,x]",
      ..."bcdefghi"
        .split("")
        .map(
          (n, i) =>
            `${n}: &${n} [${Array(10).fill(`*${"abcdefghi"[i]}`).join(",")}]`
        ),
    ]
    expect(
      composeServices(
        `${bomb.join("\n")}\nservices:\n  web:\n    image: caddy:2\n    x: *i\n`
      )
    ).toEqual([])
  })
})
