/**
 * `zekno doctor` for a server that holds an app built from source (board
 * `BuildStatus`, "zekno doctor, a server that holds a built app"; design/
 * lines.md G33, G37, G39): shop built and deployed to prod-1, whose Docker
 * is Docker Engine 29.8.2 on x86-64 with 4 GB of memory, as the runner's
 * stand-in for Docker says. The rows Builds, Build disk and Memory after
 * Runner, then Disk. The newest release is asked of a stand-in for GitHub
 * that names this runner's own version, as the recipe `doctor` does.
 */
import runnerPackage from "../../../../runner/package.json"
import type { Fetch } from "../../../src/version/newest"
import type { Recipe } from "../recipe"
import { builtShop, firstDeploy } from "../scene/build"
import { atTerminal } from "../scene/command"

/** The free space the stand-in `df` reports, in KiB: about 133 GB. */
const ROOMY = 129_882_813

/** What Docker's build cache holds, as `docker buildx du` gives it: with the image built, 6 GB. */
const CACHE = 5_990_000_000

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

const recipe: Recipe = {
  title: "Every check passing, with builds",
  command: "zekno doctor",
  columns: 100,
  rows: null,
  alt: "zekno doctor when prod-1 holds an app built from source, every check good. On this machine: zekno and the runner it installs, the key in the system keychain, the profile verified, and this folder linked to shop on prod-1. On prod-1: reached over SSH, Docker with Compose, the runner; then that it builds, with Docker 29.8.2 and its build plugin on x86-64, the disk its builds take, its memory, and the free space on its disk. Then: no problems, no warnings.",
  async draw() {
    const world = await builtShop()
    await firstDeploy(world)
    world.server.df(ROOMY)
    world.m.docker.script({ du: CACHE })
    world.m.deps.fetch = newest
    return { lines: await atTerminal(world, ["doctor"]), fixed: [] }
  },
}

export default recipe
