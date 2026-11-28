/**
 * The first `zekno deploy` in a folder with a Dockerfile and no settings
 * file (board `BuildFirstDeploy`, "the first zekno deploy, while it asks";
 * design/lines.md A1 to A8): nothing set up on this machine, shop's code
 * with no .dockerignore and no settings file. The screen as it stands while
 * the question is open: the block of what it sends and what it writes, the
 * proposed .dockerignore in its box, then the question and its answers. Esc
 * leaves it, and nothing is written.
 */
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import type { Recipe } from "../recipe"
import { shopCode } from "../scene/build"
import { whileAsked } from "../scene/command"
import { exampleWorld } from "../scene/server"
import { KEYS, shows } from "../../support/terminal"

const recipe: Recipe = {
  title: "A first deploy, from a folder with a Dockerfile",
  command: "zekno deploy",
  columns: 100,
  rows: null,
  alt: "zekno deploy in a folder with a Dockerfile and no settings file, while it asks. First what it would send to your server, sealed so only that server can open it: 1,204 files and 18 MB, the largest folders, and what is left out and why. Then the settings file it would write, zekno.app.json: web, built with the Dockerfile from this folder, on port 3000, given PORT=3000 to match. Then the .dockerignore it would write, drawn from .gitignore plus dependency folders, in a box. Then the question: build this folder on your server, on the port the Dockerfile names, another port or no port, or don't build, in which case nothing is written.",
  async draw() {
    const world = exampleWorld(null)
    shopCode(world, 1, false)
    // In place of zekno.app.json, zekno.json and .dockerignore, not there yet: 1,204 files still.
    for (const name of ["README.md", "tsconfig.json", "next.config.js"])
      writeFileSync(join(world.project, name), "\n")
    return {
      lines: await whileAsked(
        world,
        ["deploy"],
        async (t) => {
          await shows(t, "  ↑↓ move   enter choose   esc leave", 60_000)
          return KEYS.esc
        },
        1
      ),
      fixed: [],
    }
  },
}

export default recipe
