/**
 * The reader of Railpack's pin (specs/016-build-from-source, contracts/cli.md
 * CL10, "The pin"; data-model.md, "The Railpack plan and pins"; FR-051,
 * FR-057; T215), with a test pin: every rule of the strict schema, and I23
 * for a system the pin has no file for. No `railpack-release.json` exists
 * yet (T216 writes it after M3), so nothing here reads one.
 */
import { describe, expect, test } from "bun:test"

import {
  ARCHIVE_FORMS,
  archiveNames,
  frontendTag,
  RAILPACK_ARCHIVE_LIMIT,
  RAILPACK_SYSTEMS,
  RailpackReleaseSchema,
  railpackFileFor,
  readRailpackRelease,
} from "../../src/railpack/release"

const hex = (c: string) => c.repeat(64)
const digest = (c: string) => `sha256:${hex(c)}`

/** A pin as T216 would write it, with made-up checksums and digests. */
function testPin(): Record<string, unknown> {
  return {
    version: "1.2.3",
    files: {
      "darwin-arm64": {
        name: "railpack-v1.2.3-arm64-apple-darwin.tar.gz",
        size: 15_000_000,
        sha256: hex("a"),
        program: hex("b"),
      },
      "darwin-x64": {
        name: "railpack-v1.2.3-x86_64-apple-darwin.tar.gz",
        size: 16_000_000,
        sha256: hex("c"),
        program: hex("d"),
      },
      "linux-arm64": {
        name: "railpack-v1.2.3-arm64-unknown-linux-musl.tar.gz",
        size: 14_000_000,
        sha256: hex("e"),
        program: hex("f"),
      },
      "linux-x64": {
        name: "railpack-v1.2.3-x86_64-unknown-linux-musl.tar.gz",
        size: 15_500_000,
        sha256: hex("1"),
        program: hex("2"),
      },
    },
    hosts: ["github.com", "release-assets.githubusercontent.com"],
    frontend: {
      tag: "ghcr.io/railwayapp/railpack-frontend:v1.2.3",
      digest: digest("3"),
    },
    images: [
      {
        tag: "ghcr.io/railwayapp/railpack-builder:mise-2026.11.12",
        digest: digest("4"),
      },
      {
        tag: "ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12",
        digest: digest("5"),
      },
    ],
    downloads: [],
  }
}

type Pin = ReturnType<typeof testPin> & {
  files: Record<string, Record<string, unknown>>
  frontend: Record<string, unknown>
  images: Record<string, unknown>[]
}

/** Whether the schema reads the test pin once `change` has altered a copy of it. */
function reads(change: (pin: Pin) => void): boolean {
  const pin = structuredClone(testPin()) as Pin
  change(pin)
  return RailpackReleaseSchema.safeParse(pin).success
}

