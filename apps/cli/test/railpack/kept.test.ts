/**
 * Railpack and mise kept on this machine (specs/016-build-from-source,
 * contracts/cli.md CL10, "The fetch" and "The check"; FR-052 to FR-054;
 * tasks T236; pick 1), with a stand-in release (a fetch that answers with
 * archives made here) and a temporary profile folder, never `~/.zekno`:
 * each program fetched once, checked and kept mode 700, then used from its
 * kept copy; a mismatch, a redirect to another host, an oversize answer and
 * a changed copy each said by their row.
 */
import { describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import {
  keptPaths,
  keptState,
  readyTools,
  toolsFolder,
  type ToolsSay,
} from "../../src/railpack/kept"
import { RailpackStop, type RailpackLine } from "../../src/railpack/lines"
import type { RailpackRelease } from "../../src/railpack/release"
import {
  archiveOf,
  miseUrl,
  railpackUrl,
  releaseFetch,
  sha256,
  standInRelease,
} from "./stand-ins"

const SYSTEM = "linux-x64" as const
const home = () => mkdtempSync(join(tmpdir(), "zekno-kept-"))
const mode = (path: string) => statSync(path).mode & 0o777

/** What a run said, in order: each line, a step by its line and `done` once its work ended. */
function recorder(): { say: ToolsSay; said: (RailpackLine | "done")[] } {
  const said: (RailpackLine | "done")[] = []
  return {
    said,
    say: {
      step: async (line, work) => {
        said.push(line)
        const result = await work()
        said.push("done")
        return result
      },
      line: (line) => said.push(line),
    },
  }
}

/** The stop a promise rejects with, by its line. */
async function stopOf(promise: Promise<unknown>): Promise<RailpackLine> {
  try {
    await promise
  } catch (error) {
    if (error instanceof RailpackStop) return error.line
    throw error
  }
  throw new Error("it did not stop")
}

describe("readyTools (T236)", () => {
  test("with nothing kept: Railpack, then mise, each fetched once, checked and kept mode 700, with I5 and I6", async () => {
    const release = await standInRelease()
    const { fetch, asked } = releaseFetch(release.files)
    const at = home()
    const { say, said } = recorder()
    const ready = await readyTools(
      { home: at, fetch },
      { pin: release.pin, system: SYSTEM, say }
    )
    const paths = keptPaths(at, release.pin, SYSTEM)
    expect(said).toEqual([
      { id: "I5", program: "railpack", version: "1.2.3" },
      "done",
      {
        id: "I6",
        program: "railpack",
        version: "1.2.3",
        bytes: release.pin.files[SYSTEM].size,
      },
      { id: "I5", program: "mise", version: "2026.11.12" },
      "done",
      {
        id: "I6",
        program: "mise",
        version: "2026.11.12",
        bytes: release.pin.downloads.mise.files[SYSTEM].size,
      },
    ])
    expect(
      asked.filter((url) => url.startsWith("https://github.com/"))
    ).toEqual([railpackUrl(release.pin, SYSTEM), miseUrl(release.pin, SYSTEM)])
    expect(ready.railpack).toBe(paths.railpack)
    expect(paths.railpack).toBe(
      join(at, "tools/railpack/1.2.3/linux-x64/railpack")
    )
    expect(paths.mise).toBe(
      join(at, "tools/railpack/1.2.3/linux-x64/mise-2026.11.12")
    )
    expect(new Uint8Array(readFileSync(paths.railpack))).toEqual(
      new Uint8Array(release.railpack[SYSTEM])
    )
    expect(new Uint8Array(readFileSync(paths.mise))).toEqual(
      new Uint8Array(release.mise[SYSTEM])
    )
    expect(ready.mise).toEqual({
      version: "2026.11.12",
      sha256: sha256(release.mise[SYSTEM]),
      bytes: release.mise[SYSTEM],
    })
    for (const path of [paths.railpack, paths.mise])
      expect(mode(path)).toBe(0o700)
    for (const folder of [
      join(at, "tools"),
      join(at, "tools/railpack"),
      join(at, "tools/railpack/1.2.3"),
      toolsFolder(at, release.pin, SYSTEM),
    ])
      expect(mode(folder)).toBe(0o700)
    // Only the two programs: no temporary file, no archive.
    expect(readdirSync(toolsFolder(at, release.pin, SYSTEM)).sort()).toEqual([
      "mise-2026.11.12",
      "railpack",
    ])
    expect(keptState(at, release.pin, SYSTEM)).toEqual({
      railpack: "verified",
      mise: "verified",
    })
  })

  test("once kept, nothing is fetched and nothing is said", async () => {
    const release = await standInRelease()
    const at = home()
    await readyTools(
      { home: at, fetch: releaseFetch(release.files).fetch },
      { pin: release.pin, system: SYSTEM }
    )
    const { fetch, asked } = releaseFetch(release.files)
    const { say, said } = recorder()
    const ready = await readyTools(
      { home: at, fetch },
      { pin: release.pin, system: SYSTEM, say }
    )
    expect({ asked, said }).toEqual({ asked: [], said: [] })
    expect(ready.mise.bytes).toEqual(release.mise[SYSTEM])
  })

  test("a changed copy of Railpack: I17, then a new fetch of Railpack only", async () => {
    const release = await standInRelease()
    const at = home()
    await readyTools(
      { home: at, fetch: releaseFetch(release.files).fetch },
      { pin: release.pin, system: SYSTEM }
    )
    const paths = keptPaths(at, release.pin, SYSTEM)
    writeFileSync(paths.railpack, "#!/bin/sh\necho changed\n")
    expect(keptState(at, release.pin, SYSTEM)).toEqual({
      railpack: "changed",
      mise: "verified",
    })
    const { fetch, asked } = releaseFetch(release.files)
    const { say, said } = recorder()
    await readyTools(
      { home: at, fetch },
      { pin: release.pin, system: SYSTEM, say }
    )
    expect(said.map((line) => (line === "done" ? line : line.id))).toEqual([
      "I17",
      "I5",
      "done",
      "I6",
    ])
    expect(said[0]).toEqual({ id: "I17", program: "railpack" })
    expect(asked[0]).toBe(railpackUrl(release.pin, SYSTEM))
    expect(asked.length).toBe(2)
    expect(new Uint8Array(readFileSync(paths.railpack))).toEqual(
      new Uint8Array(release.railpack[SYSTEM])
    )
  })

  test("a link in place of the kept mise is a changed copy: removed, never followed, and mise fetched again", async () => {
    const release = await standInRelease()
    const at = home()
    await readyTools(
      { home: at, fetch: releaseFetch(release.files).fetch },
      { pin: release.pin, system: SYSTEM }
    )
    const paths = keptPaths(at, release.pin, SYSTEM)
    const elsewhere = join(home(), "mise")
    writeFileSync(elsewhere, release.mise[SYSTEM])
    rmSync(paths.mise)
    symlinkSync(elsewhere, paths.mise)
    expect(keptState(at, release.pin, SYSTEM).mise).toBe("changed")
    const { say, said } = recorder()
    await readyTools(
      { home: at, fetch: releaseFetch(release.files).fetch },
      { pin: release.pin, system: SYSTEM, say }
    )
    expect(said[0]).toEqual({ id: "I17", program: "mise" })
    expect(statSync(paths.mise).isFile()).toBe(true)
    expect(existsSync(elsewhere)).toBe(true)
  })

  test("an archive that does not match the pin is I20: nothing is kept", async () => {
    const release = await standInRelease()
    const files = new Map(release.files)
    files.set(
      railpackUrl(release.pin, SYSTEM),
      await archiveOf({ railpack: "#!/bin/sh\necho not the pinned one\n" })
    )
    const at = home()
    expect(
      await stopOf(
        readyTools(
          { home: at, fetch: releaseFetch(files).fetch },
          { pin: release.pin, system: SYSTEM }
        )
      )
    ).toEqual({ id: "I20", program: "railpack", version: "1.2.3" })
    expect(readdirSync(toolsFolder(at, release.pin, SYSTEM))).toEqual([])
  })

  test("an archive that matches but whose program does not, or whose mise has another size, is I20", async () => {
    const release = await standInRelease()
    const program = pinWith(release.pin, (pin) => {
      pin.files[SYSTEM].program = "0".repeat(64)
    })
    expect(
      await stopOf(
        readyTools(
          { home: home(), fetch: releaseFetch(release.files).fetch },
          { pin: program, system: SYSTEM }
        )
      )
    ).toEqual({ id: "I20", program: "railpack", version: "1.2.3" })
    const size = pinWith(release.pin, (pin) => {
      pin.downloads.mise.files[SYSTEM].programSize += 1
    })
    const at = home()
    expect(
      await stopOf(
        readyTools(
          { home: at, fetch: releaseFetch(release.files).fetch },
          { pin: size, system: SYSTEM }
        )
      )
    ).toEqual({ id: "I20", program: "mise", version: "2026.11.12" })
    // Railpack, checked, stays kept; mise is not.
    expect(readdirSync(toolsFolder(at, size, SYSTEM))).toEqual(["railpack"])
  })

  test("an archive with no such entry is I20", async () => {
    const release = await standInRelease()
    const archive = await archiveOf({
      "bin/railpack": release.railpack[SYSTEM],
    })
    const files = new Map(release.files)
    files.set(railpackUrl(release.pin, SYSTEM), archive)
    const pin = pinWith(release.pin, (each) => {
      each.files[SYSTEM].sha256 = sha256(archive)
      each.files[SYSTEM].size = archive.length
    })
    expect(
      await stopOf(
        readyTools(
          { home: home(), fetch: releaseFetch(files).fetch },
          { pin, system: SYSTEM }
        )
      )
    ).toEqual({ id: "I20", program: "railpack", version: "1.2.3" })
  })

  test("an answer larger than the pinned size is I20", async () => {
    const release = await standInRelease()
    const pin = pinWith(release.pin, (each) => {
      each.downloads.mise.files[SYSTEM].size -= 1
    })
    expect(
      await stopOf(
        readyTools(
          { home: home(), fetch: releaseFetch(release.files).fetch },
          { pin, system: SYSTEM }
        )
      )
    ).toEqual({ id: "I20", program: "mise", version: "2026.11.12" })
  })

  test("a redirect to another host, a missing file and no fetch at all are each I21", async () => {
    const release = await standInRelease()
    const away: Parameters<typeof readyTools>[0]["fetch"] = async (url) =>
      new Response(null, {
        status: 302,
        headers: { location: `https://evil.example.com/${url.length}` },
      })
    expect(
      await stopOf(
        readyTools(
          { home: home(), fetch: away },
          { pin: release.pin, system: SYSTEM }
        )
      )
    ).toEqual({ id: "I21", program: "railpack", version: "1.2.3" })
    const files = new Map(release.files)
    files.delete(miseUrl(release.pin, SYSTEM))
    expect(
      await stopOf(
        readyTools(
          { home: home(), fetch: releaseFetch(files).fetch },
          { pin: release.pin, system: SYSTEM }
        )
      )
    ).toEqual({ id: "I21", program: "mise", version: "2026.11.12" })
    expect(
      await stopOf(
        readyTools({ home: home() }, { pin: release.pin, system: SYSTEM })
      )
    ).toEqual({ id: "I21", program: "railpack", version: "1.2.3" })
  })

  test("a fetch held past its time limit is I21", async () => {
    const release = await standInRelease()
    const never: Parameters<typeof readyTools>[0]["fetch"] = () =>
      new Promise(() => {})
    expect(
      await stopOf(
        readyTools(
          { home: home(), fetch: never },
          {
            pin: release.pin,
            system: SYSTEM,
            fetchMs: { railpack: 100, mise: 100 },
          }
        )
      )
    ).toEqual({ id: "I21", program: "railpack", version: "1.2.3" })
  })

  test("keptState reads only: missing on a new machine, and nothing written", async () => {
    const at = home()
    const { pin } = await standInRelease()
    expect(keptState(at, pin, SYSTEM)).toEqual({
      railpack: "missing",
      mise: "missing",
    })
    expect(readdirSync(at)).toEqual([])
    expect(existsSync(dirname(keptPaths(at, pin, SYSTEM).railpack))).toBe(false)
  })
})

/** A copy of `base`, changed by `change`. */
function pinWith(
  base: RailpackRelease,
  change: (pin: RailpackRelease) => void
): RailpackRelease {
  const pin = structuredClone(base)
  change(pin)
  return pin
}
