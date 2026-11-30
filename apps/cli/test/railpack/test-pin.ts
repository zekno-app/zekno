/**
 * A test pin for the tests of the pin's strict reader (release.test.ts and
 * release-mise.test.ts; specs/016-build-from-source, T215, T216), with
 * made-up checksums and digests, and the one way they change it.
 */
import { RailpackReleaseSchema } from "../../src/railpack/release"

export const hex = (c: string) => c.repeat(64)
export const digest = (c: string) => `sha256:${hex(c)}`

/** A pin as T216 writes it, with made-up checksums and digests. */
export function testPin(): Record<string, unknown> {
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
    downloads: {
      mise: {
        version: "2026.11.12",
        files: {
          "darwin-arm64": miseFile("macos-arm64", "6", "7"),
          "darwin-x64": miseFile("macos-x64", "8", "9"),
          "linux-arm64": miseFile("linux-arm64-musl", "0", "a"),
          "linux-x64": miseFile("linux-x64-musl", "b", "c"),
        },
      },
    },
  }
}

/** mise's archive for `platform` as T216 pins it, with made-up checksums. */
function miseFile(platform: string, archive: string, program: string) {
  return {
    name: `mise-v2026.11.12-${platform}.tar.gz`,
    size: 40_000_000,
    sha256: hex(archive),
    entry: "mise/bin/mise",
    program: hex(program),
    programSize: 145_000_000,
  }
}

export type Pin = ReturnType<typeof testPin> & {
  files: Record<string, Record<string, unknown>>
  frontend: Record<string, unknown>
  images: Record<string, unknown>[]
  downloads: Record<string, unknown> & {
    mise: Record<string, unknown> & {
      files: Record<string, Record<string, unknown>>
    }
  }
}

/** Whether the schema reads the test pin once `change` has altered a copy of it. */
export function reads(change: (pin: Pin) => void): boolean {
  const pin = structuredClone(testPin()) as Pin
  change(pin)
  return RailpackReleaseSchema.safeParse(pin).success
}
