/**
 * The step 2 panels of the boards of step 1 (T254), and BuildNewLinesLater's
 * panel 14 (T255), drawn in walk/railpack.ts's world: `web` built with
 * Railpack by its settings in shop's folder with no Dockerfile. A deploy
 * there runs to its end: the runner's stand-in for Docker builds the plan as
 * it builds a Dockerfile, so its build lines are the stand-in's.
 */
import { writeFileSync } from "node:fs"

import runnerPackage from "../../../../apps/runner/package.json"
import { top } from "../../../../apps/cli/src/app/state/reading"
import {
  homeRead,
  inApp,
  window,
} from "../../../../apps/cli/test/screens/scene/app"
import {
  B24_START,
  firstDeploy,
} from "../../../../apps/cli/test/screens/scene/build"
import { SHOP_VALUES } from "../../../../apps/cli/test/screens/scene/files"
import { textOf } from "../../../../apps/cli/test/screens/format"
import { standInSessions } from "../../../../apps/cli/test/support/build-session"
import type { Fetch } from "../../../../apps/cli/src/version/newest"
import { drawnOf, SIZE } from "./app"
import {
  asking,
  editSettings,
  plain,
  type Scene,
  terminal,
  type World,
} from "./kit"
import { railpackWorld } from "./railpack"
import { keptFiles } from "./railpack-kept"
import { typingWindow } from "./secrets-boards"

const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no Dockerfile, `web` built with Railpack by its settings, linked to shop on prod-1"

/** The free space the stand-in `df` reports, in KiB: about 133 GB. */
const ROOMY = 129_882_813

/** GitHub as the stand-in answers: the newest release is the one this zekno installs. */
const newest =
  (served: Fetch): Fetch =>
  async (url, init) => {
    if (url.includes("release-assets") || url.includes("/releases/download/"))
      return served(url, init)
    const sha256 = "0123456789abcdef".repeat(4)
    return new Response(
      JSON.stringify({
        version: runnerPackage.version,
        files: { "linux-x64": { sha256 }, "linux-arm64": { sha256 } },
      }),
      { status: 200 }
    )
  }

/** `web` running, as Docker says. */
function running(world: World): World {
  world.m.docker.ps(
    "shop",
    `${JSON.stringify({ Service: "web", State: "running", ExitCode: 0, Health: "" })}\n`
  )
  return world
}

/** shop built with Railpack and deployed once at a terminal, yes at B24: deploy 1, `web` running. */
async function deployed(): Promise<World> {
  const world = await railpackWorld({ settings: "railpack" })
  await firstDeploy(world)
  return running(world)
}

/** The world ready for `zekno doctor`: the disk roomy, and GitHub's answer the stand-in's. */
function forDoctor(world: World): World {
  world.server.df(ROOMY)
  world.m.docker.script({ du: 5_990_000_000 })
  world.m.deps.fetch = newest(world.m.deps.fetch!)
  return world
}

/** shop deployed once, then its runner answering `version` as 0.1.2-dev.1 of protocol 6, step 1's. */
async function stepOneRunner(): Promise<World> {
  const world = await deployed()
  standInSessions(world.m.deps, {
    answer: { version: () => ({ version: "0.1.2-dev.1", protocol: 6 }) },
  })
  return world
}

