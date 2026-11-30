/**
 * The scenes of the board `BuildFirstDeploy`: the first `zekno deploy` in
 * shop's folder with a Dockerfile and no settings file, nothing set up on
 * this machine, and `zekno settings init` there. A5's lines, A5a, A14's form
 * with no `Dockerfile` and G25's `.dockerignore` form are BuildNewLines'.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  SHOP_DOCKERFILE,
  shopCode,
} from "../../../../apps/cli/test/screens/scene/build"
import {
  exampleWorld,
  withServer,
} from "../../../../apps/cli/test/screens/scene/server"
import { KEYS } from "../../../../apps/cli/test/support/terminal"
import {
  asking,
  midway,
  plain,
  showing,
  showsStart,
  terminal,
  type Drawn,
  type Scene,
  type World,
  SHOP_FOLDER,
} from "./kit"

const BOARD = "BuildFirstDeploy"

/** The last row of a list question. */
const LIST_END = "  ↑↓ move   enter choose   esc leave"

/**
 * shop's folder with no settings file and nothing set up on this machine:
 * its code, with its .dockerignore when `ignore`, else a README.md in the
 * .dockerignore's place, so it still sends 1,204 files. scene/build.ts's
 * next.config.js and tsconfig.json stand in for zekno's own files, which
 * are never sent (2026-11-29), so no file stands in for the settings files
 * it lacks.
 */
function folder(ignore: boolean, dockerfile = SHOP_DOCKERFILE): World {
  const world = exampleWorld(null, SHOP_FOLDER)
  shopCode(world, 1, ignore)
  writeFileSync(join(world.project, "Dockerfile"), dockerfile)
  if (!ignore) writeFileSync(join(world.project, "README.md"), "\n")
  return world
}

const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine"

/** `zekno deploy`, `answers` typed at each line in turn; once `end` shows, Esc leaves, and the screen as it ended is kept. */
function answered(
  world: World,
  answers: [string, string][],
  end: string
): Promise<Drawn> {
  return terminal(world, ["deploy"], 1, async (t) => {
    for (const [line, keys] of answers) {
      await showsStart(t, line, 60_000)
      t.keys(keys)
    }
    await showsStart(t, end, 60_000)
    t.keys(KEYS.esc)
  })
}

