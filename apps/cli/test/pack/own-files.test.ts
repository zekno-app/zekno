/**
 * zekno's own files, as a deploy gives them to pass 1
 * (specs/016-build-from-source, contracts/cli.md CL2; SC-004): the settings
 * file read, the zekno.json beside it, and the zekno.json in use where the
 * command runs, each by its real path, so a link or another spelling of the
 * path names the same file. The walk's side is walk-own-rules.test.ts's.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { ownFiles } from "../../src/pack/own-files"

let root: string
let elsewhere: string

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), "zekno-own-")))
  elsewhere = realpathSync(mkdtempSync(join(tmpdir(), "zekno-own-out-")))
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
  rmSync(elsewhere, { recursive: true, force: true })
})

function write(path: string, content = "{}\n"): void {
  const full = join(root, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content)
}

/** A zekno.json zekno reads, naming the settings file `compose`. */
const link = (compose = "zekno.app.json") =>
  `${JSON.stringify({ app: "shop", server: "dev", compose })}\n`

describe("zekno's own files for a deploy (CL2)", () => {
  test("the settings file and the zekno.json beside it, once each, by real path", () => {
    write("zekno.app.json")
    write("zekno.json", link())
    expect(ownFiles(join(root, "zekno.app.json"), root)).toEqual([
      join(root, "zekno.app.json"),
      join(root, "zekno.json"),
    ])
  })

  test("the zekno.json in use above the folder the command runs in, which names a settings file below it", () => {
    write("zekno.json", link("apps/web/zekno.app.json"))
    write("apps/web/zekno.app.json")
    const cwd = join(root, "apps", "web")
    expect(ownFiles(join(cwd, "zekno.app.json"), cwd)).toEqual([
      join(cwd, "zekno.app.json"),
      join(root, "zekno.json"),
    ])
  })

  test("through a link to the folder, the real paths, which the walk finds", () => {
    write("zekno.app.json")
    write("zekno.json", link())
    const linked = join(elsewhere, "linked")
    symlinkSync(root, linked)
    expect(ownFiles(join(linked, "zekno.app.json"), linked)).toEqual([
      join(root, "zekno.app.json"),
      join(root, "zekno.json"),
    ])
  })

  test("a settings file not written yet, as at a first deploy: its folder's real path and its name", () => {
    const linked = join(elsewhere, "linked")
    symlinkSync(root, linked)
    expect(ownFiles(join(linked, "zekno.app.json"), linked)).toEqual([
      join(root, "zekno.app.json"),
    ])
  })

  test("a zekno.json zekno cannot read is still left out when it stands beside the settings file", () => {
    write("zekno.app.json")
    write("zekno.json", "not json\n")
    expect(ownFiles(join(root, "zekno.app.json"), root)).toEqual([
      join(root, "zekno.app.json"),
      join(root, "zekno.json"),
    ])
  })
})
