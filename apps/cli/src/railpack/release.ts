import { isImageRef } from "@workspace/core"
import { z } from "zod"

/**
 * Railpack's pin (specs/016-build-from-source, contracts/cli.md CL10, "The
 * pin"; data-model.md, "The Railpack plan and pins"; FR-051, FR-057; plan
 * item 1): the one Railpack version this zekno fetches, and what each of its
 * files must be. The values come from `railpack-release.json`, written at M3
 * from the records of two networks and reviewed (T216), never from the
 * download.
 *
 * The reader is strict, as version/runner-release.ts is: a key it does not
 * know, a value outside its pattern, or a file that is not its system's is
 * refused. It reads only what it is handed and never throws, so a system the
 * pin has no file for stops a Railpack build before signing (I23) and leaves
 * a folder with a Dockerfile to deploy.
 *
 * `downloads.mise` pins the mise Railpack asks for, for each of the same four
 * systems (research/step2-decisions.md, pick 1): its archive's name, size and
 * SHA-256, the entry taken from it, and that program's size and SHA-256.
 */

/** The systems a pin names, each with its archive. */
export const RAILPACK_SYSTEMS = [
  "darwin-arm64",
  "darwin-x64",
  "linux-arm64",
  "linux-x64",
] as const
export type RailpackSystem = (typeof RAILPACK_SYSTEMS)[number]

/**
 * The middle of each system's archive name,
 * `railpack-v<version>-<middle>.tar.gz`, in the order the pin tool prefers
 * them when a release has more than one. Only the first form of
 * `darwin-arm64` was seen, on 0.43.1's release (research.md, part 2); the
 * others are expected, and M3's fetch shows which the release has.
 */
export const ARCHIVE_FORMS: Readonly<
  Record<RailpackSystem, readonly string[]>
> = {
  "darwin-arm64": ["arm64-apple-darwin", "aarch64-apple-darwin"],
  "darwin-x64": ["x86_64-apple-darwin"],
  "linux-arm64": [
    "arm64-unknown-linux-musl",
    "aarch64-unknown-linux-musl",
    "arm64-unknown-linux-gnu",
    "aarch64-unknown-linux-gnu",
  ],
  "linux-x64": ["x86_64-unknown-linux-musl", "x86_64-unknown-linux-gnu"],
}

/** The largest archive a pin may name, and the most the pin tool downloads of one. */
export const RAILPACK_ARCHIVE_LIMIT = 256 * 1024 * 1024

/** A version as Railpack tags its releases, without the `v`. */
export const RAILPACK_VERSION =
  /^(?:0|[1-9][0-9]{0,3})\.(?:0|[1-9][0-9]{0,4})\.(?:0|[1-9][0-9]{0,5})$/

/** The names a system's archive may have in the release of `version`. */
export function archiveNames(
  system: RailpackSystem,
  version: string
): string[] {
  return ARCHIVE_FORMS[system].map(
    (middle) => `railpack-v${version}-${middle}.tar.gz`
  )
}

/** The frontend of `version`, by tag: the image a plan of that version is built with. */
export function frontendTag(version: string): string {
  return `ghcr.io/railwayapp/railpack-frontend:v${version}`
}

/*
 * mise, the program `railpack prepare` runs, which Railpack would download
 * itself with no checksum (R16; research/step2-decisions.md, pick 1). zekno
 * fetches and checks it instead, and places it where Railpack looks first.
 * The platforms, the address, the entry, the folder and the program's name
 * below are as Railpack 0.44.0's source forms them (`core/mise/install.go`
 * and `core/mise/mise.go`, read on 2026-12-01); the bounds are zekno's.
 */

/** mise's name for each system's build: Railpack takes the musl build on Linux. */
export const MISE_PLATFORMS: Readonly<Record<RailpackSystem, string>> = {
  "darwin-arm64": "macos-arm64",
  "darwin-x64": "macos-x64",
  "linux-arm64": "linux-arm64-musl",
  "linux-x64": "linux-x64-musl",
}

/** A version as mise tags its releases, without the `v`: year, month, then a number. */
export const MISE_VERSION =
  /^20[0-9]{2}\.(?:[1-9]|1[0-2])\.(?:0|[1-9][0-9]{0,2})$/

/** Where mise's release files are downloaded from: `<this>/v<version>/<name>`. */
export const MISE_RELEASES = "https://github.com/jdx/mise/releases/download"

/** The one entry of mise's archive Railpack takes as the program, by its exact name. */
export const MISE_ENTRY = "mise/bin/mise"

/** The largest mise program a pin may name. */
export const MISE_PROGRAM_LIMIT = 512 * 1024 * 1024

/** The fixed folder Railpack runs mise from, whatever `HOME` and `TMPDIR` it is given. */
export const MISE_FOLDER = "/tmp/railpack/mise"

/** mise's archive for `system` at `version`: `mise-v<version>-<platform>.tar.gz`. */
export function miseArchiveName(
  system: RailpackSystem,
  version: string
): string {
  return `mise-v${version}-${MISE_PLATFORMS[system]}.tar.gz`
}

