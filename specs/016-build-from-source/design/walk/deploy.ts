/**
 * The scenes of the board `BuildDeploy`: a deploy that builds while it runs
 * and as it ends, a reused build, the result after a first deploy, a
 * domain, Ctrl-C while it builds, plain output and a rollback. D14, D19 and
 * D20 are BuildNewLines'.
 */
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  asProdOne,
  shopCode,
} from "../../../../apps/cli/test/screens/scene/build"
import {
  exampleWorld,
  withServer,
} from "../../../../apps/cli/test/screens/scene/server"
import { standIns } from "../../../../apps/cli/test/support/domain-stand-ins"
import { KEYS } from "../../../../apps/cli/test/support/terminal"
import {
  editSettings,
  midway,
  plain,
  shopAtSix,
  showing,
  showsStart,
  terminal,
  until,
  type Scene,
  type World,
  SHOP_FOLDER,
} from "./kit"

const BOARD = "BuildDeploy"

const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6"

/** The builder's `RUN` step never ends, printing a line every 200 ms, so a screen can be kept while it builds. */
const HANG = { hang: true }

/** Within 10 seconds, so a build that hangs ends at its limit. */
const tenSeconds = (world: World) =>
  editSettings(world, (settings) => {
    for (const service of Object.values(settings.services))
      service.build!.timeout = 10
  })

/** Ctrl-C as a terminal sends it while no question is open: SIGINT to the process, which the walk listens for itself. */
function ctrlC(): void {
  process.on("SIGINT", () => {})
  process.kill(process.pid, "SIGINT")
}

