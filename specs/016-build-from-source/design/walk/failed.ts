/**
 * The scenes of the boards `BuildFailed` and `BuildFailedWhy`: a build
 * that failed, its reasons as the runner's stand-in for Docker makes them,
 * `zekno logs --build` and `--json`. E20 and E15a are BuildNewLines'.
 */
import {
  B24_START,
  builtShop,
} from "../../../../apps/cli/test/screens/scene/build"
import type { ScriptedBuild } from "../../../../apps/runner/test/support/docker/model"
import {
  editSettings,
  plain,
  shopAtSix,
  showsStart,
  terminal,
  type Scene,
  type World,
  SHOP_FOLDER,
} from "./kit"

const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since"

/** shop at deploy 6, the next build made to end as `build` says. */
async function failing(build: ScriptedBuild): Promise<World> {
  const world = await shopAtSix()
  world.m.docker.script({ nextBuilds: [build] })
  return world
}

/** A scene of a failed build at a terminal, compared with `panel` of `board`. */
const failedAt = (
  name: string,
  board: string,
  panel: number,
  how: string,
  build: ScriptedBuild,
  args = ["deploy"]
): Scene => ({
  name,
  board,
  panel,
  how: `${HOW}; ${how}; the screen as the deploy ended.`,
  draw: async () => terminal(await failing(build), args, 1),
})

export const FAILED: Scene[] = [
  failedAt(
    "failed-step",
    "BuildFailed",
    1,
    "the builder's `RUN npm ci` step fails (`fail: step`)",
    { fail: "step" }
  ),
  {
    name: "failed-plain",
    board: "BuildFailed",
    panel: 3,
    how: "`run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; the builder's `RUN npm ci` step fails.",
    draw: async () => plain(await failing({ fail: "step" }), ["deploy"], 1),
  },
  {
    name: "failed-nothing-runs",
    board: "BuildFailed",
    panel: 4,
    how: "`run` of the CLI at the stand-in terminal, in shop's folder, nothing deployed yet; y at B24; the builder's `RUN npm ci` step fails; the screen as the deploy ended.",
    draw: async () => {
      const world = await builtShop(SHOP_FOLDER)
      world.m.docker.script({ nextBuilds: [{ fail: "step" }] })
      return terminal(world, ["deploy"], 1, async (t) => {
        await showsStart(t, B24_START, 60_000)
        t.keys("y")
      })
    },
  },
  failedAt(
    "why-memory",
    "BuildFailedWhy",
    2,
    "the build is killed, exit code 137 (`fail: killed`)",
    { fail: "killed", exit: 1 }
  ),
  {
    name: "why-time-limit",
    board: "BuildFailedWhy",
    panel: 3,
    how: `${HOW}; web's and worker's build.timeout 5 seconds, and the builder's \`RUN\` step never ends (\`hang\`); the screen as the deploy ended.`,
    draw: async () => {
      const world = await failing({ hang: true })
      editSettings(world, (settings) => {
        for (const service of Object.values(settings.services))
          service.build!.timeout = 5
      })
      return terminal(world, ["deploy"], 1)
    },
  },
  failedAt(
    "why-disk",
    "BuildFailedWhy",
    4,
    "the builder runs out of disk (`fail: no_space`)",
    { fail: "no_space" }
  ),
  failedAt(
    "why-processor",
    "BuildFailedWhy",
    5,
    "the image built is for ARM64 (`arch: arm64`), prod-1 x86-64",
    { arch: "arm64" }
  ),
  failedAt(
    "why-cache-used",
    "BuildFailedWhy",
    6,
    "`zekno deploy --fresh`, and the build's record shows a cached step (`cachedStep`)",
    { cachedStep: true },
    ["deploy", "--fresh"]
  ),
  {
    name: "why-logs-build",
    board: "BuildFailedWhy",
    panel: 12,
    how: `${HOW}; the build of deploy 7 failed at a terminal (\`fail: step\`); then \`zekno logs --build\`.`,
    draw: async () => {
      const world = await failing({ fail: "step" })
      await terminal(world, ["deploy"], 1)
      return terminal(world, ["logs", "--build"])
    },
  },
  {
    name: "why-nothing-saved",
    board: "BuildFailedWhy",
    panel: 13,
    how: "`run` of the CLI at the stand-in terminal, in shop's folder; shop built and deployed with no terminal only, so nothing is saved; `zekno logs --build`.",
    draw: async () => {
      const world = await builtShop(SHOP_FOLDER)
      await world.zekno("deploy")
      return terminal(world, ["logs", "--build"], 1)
    },
  },
  {
    name: "why-json",
    board: "BuildFailedWhy",
    panel: 14,
    how: "`run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; `zekno deploy --json`, the builder's `RUN npm ci` step fails.",
    draw: async () =>
      plain(await failing({ fail: "step" }), ["deploy", "--json"], 1),
  },
]
