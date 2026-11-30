/**
 * The pinned `railpack` program from the kept archives (kept-program.ts;
 * specs/016-build-from-source, T217): the committed pin read by the strict
 * reader, the archive and the program each checked against it, and the
 * folder named by ZEKNO_RAILPACK_ARCHIVES. Archives are made here; nothing
 * is fetched or run.
 */
import { afterAll, describe, expect, test } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { RailpackRelease } from "../../../src/railpack/release"
import {
  ARCHIVES_VARIABLE,
  archivesFolder,
  committedPin,
  keptMise,
  keptProgram,
  linuxSystem,
} from "./kept-program"
import { archiveOf, miseArchiveOf, sha256 } from "./release-stand-in"

const folders: string[] = []
afterAll(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true })
})
const tempFolder = () => {
  const folder = mkdtempSync(join(tmpdir(), "zekno-railpack-kept-"))
  folders.push(folder)
  return folder
}

const NAME = "railpack-v0.44.0-x86_64-unknown-linux-musl.tar.gz"
const PROGRAM = new TextEncoder().encode("#!/bin/sh\necho a railpack\n")

/** A folder holding one archive, and a pin naming it as `overrides` say. */
async function kept(
  entries: Record<string, string | Uint8Array> = { railpack: PROGRAM },
  overrides: Partial<{ size: number; sha256: string; program: string }> = {}
) {
  const archive = await archiveOf({ ...entries, LICENSE: "MIT\n" })
  const folder = tempFolder()
  writeFileSync(join(folder, NAME), archive)
  const pin = {
    files: {
      "linux-x64": {
        name: NAME,
        size: archive.length,
        sha256: sha256(archive),
        program: sha256(PROGRAM),
        ...overrides,
      },
    },
  } as unknown as RailpackRelease
  return { folder, pin, archive }
}

describe("keptProgram", () => {
  test("gives the program of an archive whose bytes and program are the pin's", async () => {
    const { folder, pin } = await kept()
    const got = await keptProgram(folder, "linux-x64", pin)
    expect(got).toEqual({
      system: "linux-x64",
      archive: NAME,
      bytes: PROGRAM,
      sha256: sha256(PROGRAM),
    })
  })

  test("an archive not the pinned one is never opened", async () => {
    const { folder, pin, archive } = await kept(undefined, {
      sha256: "0".repeat(64),
    })
    await expect(keptProgram(folder, "linux-x64", pin)).rejects.toThrow(
      `the kept archive ${NAME} is not the pinned one: ${archive.length} bytes, SHA-256 ${sha256(archive)}; the pin says ${archive.length} bytes, ${"0".repeat(64)}`
    )
  })

  test("an archive longer than the pin's size is not read whole", async () => {
    const { folder, pin, archive } = await kept(undefined, { size: 10 })
    await expect(keptProgram(folder, "linux-x64", pin)).rejects.toThrow(
      `${archive.length} bytes, more than 10`
    )
  })

  test("a program whose hash is not the pin's", async () => {
    const { folder, pin } = await kept({ railpack: "another program" })
    await expect(keptProgram(folder, "linux-x64", pin)).rejects.toThrow(
      `the railpack program in ${NAME} has SHA-256 ${sha256(new TextEncoder().encode("another program"))}; the pin says ${sha256(PROGRAM)}`
    )
  })

  test("an archive not in the folder", async () => {
    const { pin } = await kept()
    const empty = tempFolder()
    await expect(keptProgram(empty, "linux-x64", pin)).rejects.toThrow(
      `the kept archive ${NAME} cannot be read in ${empty} (${ARCHIVES_VARIABLE})`
    )
  })
})

