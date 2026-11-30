/**
 * The copy of exactly the packed files Railpack plans from
 * (specs/016-build-from-source, contracts/cli.md CL10, "The run"; tasks
 * T237): pass 1's entries written with the pack's modes into a new folder of
 * mode 700; a file changed since pass 1 is C6, as pass 2 says it; a name
 * that would leave the folder is never written.
 */
import { describe, expect, test } from "bun:test"
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { SentEntry } from "../../src/pack/entries"
import { seenOf } from "../../src/pack/spool"
import { copyPacked } from "../../src/railpack/copy"
import { BuildStop } from "../../src/shared/build-lines"

const temporary = () => mkdtempSync(join(tmpdir(), "zekno-copy-"))
const mode = (path: string) => lstatSync(path).mode & 0o777

function fileEntry(root: string, name: string, mode: 0o644 | 0o755): SentEntry {
  const path = join(root, name)
  return {
    name,
    kind: "file",
    mode,
    size: lstatSync(path).size,
    path,
    seen: seenOf(lstatSync(path, { bigint: true })),
  }
}

describe("copyPacked (T237)", () => {
  test("the packed entries, with the pack's modes, under a new folder of mode 700", () => {
    const root = temporary()
    mkdirSync(join(root, "bin"))
    writeFileSync(join(root, "package.json"), "{}\n", { mode: 0o600 })
    writeFileSync(join(root, "bin/start"), "#!/bin/sh\n", { mode: 0o700 })
    writeFileSync(join(root, "left-out.txt"), "not packed")
    const into = join(temporary(), "code")
    copyPacked(
      [
        { name: "bin/", kind: "folder", mode: 0o755, size: 0 },
        fileEntry(root, "bin/start", 0o755),
        { name: "empty/", kind: "folder", mode: 0o755, size: 0 },
        fileEntry(root, "package.json", 0o644),
      ],
      into
    )
    expect(mode(into)).toBe(0o700)
    expect(mode(join(into, "bin"))).toBe(0o755)
    expect(mode(join(into, "empty"))).toBe(0o755)
    expect(mode(join(into, "bin/start"))).toBe(0o755)
    expect(mode(join(into, "package.json"))).toBe(0o644)
    expect(readFileSync(join(into, "package.json"), "utf8")).toBe("{}\n")
    expect(existsSync(join(into, "left-out.txt"))).toBe(false)
  })

  test("a file changed since pass 1 is C6", () => {
    const root = temporary()
    writeFileSync(join(root, "server.js"), "one\n")
    const entry = fileEntry(root, "server.js", 0o644)
    writeFileSync(join(root, "server.js"), "two, longer\n")
    let stopped: unknown
    try {
      copyPacked([entry], join(temporary(), "code"))
    } catch (error) {
      stopped = error
    }
    expect(stopped).toBeInstanceOf(BuildStop)
    expect((stopped as BuildStop).line).toEqual({ id: "C6", path: "server.js" })
  })

  test("a name that would leave the folder is never written", () => {
    const into = join(temporary(), "code")
    expect(() =>
      copyPacked(
        [{ name: "../out/", kind: "folder", mode: 0o755, size: 0 }],
        into
      )
    ).toThrow("Could not write")
    expect(existsSync(join(into, "..", "out"))).toBe(false)
  })
})