/** The address of mise's release file `name` at `version`. */
export function miseArchiveUrl(version: string, name: string): string {
  return `${MISE_RELEASES}/v${version}/${name}`
}

/** The program's name in MISE_FOLDER, `mise-<version>`: a file there is run with no check. */
export function miseProgramName(version: string): string {
  return `mise-${version}`
}

const SHA256 = z.string().regex(/^[0-9a-f]{64}$/)
const DIGEST = z.string().regex(/^sha256:[0-9a-f]{64}$/)
const SIZE = z.number().int().min(1).max(RAILPACK_ARCHIVE_LIMIT)

/** A DNS name with at least one dot and a last part that starts with a letter, lowercase, no port: never an address. */
const HOST =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/

/** An image by tag and digest. Together they make a reference core reads (CO3): a named registry, a tag, the digest. */
const ImageSchema = z
  .strictObject({ tag: z.string().max(200), digest: DIGEST })
  .refine(
    ({ tag, digest }) =>
      !tag.includes("@") &&
      /:[^/]+$/.test(tag) &&
      isImageRef(`${tag}@${digest}`),
    "not a tag of a named registry"
  )

const FileSchema = z.strictObject({
  name: z.string(),
  size: SIZE,
  sha256: SHA256,
  program: SHA256,
})

/** mise's archive for one system, and the program zekno takes from it. */
const MiseFileSchema = z.strictObject({
  name: z.string(),
  size: SIZE,
  sha256: SHA256,
  entry: z.literal(MISE_ENTRY),
  program: SHA256,
  programSize: z.number().int().min(1).max(MISE_PROGRAM_LIMIT),
})

/** The programs `railpack prepare` would download (R16): mise only, at the version Railpack asks for. */
const DownloadsSchema = z.strictObject({
  mise: z.strictObject({
    version: z.string().regex(MISE_VERSION),
    files: z.strictObject({
      "darwin-arm64": MiseFileSchema,
      "darwin-x64": MiseFileSchema,
      "linux-arm64": MiseFileSchema,
      "linux-x64": MiseFileSchema,
    }),
  }),
})

/** True when `items` are in order by `key` with none twice. */
const sortedOnce = <T>(items: readonly T[], key: (item: T) => string) =>
  items.every((item, i) => i === 0 || key(items[i - 1]!) < key(item))

export const RailpackReleaseSchema = z
  .strictObject({
    version: z.string().regex(RAILPACK_VERSION),
    files: z.strictObject({
      "darwin-arm64": FileSchema,
      "darwin-x64": FileSchema,
      "linux-arm64": FileSchema,
      "linux-x64": FileSchema,
    }),
    hosts: z.array(z.string().regex(HOST)).max(8),
    frontend: ImageSchema,
    images: z.array(ImageSchema).min(1).max(16),
    downloads: DownloadsSchema,
  })
  .superRefine((pin, context) => {
    const fault = (message: string, path: (string | number)[]) =>
      context.addIssue({ code: "custom", message, path })
    for (const system of RAILPACK_SYSTEMS)
      if (!archiveNames(system, pin.version).includes(pin.files[system].name))
        fault("not this system's archive", ["files", system, "name"])
    if (
      !sortedOnce(pin.hosts, (host) => host) ||
      !pin.hosts.includes("github.com")
    )
      fault("not sorted, twice, or without github.com", ["hosts"])
    if (pin.frontend.tag !== frontendTag(pin.version))
      fault("not this version's frontend", ["frontend", "tag"])
    if (!sortedOnce(pin.images, (image) => image.tag))
      fault("not sorted by tag, or a tag twice", ["images"])
    const mise = pin.downloads.mise
    for (const system of RAILPACK_SYSTEMS)
      if (mise.files[system].name !== miseArchiveName(system, mise.version))
        fault("not this system's archive of mise", [
          "downloads",
          "mise",
          "files",
          system,
          "name",
        ])
  })

/** Railpack's pin, as the strict schema reads it. */
export type RailpackRelease = z.infer<typeof RailpackReleaseSchema>
export type RailpackFile = RailpackRelease["files"][RailpackSystem]
/** mise as the pin holds it: its version and its archive for each system. */
export type MiseRelease = RailpackRelease["downloads"]["mise"]
export type MiseFile = MiseRelease["files"][RailpackSystem]

/** The pin `value` holds, or undefined when the schema refuses it. Never throws. */
export function readRailpackRelease(
  value: unknown
): RailpackRelease | undefined {
  const read = RailpackReleaseSchema.safeParse(value)
  return read.success ? read.data : undefined
}

/**
 * The pin's file for the system zekno runs on (`process.platform` and
 * `process.arch`), or I23's id when the pin has none (FR-057): said before
 * anything is fetched, run or signed.
 */
export function railpackFileFor(
  pin: RailpackRelease,
  platform: string,
  arch: string
):
  | { system: RailpackSystem; file: RailpackFile }
  | { id: "I23"; platform: string; arch: string } {
  const system = RAILPACK_SYSTEMS.find((name) => name === `${platform}-${arch}`)
  return system === undefined
    ? { id: "I23", platform, arch }
    : { system, file: pin.files[system] }
}
