/**
 * mise's part of Railpack's pin (specs/016-build-from-source,
 * research/step2-decisions.md, pick 1; T216): `downloads.mise`, the program
 * `railpack prepare` would download with no checksum (R16), which zekno
 * fetches and checks itself. The strict reader of src/railpack/release.ts
 * reads each field to its bound, with the test pin of test-pin.ts.
 */
import { describe, expect, test } from "bun:test"

import {
  MISE_ENTRY,
  MISE_FOLDER,
  MISE_PLATFORMS,
  MISE_PROGRAM_LIMIT,
  MISE_VERSION,
  miseArchiveName,
  miseArchiveUrl,
  miseProgramName,
  RAILPACK_ARCHIVE_LIMIT,
  RAILPACK_SYSTEMS,
  RailpackReleaseSchema,
} from "../../src/railpack/release"
import { digest, hex, reads, testPin } from "./test-pin"

describe("downloads.mise in the pin's strict schema (pick 1, T216)", () => {
  test("reads the test pin's mise", () => {
    const pin = RailpackReleaseSchema.parse(testPin())
    expect(pin.downloads.mise.version).toBe("2026.11.12")
    expect(Object.keys(pin.downloads.mise.files)).toEqual([...RAILPACK_SYSTEMS])
  })

  test("downloads: mise and nothing else, as the list it was before is no longer read (step2-decisions.md, pick 1)", () => {
    /** The test pin with `downloads` set whole to `value`. */
    const withDownloads = (value: unknown) =>
      reads((pin) => ((pin as Record<string, unknown>).downloads = value))
    expect(withDownloads({})).toBe(false)
    expect(withDownloads([])).toBe(false)
    expect(
      withDownloads([
        {
          url: "https://github.com/jdx/mise/releases/download/v2026.11.12/mise-v2026.11.12-linux-x64-musl.tar.gz",
          size: 1000,
          sha256: hex("7"),
        },
      ])
    ).toBe(false)
    expect(
      reads((pin) => (pin.downloads.node = { ...pin.downloads.mise }))
    ).toBe(false)
    expect(reads((pin) => (pin.downloads.mise.url = "x"))).toBe(false)
    for (const key of ["version", "files"])
      expect({
        key,
        read: reads((pin) => delete pin.downloads.mise[key]),
      }).toEqual({ key, read: false })
  })

  test("mise: a file for each of the four systems, each key of each file needed, no other key", () => {
    for (const system of RAILPACK_SYSTEMS)
      expect({
        system,
        read: reads((pin) => delete pin.downloads.mise.files[system]),
      }).toEqual({ system, read: false })
    expect(
      reads(
        (pin) =>
          (pin.downloads.mise.files["windows-x64"] = {
            ...pin.downloads.mise.files["linux-x64"],
          })
      )
    ).toBe(false)
    for (const key of [
      "name",
      "size",
      "sha256",
      "entry",
      "program",
      "programSize",
    ])
      expect({
        key,
        read: reads(
          (pin) => delete pin.downloads.mise.files["darwin-x64"]![key]
        ),
      }).toEqual({ key, read: false })
    expect(
      reads((pin) => (pin.downloads.mise.files["darwin-x64"]!.url = "x"))
    ).toBe(false)
  })

  test("mise's version: the CalVer form mise tags, no v, no pre-release, no leading zero", () => {
    expect(MISE_VERSION.test("2026.11.12")).toBe(true)
    /** The test pin with mise's version and its files' names set to `version`. */
    const withVersion = (version: string) =>
      reads((pin) => {
        pin.downloads.mise.version = version
        for (const system of RAILPACK_SYSTEMS)
          pin.downloads.mise.files[system]!.name = miseArchiveName(
            system,
            version
          )
      })
    for (const version of ["2026.1.0", "2099.12.999", "2000.9.1"])
      expect({ version, read: withVersion(version) }).toEqual({
        version,
        read: true,
      })
    for (const version of [
      "v2026.11.12",
      "2026.11",
      "2026.13.1",
      "2026.0.1",
      "2026.01.1",
      "2026.11.012",
      "2026.11.1000",
      "26.11.12",
      "1999.11.12",
      "2026.11.12-rc.1",
      "latest",
    ])
      expect({ version, read: withVersion(version) }).toEqual({
        version,
        read: false,
      })
  })

  test("each mise file's name is its system's archive of mise's version, the form Railpack forms it", () => {
    expect(MISE_PLATFORMS).toEqual({
      "darwin-arm64": "macos-arm64",
      "darwin-x64": "macos-x64",
      "linux-arm64": "linux-arm64-musl",
      "linux-x64": "linux-x64-musl",
    })
    expect(miseArchiveName("linux-x64", "2026.11.12")).toBe(
      "mise-v2026.11.12-linux-x64-musl.tar.gz"
    )
    expect(
      miseArchiveUrl("2026.11.12", "mise-v2026.11.12-macos-arm64.tar.gz")
    ).toBe(
      "https://github.com/jdx/mise/releases/download/v2026.11.12/mise-v2026.11.12-macos-arm64.tar.gz"
    )
    expect(miseProgramName("2026.11.12")).toBe("mise-2026.11.12")
    expect(MISE_FOLDER).toBe("/tmp/railpack/mise")
    // Another system's, another version's, the glibc build, another form, a path, a bare program.
    for (const name of [
      "mise-v2026.11.12-linux-arm64-musl.tar.gz",
      "mise-v2026.11.13-linux-x64-musl.tar.gz",
      "mise-v2026.11.12-linux-x64.tar.gz",
      "mise-v2026.11.12-linux-x64-musl.tar.xz",
      "mise-v2026.11.12-linux-x64-musl.tar.zst",
      "../mise-v2026.11.12-linux-x64-musl.tar.gz",
      "mise-v2026.11.12-linux-x64-musl",
    ])
      expect({
        name,
        read: reads(
          (pin) => (pin.downloads.mise.files["linux-x64"]!.name = name)
        ),
      }).toEqual({ name, read: false })
  })

  test("mise's entry is the one Railpack takes, mise/bin/mise, and no other", () => {
    expect(MISE_ENTRY).toBe("mise/bin/mise")
    for (const entry of [
      "bin/mise",
      "./mise/bin/mise",
      "mise/bin/mise/",
      "mise",
      "",
    ])
      expect({
        entry,
        read: reads(
          (pin) => (pin.downloads.mise.files["darwin-arm64"]!.entry = entry)
        ),
      }).toEqual({ entry, read: false })
  })

  test("mise's sizes: the archive to the archive bound, the program to the program bound", () => {
    expect(MISE_PROGRAM_LIMIT).toBe(512 * 1024 * 1024)
    for (const [key, limit] of [
      ["size", RAILPACK_ARCHIVE_LIMIT],
      ["programSize", MISE_PROGRAM_LIMIT],
    ] as const) {
      for (const size of [0, -1, 1.5, limit + 1, "15000000", null])
        expect({
          key,
          size,
          read: reads(
            (pin) => (pin.downloads.mise.files["linux-arm64"]![key] = size)
          ),
        }).toEqual({ key, size, read: false })
      expect(
        reads((pin) => (pin.downloads.mise.files["linux-arm64"]![key] = limit))
      ).toBe(true)
    }
  })

  test("mise's checksums: 64 lowercase hex characters, for the archive and the program inside", () => {
    for (const key of ["sha256", "program"])
      for (const value of [hex("A"), "a".repeat(63), digest("a"), null])
        expect({
          key,
          value,
          read: reads(
            (pin) => (pin.downloads.mise.files["darwin-x64"]![key] = value)
          ),
        }).toEqual({ key, value, read: false })
  })
})
