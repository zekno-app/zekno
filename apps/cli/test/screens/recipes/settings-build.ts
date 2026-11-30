/**
 * `zekno settings` for an app built from source (board `BuildSettings`,
 * "zekno settings, a built service"; design/lines.md G9, G10): shop's two
 * services sent from the folder of zekno.app.json and built with its
 * Dockerfile, the `runner` stage and a time limit of an hour, web on port
 * 3000 with its variables, the worker with its start command, as the file
 * zekno writes holds `source.root`. The Build section between Source and
 * Deploy.
 */
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import type { Recipe } from "../recipe"
import { atTerminal } from "../scene/command"
import { EXAMPLE, withServer } from "../scene/server"

/** A build from the Dockerfile's `runner` stage, within an hour. */
const BUILD = {
  builder: "dockerfile",
  dockerfile: "Dockerfile",
  stage: "runner",
  timeout: 3600,
}

/** shop's settings as BuildSettings draws them. */
const SETTINGS = `${JSON.stringify(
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

const recipe: Recipe = {
  title: "The settings of an app built from source",
  command: "zekno settings",
  columns: 100,
  rows: null,
  alt: "zekno settings in shop's folder: the app, shop, read from zekno.app.json, and its two services. web: under Source the folder sent, the folder of zekno.app.json; under Build the builder, Dockerfile, the Dockerfile's path, the stage runner and a time limit of 60 minutes; its port, not published; its secrets and plain variables. worker: the same Source and Build, and its start command.",
  async draw() {
    const world = await withServer(null)
    writeFileSync(join(world.project, "zekno.app.json"), SETTINGS)
    await world.zekno("link", "--app", EXAMPLE.app, "--server", EXAMPLE.server)
    return { lines: await atTerminal(world, ["settings"]), fixed: [] }
  },
}

export default recipe
