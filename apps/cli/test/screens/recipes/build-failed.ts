/**
 * A build that failed (board `BuildFailed`, "A step failed, and a deploy
 * runs"; design/lines.md E1, E3 to E6): shop built from source and
 * deployed once, then a file of src changed and deployed again, and the
 * builder's `RUN npm ci` step fails, as the runner's stand-in for Docker
 * makes it fail. The summary and the panel, the stage row at `✖ Building`,
 * the lead with the deploy shop still runs, the number used, the `Docker
 * said` panel with the failing step and its error, then where the whole
 * output is read.
 */
import type { Recipe } from "../recipe"
import { builtShop, firstDeploy, shopCode } from "../scene/build"
import { atTerminal } from "../scene/command"

const recipe: Recipe = {
  title: "A build that failed",
  command: "zekno deploy",
  columns: 100,
  rows: null,
  alt: "zekno deploy in shop's folder after a file changed, when the build fails. The summary of what it sends and the panel of deploy 2, then the stage row Checked, Signed, Sent, and Building with a cross. The build of web failed on prod-1, and shop still runs deploy 1; number 2 is used, so the next deploy will be 3. A panel, Docker said, names the step that failed, RUN npm ci, and its error, then the builder's last lines. Last: read the whole output with zekno logs --build, fix the build, then run zekno deploy again.",
  async draw() {
    const world = await builtShop()
    await firstDeploy(world)
    shopCode(world, 2)
    world.m.docker.script({ nextBuilds: [{ fail: "step" }] })
    return {
      lines: await atTerminal(world, ["deploy"], async () => {}, {
        status: 1,
      }),
      fixed: [],
    }
  },
}

export default recipe
