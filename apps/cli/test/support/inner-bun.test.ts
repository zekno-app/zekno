/**
 * An inner bun started by a helper of these tests loads no env file. Bun
 * reads `.env`, `.env.local` and the rest from the folder it starts in, and
 * a run from apps/cli would hand apps/cli/.env.local to the program under
 * test. So every helper that starts `process.execPath` (the screens' capture,
 * the colour helper, the runner as a stand-in server's release or a local
 * runner) gives it `--no-env-file` next.
 */
import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"

/** The test folder of apps/cli. */
const TESTS = join(import.meta.dir, "..")

/** Every helper under the test folder: each .ts or .tsx file that is not a test file. */
function helpers(): string[] {
  const found: string[] = []
  const walk = (folder: string) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name)
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules") walk(path)
      } else if (
        /\.tsx?$/.test(entry.name) &&
        !/\.test\.tsx?$/.test(entry.name)
      )
        found.push(path)
    }
  }
  walk(TESTS)
  return found.sort()
}

/** Each place `text` names `process.execPath` without `--no-env-file` next, as its line number. */
function withoutTheFlag(text: string): number[] {
  const lines: number[] = []
  for (const match of text.matchAll(/process\.execPath/g)) {
    const after = text.slice(match.index + match[0].length)
    if (!/^[}"',\s]*["']?--no-env-file\b/.test(after))
      lines.push(text.slice(0, match.index).split("\n").length)
  }
  return lines
}

describe("an inner bun loads no env file", () => {
  test("the reading finds a start without the flag, and passes one with it", () => {
    expect(withoutTheFlag("Bun.spawn([process.execPath, file])")).toEqual([1])
    expect(
      withoutTheFlag('exec env A=1 "${process.execPath}" "${RUNNER_MAIN}"')
    ).toEqual([1])
    expect(
      withoutTheFlag('[\n  process.execPath,\n  "--no-env-file",\n  file,\n]')
    ).toEqual([])
    expect(
      withoutTheFlag('exec "${process.execPath}" --no-env-file "${MAIN}"')
    ).toEqual([])
  })

  test("every helper that starts process.execPath gives it --no-env-file", () => {
    const missing = helpers().flatMap((path) =>
      withoutTheFlag(readFileSync(path, "utf8")).map(
        (line) => `${relative(TESTS, path)}:${line}`
      )
    )
    expect(missing).toEqual([])
  })

  test("the helpers this rule was written for are among those read", () => {
    const read = helpers().map((path) => relative(TESTS, path))
    for (const name of [
      "screens/capture.ts",
      "screens/scene/server.ts",
      "support/colour.ts",
      "support/helpers.ts",
      "support/stand-in-server.ts",
    ])
      expect(read).toContain(name)
  })
})