export const FIRST_DEPLOY: Scene[] = [
  {
    name: "first-asks",
    board: BOARD,
    panel: 1,
    how: `${HOW}, no .dockerignore; the screen while A7 is open, then Esc. Panels 4 and 5 draw parts of this screen.`,
    draw: () => asking(folder(false), ["deploy"], LIST_END, KEYS.esc, 1),
  },
  {
    name: "first-build-port",
    board: BOARD,
    panel: 2,
    how: `${HOW}, no .dockerignore; Enter at A7, then the screen once \`? Your name ›\` shows, then Esc.`,
    draw: () =>
      answered(folder(false), [[LIST_END, KEYS.enter]], "? Your name ›"),
  },
  {
    name: "first-port-refused",
    board: BOARD,
    panel: 3,
    how: `${HOW}, no .dockerignore; \`Build, another port\`, then 80800 typed at \`? Port ›\` and Enter; the screen the moment A11's reason shows.`,
    draw: async () =>
      midway(
        folder(false),
        ["deploy"],
        (t) => showing(t, "Use a port from 1 to 65535."),
        {
          leave: true,
          keys: async (t) => {
            await showsStart(t, LIST_END, 60_000)
            t.keys(KEYS.down)
            t.keys(KEYS.enter)
            await showsStart(t, "? Port ›", 30_000)
            t.keys("80800")
            t.keys(KEYS.enter)
          },
        }
      ),
  },
  {
    name: "first-port-8080",
    board: BOARD,
    panel: 3,
    how: `${HOW}, no .dockerignore; \`Build, another port\`, 8080 at \`? Port ›\`, the screen once \`? Your name ›\` shows, then Esc.`,
    draw: () =>
      answered(
        folder(false),
        [
          [LIST_END, KEYS.down + KEYS.enter],
          ["? Port ›", `8080${KEYS.enter}`],
        ],
        "? Your name ›"
      ),
  },
  {
    name: "first-no-port",
    board: BOARD,
    panel: 3,
    how: `${HOW}, no .dockerignore; \`Build, no port\`, the screen once \`? Your name ›\` shows, then Esc.`,
    draw: () =>
      answered(
        folder(false),
        [[LIST_END, KEYS.down + KEYS.down + KEYS.enter]],
        "? Your name ›"
      ),
  },
  {
    name: "first-dockerfile-no-port",
    board: BOARD,
    panel: 6,
    how: `${HOW}, a .dockerignore there, and a Dockerfile with no EXPOSE line; the screen while A7 is open, then Esc.`,
    draw: () =>
      asking(
        folder(true, SHOP_DOCKERFILE.replace("EXPOSE 3000\n", "")),
        ["deploy"],
        LIST_END,
        KEYS.esc,
        1
      ),
  },
  {
    name: "first-dockerfile-no-port-answered",
    board: BOARD,
    panel: 6,
    how: `${HOW}, a .dockerignore there, a Dockerfile with no EXPOSE line; \`Build, no port\`, the screen once \`? Your name ›\` shows, then Esc.`,
    draw: () =>
      answered(
        folder(true, SHOP_DOCKERFILE.replace("EXPOSE 3000\n", "")),
        [[LIST_END, KEYS.down + KEYS.enter]],
        "? Your name ›"
      ),
  },
  {
    name: "first-several",
    board: BOARD,
    panel: 7,
    how: `${HOW}, a .dockerignore there, beside \`Dockerfile\` a \`Dockerfile.dev\` (EXPOSE 5173) and an \`api/Dockerfile\` (EXPOSE 8080); the screen while A14 is open, then Esc.`,
    draw: () => asking(several(), ["deploy"], LIST_END, KEYS.esc, 1),
  },
  {
    name: "first-several-chosen",
    board: BOARD,
    panel: 7,
    how: `${HOW}, as \`first-several\`; \`Dockerfile.dev\` chosen, the screen while A7 is open, then Esc.`,
    draw: async () => {
      const world = several()
      return terminal(world, ["deploy"], 1, async (t) => {
        await showsStart(t, LIST_END, 60_000)
        t.keys(KEYS.down)
        t.keys(KEYS.enter)
        await showsStart(t, "? Build this folder", 60_000)
        await showsStart(t, LIST_END, 60_000)
        t.keys(KEYS.esc)
      })
    },
  },
  {
    name: "first-esc",
    board: BOARD,
    panel: 9,
    how: `${HOW}, no .dockerignore; Esc at A7, the screen as the command ended.`,
    draw: async () => {
      const world = folder(false)
      return terminal(world, ["deploy"], 1, async (t) => {
        await showsStart(t, LIST_END, 60_000)
        t.keys(KEYS.esc)
      })
    },
  },
  {
    name: "first-plain",
    board: BOARD,
    panel: 11,
    how: "`run` of the CLI with no terminal; shop's folder with its Dockerfile and no settings file, on a machine with prod-1 added; `zekno deploy --app shop --server prod-1`. With nothing set up, `zekno deploy` says first that there is no team; with a team and no link, that it needs `--server`.",
    draw: async () => {
      const world = await withServer(null, SHOP_FOLDER)
      shopCode(world, 1, false)
      return plain(world, ["deploy", "--app", "shop", "--server", "prod-1"], 1)
    },
  },
  {
    name: "first-both-files",
    board: BOARD,
    panel: 12,
    how: `${HOW}, with both a zekno.app.json (shop's, built) and a compose.yaml; the screen while A17 is open, then Esc.`,
    draw: async () => {
      const world = folder(true)
      writeFileSync(
        join(world.project, "zekno.app.json"),
        '{ "zekno": 1, "services": { "web": { "build": { "builder": "dockerfile" } } } }\n'
      )
      writeFileSync(
        join(world.project, "compose.yaml"),
        "services:\n  web:\n    image: ghcr.io/example/shop-web:1.4.2\n"
      )
      return asking(world, ["deploy"], LIST_END, KEYS.esc, 1)
    },
  },
  {
    name: "init-asks",
    board: BOARD,
    panel: 13,
    how: `${HOW}, a .dockerignore there; \`zekno settings init\`, the screen while its question is open, then Esc.`,
    draw: () =>
      asking(folder(true), ["settings", "init"], LIST_END, KEYS.esc, 1),
  },
  {
    name: "init-built",
    board: BOARD,
    panel: 15,
    how: `${HOW}, a .dockerignore there; \`zekno settings init\`, Enter at its question and at \`? Service name › web\`.`,
    draw: async () => {
      const world = folder(true)
      return terminal(world, ["settings", "init"], 0, async (t) => {
        await showsStart(t, LIST_END, 60_000)
        t.keys(KEYS.enter)
        await showsStart(t, "? Service name ›", 30_000)
        t.keys(KEYS.enter)
      })
    },
  },
  {
    name: "init-image",
    board: BOARD,
    panel: 16,
    how: `${HOW}, a .dockerignore there; \`zekno settings init\`, \`Run an image instead\`, \`ghcr.io/example/shop-web:1.4.2\` at \`? Image ›\`, Enter at \`? Service name › web\`.`,
    draw: async () => {
      const world = folder(true)
      return terminal(world, ["settings", "init"], 0, async (t) => {
        await showsStart(t, LIST_END, 60_000)
        t.keys(KEYS.down + KEYS.down + KEYS.down)
        t.keys(KEYS.enter)
        await showsStart(t, "? Image ›", 30_000)
        t.keys(`ghcr.io/example/shop-web:1.4.2${KEYS.enter}`)
        await showsStart(t, "? Service name ›", 30_000)
        t.keys(KEYS.enter)
      })
    },
  },
]

/** shop's folder with three Dockerfiles: `Dockerfile` (port 3000), `Dockerfile.dev` (5173) and `api/Dockerfile` (8080), still 1,204 files. */
function several(): World {
  const world = folder(true)
  writeFileSync(
    join(world.project, "Dockerfile.dev"),
    SHOP_DOCKERFILE.replace("EXPOSE 3000", "EXPOSE 5173")
  )
  mkdirSync(join(world.project, "api"))
  writeFileSync(
    join(world.project, "api", "Dockerfile"),
    "FROM node:22-slim\nEXPOSE 8080\n"
  )
  for (const name of ["next.config.js", "tsconfig.json"])
    rmSync(join(world.project, name))
  return world
}
