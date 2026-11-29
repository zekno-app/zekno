/**
 * The scenes of the boards `BuildAppDeploy` and `BuildAppScreens`: the
 * full-screen app at 100 by 30, opened on the walk's world as
 * apps/cli/test/screens/scene/app.ts opens it. Each screen is the window
 * the app draws for its state at the moment the scene names.
 */
import { top } from "../../../../apps/cli/src/app/state/reading"
import type { State } from "../../../../apps/cli/src/app/state/types"
import {
  homeRead,
  inApp,
  window,
  type OpenApp,
} from "../../../../apps/cli/test/screens/scene/app"
import {
  builtShop,
  shopCode,
} from "../../../../apps/cli/test/screens/scene/build"
import { exampleWorld } from "../../../../apps/cli/test/screens/scene/server"
import {
  shopAtSix,
  type Drawn,
  type Scene,
  type World,
  SHOP_FOLDER,
} from "./kit"

export const SIZE = { columns: 100, rows: 30 } as const
const HOW =
  "the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder (scene/build.ts), linked to shop on prod-1"

/** The window for `state`, as a scene's rows. */
export const drawnOf = (state: State): Drawn => ({
  rows: window(state, SIZE.columns, SIZE.rows),
  command: "zekno",
  status: 0,
})

/** Web and the worker running, as Docker says. */
export function running(world: World): World {
  const ps = (service: string) =>
    `${JSON.stringify({ Service: service, State: "running", ExitCode: 0, Health: "" })}\n`
  world.m.docker.ps("shop", ps("web") + ps("worker"))
  return world
}

/** On Home with prod-1 read, `d` pressed on shop; the first-time yes typed when `yes`. */
export async function deployFromHome(app: OpenApp, yes = false): Promise<void> {
  await homeRead(app, "prod-1", "shop")
  app.press({ kind: "right" })
  app.type("d")
  if (yes) {
    await app.until(() => app.state.question !== undefined, "the question")
    app.type("y")
  }
}

/** The state once the deploy ended. */
export async function ended(app: OpenApp): Promise<State> {
  await app.until(
    () => app.state.deploy?.running === false,
    "the deploy to end"
  )
  return app.state
}

export const APP: Scene[] = [
  {
    name: "app-deploy-building",
    board: "BuildAppDeploy",
    panel: 2,
    how: `${HOW}; shop runs deploy 6; the code changed since; the builder's steps 1.5 s apart; \`d\` on Home, the window the moment the stage row reads Building with the builder's line under it.`,
    draw: async () => {
      const world = running(await shopAtSix())
      world.m.docker.script({ build: { pauseMs: 1500 } })
      const state = await inApp(world, SIZE, async (app) => {
        await deployFromHome(app)
        await app.until(
          () => JSON.stringify(app.state.deploy ?? {}).includes("RUN npm ci"),
          "the builder's line"
        )
        const kept = app.state
        await ended(app)
        return kept
      })
      return drawnOf(state)
    },
  },
  {
    name: "app-deploy-built",
    board: "BuildAppDeploy",
    panel: 2,
    how: `${HOW}; shop runs deploy 6; the code changed since; \`d\` on Home, the window once deploy 7 ended.`,
    draw: async () =>
      drawnOf(
        await inApp(
          running(await shopAtSix()),
          SIZE,
          async (app) => (await deployFromHome(app), ended(app))
        )
      ),
  },
  {
    name: "app-deploy-reused",
    board: "BuildAppDeploy",
    panel: 6,
    how: `${HOW}; shop runs deploy 6; nothing changed since; \`d\` on Home, the window once deploy 7 ended.`,
    draw: async () => {
      const world = running(await shopAtSix())
      shopCode(world, 6)
      return drawnOf(
        await inApp(
          world,
          SIZE,
          async (app) => (await deployFromHome(app), ended(app))
        )
      )
    },
  },
  {
    name: "app-deploy-failed",
    board: "BuildAppDeploy",
    panel: 9,
    how: `${HOW}; shop runs deploy 6; the code changed since; the builder's \`RUN npm ci\` fails; \`d\` on Home, the window once deploy 7 ended.`,
    draw: async () => {
      const world = running(await shopAtSix())
      world.m.docker.script({ nextBuilds: [{ fail: "step" }] })
      return drawnOf(
        await inApp(
          world,
          SIZE,
          async (app) => (await deployFromHome(app), ended(app))
        )
      )
    },
  },
  {
    name: "app-deploy-output",
    board: "BuildAppDeploy",
    panel: 7,
    how: `${HOW}; as \`app-deploy-failed\`, then \`o\`.`,
    draw: async () => {
      const world = running(await shopAtSix())
      world.m.docker.script({ nextBuilds: [{ fail: "step" }] })
      return drawnOf(
        await inApp(world, SIZE, async (app) => {
          await deployFromHome(app)
          await ended(app)
          app.type("o")
          return app.state
        })
      )
    },
  },
  {
    name: "app-d-dockerfile",
    board: "BuildAppScreens",
    panel: 2,
    how: "the app at 100 by 30 in shop's folder with its Dockerfile and no settings file, on a machine with prod-1 added; `d` on Home, the window once the app answered.",
    draw: async () => {
      const world = exampleWorld(null, SHOP_FOLDER)
      await world.zekno("init", "--name", "Ada")
      await world.zekno(
        "server",
        "add",
        "prod-1",
        "--ssh",
        "deploy@203.0.113.7"
      )
      shopCode(world, 1, true)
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
    name: "app-b24",
    board: "BuildAppScreens",
    panel: 3,
    how: 'the app at 100 by 30 in shop\'s folder (scene/build.ts), linked to shop on prod-1, nothing deployed yet; `d` on Home, the window while B24 is open in the panel of "Remember this folder?".',
    draw: async () => {
      const world = await builtShop(SHOP_FOLDER)
      return drawnOf(
        await inApp(world, SIZE, async (app) => {
          await app.effects.checkServers()
          app.store.dispatch({ type: "tick" })
          app.type("d")
          await app.until(
            () => app.state.question !== undefined,
            "the question"
          )
          return app.state
        })
      )
    },
  },
  {
    name: "app-screen-failed",
    board: "BuildAppScreens",
    panel: 7,
    how: `${HOW}; shop runs deploy 6; the build of deploy 7 failed at a terminal; shop's screen opened from Home.`,
    draw: async () => {
      const world = running(await shopAtSix())
      world.m.docker.script({ nextBuilds: [{ fail: "step" }] })
      const { terminal } = await import("./kit")
      await terminal(world, ["deploy"], 1)
      return drawnOf(
        await inApp(world, SIZE, async (app) => {
          await homeRead(app, "prod-1", "shop")
          app.press({ kind: "right" }, { kind: "enter" })
          await app.until(
            () =>
              app.state.appView?.app === "shop" &&
              JSON.stringify(app.state.appView).includes("build"),
            "shop's history"
          )
          return app.state
        })
      )
    },
  },
  {
    name: "app-settings-build",
    board: "BuildAppScreens",
    panel: 9,
    how: `${HOW}; shop runs deploy 6; shop's screen, then \`e\` for its settings.`,
    draw: async () => {
      const world = running(await shopAtSix())
      return drawnOf(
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
          return app.state
        })
      )
    },
  },
]
