/**
 * The first deploy after a build secret is named (board `BuildSecrets`, "the
 * first deploy after it is named"; design/lines.md H2 to H5 and H4a): shop
 * built and deployed once, then NPM_TOKEN set, read by line 9 of the
 * Dockerfile and named for the build of web with `zekno settings set`, so
 * web and worker are now two builds. The summary before signing, with the
 * reads row naming the build secret and the warning on a base image named
 * by tag that can read it; the question
 * that gives it to the build, with the base image named under it and the
 * note that zekno asks once, answered yes; then the panel, the stage row and
 * shop live on prod-1. The secret's value is a marker found nowhere.
 */
import type { Recipe } from "../recipe"
import { builtShop, firstDeploy } from "../scene/build"
import {
  BUILD_SECRET,
  nameBuildSecret,
  withoutMarker,
} from "../scene/build-secret"
import { atTerminal } from "../scene/command"
import { DEPLOY_TIME } from "../scene/codes"
import { applyRules } from "../scene/rules"
import { showsStart } from "../../support/terminal"

/** H4's start, the question that gives the secret to the build of web. */
const H4_START = `? Give ${BUILD_SECRET} to the build of web?`

const recipe: Recipe = {
  title: "A deploy whose build reads a secret",
  command: "zekno deploy",
  columns: 100,
  rows: null,
  alt: "zekno deploy in shop's folder, after NPM_TOKEN was named for the build of web only. First what it sends to prod-1, sealed so only prod-1 can open it: 1,204 files and 18 MB, the largest folders, what was left out and why, that web and worker are each built with Dockerfile, and what each build reads: API_URL for both, and NPM_TOKEN, a build secret, for web. A warning that web's Dockerfile starts from node:22-slim by tag, so whoever controls that tag can read NPM_TOKEN during the build, and how to pin it; the same warning for worker, without the secret; notes on the .env files left out and on PORT. Then the question, answered yes: give NPM_TOKEN to the build of web, since a build that reads a secret and reaches the internet can send it anywhere, and no signature prevents it; under it, the base image named by tag, and that zekno asks once on this machine for each secret, service, app and server. Then the panel of deploy 2, with three secrets, the stage row Checked, Signed, Sent, Built and Started, and shop is live on prod-1. The secret's value is shown nowhere.",
  async draw() {
    const world = await builtShop()
    await firstDeploy(world)
    await nameBuildSecret(world)
    const lines = await atTerminal(world, ["deploy"], async (t) => {
      await showsStart(t, H4_START, 60_000)
      t.keys("y")
    })
    return withoutMarker(world, applyRules(lines, [DEPLOY_TIME]))
  },
}

export default recipe