export const DEPLOY: Scene[] = [
  {
    name: "deploy-building",
    board: BOARD,
    panel: 1,
    how: `${HOW}; the code changed since; the builder's \`RUN\` step never ends (\`hang\`), within a limit of 10 seconds; the screen the moment \`⠹ Building\` shows with a line of that step under it; the deploy then ends at the limit.`,
    draw: async () => {
      const world = await shopAtSix()
      world.m.docker.script({ build: HANG })
      tenSeconds(world)
      return midway(
        world,
        ["deploy"],
        (t) => showing(t, "Building") && showing(t, "  #7 "),
        { status: 1 }
      )
    },
  },
  {
    name: "deploy-sending",
    board: BOARD,
    panel: 2,
    how: `${HOW}; the code changed since; the screen the moment the live line says \`sending the code\`.`,
    draw: async () =>
      midway(await shopAtSix(), ["deploy"], (t) =>
        showing(t, "sending the code")
      ),
  },
  {
    name: "deploy-two-builds",
    board: BOARD,
    panel: 5,
    how: `${HOW}; then worker built with docker/worker.Dockerfile; the builder's \`RUN\` step never ends, within 10 seconds; the screen the moment a builder's line shows under \`⠹ Building\`; the deploy then ends at the limit.`,
    draw: async () => {
      const world = await shopAtSix()
      mkdirSync(join(world.project, "docker"), { recursive: true })
      writeFileSync(
        join(world.project, "docker", "worker.Dockerfile"),
        'FROM node:22-slim\nARG API_URL\nCMD ["bun", "run", "worker"]\n'
      )
      editSettings(world, (settings) => {
        settings.services.worker!.build!.dockerfile = "docker/worker.Dockerfile"
      })
      world.m.docker.script({ build: HANG })
      tenSeconds(world)
      return midway(
        world,
        ["deploy"],
        (t) =>
          showing(t, "Building") &&
          (showing(t, "  web  #") || showing(t, "  worker  #")),
        { status: 1 }
      )
    },
  },
  {
    name: "deploy-reused",
    board: BOARD,
    panel: 7,
    how: `${HOW}; nothing changed since deploy 6 was built; the screen as deploy 7 ended.`,
    draw: async () => {
      const world = await shopAtSix()
      shopCode(world, 6)
      return terminal(world, ["deploy"])
    },
  },
  {
    name: "deploy-first-result",
    board: BOARD,
    panel: 8,
    how: "`run` of the CLI at the stand-in terminal, 100 columns; shop's folder with its Dockerfile and no settings file, nothing set up on this machine; Enter at A7, then the first deploy's questions answered as the docs' capture `first-deploy` answers them (Ada, deploy@203.0.113.7, prod-1, shop, y); the screen as deploy 1 ended.",
    draw: async () => {
      const world = exampleWorld(null, SHOP_FOLDER)
      shopCode(world, 1, false)
      asProdOne(world)
      const answers: [string, string][] = [
        ["  ↑↓ move   enter choose   esc leave", KEYS.enter],
        ["? Your name ›", "Ada\r"],
        ["? Where is the server? ›", "deploy@203.0.113.7\r"],
        ["? A name for it ›", "prod-1\r"],
        ["? Name for this app › shop", "\r"],
        ["? Remember this folder?", "y"],
      ]
      return terminal(world, ["deploy"], 0, async (t) => {
        for (const [line, keys] of answers) {
          await showsStart(t, line, 60_000)
          t.keys(keys)
        }
      })
    },
  },
  {
    name: "deploy-first-plain",
    board: BOARD,
    panel: 9,
    how: "`run` of the CLI: `zekno settings init` at the stand-in terminal in shop's folder with its Dockerfile (Enter at its question and at the service's name), on a machine with prod-1 added; then `zekno deploy --app shop --server prod-1` with no terminal.",
    draw: async () => {
      const world = await withServer(null, SHOP_FOLDER)
      asProdOne(world)
      shopCode(world, 1, true)
      await terminal(world, ["settings", "init"], 0, async (t) => {
        await showsStart(t, "  ↑↓ move   enter choose   esc leave", 60_000)
        t.keys(KEYS.enter)
        await showsStart(t, "? Service name ›", 30_000)
        t.keys(KEYS.enter)
      })
      return plain(world, ["deploy", "--app", "shop", "--server", "prod-1"], 0)
    },
  },
  {
    name: "deploy-domain",
    board: BOARD,
    panel: 10,
    how: `${HOW}; then shop.example.com given to web with \`zekno domain add\` (y), the server's address, DNS and HTTPS from test/support/domain-stand-ins.ts; nothing else changed; the screen as deploy 7 ended.`,
    draw: async () => {
      const world = await shopAtSix()
      shopCode(world, 6)
      world.m.docker.app("shop", { web: 1, worker: 1 })
      standIns(world.m.deps)
      await terminal(
        world,
        ["domain", "add", "shop.example.com"],
        0,
        async (t) => {
          await showsStart(t, "? Write this to zekno.app.json?", 30_000)
          t.keys("y")
        }
      )
      return terminal(world, ["deploy"])
    },
  },
  {
    name: "deploy-ctrl-c-building",
    board: BOARD,
    panel: 12,
    how: `${HOW}; the code changed since; the builder's \`RUN\` step never ends; Ctrl-C (SIGINT to the process, as a terminal sends it) once a line of that step shows under \`⠹ Building\`; the screen the moment D15 shows. The walk's process listens for SIGINT itself, so the run is not ended by the signal.`,
    draw: async () => {
      const world = await shopAtSix()
      world.m.docker.script({ build: HANG })
      return midway(
        world,
        ["deploy"],
        (t) => showing(t, "Ctrl-C does not stop this deploy"),
        {
          leave: true,
          keys: async (t) => {
            await until(
              () => showing(t, "  #7 "),
              "the builder's line",
              120_000
            )
            ctrlC()
          },
        }
      )
    },
  },
  {
    name: "deploy-plain",
    board: BOARD,
    panel: 15,
    how: "`run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since.",
    draw: async () => plain(await shopAtSix(), ["deploy"], 0),
  },
  {
    name: "deploy-rollback",
    board: BOARD,
    panel: 16,
    how: `${HOW}; deploy 7 built from changed code; then \`zekno rollback --to 6\` at the terminal, the screen as it ended.`,
    draw: async () => {
      const world = await shopAtSix()
      await terminal(world, ["deploy"])
      return terminal(world, ["rollback", "--to", "6"])
    },
  },
]
