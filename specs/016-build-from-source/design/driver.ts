/**
 * Draws one scene of the walkthrough of steps 1, 1b and 2 in a process of its
 * own: `bun --no-env-file driver.ts <scene> <file>` runs the scene of that
 * name (walk/scenes.ts) and writes what it drew, as JSON, to `<file>`.
 * walk.ts starts it with FORCE_COLOR=3, because how much colour Ink writes
 * is fixed when it is loaded, with TZ=UTC, and with a temporary folder of
 * its own as TMPDIR, removed after it. A scene whose drawing holds a value
 * a build secret was given in this process (walk/secrets-kit.ts) is
 * refused, and nothing is written.
 */
import { writeFileSync } from "node:fs"

import { SCENES } from "./walk/scenes"
import { markersMade } from "./walk/secrets-kit"

const [name, file] = process.argv.slice(2)
const scene = SCENES.find((each) => each.name === name)
if (!scene || !file) {
  console.error("Usage: bun --no-env-file driver.ts <scene> <file>")
  process.exit(2)
}

const drawn = await scene.draw()
const text = JSON.stringify(drawn)
if (markersMade().some((value) => text.includes(value))) {
  console.error(`${scene.name} drew the value of a build secret`)
  process.exit(1)
}
writeFileSync(
  file,
  JSON.stringify({
    name: scene.name,
    board: scene.board,
    panel: scene.panel,
    how: scene.how,
    ...drawn,
  })
)
// The stand-in server's sessions and timers are not waited for: the scene is drawn.
process.exit(0)
