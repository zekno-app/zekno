/**
 * The scenes of the board `BuildSettings`: `zekno settings` for an app
 * built from source, piped, `set` and `unset`, the values refused and the
 * help. G20's `zekno.invalid` form, G22, G25's `.dockerignore` form and
 * G26's `logs` line are BuildNewLines'; `settings init` is on
 * BuildFirstDeploy.
 */
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { SHOP_ONE_SERVICE } from "../../../../apps/cli/test/screens/scene/files"
import {
  exampleWorld,
  withServer,
} from "../../../../apps/cli/test/screens/scene/server"
import {
  plain,
  showsStart,
  terminal,
  type Scene,
  type World,
  SHOP_FOLDER,
} from "./kit"

const BOARD = "BuildSettings"

/** A build from the Dockerfile's `runner` stage, within an hour, from the folder of zekno.app.json. */
export const BUILD = {
  builder: "dockerfile",
  dockerfile: "Dockerfile",
  stage: "runner",
  timeout: 3600,
}

/** shop's settings as the board draws them. */
export const BUILT = `${JSON.stringify(
  {
    zekno: 1,
    services: {
      web: {
        source: { root: "." },
        build: BUILD,
        networking: { port: 3000 },
        variables: {
          secrets: ["DATABASE_URL", "SESSION_KEY"],
          plain: {
            API_URL: "https://api.shop.example.com",
            NODE_ENV: "production",
          },
        },
      },
      worker: {
        source: { root: "." },
        build: BUILD,
        deploy: { start: "bun run worker" },
      },
    },
  },
  null,
  2
)}\n`

/** shop's one service web, built from its folder with Dockerfile. */
const WEB_BUILT = SHOP_ONE_SERVICE.replace(
  '"source": { "image": "ghcr.io/example/shop-web:1.4.2" }',
  '"source": { "root": "." },\n      "build": { "builder": "dockerfile", "dockerfile": "Dockerfile" }'
)

/** shop's folder on a machine with prod-1, holding `file` as its zekno.app.json, linked. */
export async function folderWith(file: string): Promise<World> {
  const world = await withServer(null, SHOP_FOLDER)
  writeFileSync(join(world.project, "zekno.app.json"), file)
  writeFileSync(join(world.project, "Dockerfile"), "FROM node:22-slim\n")
  await world.zekno("link", "--app", "shop", "--server", "prod-1")
  return world
}

const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1"

/** `zekno settings <args>` in a folder holding `file`; y typed at the question when `yes`. */
function setting(
  name: string,
  panel: number,
  file: string,
  about: string,
  args: string[],
  status: number,
  yes = false
): Scene {
  return {
    name,
    board: BOARD,
    panel,
    how: `${HOW}; ${about}; \`zekno settings ${args.join(" ")}\`${yes ? ", y at the question" : ""}.`,
    draw: async () =>
      terminal(
        await folderWith(file),
        ["settings", ...args],
        status,
        async (t) => {
          if (!yes) return
          await showsStart(t, "? Write this to zekno.app.json?", 30_000)
          t.keys("y")
        }
      ),
  }
}

export const SETTINGS: Scene[] = [
  setting(
    "settings-built",
    3,
    BUILT,
    "web and worker built with Dockerfile, the `runner` stage, 3600 seconds",
    [],
    0
  ),
  {
    name: "settings-piped",
    board: BOARD,
    panel: 5,
    how: "`run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; web and worker built with Dockerfile, the `runner` stage, 3600 seconds.",
    draw: async () => plain(await folderWith(BUILT), ["settings"], 0),
  },
  setting(
    "settings-to-build",
    7,
    SHOP_ONE_SERVICE,
    "web runs ghcr.io/example/shop-web:1.4.2",
    ["set", "web.builder", "dockerfile"],
    0,
    true
  ),
  setting(
    "settings-to-image",
    7,
    WEB_BUILT,
    "web built with Dockerfile",
    ["set", "web.image", "ghcr.io/example/shop-web:1.4.2"],
    0,
    true
  ),
  setting(
    "settings-dockerfile",
    8,
    WEB_BUILT,
    "web built with Dockerfile",
    ["set", "web.dockerfile", "docker/web.Dockerfile"],
    0,
    true
  ),
  setting(
    "settings-timeout",
    8,
    WEB_BUILT,
    "web built with Dockerfile",
    ["set", "web.build-timeout", "3600"],
    0,
    true
  ),
  setting(
    "settings-network",
    8,
    WEB_BUILT,
    "web built with Dockerfile",
    ["set", "web.build-network", "none"],
    0,
    true
  ),
  setting(
    "settings-unset-image",
    10,
    SHOP_ONE_SERVICE,
    "web runs an image and has no build",
    ["unset", "web.image"],
    2
  ),
  setting(
    "settings-unknown",
    10,
    SHOP_ONE_SERVICE,
    "web runs an image",
    ["set", "web.context", "."],
    2
  ),
  setting(
    "settings-build-key",
    10,
    SHOP_ONE_SERVICE,
    "web runs an image",
    ["set", "web.build", "dockerfile"],
    2
  ),
  setting(
    "settings-not-builder",
    11,
    WEB_BUILT,
    "web built with Dockerfile",
    ["set", "web.builder", "docker"],
    2
  ),
  // Step 1 refused this value (panel 11, G20); since step 2 it is G14's change of 2026-12-01, which no board the walk reads draws.
  {
    ...setting(
      "settings-railpack",
      11,
      WEB_BUILT,
      "web built with Dockerfile",
      ["set", "web.builder", "railpack"],
      0,
      true
    ),
    panel: null,
  },
  setting(
    "settings-not-dockerfile",
    11,
    WEB_BUILT,
    "web built with Dockerfile",
    ["set", "web.dockerfile", "../Dockerfile"],
    2
  ),
  setting(
    "settings-not-stage",
    11,
    WEB_BUILT,
    "web built with Dockerfile",
    ["set", "web.stage", "the runner"],
    2
  ),
  setting(
    "settings-not-timeout",
    11,
    WEB_BUILT,
    "web built with Dockerfile",
    ["set", "web.build-timeout", "9000"],
    2
  ),
  setting(
    "settings-not-network",
    11,
    WEB_BUILT,
    "web built with Dockerfile",
    ["set", "web.build-network", "host"],
    2
  ),
  setting(
    "settings-not-root",
    11,
    WEB_BUILT,
    "web built with Dockerfile",
    ["set", "web.root", "../blog"],
    2
  ),
  setting(
    "settings-unset-builder",
    12,
    WEB_BUILT,
    "web built with Dockerfile",
    ["unset", "web.builder"],
    2
  ),
  {
    name: "settings-help",
    board: BOARD,
    panel: 15,
    also: [{ board: BOARD, panel: 26 }],
    how: "`run` of the CLI at the stand-in terminal, 100 columns: `zekno --help`.",
    draw: async () => terminal(exampleWorld(), ["--help"]),
  },
]
