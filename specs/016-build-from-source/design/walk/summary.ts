/**
 * The scenes of the board `BuildSummary`: the summary before signing at
 * the first deploy from shop's folder on this machine and at a later one,
 * its other forms, the warnings and notes, the questions of B24 and B26,
 * and the plain sentences. B15, B26's `.git` form and B30 are BuildNewLines'.
 */
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  B24_START,
  builtShop,
  SHOP_DOCKERFILE,
} from "../../../../apps/cli/test/screens/scene/build"
import { KEYS } from "../../../../apps/cli/test/support/terminal"
import {
  asking,
  editSettings,
  plain,
  PRIVATE_KEY,
  shopAtSix,
  showsStart,
  terminal,
  type Scene,
  type Terminal,
  type World,
  SHOP_FOLDER,
} from "./kit"

const BOARD = "BuildSummary"

const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1"

/** The B24 question answered yes. */
const yesAtB24 = async (t: Terminal) => {
  await showsStart(t, B24_START, 60_000)
  t.keys("y")
}

/** Adds certs/server.key, a private key, in place of one file of src, so the folder still sends 1,204 files. */
function withKey(world: World): void {
  mkdirSync(join(world.project, "certs"), { recursive: true })
  writeFileSync(join(world.project, "certs", "server.key"), PRIVATE_KEY)
  rmSync(join(world.project, "src", "part-0000.txt"))
}

/** API_URL changed for both services, so the build reads a changed value (B23). */
const newApiUrl = (world: World) =>
  editSettings(world, (settings) => {
    for (const service of Object.values(settings.services))
      (service.variables!.plain as Record<string, string>).API_URL =
        "https://api2.shop.example.com"
  })

/**
 * shop in a git repository whose top holds its code, with its settings in
 * apps/shop: both services sent from `../..`, web built with Dockerfile and
 * the worker with docker/worker.Dockerfile, and assets/shared a link that
 * leads out of the folder sent.
 */
async function monorepo(): Promise<World> {
  const world = await builtShop(SHOP_FOLDER)
  const top = world.project
  mkdirSync(join(top, ".git"), { recursive: true })
  writeFileSync(join(top, ".git", "HEAD"), "ref: refs/heads/main\n")
  rmSync(join(top, ".git", "commondir"))
  mkdirSync(join(top, "docker"))
  writeFileSync(
    join(top, "docker", "worker.Dockerfile"),
    'FROM node:22-slim\nCMD ["bun", "run", "worker"]\n'
  )
  const outside = mkdtempSync(join(tmpdir(), "shared-"))
  mkdirSync(join(top, "assets"))
  symlinkSync(outside, join(top, "assets", "shared"))
  const app = join(top, "apps", "shop")
  mkdirSync(app, { recursive: true })
  writeFileSync(
    join(app, "zekno.app.json"),
    `${JSON.stringify(
      {
        zekno: 1,
        services: {
          web: {
            source: { root: "../.." },
            build: { builder: "dockerfile", dockerfile: "Dockerfile" },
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
            source: { root: "../.." },
            build: {
              builder: "dockerfile",
              dockerfile: "docker/worker.Dockerfile",
            },
            deploy: { start: "bun run worker" },
            variables: {
              secrets: ["DATABASE_URL"],
              plain: {
                API_URL: "https://api.shop.example.com",
                NODE_ENV: "production",
              },
            },
          },
        },
      },
      null,
      2
    )}\n`
  )
  rmSync(join(top, "zekno.app.json"))
  rmSync(join(top, "zekno.json"))
  world.m.deps.cwd = app
  await world.zekno("link", "--app", "shop", "--server", "prod-1")
  return world
}

