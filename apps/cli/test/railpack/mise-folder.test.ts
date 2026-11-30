/**
 * mise's folder around each run of Railpack (specs/016-build-from-source,
 * contracts/cli.md CL10, "mise's folder, around each run", steps 2 to 6;
 * tasks T237; pick 1). Every test gives a temporary folder in place of
 * `/tmp/railpack`, never the real one: the folders made mode 700, or held to
 * real folders of the user's own (I32 naming the first at fault); every
 * entry but the program cleared, never through a link; the checked mise
 * placed exclusive, or kept when it is already the pin's; the watch and the
 * hash after the run.
 */
import { describe, expect, test } from "bun:test"
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { CheckedMise } from "../../src/railpack/kept"
import { RailpackStop, type RailpackLine } from "../../src/railpack/lines"
import {
  clearMiseFolder,
  holdFolders,
  lookAtPlaced,
  miseFolders,
  placedAfter,
  placeMise,
  RAILPACK_FOLDER,
  watchPlaced,
} from "../../src/railpack/mise-folder"
import { sha256 } from "./stand-ins"

const temporary = () => mkdtempSync(join(tmpdir(), "zekno-mise-folder-"))
const mode = (path: string) => lstatSync(path).mode & 0o777
const BYTES = new TextEncoder().encode("the checked mise\n".repeat(50))
const MISE: CheckedMise = {
  version: "2026.11.12",
  sha256: sha256(BYTES),
  bytes: BYTES,
}
const NAME = "mise-2026.11.12"
const uid = process.getuid!()

function stopOf(work: () => unknown): RailpackLine {
  try {
    work()
  } catch (error) {
    if (error instanceof RailpackStop) return error.line
    throw error
  }
  throw new Error("it did not stop")
}

describe("holdFolders (step 2)", () => {
  test("the real folders are /tmp/railpack and /tmp/railpack/mise", () => {
    expect(RAILPACK_FOLDER).toBe("/tmp/railpack")
    expect(miseFolders()).toEqual({
      railpack: "/tmp/railpack",
      mise: "/tmp/railpack/mise",
    })
  })

  test("missing: each made with mode 700", () => {
    const folders = miseFolders(join(temporary(), "railpack"))
    holdFolders(folders)
    expect(mode(folders.railpack)).toBe(0o700)
    expect(mode(folders.mise)).toBe(0o700)
  })

  test("a folder of the user's own that others can open is closed, with no line", () => {
    const folders = miseFolders(join(temporary(), "railpack"))
    mkdirSync(folders.mise, { recursive: true })
    chmodSync(folders.railpack, 0o755)
    chmodSync(folders.mise, 0o777)
    holdFolders(folders)
    expect(mode(folders.railpack)).toBe(0o700)
    expect(mode(folders.mise)).toBe(0o700)
  })

  test("a link stops with I32 naming it, and what it leads to is not touched", () => {
    const at = temporary()
    const elsewhere = join(at, "elsewhere")
    mkdirSync(elsewhere, { mode: 0o755 })
    chmodSync(elsewhere, 0o755)
    const folders = miseFolders(join(at, "railpack"))
    symlinkSync(elsewhere, folders.railpack)
    expect(stopOf(() => holdFolders(folders))).toEqual({
      id: "I32",
      path: folders.railpack,
      fault: "link",
    })
    expect(mode(elsewhere)).toBe(0o755)
    expect(readdirSync(elsewhere)).toEqual([])
  })

  test("mise's folder a link, after Railpack's folder was held: I32 names mise's", () => {
    const at = temporary()
    const folders = miseFolders(join(at, "railpack"))
    mkdirSync(folders.railpack)
    symlinkSync(at, folders.mise)
    expect(stopOf(() => holdFolders(folders))).toEqual({
      id: "I32",
      path: folders.mise,
      fault: "link",
    })
  })

  test("a file in its place is I32's form for not a folder", () => {
    const folders = miseFolders(join(temporary(), "railpack"))
    writeFileSync(folders.railpack, "")
    expect(stopOf(() => holdFolders(folders))).toEqual({
      id: "I32",
      path: folders.railpack,
      fault: "not_a_folder",
    })
  })

  test("another user's folder, or another user's link, is I32's form for another user's", () => {
    const at = temporary()
    const folders = miseFolders(join(at, "railpack"))
    mkdirSync(folders.mise, { recursive: true })
    expect(stopOf(() => holdFolders(folders, uid + 1))).toEqual({
      id: "I32",
      path: folders.railpack,
      fault: "another_user",
    })
    rmSync(folders.railpack, { recursive: true })
    symlinkSync(at, folders.railpack)
    expect(stopOf(() => holdFolders(folders, uid + 1))).toMatchObject({
      fault: "another_user",
    })
  })
})

