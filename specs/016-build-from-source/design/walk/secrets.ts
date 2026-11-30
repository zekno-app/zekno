/**
 * The scenes of the board `BuildSecrets` (T211): naming a build secret, the
 * first deploy after it is named and its question, the stops, the
 * refusals at `zekno settings set`, B19, and G45 and G46 with no terminal.
 * F4b, R12b and H20 are BuildNewLinesLater's (T212); G45 and G46 at a
 * terminal are drawn under BuildStatus; F3 is never said while step 1b
 * ships in protocol 6, and the Railpack panels are step 2's.
 */
import {
  builtShop,
  SHOP_DOCKERFILE,
} from "../../../../apps/cli/test/screens/scene/build"
import { KEYS } from "../../../../apps/cli/test/support/terminal"
import {
  plain,
  shopAtSix,
  showsStart,
  terminal,
  type Scene,
  type Terminal,
  type World,
  SHOP_FOLDER,
} from "./kit"
import {
  afterFour,
  dockerfile,
  H4_START,
  named,
  nameSecrets,
  removeToken,
  secretsAtSix,
  setToken,
  withSecret,
} from "./secrets-kit"
import { BUILT, folderWith } from "./settings"

const BOARD = "BuildSecrets"

const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1"
const PLAIN = "`run` of the CLI with no terminal, in shop's folder"
const AT_SIX =
  "shop runs deploy 6; NPM_TOKEN then named in web's build secrets, set on prod-1 to a marker, and read by the Dockerfile's `RUN npm ci`; the code changed since"
const SECRETS_AT_SIX =
  "shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since"
const ROLLED =
  "shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; deploys 4 and 6 made with no terminal, each from changed code, so shop runs deploy 6"

/** 33 secret names, one more than a build may read. */
const TOO_MANY = Array.from({ length: 33 }, (_, at) => `S${at + 1}`)

/** y at the question that writes zekno.app.json. */
const yesToWrite = async (t: Terminal) => {
  await showsStart(t, "? Write this to zekno.app.json?", 30_000)
  t.keys("y")
}

/** `key` at H4 once it shows. */
const atH4 = (key: string) => async (t: Terminal) => {
  await showsStart(t, H4_START, 60_000)
  t.keys(key)
}

/** NPM_TOKEN named and read by the Dockerfile, never set on prod-1; a deploy at a terminal answered y at H4 stopped with H12, so the yes is kept. */
async function namedNotSet(): Promise<World> {
  const world = await withSecret(false)
  await terminal(world, ["deploy"], 1, atH4("y"))
  return world
}

/** As `secretsAtSix`, then NPM_TOKEN removed with `zekno secret rm`. */
async function removed(): Promise<World> {
  const world = await secretsAtSix()
  await removeToken(world)
  return world
}

/** shop as `builtShop` leaves it, web's build naming GIT_AUTH_TOKEN. */
async function credential(): Promise<World> {
  const world = await builtShop(SHOP_FOLDER)
  nameSecrets(world, ["GIT_AUTH_TOKEN"])
  return world
}

/** shop as `builtShop` leaves it, web's build naming 33 secrets. */
async function tooMany(): Promise<World> {
  const world = await builtShop(SHOP_FOLDER)
  nameSecrets(world, TOO_MANY)
  return world
}

/** shop at deploy 6, the Dockerfile declaring ARG SESSION_KEY, a secret of shop. */
async function argSecret(): Promise<World> {
  const world = await shopAtSix()
  dockerfile(
    world,
    SHOP_DOCKERFILE.replace("ARG API_URL\n", "ARG API_URL\nARG SESSION_KEY\n")
  )
  return world
}

