/**
 * The scenes of the board `BuildNewLines` (T186): the rows of step 1
 * written after the approval of 2026-11-27, approved on 2026-11-28. Where
 * the runner's own answer cannot reach a state with the stand-ins, it is
 * rewritten by apps/cli/test/support/build-session.ts, and the scene says
 * so.
 */
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  SHOP_DOCKERFILE,
  shopCode,
} from "../../../../apps/cli/test/screens/scene/build"
import {
  exampleWorld,
  withServer,
} from "../../../../apps/cli/test/screens/scene/server"
import { standInSessions } from "../../../../apps/cli/test/support/build-session"
import { KEYS } from "../../../../apps/cli/test/support/terminal"
import {
  asking,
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

const BOARD = "BuildNewLines"
const LIST_END = "  ↑↓ move   enter choose   esc leave"
const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6"
const NEW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no settings file, nothing set up on this machine"

/** shop's folder with no settings file, its code with no .dockerignore, as BuildFirstDeploy's scenes have it. */
function bare(): World {
  const world = exampleWorld(null, SHOP_FOLDER)
  shopCode(world, 1, false)
  return world
}

type BuildsAnswer = { apps?: Record<string, Record<string, unknown>> }

/** Rewrites each `builds` answer about shop with `change`. */
const rewriteBuilds = (
  world: World,
  change: (shop: Record<string, unknown>) => void
) =>
  standInSessions(world.m.deps, {
    rewrite: {
      builds: (result) => {
        const shop = (result as BuildsAnswer).apps?.shop
        if (shop) change(shop)
        return result
      },
    },
  })

export const NEW_LINES: Scene[] = [
  {
    name: "new-a5a",
    board: BOARD,
    panel: 1,
    how: `${NEW}; .gitignore lists dist, and the Dockerfile copies dist; the screen while A7 is open, then Esc.`,
    draw: async () => {
      const world = bare()
      writeFileSync(join(world.project, ".gitignore"), ".next\ndist\n")
      writeFileSync(
        join(world.project, "Dockerfile"),
        SHOP_DOCKERFILE.replace(
          "COPY public ./public\n",
          "COPY public ./public\nCOPY dist ./dist\n"
        )
      )
      mkdirSync(join(world.project, "dist"))
      writeFileSync(join(world.project, "dist", "index.js"), "1\n")
      return asking(world, ["deploy"], LIST_END, KEYS.esc, 1)
    },
  },
  {
    name: "new-a14",
    board: BOARD,
    panel: 2,
    how: `${NEW}; no file named Dockerfile: Dockerfile.prod (EXPOSE 3000) and worker.Dockerfile at its top; the screen while A14 is open, then Esc.`,
    draw: async () => {
      const world = bare()
      const { renameSync } = await import("node:fs")
      renameSync(
        join(world.project, "Dockerfile"),
        join(world.project, "Dockerfile.prod")
      )
      writeFileSync(
        join(world.project, "worker.Dockerfile"),
        "FROM node:22-slim\n"
      )
      return asking(world, ["deploy"], LIST_END, KEYS.esc, 1)
    },
  },
  {
    name: "new-b15",
    board: BOARD,
    panel: 3,
    how: `${HOW}; the Dockerfile's first line \`# syntax=docker/dockerfile:1\`.`,
    draw: async () => {
      const world = await shopAtSix()
      writeFileSync(
        join(world.project, "Dockerfile"),
        `# syntax=docker/dockerfile:1\n${SHOP_DOCKERFILE}`
      )
      return terminal(world, ["deploy"], 1)
    },
  },
  {
    name: "new-b26-git",
    board: BOARD,
    panel: 5,
    how: `${HOW}; .git named in web's source.include; the screen while B26 is open, then Esc.`,
    draw: async () => {
      const world = await shopAtSix()
      editSettings(world, (settings) => {
        settings.services.web!.source = { include: [".git"] }
      })
      return asking(world, ["deploy"], "? Send .git to prod-1?", KEYS.esc, 1)
    },
  },
  {
    name: "new-b30",
    board: BOARD,
    panel: 6,
    how: `${HOW}; deploy 7 made with \`--fresh\` at a terminal; then, the code unchanged, the runner's answers to \`builds\` rewritten to report no fresh build; the screen as deploy 8 ended.`,
    draw: async () => {
      const world = await shopAtSix()
      await terminal(world, ["deploy", "--fresh"])
      rewriteBuilds(world, (shop) => {
        shop.fresh = []
      })
      return terminal(world, ["deploy"])
    },
  },
  {
    name: "new-c7",
    board: BOARD,
    panel: 8,
    how: `${HOW}; a file public/fonts/<120 letters>/<80 letters>/inter-variable-latin-ext.woff2, whose path no \`/\` splits into 155 and 100 bytes.`,
    draw: async () => {
      const world = await shopAtSix()
      const folder = join(
        world.project,
        "public",
        "fonts",
        "f".repeat(120),
        "g".repeat(80)
      )
      mkdirSync(folder, { recursive: true })
      writeFileSync(join(folder, "inter-variable-latin-ext.woff2"), "x")
      return terminal(world, ["deploy"], 1)
    },
  },
  {
    name: "new-c19-git",
    board: BOARD,
    panel: 9,
    how: "`run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; .git named in web's source.include, and no yes on this machine.",
    draw: async () => {
      const world = await shopAtSix()
      editSettings(world, (settings) => {
        settings.services.web!.source = { include: [".git"] }
      })
      return plain(world, ["deploy"], 1)
    },
  },
  {
    name: "new-c21a",
    board: BOARD,
    panel: 10,
    how: `${HOW}; web's and worker's build.dockerfile left out, and the folder holds Dockerfile, Dockerfile.prod and api/Dockerfile.`,
    draw: async () => {
      const world = await shopAtSix()
      writeFileSync(join(world.project, "Dockerfile.prod"), SHOP_DOCKERFILE)
      mkdirSync(join(world.project, "api"))
      writeFileSync(
        join(world.project, "api", "Dockerfile"),
        "FROM node:22-slim\n"
      )
      editSettings(world, (settings) => {
        for (const service of Object.values(settings.services))
          delete service.build!.dockerfile
      })
      return terminal(world, ["deploy"], 1)
    },
  },
  {
    name: "new-c21c",
    board: BOARD,
    panel: 12,
    how: `${HOW}; \`zekno deploy --app shop-\`; shop- has no secret yet, so its two values are typed when asked.`,
    draw: async () =>
      terminal(
        await shopAtSix(),
        ["deploy", "--app", "shop-"],
        1,
        async (t) => {
          for (const name of ["DATABASE_URL", "SESSION_KEY"]) {
            await showsStart(t, `? Value for ${name}`, 60_000)
            t.keys(`example-${name.toLowerCase()}\r`)
          }
        }
      ),
  },
  {
    name: "new-r12a",
    board: BOARD,
    panel: 13,
    how: `${HOW}; the code changed since; the runner's answer to \`deploy\` given in its place: \`docker_too_old\` with Docker 29.8.2 and its build plugin 0.30.1.`,
    draw: async () => {
      const world = await shopAtSix()
      standInSessions(world.m.deps, {
        answer: {
          deploy: () => ({
            outcome: "refused",
            reason: "docker_too_old",
            docker: { engine: "29.8.2", buildx: "0.30.1" },
          }),
        },
      })
      return terminal(world, ["deploy"], 1)
    },
  },
  {
    name: "new-e20",
    board: BOARD,
    panel: 20,
    how: `${HOW}; the code changed since; the build stopped by the source policy (\`fail: denied\`); the screen as the deploy ended.`,
    draw: async () => {
      const world = await shopAtSix()
      world.m.docker.script({ nextBuilds: [{ fail: "denied" }] })
      return terminal(world, ["deploy"], 1)
    },
  },
  {
    name: "new-f4a",
    board: BOARD,
    panel: 21,
    how: `${HOW}; prod-1's build plugin says v0.30.1, as \`builder\` tells zekno before signing.`,
    draw: async () => {
      const world = await shopAtSix()
      world.m.docker.script({ docker: { buildx: "v0.30.1" } })
      return terminal(world, ["deploy"], 1)
    },
  },
  {
    name: "new-g20",
    board: BOARD,
    panel: 22,
    how: `${HOW}; \`zekno settings set web.image zekno.invalid/shop:3f9a1c2b7d4e\`.`,
    draw: async () =>
      terminal(
        await shopAtSix(),
        ["settings", "set", "web.image", "zekno.invalid/shop:3f9a1c2b7d4e"],
        2
      ),
  },
  {
    name: "new-g22",
    board: BOARD,
    panel: 23,
    how: `${HOW}; \`zekno settings compose\`.`,
    draw: async () => terminal(await shopAtSix(), ["settings", "compose"]),
  },
  {
    name: "new-g22-fresh",
    board: BOARD,
    panel: 24,
    how: `${HOW}; deploy 7 made with \`--fresh\` at a terminal; then \`zekno settings compose\`.`,
    draw: async () => {
      const world = await shopAtSix()
      await terminal(world, ["deploy", "--fresh"])
      return terminal(world, ["settings", "compose"])
    },
  },
  {
    name: "new-g25",
    board: BOARD,
    panel: 25,
    how: "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no settings file and no .dockerignore, on a machine with prod-1 added; `zekno settings init`, Enter at its question and at `? Service name › web`.",
    draw: async () => {
      const world = await withServer(null, SHOP_FOLDER)
      shopCode(world, 1, false)
      return terminal(world, ["settings", "init"], 0, async (t) => {
        await showsStart(t, LIST_END, 60_000)
        t.keys(KEYS.enter)
        await showsStart(t, "? Service name ›", 30_000)
        t.keys(KEYS.enter)
      })
    },
  },
  {
    name: "new-g26",
    board: BOARD,
    panel: 27,
    how: "`run` of the CLI at the stand-in terminal, 100 columns: `zekno --help`.",
    draw: async () => terminal(exampleWorld(), ["--help"]),
  },
  {
    name: "new-g30",
    board: BOARD,
    panel: 29,
    how: `${HOW}, web and worker running; the runner's answers to \`builds\` rewritten so its \`last\` is deploy 8, \`build_failed\`, \`runner_restarted\`; \`zekno status\`.`,
    draw: async () => {
      const world = await shopAtSix()
      const ps = (service: string) =>
        `${JSON.stringify({ Service: service, State: "running", ExitCode: 0, Health: "" })}\n`
      world.m.docker.ps("shop", ps("web") + ps("worker"))
      rewriteBuilds(world, (shop) => {
        shop.last = {
          sequence: 8,
          outcome: "build_failed",
          reason: "runner_restarted",
          at: new Date().toISOString(),
        }
      })
      return terminal(world, ["status"])
    },
  },
  {
    name: "new-g34a",
    board: BOARD,
    panel: 30,
    how: `${HOW}; then prod-1's build plugin says v0.30.1; \`zekno doctor\`.`,
    draw: async () => {
      const world = await shopAtSix()
      world.m.docker.script({ docker: { buildx: "v0.30.1" } })
      world.server.df(129_882_813)
      return terminal(world, ["doctor"], 1)
    },
  },
  {
    name: "new-g39a",
    board: BOARD,
    panel: 31,
    how: `${HOW}; the runner's answer to \`builder\` rewritten to count one stale record (\`stale: 1\`); \`zekno doctor\`.`,
    draw: async () => {
      const world = await shopAtSix()
      world.server.df(129_882_813)
      standInSessions(world.m.deps, {
        rewrite: { builder: (result) => ({ ...(result as object), stale: 1 }) },
      })
      return terminal(world, ["doctor"])
    },
  },
  {
    name: "new-g43",
    board: BOARD,
    panel: 32,
    how: `${HOW}; deploy 7 built from changed code; then \`zekno rollback --to 6\`, the runner's answer to \`builds\` with \`check\` rewritten to say each key \`gone\`.`,
    draw: async () => {
      const world = await shopAtSix()
      await terminal(world, ["deploy"])
      rewriteBuilds(world, (shop) => {
        const check = shop.check as Record<string, string> | undefined
        if (check) for (const key of Object.keys(check)) check[key] = "gone"
      })
      return terminal(world, ["rollback", "--to", "6"], 1)
    },
  },
  {
    name: "new-g44",
    board: BOARD,
    panel: 33,
    how: `${HOW}; deploy 7 built from changed code; then \`zekno rollback --to 6\`, the runner's answer to \`builds\` with \`check\` rewritten to say each key \`changed\`.`,
    draw: async () => {
      const world = await shopAtSix()
      await terminal(world, ["deploy"])
      rewriteBuilds(world, (shop) => {
        const check = shop.check as Record<string, string> | undefined
        if (check) for (const key of Object.keys(check)) check[key] = "changed"
      })
      return terminal(world, ["rollback", "--to", "6"], 1)
    },
  },
]
