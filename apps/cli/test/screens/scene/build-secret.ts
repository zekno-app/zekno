/**
 * shop's build given a secret (specs/016-build-from-source, step 1b; board
 * `BuildSecrets`; design/lines.md part H and its "Example values"):
 * NPM_TOKEN, a secret of shop, named for the build of web only, and read by
 * line 9 of the Dockerfile with `RUN --mount=type=secret,id=NPM_TOKEN npm ci`.
 * Its value is a marker made for each drawing. A screen that holds it, or a
 * file the drawing left in the project folder or on the stand-in server,
 * makes the recipe throw: a build secret's value is never shown or kept.
 */
import { randomUUID } from "node:crypto"
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import type { Drawn } from "../recipe"
import { SHOP_DOCKERFILE } from "./build"
import { EXAMPLE, type World } from "./server"

/** The secret named for the build of web, as lines.md names it. */
export const BUILD_SECRET = "NPM_TOKEN"

/** shop's Dockerfile with line 9 reading the build secret. */
export const SECRET_DOCKERFILE = SHOP_DOCKERFILE.replace(
  "RUN npm ci",
  `RUN --mount=type=secret,id=${BUILD_SECRET} npm ci`
)

/** The secret's value: a marker made for this drawing, never shown. */
export const SECRET_MARKER = `zekno-marker-${randomUUID()}`

const on = ["--app", EXAMPLE.app, "--server", EXAMPLE.server]

/** Sets NPM_TOKEN for shop on prod-1 to the marker, as `zekno secret set` asks for it. */
export async function setBuildSecret(world: World): Promise<void> {
  world.m.typing(SECRET_MARKER)
  await world.zekno("secret", "set", BUILD_SECRET, ...on)
}

/**
 * Gives the build of web NPM_TOKEN: the Dockerfile reads it, the secret is
 * set, and the settings name it for web with `zekno settings set`.
 */
export async function nameBuildSecret(world: World): Promise<void> {
  writeFileSync(join(world.project, "Dockerfile"), SECRET_DOCKERFILE)
  await setBuildSecret(world)
  await world.zekno(
    "settings",
    "set",
    "web.build-secrets",
    BUILD_SECRET,
    "--yes"
  )
}

/** Every file under `folder`, its path and its bytes as text. */
function filesUnder(folder: string): { path: string; text: string }[] {
  const found: { path: string; text: string }[] = []
  for (const name of readdirSync(folder)) {
    const path = join(folder, name)
    const stat = statSync(path, { throwIfNoEntry: false })
    if (stat?.isDirectory()) found.push(...filesUnder(path))
    else if (stat?.isFile())
      found.push({ path, text: readFileSync(path, "latin1") })
  }
  return found
}

/**
 * `drawn` as it is, once the marker is found in none of its rows, none of
 * what it replaced, no file of the project folder, of zekno's profile or of
 * the stand-in server; throws naming the first place that holds it.
 */
export function withoutMarker(world: World, drawn: Drawn): Drawn {
  if (JSON.stringify(drawn).includes(SECRET_MARKER))
    throw new Error("The screen holds the build secret's value.")
  for (const folder of [world.project, world.m.home, world.server.folder])
    for (const { path, text } of filesUnder(folder))
      if (text.includes(SECRET_MARKER))
        throw new Error(`${path} holds the build secret's value.`)
  return drawn
}