describe("keptMise (pick 1)", () => {
  const MISE_NAME = "mise-v2026.11.12-linux-x64-musl.tar.gz"
  const MISE = new TextEncoder().encode("#!/bin/sh\necho mise\n")

  /** A folder holding one mise archive, and a pin naming it as `overrides` say. */
  async function keptOfMise(
    archive: Uint8Array,
    overrides: Partial<{
      size: number
      sha256: string
      program: string
      programSize: number
    }> = {}
  ) {
    const folder = tempFolder()
    writeFileSync(join(folder, MISE_NAME), archive)
    const pin = {
      downloads: {
        mise: {
          version: "2026.11.12",
          files: {
            "linux-x64": {
              name: MISE_NAME,
              size: archive.length,
              sha256: sha256(archive),
              entry: "mise/bin/mise",
              program: sha256(MISE),
              programSize: MISE.length,
              ...overrides,
            },
          },
        },
      },
    } as unknown as RailpackRelease
    return { folder, pin }
  }

  test("gives mise/bin/mise of an archive whose bytes and program are the pin's, with mise's version", async () => {
    const { folder, pin } = await keptOfMise(await miseArchiveOf(MISE))
    expect(await keptMise(folder, "linux-x64", pin)).toEqual({
      system: "linux-x64",
      archive: MISE_NAME,
      version: "2026.11.12",
      bytes: MISE,
      sha256: sha256(MISE),
    })
  })

  test("an archive not the pinned one is never opened", async () => {
    const archive = await miseArchiveOf(MISE)
    const { folder, pin } = await keptOfMise(archive, {
      sha256: "0".repeat(64),
    })
    await expect(keptMise(folder, "linux-x64", pin)).rejects.toThrow(
      `the kept archive ${MISE_NAME} is not the pinned one: ${archive.length} bytes, SHA-256 ${sha256(archive)}; the pin says ${archive.length} bytes, ${"0".repeat(64)}`
    )
  })

  test("a program whose hash or size is not the pin's", async () => {
    const other = new TextEncoder().encode("another mise")
    const { folder, pin } = await keptOfMise(await miseArchiveOf(other))
    await expect(keptMise(folder, "linux-x64", pin)).rejects.toThrow(
      `the mise program in ${MISE_NAME} has SHA-256 ${sha256(other)} and ${other.length} bytes; the pin says ${sha256(MISE)} and ${MISE.length} bytes`
    )
    const sized = await keptOfMise(await miseArchiveOf(MISE), {
      programSize: MISE.length + 1,
    })
    await expect(
      keptMise(sized.folder, "linux-x64", sized.pin)
    ).rejects.toThrow("the mise program in")
  })

  test("an archive whose program is not at mise/bin/mise", async () => {
    const { folder, pin } = await keptOfMise(
      await archiveOf({ "bin/mise": MISE })
    )
    await expect(keptMise(folder, "linux-x64", pin)).rejects.toThrow(
      `${MISE_NAME}: it has no mise/bin/mise entry`
    )
  })
})

describe("the pin, the folder and the system", () => {
  test("the committed pin is read by the strict reader; one it refuses throws one line", () => {
    expect(committedPin().version).toBe("0.44.0")
    expect(committedPin().downloads.mise.version).toBe("2026.11.12")
    const file = join(tempFolder(), "pin.json")
    writeFileSync(file, JSON.stringify({ version: "0.44.0" }))
    expect(() => committedPin(file)).toThrow(
      `${file}: the strict reader of railpack/release.ts refuses it`
    )
    writeFileSync(file, "not json")
    expect(() => committedPin(file)).toThrow("refuses it")
  })

  test("ZEKNO_RAILPACK_ARCHIVES names the folder; unset or empty names none", () => {
    expect(archivesFolder({ [ARCHIVES_VARIABLE]: "/kept" })).toBe("/kept")
    expect(archivesFolder({ [ARCHIVES_VARIABLE]: "" })).toBeUndefined()
    expect(archivesFolder({})).toBeUndefined()
    expect(ARCHIVES_VARIABLE).toBe("ZEKNO_RAILPACK_ARCHIVES")
  })

  test("the Linux system from uname -m", () => {
    expect(linuxSystem("x86_64\n")).toBe("linux-x64")
    expect(linuxSystem("aarch64")).toBe("linux-arm64")
    expect(() => linuxSystem("riscv64")).toThrow(
      'the processor "riscv64" has no Railpack archive in the pin'
    )
  })
})
