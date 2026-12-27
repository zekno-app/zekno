/**
 * What the tests of zekno.json share: a link, a signed part, a folder tree, and
 * how a thrown stop is read.
 */
import { mkdirSync, realpathSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { CliError, UsageError } from "../../src/cli/errors"

export const LINK = { app: "demo", server: "dev", compose: "compose.yaml" }
/** A `signed` of the right shape. Whether it is the team's is judged later (`signerOf`), not when the file is read. */
export const SIGNED = {
  payloadType: "zekno.link.v1",
  payload: "e30",
  signature: { keyId: "0".repeat(32), sig: "A".repeat(86) },
}
export const json = (value: unknown) => JSON.stringify(value)

/** A folder tree for searching: a home folder with a project in it, and a folder outside home. Real paths, with no link in them. */
export function tree() {
  const root = realpathSync(tempDir("tree"))
  const home = join(root, "home", "ada")
  const project = join(home, "code", "shop")
  const sub = join(project, "web", "src")
  const outside = join(root, "srv", "shop")
  for (const dir of [sub, outside]) mkdirSync(dir, { recursive: true })
  return { root, home, project, sub, outside }
}

/** The sentence a function throws, and whether it is the person's to fix (1) or wrong usage (2). */
export function thrown(
  work: () => unknown
): { status: 1 | 2; message: string } | undefined {
  try {
    work()
  } catch (error) {
    if (error instanceof UsageError)
      return { status: 2, message: error.message }
    if (error instanceof CliError) return { status: 1, message: error.message }
    throw error
  }
  return undefined
}
