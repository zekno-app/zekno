/**
 * What the scenes of step 1b are drawn with (T211, T212): shop's web reads
 * the build secret NPM_TOKEN, as board `BuildSecrets` names it. Each value
 * NPM_TOKEN is given is a marker made in the scene's own process; driver.ts
 * refuses a scene whose drawing holds one.
 */
import { randomUUID } from "node:crypto"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  B24_START,
  builtShop,
  SHOP_DOCKERFILE,
} from "../../../../apps/cli/test/screens/scene/build"
import { EXAMPLE } from "../../../../apps/cli/test/screens/scene/server"
import {
  editSettings,
  numberAt,
  shopAtSix,
  showsStart,
  terminal,
  type World,
  SHOP_FOLDER,
} from "./kit"

const made: string[] = []

/** The values NPM_TOKEN was given in this process: none may be in what a scene drew. */
export const markersMade = (): readonly string[] => made

/** A value for NPM_TOKEN made for this scene, kept to be looked for. */
function marker(): string {
  const value = `walk-marker-${randomUUID()}`
  made.push(value)
  return value
}

export const SECRET = "NPM_TOKEN"

/** The start of H4 for NPM_TOKEN and web. */
export const H4_START = "? Give NPM_TOKEN to the build of web?"

/** shop's Dockerfile, its `RUN npm ci` reading NPM_TOKEN, still on line 9. */
export const SECRET_DOCKERFILE = SHOP_DOCKERFILE.replace(
  "RUN npm ci\n",
  "RUN --mount=type=secret,id=NPM_TOKEN npm ci\n"
)

const ON = ["--app", EXAMPLE.app, "--server", EXAMPLE.server]

/** Sets NPM_TOKEN on shop on prod-1 to a new marker, typed as `zekno secret set` asks for it. */
export async function setToken(world: World): Promise<void> {
  world.m.typing(marker())
  await world.zekno("secret", "set", SECRET, ...ON)
}

/** `zekno secret rm NPM_TOKEN` for shop on prod-1. */
export const removeToken = (world: World): Promise<void> =>
  world.zekno("secret", "rm", SECRET, ...ON)

/** web's build names `names` as its build secrets in zekno.app.json. */
export function nameSecrets(world: World, names: string[] = [SECRET]): void {
  editSettings(world, (settings) => {
    settings.services.web!.build!.secrets = names
  })
}

/** Writes shop's Dockerfile as `text`. */
export const dockerfile = (world: World, text: string): void =>
  writeFileSync(join(world.project, "Dockerfile"), text)

/** The Dockerfile reads NPM_TOKEN, web's build names it, and with `set` it is set on prod-1. */
export async function named(world: World, set = true): Promise<void> {
  dockerfile(world, SECRET_DOCKERFILE)
  nameSecrets(world)
  if (set) await setToken(world)
}

/** Changes shop's code by its version file only, so the Dockerfile stays as the scene wrote it. */
export const changeCode = (world: World, version: number): void =>
  writeFileSync(join(world.project, "src", "version.txt"), `${version}\n`)

/**
 * shop at deploy 6, as `shopAtSix` leaves it, then NPM_TOKEN named and set:
 * the next deploy, 7, is the first whose build reads it, and no one said
 * yes to H4 yet.
 */
export async function withSecret(set = true): Promise<World> {
  const world = await shopAtSix()
  await named(world, set)
  return world
}

/**
 * shop whose build reads NPM_TOKEN since its first deploy: that deploy at a
 * terminal, y at B24 and at H4; then, for each of `numbers`, the number set
 * one below it and that deploy made with no terminal, from changed code;
 * then the code changed again, so the next deploy builds. No rows of these
 * deploys are kept.
 */
export async function secretsAt(...numbers: number[]): Promise<World> {
  const world = await builtShop(SHOP_FOLDER)
  await named(world)
  await terminal(world, ["deploy"], 0, async (t) => {
    await showsStart(t, B24_START, 60_000)
    t.keys("y")
    await showsStart(t, H4_START, 60_000)
    t.keys("y")
  })
  for (const number of numbers) {
    numberAt(world, number - 1)
    changeCode(world, number)
    await world.zekno("deploy")
  }
  changeCode(world, numbers.at(-1)! + 1)
  return world
}

/** shop runs deploy 6, its build reading NPM_TOKEN since its first deploy, and its code changed since: the next deploy is 7. */
export const secretsAtSix = (): Promise<World> => secretsAt(6)

/** shop ran deploy 4 and runs deploy 6, each built reading NPM_TOKEN; then `change`: for G45 and G46, as the boards roll back to deploy 4. */
export async function afterFour(
  change: (world: World) => Promise<void>
): Promise<World> {
  const world = await secretsAt(4, 6)
  await change(world)
  return world
}
