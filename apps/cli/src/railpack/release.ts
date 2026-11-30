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

/** A program `railpack prepare` downloads, as check R16 finds it (T218): its address, size and checksum. */
const DownloadSchema = z.strictObject({
  url: z
    .string()
    .max(2048)
    .refine((text) => {
      if (!URL.canParse(text)) return false
      const url = new URL(text)
      return (
        url.protocol === "https:" &&
        url.port === "" &&
        url.username === "" &&
        url.password === "" &&
        HOST.test(url.hostname)
      )
    }, "not an HTTPS address"),
  size: SIZE,
  sha256: SHA256,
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
    downloads: z.array(DownloadSchema).max(16),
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
    if (!sortedOnce(pin.downloads, (download) => download.url))
      fault("not sorted by address, or one twice", ["downloads"])
  })

/** Railpack's pin, as the strict schema reads it. */
export type RailpackRelease = z.infer<typeof RailpackReleaseSchema>
export type RailpackFile = RailpackRelease["files"][RailpackSystem]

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
