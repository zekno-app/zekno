/**
 * A deploy that builds, then one that reuses the build (board
 * `BuildDeploy`; design/lines.md parts B and D): shop built from source and
 * deployed once, then a file of src changed and deployed again. The summary
 * before signing, with its rows, the warning on a base image named by tag
 * and the notes said at every deploy; the panel's builds and sends rows; the
 * stage row with the build stage, `✔ Built`; then shop is live on prod-1.
 * Then `zekno deploy` again with nothing changed: prod-1 keeps the build,
 * so the stage reads `✔ Reused`, and D6 stays under the stage row. One
 * screen holds both runs, one after the other, as a terminal shows them.
 */
import type { Recipe } from "../recipe"
import { builtShop, firstDeploy, shopCode } from "../scene/build"
import { atTerminal } from "../scene/command"
import { DEPLOY_TIME } from "../scene/codes"
import { applyRules } from "../scene/rules"

const recipe: Recipe = {
  title: "A deploy that builds, then one that reuses the build",
  command: "zekno deploy",
  columns: 100,
  rows: null,
  alt: "zekno deploy in shop's folder, which has a Dockerfile, after a file changed. First what it sends to prod-1, sealed so only prod-1 can open it: 1,204 files and 18 MB, the largest folders, what was left out and why, that web and worker share one build with Dockerfile, and that the build reads API_URL. A warning that the Dockerfile starts from node:22-slim, a tag, and how to pin it; notes on the .env files left out and on PORT. Then the panel of deploy 2 with its builds and sends rows, the stage row Checked, Signed, Sent, Built and Started, and shop is live on prod-1. Then zekno deploy again with nothing changed: the same summary and panel, and the stage row Checked, Signed, Sent, Reused and Started, with the line that web reused the build of deploy 2 and nothing was sent.",
  async draw() {
    const world = await builtShop()
    await firstDeploy(world)
    shopCode(world, 2)
    const built = await atTerminal(world, ["deploy"])
    const reused = await atTerminal(world, ["deploy"])
    return applyRules([...built, [], ...reused], [DEPLOY_TIME])
  },
}

export default recipe