export const SECRETS: Scene[] = [
  {
    name: "secrets-set",
    board: BOARD,
    panel: 1,
    how: `${HOW}; web and worker built with Dockerfile (BuildSettings' file); \`zekno settings set web.build-secrets NPM_TOKEN\`, y at the question.`,
    draw: async () =>
      terminal(
        await folderWith(BUILT),
        ["settings", "set", "web.build-secrets", "NPM_TOKEN"],
        0,
        yesToWrite
      ),
  },
  {
    name: "secrets-set-plain",
    board: BOARD,
    panel: 2,
    how: `${PLAIN}, linked to shop on prod-1; web and worker built with Dockerfile; \`zekno settings set web.build-secrets NPM_TOKEN --yes\`.`,
    draw: async () =>
      plain(
        await folderWith(BUILT),
        ["settings", "set", "web.build-secrets", "NPM_TOKEN", "--yes"],
        0
      ),
  },
  {
    name: "secrets-first-deploy",
    board: BOARD,
    panel: 4,
    also: [{ board: "BuildSummary", panel: 19 }],
    how: `${HOW}; ${AT_SIX}; y at H4; the screen as deploy 7 ended.`,
    draw: async () => terminal(await withSecret(), ["deploy"], 0, atH4("y")),
  },
  {
    name: "secrets-no",
    board: BOARD,
    panel: 5,
    how: `${HOW}; ${AT_SIX}; n at H4; the screen as the command ended.`,
    draw: async () => terminal(await withSecret(), ["deploy"], 1, atH4("n")),
  },
  {
    name: "secrets-esc-first",
    board: BOARD,
    panel: 5,
    how: `${HOW}; nothing deployed yet; NPM_TOKEN named in web's build secrets, set on prod-1 to a marker, and read by the Dockerfile; the first deploy from the folder on this machine, y at B24, then Esc at H4; the screen as the command ended.`,
    draw: async () => {
      const world = await builtShop(SHOP_FOLDER)
      await named(world)
      return terminal(world, ["deploy"], 1, async (t) => {
        await showsStart(t, "? Send this folder to prod-1", 60_000)
        t.keys("y")
        await atH4(KEYS.esc)(t)
      })
    },
  },
  {
    name: "secrets-no-terminal",
    board: BOARD,
    panel: 6,
    how: `${PLAIN}; ${AT_SIX}; no yes to H4 on this machine.`,
    draw: async () => plain(await withSecret(), ["deploy"], 1),
  },
  {
    name: "secrets-plain",
    board: BOARD,
    panel: 7,
    how: `${PLAIN}; ${SECRETS_AT_SIX}; NPM_TOKEN then set again to another marker.`,
    draw: async () => {
      const world = await secretsAtSix()
      await setToken(world)
      return plain(world, ["deploy"], 0)
    },
  },
  {
    name: "secrets-set-again",
    board: BOARD,
    panel: 8,
    block: 2,
    how: `${HOW}; ${SECRETS_AT_SIX}; NPM_TOKEN then set again to another marker (\`zekno secret set\` with no terminal, its rows not kept); the screen as deploy 7 ended.`,
    draw: async () => {
      const world = await secretsAtSix()
      await setToken(world)
      return terminal(world, ["deploy"])
    },
  },
  {
    name: "secrets-credential",
    board: BOARD,
    panel: 9,
    block: 1,
    how: `${HOW}; nothing deployed yet; web's build names GIT_AUTH_TOKEN.`,
    draw: async () => terminal(await credential(), ["deploy"], 1),
  },
  {
    name: "secrets-credential-plain",
    board: BOARD,
    panel: 10,
    block: 1,
    how: `${PLAIN}; nothing deployed yet; web's build names GIT_AUTH_TOKEN.`,
    draw: async () => plain(await credential(), ["deploy"], 1),
  },
  {
    name: "secrets-not-set",
    board: BOARD,
    panel: 9,
    block: 2,
    how: `${HOW}; shop runs deploy 6; NPM_TOKEN then named in web's build secrets and read by the Dockerfile, never set on prod-1; a deploy at a terminal, y at H4, stopped with H12; then \`zekno deploy\` again.`,
    draw: async () => terminal(await namedNotSet(), ["deploy"], 1),
  },
  {
    name: "secrets-not-set-plain",
    board: BOARD,
    panel: 10,
    block: 2,
    how: `${PLAIN}; as \`secrets-not-set\`, the second deploy with no terminal.`,
    draw: async () => plain(await namedNotSet(), ["deploy"], 1),
  },
  {
    name: "secrets-removed",
    board: BOARD,
    panel: 9,
    block: 3,
    how: `${HOW}; ${SECRETS_AT_SIX}; then \`zekno secret rm NPM_TOKEN\`.`,
    draw: async () => terminal(await removed(), ["deploy"], 1),
  },
  {
    name: "secrets-removed-plain",
    board: BOARD,
    panel: 10,
    block: 3,
    how: `${PLAIN}; as \`secrets-removed\`.`,
    draw: async () => plain(await removed(), ["deploy"], 1),
  },
  {
    name: "secrets-too-many",
    board: BOARD,
    panel: 9,
    block: 4,
    how: `${HOW}; nothing deployed yet; web's build names 33 secrets, S1 to S33.`,
    draw: async () => terminal(await tooMany(), ["deploy"], 1),
  },
  {
    name: "secrets-too-many-plain",
    board: BOARD,
    panel: 10,
    block: 4,
    how: `${PLAIN}; as \`secrets-too-many\`.`,
    draw: async () => plain(await tooMany(), ["deploy"], 1),
  },
  {
    name: "secrets-set-credential",
    board: BOARD,
    panel: 11,
    block: 1,
    how: `${HOW}; web and worker built with Dockerfile; \`zekno settings set web.build-secrets GIT_AUTH_TOKEN\`.`,
    draw: async () =>
      terminal(
        await folderWith(BUILT),
        ["settings", "set", "web.build-secrets", "GIT_AUTH_TOKEN"],
        2
      ),
  },
  {
    name: "secrets-set-credential-plain",
    board: BOARD,
    panel: 12,
    block: 1,
    how: `${PLAIN}, linked to shop on prod-1; web and worker built with Dockerfile; \`zekno settings set web.build-secrets GIT_AUTH_TOKEN --yes\`.`,
    draw: async () =>
      plain(
        await folderWith(BUILT),
        ["settings", "set", "web.build-secrets", "GIT_AUTH_TOKEN", "--yes"],
        2
      ),
  },
  {
    name: "secrets-set-too-many",
    board: BOARD,
    panel: 11,
    block: 2,
    how: `${HOW}; web and worker built with Dockerfile; \`zekno settings set web.build-secrets\` with 33 names, S1 to S33.`,
    draw: async () =>
      terminal(
        await folderWith(BUILT),
        ["settings", "set", "web.build-secrets", TOO_MANY.join(",")],
        2
      ),
  },
  {
    name: "secrets-set-too-many-plain",
    board: BOARD,
    panel: 12,
    block: 2,
    how: `${PLAIN}, linked to shop on prod-1; as \`secrets-set-too-many\`, with \`--yes\`.`,
    draw: async () =>
      plain(
        await folderWith(BUILT),
        ["settings", "set", "web.build-secrets", TOO_MANY.join(","), "--yes"],
        2
      ),
  },
  {
    name: "secrets-arg",
    board: BOARD,
    panel: 14,
    block: 1,
    also: [{ board: "BuildSummary", panel: 20 }],
    how: `${HOW}; shop runs deploy 6; the Dockerfile then declares ARG SESSION_KEY, a secret of shop; the screen as deploy 7 ended.`,
    draw: async () => terminal(await argSecret(), ["deploy"]),
  },
  {
    name: "secrets-arg-plain",
    board: BOARD,
    panel: 14,
    block: 2,
    how: `${PLAIN}; as \`secrets-arg\`.`,
    draw: async () => plain(await argSecret(), ["deploy"], 0),
  },
  {
    name: "secrets-g45-plain",
    board: BOARD,
    panel: 17,
    block: 1,
    how: `${PLAIN}; ${ROLLED}; NPM_TOKEN then set again to another marker; \`zekno rollback --to 4\`.`,
    draw: async () =>
      plain(await afterFour(setToken), ["rollback", "--to", "4"], 1),
  },
  {
    name: "secrets-g46-plain",
    board: BOARD,
    panel: 17,
    block: 2,
    how: `${PLAIN}; ${ROLLED}; then \`zekno secret rm NPM_TOKEN\`; \`zekno rollback --to 4\`.`,
    draw: async () =>
      plain(await afterFour(removeToken), ["rollback", "--to", "4"], 1),
  },
]
