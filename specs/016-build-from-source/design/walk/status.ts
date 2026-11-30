/**
 * The scenes of the board `BuildStatus`: `zekno status` and `zekno doctor`
 * for a server that holds an app built from source. G30's restart, G34a,
 * G39a, and G43 and G44 found before signing are BuildNewLines'.
 */
import runnerPackage from "../../../../apps/runner/package.json"
import type { Fetch } from "../../../../apps/cli/src/version/newest"
import { plain, shopAtSix, terminal, type Scene, type World } from "./kit"

const BOARD = "BuildStatus"

const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1"

/** The free space the stand-in `df` reports, in KiB: about 133 GB. */
const ROOMY = 129_882_813

/** GitHub as the stand-in answers: the newest release is the one this zekno installs. */
const newest: Fetch = async () => {
  const sha256 = "0123456789abcdef".repeat(4)
  return new Response(
    JSON.stringify({
      version: runnerPackage.version,
      files: { "linux-x64": { sha256 }, "linux-arm64": { sha256 } },
    }),
    { status: 200 }
  )
}

/** shop at deploy 6, built from node:22-slim, with web and the worker running as Docker says. */
async function running(): Promise<World> {
  const world = await shopAtSix()
  const ps = (service: string) =>
    `${JSON.stringify({ Service: service, State: "running", ExitCode: 0, Health: "" })}\n`
  world.m.docker.ps("shop", ps("web") + ps("worker"))
  return world
}

/** shop at deploy 6 whose next build, deploy 7, ran out of memory at a terminal. */
async function failedSeven(): Promise<World> {
  const world = await running()
  world.m.docker.script({ nextBuilds: [{ fail: "killed" }] })
  await terminal(world, ["deploy"], 1)
  return world
}

/** The world ready for `zekno doctor`: the disk roomy and GitHub's answer the stand-in's. */
function forDoctor(world: World, kib = ROOMY): World {
  world.server.df(kib)
  world.m.docker.script({ du: 5_990_000_000 })
  world.m.deps.fetch = newest
  return world
}

export const STATUS: Scene[] = [
  {
    name: "status-built",
    board: BOARD,
    panel: 2,
    how: `${HOW}; shop runs deploy 6, built; \`zekno status\`.`,
    draw: async () => terminal(await running(), ["status"]),
  },
  {
    name: "status-failed",
    board: BOARD,
    panel: 3,
    how: `${HOW}; shop runs deploy 6; the build of deploy 7 ran out of memory (\`fail: killed\`) at a terminal; \`zekno status\`.`,
    draw: async () => terminal(await failedSeven(), ["status"]),
  },
  {
    name: "status-plain",
    board: BOARD,
    panel: 4,
    how: "`run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the build of deploy 7 ran out of memory; `zekno status`.",
    draw: async () => plain(await failedSeven(), ["status"], 0),
  },
  {
    name: "doctor-built",
    board: BOARD,
    panel: 6,
    how: `${HOW}; shop runs deploy 6, built; \`zekno doctor\`, the disk about 133 GB free.`,
    draw: async () => terminal(forDoctor(await running()), ["doctor"]),
  },
  {
    name: "doctor-small",
    board: BOARD,
    panel: 7,
    how: `${HOW}; shop runs deploy 6, built; prod-1 with 1 GB of memory and 1 GB of free disk; \`zekno doctor\`.`,
    draw: async () => {
      const world = forDoctor(await running(), 976_563)
      world.m.docker.script({ docker: { memTotal: 1_000_000_000 } })
      return terminal(world, ["doctor"])
    },
  },
  {
    name: "doctor-old-docker",
    board: BOARD,
    panel: 9,
    how: `${HOW}; shop runs deploy 6, built; then prod-1's Docker says 28.5.0; \`zekno doctor\`.`,
    draw: async () => {
      const world = forDoctor(await running())
      world.m.docker.script({ docker: { engine: "28.5.0" } })
      return terminal(world, ["doctor"], 1)
    },
  },
  {
    name: "doctor-no-plugin",
    board: BOARD,
    panel: 9,
    how: `${HOW}; shop runs deploy 6, built; then prod-1's Docker has no build plugin; \`zekno doctor\`.`,
    draw: async () => {
      const world = forDoctor(await running())
      world.m.docker.script({ docker: { buildx: null } })
      return terminal(world, ["doctor"], 1)
    },
  },
  {
    name: "doctor-plain",
    board: BOARD,
    panel: 11,
    how: "`run` of the CLI with no terminal, in shop's folder; shop runs deploy 6, built; `zekno doctor`.",
    draw: async () => plain(forDoctor(await running()), ["doctor"], 0),
  },
]
