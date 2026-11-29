/**
 * Stops before signing for a build that reads a secret (board
 * `BuildSecrets`, "stops at zekno deploy" and "a # syntax= line in a build
 * that reads a secret"; design/lines.md H10, C31 and H20): three runs of
 * `zekno deploy` in shop's folder, one after the other, as a terminal shows
 * them. The settings name GIT_AUTH_TOKEN for the build of web, a name the
 * builder would send on as a credential; then 33 names, one more than a
 * build takes; then NPM_TOKEN, with a `# syntax=` line on line 1 of the
 * Dockerfile. Each ends with exit status 1, and nothing is signed.
 */
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import type { Recipe } from "../recipe"
import { builtShop, SHOP_BUILT } from "../scene/build"
import { BUILD_SECRET, SECRET_DOCKERFILE } from "../scene/build-secret"
import { atTerminal } from "../scene/command"

/** shop's settings with `names` as the build secrets of web. */
function webReads(project: string, names: string[]): void {
  const settings = JSON.parse(SHOP_BUILT) as {
    services: { web: { build: Record<string, unknown> } }
  }
  settings.services.web.build.secrets = names
  writeFileSync(
    join(project, "zekno.app.json"),
    `${JSON.stringify(settings, null, 2)}\n`
  )
}

/** 33 names, one more than a build takes. */
const TOO_MANY = Array.from({ length: 33 }, (_, at) => `TOKEN_${at + 1}`)

const recipe: Recipe = {
  title: "Stops for a build that reads a secret",
  command: "zekno deploy",
  columns: 100,
  rows: null,
  alt: "zekno deploy three times in shop's folder, each stopped before anything is signed. First the settings name GIT_AUTH_TOKEN for the build of web, which cannot be given to a build, since the builder would send it to the hosts it fetches from: set it under another name. Then they name 33 build secrets, and zekno.app.json cannot be read as settings, since a build takes at most 32 names. Then the build of web reads NPM_TOKEN and its Dockerfile has a # syntax= line on line 1: a build that reads a secret uses only the Dockerfile version built into prod-1's Docker, so remove that line, then deploy again.",
  async draw() {
    const world = await builtShop()
    const stopped = (args: string[]) =>
      atTerminal(world, args, async () => {}, { status: 1 })
    webReads(world.project, ["GIT_AUTH_TOKEN"])
    const credential = await stopped(["deploy"])
    webReads(world.project, TOO_MANY)
    const tooMany = await stopped(["deploy"])
    webReads(world.project, [BUILD_SECRET])
    writeFileSync(
      join(world.project, "Dockerfile"),
      `# syntax=docker/dockerfile:1\n${SECRET_DOCKERFILE}`
    )
    const syntax = await stopped(["deploy"])
    return { lines: [...credential, ...tooMany, ...syntax], fixed: [] }
  },
}

export default recipe