describe("the pin's strict schema (T215)", () => {
  test("reads the test pin", () => {
    expect(reads(() => {})).toBe(true)
    expect(readRailpackRelease(testPin())?.version).toBe("1.2.3")
  })

  test("refuses a key it does not know, at the top, in a file, in the frontend and in an image", () => {
    expect(reads((pin) => (pin.attested = true))).toBe(false)
    expect(reads((pin) => (pin.files["linux-x64"]!.url = "x"))).toBe(false)
    expect(reads((pin) => (pin.frontend.size = 1))).toBe(false)
    expect(reads((pin) => (pin.images[0]!.platform = "linux"))).toBe(false)
  })

  test("needs each of its keys", () => {
    for (const key of Object.keys(testPin()))
      expect({ key, read: reads((pin) => delete pin[key]) }).toEqual({
        key,
        read: false,
      })
    for (const key of ["name", "size", "sha256", "program"])
      expect({
        key,
        read: reads((pin) => delete pin.files["darwin-x64"]![key]),
      }).toEqual({ key, read: false })
  })

  test("the version: x.y.z, no v, no pre-release, no leading zero", () => {
    // Each with its files' names and its frontend made to match, so only the version's form is refused.
    for (const version of ["v1.2.3", "1.2", "1.2.3-rc.1", "01.2.3", "latest"])
      expect({
        version,
        read: reads((pin) => {
          pin.version = version
          for (const system of RAILPACK_SYSTEMS)
            pin.files[system]!.name = archiveNames(system, version)[0]
          pin.frontend.tag = frontendTag(version)
        }),
      }).toEqual({ version, read: false })
    expect(
      reads((pin) => {
        pin.version = "10.0.0"
        for (const system of RAILPACK_SYSTEMS)
          pin.files[system]!.name = archiveNames(system, "10.0.0")[0]
        pin.frontend.tag = frontendTag("10.0.0")
      })
    ).toBe(true)
  })

  test("a file for each of the four systems, and for no other", () => {
    expect(RAILPACK_SYSTEMS).toEqual([
      "darwin-arm64",
      "darwin-x64",
      "linux-arm64",
      "linux-x64",
    ])
    for (const system of RAILPACK_SYSTEMS)
      expect({
        system,
        read: reads((pin) => delete pin.files[system]),
      }).toEqual({ system, read: false })
    expect(
      reads((pin) => (pin.files["windows-x64"] = { ...pin.files["linux-x64"] }))
    ).toBe(false)
  })

  test("each file's name is its system's archive of this version", () => {
    for (const system of RAILPACK_SYSTEMS)
      for (const name of archiveNames(system, "1.2.3"))
        expect({
          name,
          read: reads((pin) => (pin.files[system]!.name = name)),
        }).toEqual({ name, read: true })
    expect(archiveNames("darwin-arm64", "1.2.3")[0]).toBe(
      "railpack-v1.2.3-arm64-apple-darwin.tar.gz"
    )
    expect(Object.keys(ARCHIVE_FORMS)).toEqual([...RAILPACK_SYSTEMS])
    // Another system's file, another version's file, a path.
    for (const name of [
      "railpack-v1.2.3-x86_64-apple-darwin.tar.gz",
      "railpack-v1.2.4-arm64-unknown-linux-musl.tar.gz",
      "../railpack-v1.2.3-arm64-unknown-linux-musl.tar.gz",
      "railpack-v1.2.3-arm64-unknown-linux-musl.zip",
    ])
      expect({
        name,
        read: reads((pin) => (pin.files["linux-arm64"]!.name = name)),
      }).toEqual({ name, read: false })
  })

  test("sizes: a whole number of bytes, from 1 to the archive bound", () => {
    expect(RAILPACK_ARCHIVE_LIMIT).toBe(256 * 1024 * 1024)
    for (const size of [0, -1, 1.5, RAILPACK_ARCHIVE_LIMIT + 1, "15000000"])
      expect({
        size,
        read: reads((pin) => (pin.files["linux-x64"]!.size = size)),
      }).toEqual({ size, read: false })
    expect(
      reads((pin) => (pin.files["linux-x64"]!.size = RAILPACK_ARCHIVE_LIMIT))
    ).toBe(true)
  })

  test("checksums: 64 lowercase hex characters, for the archive and the program inside", () => {
    for (const key of ["sha256", "program"])
      for (const value of [hex("A"), "a".repeat(63), digest("a"), null])
        expect({
          key,
          value,
          read: reads((pin) => (pin.files["darwin-arm64"]![key] = value)),
        }).toEqual({ key, value, read: false })
  })

  test("the download hosts: names, sorted, each once, github.com among them", () => {
    for (const hosts of [
      [],
      ["release-assets.githubusercontent.com"],
      ["release-assets.githubusercontent.com", "github.com"],
      ["github.com", "github.com"],
      ["github.com", "GitHub.example"],
      ["github.com", "objects.githubusercontent.com:443"],
      ["github.com", "127.0.0.1"],
      ["github.com", "localhost"],
    ])
      expect({
        hosts,
        read: reads((pin) => (pin.hosts = hosts)),
      }).toEqual({ hosts, read: false })
    expect(reads((pin) => (pin.hosts = ["github.com"]))).toBe(true)
  })

  test("the frontend: this version's tag, by its digest", () => {
    expect(frontendTag("1.2.3")).toBe(
      "ghcr.io/railwayapp/railpack-frontend:v1.2.3"
    )
    expect(
      reads(
        (pin) =>
          (pin.frontend.tag = "ghcr.io/railwayapp/railpack-frontend:v1.2.4")
      )
    ).toBe(false)
    for (const value of [hex("3"), "sha256:abc", "sha512:" + hex("3")])
      expect({
        value,
        read: reads((pin) => (pin.frontend.digest = value)),
      }).toEqual({ value, read: false })
  })

  test("the plan images: 1 to 16, sorted by tag, each once, each a tag of a named registry by its digest", () => {
    expect(reads((pin) => (pin.images = []))).toBe(false)
    expect(reads((pin) => pin.images.reverse())).toBe(false)
    expect(reads((pin) => pin.images.push({ ...pin.images[1]! }))).toBe(false)
    expect(
      reads(
        (pin) =>
          (pin.images = Array.from({ length: 17 }, (_, i) => ({
            tag: `ghcr.io/railwayapp/image-${String(i).padStart(2, "0")}:1`,
            digest: digest("6"),
          })))
      )
    ).toBe(false)
    expect(
      reads(
        (pin) =>
          (pin.images = Array.from({ length: 16 }, (_, i) => ({
            tag: `ghcr.io/railwayapp/image-${String(i).padStart(2, "0")}:1`,
            digest: digest("6"),
          })))
      )
    ).toBe(true)
    for (const tag of [
      "railwayapp/railpack-builder:1",
      "node:22",
      "ghcr.io/railwayapp/railpack-builder",
      `ghcr.io/railwayapp/railpack-builder@${digest("4")}`,
      "zekno.invalid/web:1",
      "ghcr.io/RailwayApp/railpack-builder:1",
    ])
      expect({
        tag,
        read: reads((pin) => (pin.images = [{ tag, digest: digest("4") }])),
      }).toEqual({ tag, read: false })
    expect(
      reads(
        (pin) =>
          (pin.images = [
            { tag: "docker.io/library/node:22", digest: digest("4") },
          ])
      )
    ).toBe(true)
  })

  test("the programs railpack prepare downloads: HTTPS addresses with a size and a checksum, sorted, each once", () => {
    const download = (url: string) => ({
      url,
      size: 1000,
      sha256: hex("7"),
    })
    expect(
      reads(
        (pin) =>
          (pin.downloads = [
            download("https://example.com/a.tar.gz"),
            download("https://example.com/b.tar.gz"),
          ])
      )
    ).toBe(true)
    for (const downloads of [
      [download("http://example.com/a.tar.gz")],
      [download("https://user:pass@example.com/a.tar.gz")],
      [download("https://example.com:8443/a.tar.gz")],
      [download("not an address")],
      [
        download("https://example.com/b.tar.gz"),
        download("https://example.com/a.tar.gz"),
      ],
      [
        download("https://example.com/a.tar.gz"),
        download("https://example.com/a.tar.gz"),
      ],
      [{ ...download("https://example.com/a.tar.gz"), size: 0 }],
      [{ ...download("https://example.com/a.tar.gz"), sha256: "7" }],
      [{ ...download("https://example.com/a.tar.gz"), name: "node" }],
    ])
      expect({
        downloads,
        read: reads((pin) => (pin.downloads = downloads)),
      }).toEqual({ downloads, read: false })
  })

  test("readRailpackRelease never throws, and gives nothing for what the schema refuses", () => {
    for (const value of [undefined, null, "1.2.3", 3, [], {}, [testPin()]])
      expect(readRailpackRelease(value)).toBeUndefined()
  })
})

describe("the system zekno runs on (FR-057, I23)", () => {
  const pin = RailpackReleaseSchema.parse(testPin())

  test("each of the four systems gets its own file", () => {
    for (const [platform, arch, system] of [
      ["darwin", "arm64", "darwin-arm64"],
      ["darwin", "x64", "darwin-x64"],
      ["linux", "arm64", "linux-arm64"],
      ["linux", "x64", "linux-x64"],
    ] as const)
      expect(railpackFileFor(pin, platform, arch)).toEqual({
        system,
        file: pin.files[system],
      })
  })

  test("a system with no file is I23's id, before anything is fetched or signed", () => {
    for (const [platform, arch] of [
      ["linux", "ia32"],
      ["linux", "arm"],
      ["linux", "s390x"],
      ["win32", "x64"],
      ["freebsd", "arm64"],
      ["android", "arm64"],
      ["darwin", "ppc64"],
    ])
      expect(railpackFileFor(pin, platform!, arch!)).toEqual({
        id: "I23",
        platform: platform!,
        arch: arch!,
      })
  })
})