export const SUMMARY: Scene[] = [
  {
    name: "summary-first",
    board: BOARD,
    panel: 1,
    how: `${HOW}; the first deploy from the folder on this machine, so B20, B21 and B24; y at B24; the screen as the deploy ended. Nothing was deployed before, so this is deploy 1 and the panel has no replaces row.`,
    draw: async () =>
      terminal(await builtShop(SHOP_FOLDER), ["deploy"], 0, yesAtB24),
  },
  {
    name: "summary-later",
    board: BOARD,
    panel: 2,
    how: `${HOW}; shop runs deploy 6, deployed from this folder at a terminal; API_URL changed since; the screen as deploy 7 ended. Panels 3 to 5 draw parts of this screen.`,
    draw: async () => {
      const world = await shopAtSix()
      newApiUrl(world)
      return terminal(world, ["deploy"])
    },
  },
  {
    name: "summary-monorepo",
    board: BOARD,
    panel: 7,
    how: "`run` of the CLI at the stand-in terminal, 100 columns, in apps/shop of a git repository whose top holds shop's code (a .git with no commit); both services sent from `../..`, web with Dockerfile, worker with docker/worker.Dockerfile; assets/shared a link out of the folder sent; y at B24; the screen as deploy 1 ended.",
    draw: async () => terminal(await monorepo(), ["deploy"], 0, yesAtB24),
  },
  {
    name: "summary-fresh",
    board: BOARD,
    panel: 8,
    how: `${HOW}; shop runs deploy 6; the code changed since; \`zekno deploy --fresh\`, the screen as deploy 7 ended.`,
    draw: async () => terminal(await shopAtSix(), ["deploy", "--fresh"]),
  },
  {
    name: "summary-warnings",
    board: BOARD,
    panel: 9,
    how: `${HOW}; shop runs deploy 6; then the Dockerfile declares ARG HTTP_PROXY, ARG DOCKER_HOST and ARG SESSION_KEY, and web's plain variables set HTTP_PROXY and DOCKER_HOST; the screen as deploy 7 ended. B12 (184 MB) is not drawn here, and B15's warning went with item 11 (a).`,
    draw: async () => {
      const world = await shopAtSix()
      writeFileSync(
        join(world.project, "Dockerfile"),
        SHOP_DOCKERFILE.replace(
          "ARG API_URL\n",
          "ARG API_URL\nARG HTTP_PROXY\nARG DOCKER_HOST\nARG SESSION_KEY\n"
        )
      )
      editSettings(world, (settings) => {
        Object.assign(settings.services.web!.variables!.plain as object, {
          HTTP_PROXY: "http://proxy.example.com:3128",
          DOCKER_HOST: "tcp://203.0.113.9:2376",
        })
      })
      return terminal(world, ["deploy"])
    },
  },
  {
    name: "summary-notes",
    board: BOARD,
    panel: 12,
    how: `${HOW}; the first deploy from the folder on this machine, with certs/server.key (a private key) in the folder and web's build.network none; y at B24; the screen as deploy 1 ended.`,
    draw: async () => {
      const world = await builtShop(SHOP_FOLDER)
      withKey(world)
      editSettings(world, (settings) => {
        settings.services.web!.build!.network = "none"
      })
      return terminal(world, ["deploy"], 0, yesAtB24)
    },
  },
  {
    name: "summary-file-question",
    board: BOARD,
    panel: 13,
    how: `${HOW}; shop runs deploy 6; certs/server.key added and named in web's source.include; the screen while B26 is open, then Esc.`,
    draw: async () => {
      const world = await shopAtSix()
      withKey(world)
      editSettings(world, (settings) => {
        settings.services.web!.source = { include: ["certs/server.key"] }
      })
      return asking(
        world,
        ["deploy"],
        "? Send certs/server.key to prod-1?",
        KEYS.esc,
        1
      )
    },
  },
  {
    name: "summary-no-at-b24",
    board: BOARD,
    panel: 15,
    how: `${HOW}; the first deploy from the folder on this machine; n at B24; the screen as the command ended.`,
    draw: async () =>
      terminal(await builtShop(SHOP_FOLDER), ["deploy"], 1, async (t) => {
        await showsStart(t, B24_START, 60_000)
        t.keys("n")
      }),
  },
  {
    name: "summary-no-at-b26",
    board: BOARD,
    panel: 15,
    how: `${HOW}; shop runs deploy 6; certs/server.key named in web's source.include; n at B26; the screen as the command ended.`,
    draw: async () => {
      const world = await shopAtSix()
      withKey(world)
      editSettings(world, (settings) => {
        settings.services.web!.source = { include: ["certs/server.key"] }
      })
      return terminal(world, ["deploy"], 1, async (t) => {
        await showsStart(t, "? Send certs/server.key to prod-1?", 60_000)
        t.keys("n")
      })
    },
  },
  {
    name: "summary-after-yes",
    board: BOARD,
    panel: 16,
    how: `${HOW}; shop runs deploy 6; certs/server.key named in web's source.include, y at B26 at deploy 7; then the code changed and deploy 8, the screen as it ended.`,
    draw: async () => {
      const world = await shopAtSix()
      withKey(world)
      editSettings(world, (settings) => {
        settings.services.web!.source = { include: ["certs/server.key"] }
      })
      await terminal(world, ["deploy"], 0, async (t) => {
        await showsStart(t, "? Send certs/server.key to prod-1?", 60_000)
        t.keys("y")
      })
      writeFileSync(join(world.project, "src", "version.txt"), "8\n")
      return terminal(world, ["deploy"])
    },
  },
  {
    name: "summary-plain",
    board: BOARD,
    panel: 17,
    how: "`run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; API_URL changed since.",
    draw: async () => {
      const world = await shopAtSix()
      newApiUrl(world)
      return plain(world, ["deploy"], 0)
    },
  },
  {
    name: "summary-plain-monorepo",
    board: BOARD,
    panel: 18,
    how: "`run` of the CLI with no terminal, in apps/shop of the git repository of `summary-monorepo`; the first deploy from there, so B20 and B21 too.",
    draw: async () => plain(await monorepo(), ["deploy"], 0),
  },
]
