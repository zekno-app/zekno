/**
 * The step 1b rows of the board `BuildNewLinesLater` (T212), written after
 * the approval of 2026-11-27 and approved on 2026-11-28: R12b, F4b, G22's
 * note for a build with build secrets, and H20, each at a terminal, with no
 * terminal where a board draws that form, and R12b and H20 in the app,
 * which no board draws. H21 is F4b and R12b. Where the runner's own answer
 * cannot reach a state with the stand-ins, it is given in its place by
 * apps/cli/test/support/build-session.ts, and the scene says so.
 */
import { builtShop } from "../../../../apps/cli/test/screens/scene/build"
import { inApp } from "../../../../apps/cli/test/screens/scene/app"
import { standInSessions } from "../../../../apps/cli/test/support/build-session"
import { deployFromHome, drawnOf, ended, running, SIZE } from "./app"
import {
  plain,
  terminal,
  type Drawn,
  type Scene,
  type World,
  SHOP_FOLDER,
} from "./kit"
import {
  dockerfile,
  named,
  SECRET_DOCKERFILE,
  secretsAtSix,
} from "./secrets-kit"

const BOARD = "BuildNewLinesLater"
const PART = "BuildNewLinesLater, step 1b"

const SECRETS_AT_SIX =
  "shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since"
const HOW = `\`run\` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; ${SECRETS_AT_SIX}`
const PLAIN = `\`run\` of the CLI with no terminal, in shop's folder; ${SECRETS_AT_SIX}`
const APP_HOW = `the app's store, effects and \`AppView\` at 100 by 30 (scene/app.ts), in shop's folder, linked to shop on prod-1; ${SECRETS_AT_SIX}; web and the worker running`

/** The runner's refusal of a build with secrets on a Docker newer than the one it was checked with. */
const UNCHECKED = {
  outcome: "refused",
  reason: "docker_unchecked",
  docker: { engine: "29.12.0", buildx: "0.39.1" },
}
const SAID = `the runner's answer to \`deploy\` given in its place: \`${JSON.stringify(UNCHECKED)}\``

/** As `secretsAtSix`, the runner's answer to the next `deploy` R12b's. */
async function unchecked(): Promise<World> {
  const world = await secretsAtSix()
  standInSessions(world.m.deps, { answer: { deploy: () => UNCHECKED } })
  return world
}

/** As `secretsAtSix`, prod-1's Docker then saying 29.12.0, as `builder` tells zekno before signing. */
async function newer(): Promise<World> {
  const world = await secretsAtSix()
  world.m.docker.script({ docker: { engine: "29.12.0" } })
  return world
}

/** As `secretsAtSix`, the Dockerfile's first line then `# syntax=docker/dockerfile:1`. */
async function syntaxLine(): Promise<World> {
  const world = await secretsAtSix()
  dockerfile(world, `# syntax=docker/dockerfile:1\n${SECRET_DOCKERFILE}`)
  return world
}

/** `d` on Home in the app, the window once the deploy ended. */
async function inTheApp(world: World): Promise<Drawn> {
  return drawnOf(
    await inApp(
      running(world),
      SIZE,
      async (app) => (await deployFromHome(app), ended(app))
    )
  )
}

export const LATER: Scene[] = [
  {
    name: "later-r12b",
    board: BOARD,
    panel: 9,
    also: [
      { board: "BuildRunner", panel: 24 },
      { board: "BuildSecrets", panel: 19, block: 1 },
    ],
    part: PART,
    how: `${HOW}; ${SAID}.`,
    draw: async () => terminal(await unchecked(), ["deploy"], 1),
  },
  {
    name: "later-r12b-plain",
    board: "BuildRunner",
    panel: 25,
    also: [{ board: "BuildSecrets", panel: 19, block: 3 }],
    part: PART,
    how: `${PLAIN}; ${SAID}.`,
    draw: async () => plain(await unchecked(), ["deploy"], 1),
  },
  {
    name: "later-r12b-app",
    board: BOARD,
    panel: null,
    part: PART,
    how: `${APP_HOW}; ${SAID}; \`d\` on Home, the window once the deploy ended.`,
    draw: async () => inTheApp(await unchecked()),
  },
  {
    name: "later-f4b",
    board: BOARD,
    panel: 10,
    also: [
      { board: "BuildRunner", panel: 28 },
      { board: "BuildSecrets", panel: 19, block: 1 },
    ],
    part: PART,
    how: `${HOW}; prod-1's Docker then says 29.12.0, as \`builder\` tells zekno before signing.`,
    draw: async () => terminal(await newer(), ["deploy"], 1),
  },
  {
    name: "later-f4b-plain",
    board: "BuildRunner",
    panel: 29,
    also: [{ board: "BuildSecrets", panel: 19, block: 2 }],
    part: PART,
    how: `${PLAIN}; prod-1's Docker then says 29.12.0.`,
    draw: async () => plain(await newer(), ["deploy"], 1),
  },
  {
    name: "later-g22",
    board: BOARD,
    panel: 11,
    also: [{ board: "BuildSettings", panel: 18 }],
    part: PART,
    how: "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1, nothing deployed; NPM_TOKEN named in web's build secrets, set on prod-1 to a marker, and read by the Dockerfile; `zekno settings compose`.",
    draw: async () => {
      const world = await builtShop(SHOP_FOLDER)
      await named(world)
      return terminal(world, ["settings", "compose"])
    },
  },
  {
    name: "later-h20",
    board: BOARD,
    panel: 12,
    also: [{ board: "BuildSecrets", panel: 18, block: 1 }],
    part: PART,
    how: `${HOW}; the Dockerfile's first line then \`# syntax=docker/dockerfile:1\`.`,
    draw: async () => terminal(await syntaxLine(), ["deploy"], 1),
  },
  {
    name: "later-h20-plain",
    board: "BuildSecrets",
    panel: 18,
    block: 2,
    part: PART,
    how: `${PLAIN}; the Dockerfile's first line then \`# syntax=docker/dockerfile:1\`.`,
    draw: async () => plain(await syntaxLine(), ["deploy"], 1),
  },
  {
    name: "later-h20-app",
    board: BOARD,
    panel: null,
    part: PART,
    how: `${APP_HOW}; the Dockerfile's first line then \`# syntax=docker/dockerfile:1\`; \`d\` on Home, the window once the deploy ended.`,
    draw: async () => inTheApp(await syntaxLine()),
  },
]