describe("clearMiseFolder (steps 3 and 7)", () => {
  test("every entry but the program goes, never through a link", () => {
    const at = temporary()
    const folder = join(at, "mise")
    const outside = join(at, "outside")
    mkdirSync(join(folder, "cache/node"), { recursive: true })
    mkdirSync(outside)
    writeFileSync(join(outside, "kept.txt"), "not mise's")
    writeFileSync(join(folder, NAME), BYTES)
    writeFileSync(join(folder, "cache/node/remote_versions.msgpack"), "x")
    writeFileSync(join(folder, "lock"), "")
    symlinkSync(outside, join(folder, "state"))
    symlinkSync(join(outside, "kept.txt"), join(folder, "config.toml"))
    expect(clearMiseFolder(folder, NAME)).toBe("cleared")
    expect(readdirSync(folder)).toEqual([NAME])
    expect(readFileSync(join(outside, "kept.txt"), "utf8")).toBe("not mise's")
  })

  test("a folder that cannot be read is not cleared", () => {
    expect(clearMiseFolder(join(temporary(), "none"), NAME)).toBe("unreadable")
  })

  test("an entry that cannot be removed is left, and said so (I40's case); the rest go", () => {
    const folder = temporary()
    const stuck = join(folder, "state")
    mkdirSync(stuck)
    writeFileSync(join(stuck, "lock"), "")
    writeFileSync(join(folder, "cache"), "x")
    chmodSync(stuck, 0o500)
    try {
      expect(clearMiseFolder(folder, NAME)).toBe("left")
      expect(readdirSync(folder)).toEqual(["state"])
    } finally {
      chmodSync(stuck, 0o700)
    }
  })
})

describe("placeMise (step 4)", () => {
  test("nothing there: the checked bytes written, mode 700, under the program's name only", () => {
    const folder = temporary()
    const placed = placeMise(folder, MISE)
    expect(placed.path).toBe(join(folder, NAME))
    expect(new Uint8Array(readFileSync(placed.path))).toEqual(BYTES)
    expect(mode(placed.path)).toBe(0o700)
    expect(readdirSync(folder)).toEqual([NAME])
  })

  test("the pin's program already there, of the user's own, is kept as it is, closed to others", () => {
    const folder = temporary()
    writeFileSync(join(folder, NAME), BYTES, { mode: 0o755 })
    const before = lstatSync(join(folder, NAME)).ino
    const placed = placeMise(folder, MISE)
    expect(placed.ino).toBe(before)
    expect(mode(placed.path)).toBe(0o700)
  })

  test("another program there, a link or a folder, is replaced by the checked bytes; a link's target is not touched", () => {
    const folder = temporary()
    writeFileSync(join(folder, NAME), "a mise Railpack downloaded")
    expect(new Uint8Array(readFileSync(placeMise(folder, MISE).path))).toEqual(
      BYTES
    )
    const target = join(temporary(), "target")
    writeFileSync(target, "elsewhere")
    rmSync(join(folder, NAME))
    symlinkSync(target, join(folder, NAME))
    const placed = placeMise(folder, MISE)
    expect(lstatSync(placed.path).isFile()).toBe(true)
    expect(readFileSync(target, "utf8")).toBe("elsewhere")
    rmSync(join(folder, NAME))
    mkdirSync(join(folder, NAME, "inside"), { recursive: true })
    expect(lstatSync(placeMise(folder, MISE).path).isFile()).toBe(true)
  })

  test("a file of another user's there is replaced, never kept", () => {
    const folder = temporary()
    writeFileSync(join(folder, NAME), BYTES)
    const before = lstatSync(join(folder, NAME)).ino
    expect(placeMise(folder, MISE, uid + 1).ino).not.toBe(before)
  })

  test("what stands at the program's name and cannot be removed: I40, nothing written", () => {
    const folder = temporary()
    const stuck = join(folder, NAME)
    mkdirSync(stuck)
    writeFileSync(join(stuck, "inside"), "an earlier run's")
    chmodSync(stuck, 0o500)
    try {
      expect(stopOf(() => placeMise(folder, MISE))).toEqual({ id: "I40" })
      expect(readdirSync(folder)).toEqual([NAME])
    } finally {
      chmodSync(stuck, 0o700)
    }
  })
})

describe("the watch and the hash after (steps 5 and 6)", () => {
  test("as placed: same; written over: changed; removed: gone", () => {
    const folder = temporary()
    const placed = placeMise(folder, MISE)
    expect(lookAtPlaced(placed)).toBe("same")
    expect(placedAfter(placed, MISE)).toBe("same")
    writeFileSync(placed.path, "another mise")
    expect(lookAtPlaced(placed)).toBe("changed")
    expect(placedAfter(placed, MISE)).toBe("changed")
    rmSync(placed.path)
    expect(lookAtPlaced(placed)).toBe("gone")
    expect(placedAfter(placed, MISE)).toBe("gone")
  })

  test("the same bytes put back under another file are still the pin's after the run", () => {
    const folder = temporary()
    const placed = placeMise(folder, MISE)
    rmSync(placed.path)
    writeFileSync(placed.path, BYTES)
    expect(lookAtPlaced(placed)).toBe("changed")
    expect(placedAfter(placed, MISE)).toBe("same")
  })

  test("the watch says a change once, and stops", async () => {
    const folder = temporary()
    const placed = placeMise(folder, MISE)
    const seen: string[] = []
    const stop = watchPlaced(placed, (state) => seen.push(state), 10)
    await Bun.sleep(40)
    expect(seen).toEqual([])
    rmSync(placed.path)
    await Bun.sleep(60)
    writeFileSync(placed.path, BYTES)
    await Bun.sleep(40)
    stop()
    expect(seen).toEqual(["gone"])
    expect(existsSync(placed.path)).toBe(true)
    expect(statSync(placed.path).size).toBe(BYTES.length)
  })
})