export const RAILPACK_BOARDS: Scene[] = [
  {
    name: "railpack-summary-secrets",
    board: "BuildSummary",
    panel: 21,
    part: "BuildSummary, step 2",
    how: `${HOW}; web's settings name the secrets DATABASE_URL and SESSION_KEY, both set on prod-1; \`zekno deploy\`, drawn while B24's question is open under the summary (B9's Railpack row), then Esc.`,
    draw: async () => {
      const world = await railpackWorld({ settings: "railpack" })
      for (const [name, value] of Object.entries(SHOP_VALUES)) {
        world.m.typing(value)
        await world.zekno("secret", "set", name)
      }
      editSettings(world, (settings) => {
        settings.services.web!.variables!.secrets = Object.keys(SHOP_VALUES)
      })
      return asking(world, ["deploy"], B24_START, "\u001b", 1)
    },
  },
  {
    name: "railpack-runner-step-one",
    board: "BuildRunner",
    panel: 30,
    also: [{ board: "BuildRailpackStops", panel: 5 }],
    part: "BuildRunner, step 2",
    how: `${HOW}; shop deployed once at a terminal, yes at B24, deploy 1; then the runner's answer to \`version\` given in its place: 0.1.2-dev.1 of protocol 6, step 1's; \`zekno deploy\` (F2).`,
    draw: async () => terminal(await stepOneRunner(), ["deploy"], 1),
  },
  {
    name: "railpack-runner-step-one-plain",
    board: "BuildRunner",
    panel: 31,
    also: [{ board: "BuildRailpackStops", panel: 9, block: 5 }],
    part: "BuildRunner, step 2",
    how: "The same with no terminal.",
    draw: async () => plain(await stepOneRunner(), ["deploy"], 1),
  },
  {
    name: "railpack-settings",
    board: "BuildSettings",
    panel: 21,
    part: "BuildSettings, step 2",
    how: `${HOW}; \`zekno settings\` (G10).`,
    draw: async () =>
      terminal(await railpackWorld({ settings: "railpack" }), ["settings"]),
  },
  {
    name: "railpack-set-builder",
    board: "BuildSettings",
    panel: 22,
    block: 1,
    part: "BuildSettings, step 2",
    how: `${HOW}; \`zekno settings set web.builder docker\` (G20).`,
    draw: async () =>
      terminal(
        await railpackWorld({ settings: "railpack" }),
        ["settings", "set", "web.builder", "docker"],
        2
      ),
  },
  {
    name: "railpack-set-network",
    board: "BuildSettings",
    panel: 22,
    block: 2,
    part: "BuildSettings, step 2",
    how: `${HOW}; \`zekno settings set web.build-network none\` (G21).`,
    draw: async () =>
      terminal(
        await railpackWorld({ settings: "railpack" }),
        ["settings", "set", "web.build-network", "none"],
        2
      ),
  },
  {
    name: "railpack-compose",
    board: "BuildSettings",
    panel: 23,
    also: [{ board: "BuildNewLinesLater", panel: 14 }],
    part: "BuildSettings, step 2",
    how: `${HOW}; \`zekno settings compose\` (G22's note for a Railpack build).`,
    draw: async () =>
      terminal(await railpackWorld({ settings: "railpack" }), [
        "settings",
        "compose",
      ]),
  },
  {
    name: "railpack-status",
    board: "BuildStatus",
    panel: 16,
    part: "BuildStatus, step 2",
    how: `${HOW}; shop deployed once at a terminal, yes at B24, deploy 1, web running as Docker says; \`zekno status\` (G31).`,
    draw: async () => terminal(await deployed(), ["status"]),
  },
  {
    name: "railpack-doctor",
    board: "BuildStatus",
    panel: 18,
    part: "BuildStatus, step 2",
    how: `${HOW}; shop deployed once, deploy 1; \`zekno doctor\`, the disk about 133 GB free: this machine holds Railpack and mise (G40).`,
    draw: async () => terminal(forDoctor(await deployed()), ["doctor"]),
  },
  {
    name: "railpack-doctor-changed",
    board: "BuildStatus",
    panel: 17,
    part: "BuildStatus, step 2",
    how: `${HOW}; shop deployed once, deploy 1; then the kept \`railpack\` written over on disk; \`zekno doctor\` (G40, changed).`,
    draw: async () => {
      const world = forDoctor(await deployed())
      writeFileSync(keptFiles(world).railpack, "changed\n")
      return terminal(world, ["doctor"])
    },
  },
  {
    name: "railpack-doctor-not-fetched",
    board: "BuildStatus",
    panel: 17,
    part: "BuildStatus, step 2",
    how: `${HOW}; nothing deployed and neither program fetched on this machine; \`zekno doctor --builds\`, since without \`--builds\` the two rows are left out until Railpack is fetched (G40, not fetched).`,
    draw: async () =>
      terminal(forDoctor(await railpackWorld({ settings: "railpack" })), [
        "doctor",
        "--builds",
      ]),
  },
  {
    name: "railpack-app-d",
    board: "BuildAppScreens",
    panel: 17,
    part: "BuildAppScreens, step 2",
    how: "the app at 100 by 30 in shop's folder with no Dockerfile, no Compose file and no settings file, on a machine with prod-1 added; `d` on Home, the window once the app answered (J10).",
    draw: async () => {
      const world = await railpackWorld()
      return drawnOf(
        await inApp(world, SIZE, async (app) => {
          await app.effects.checkServers()
          app.type("d")
          await app.until(
            () => JSON.stringify(app.state).includes("here once to set it up"),
            "J10's words"
          )
          return app.state
        })
      )
    },
  },
  {
    name: "railpack-app-builder",
    board: "BuildAppScreens",
    panel: 18,
    part: "BuildAppScreens, step 2",
    how: "the app at 100 by 30 in the same folder, `web` built with Railpack by its settings, deployed once, deploy 1; shop's screen, `e` for its settings, down to web's `builder` row, Enter: the Builder question (J18).",
    draw: async () => {
      const world = await deployed()
      return typingWindow(
        await inApp(world, SIZE, async (app) => {
          await homeRead(app, "prod-1", "shop")
          app.press({ kind: "right" }, { kind: "enter" })
          await app.until(
            () => app.state.appView?.app === "shop",
            "shop's history"
          )
          app.type("e")
          await app.until(
            () =>
              top(app.state).name === "settings" &&
              app.state.settingsView?.outcome.kind === "read",
            "shop's settings"
          )
          const onBuilder = () =>
            window(app.state, SIZE.columns, SIZE.rows).some((row) =>
              /❯ builder /.test(textOf(row))
            )
          for (let step = 0; step < 20 && !onBuilder(); step++)
            app.press({ kind: "down" })
          if (!onBuilder()) throw new Error("no builder row on the screen")
          app.press({ kind: "enter" })
          return app.state
        })
      )
    },
  },
]
