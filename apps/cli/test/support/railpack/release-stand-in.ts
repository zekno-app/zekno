/**
 * A stand-in for Railpack's release on GitHub, for the release of the mise
 * it asks for (T216, pick 1), and for its registry, for the tests of pin.ts
 * (specs/016-build-from-source, T214): served by `Bun.serve`
 * on 127.0.0.1 at a free port above 1024, never 3000 or 3100. Its fetch
 * hands every request pin.ts makes, whatever the host, to the stand-in, which
 * answers by the host and path pin.ts asked for. So pin.ts checks the real
 * names (github.com, release-assets.githubusercontent.com, ghcr.io) and
 * nothing reaches the network.
 */
import {
  archiveNames,
  MISE_PLATFORMS,
  miseArchiveName,
  RAILPACK_SYSTEMS,
  type RailpackSystem,
} from "../../../src/railpack/release"
import type { Fetch } from "./fetching"

export const VERSION = "1.2.3"
export const TOKEN = "stand-in-token"
export const OCI_INDEX = "application/vnd.oci.image.index.v1+json"
const ASSETS = "release-assets.githubusercontent.com"
const DOWNLOAD = `github.com/railwayapp/railpack/releases/download/v${VERSION}`
/** The mise the stand-in's Railpack asks for, and the table pin.ts is given for it. */
export const MISE = "2026.11.12"
export const MISE_OF_STAND_IN: Readonly<Record<string, string>> = {
  [VERSION]: MISE,
}
const MISE_DOWNLOAD = `github.com/jdx/mise/releases/download/v${MISE}`
export const BUILDER = "ghcr.io/railwayapp/railpack-builder:mise-2026.11.12"
export const RUNTIME = "ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12"
export const FRONTEND = `ghcr.io/railwayapp/railpack-frontend:v${VERSION}`

/** A plan of the node fixture as Railpack writes one: an image in a step and in the deploy base. */
export const PLAN = JSON.stringify({
  steps: [
    { name: "packages:mise", inputs: [{ image: BUILDER }], commands: [] },
    { name: "build", inputs: [{ step: "packages:mise" }] },
  ],
  deploy: { base: { image: RUNTIME }, startCmd: "npm run start" },
})

export const sha256 = (bytes: Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")
const text = (value: string) => new TextEncoder().encode(value)

/** Each system's archive name in the stand-in release: the first form the pin accepts. */
export const NAMES = Object.fromEntries(
  RAILPACK_SYSTEMS.map((system) => [system, archiveNames(system, VERSION)[0]!])
) as Record<RailpackSystem, string>

/** The program inside each system's archive. */
export const PROGRAMS = Object.fromEntries(
  RAILPACK_SYSTEMS.map((system) => [
    system,
    text(`the railpack program for ${system}\n`.repeat(200)),
  ])
) as Record<RailpackSystem, Uint8Array>

/** Each system's mise archive in the stand-in release, as Railpack forms the name. */
export const MISE_NAMES = Object.fromEntries(
  RAILPACK_SYSTEMS.map((system) => [system, miseArchiveName(system, MISE)])
) as Record<RailpackSystem, string>

/** The mise program inside each system's archive. */
export const MISE_PROGRAMS = Object.fromEntries(
  RAILPACK_SYSTEMS.map((system) => [
    system,
    text(`the mise program for ${system}\n`.repeat(300)),
  ])
) as Record<RailpackSystem, Uint8Array>

/** A gzip tar of `entries`, as Railpack's release holds them. */
export async function archiveOf(
  entries: Record<string, string | Uint8Array>
): Promise<Uint8Array> {
  return new Uint8Array(
    await new Bun.Archive(entries, { compress: "gzip" }).bytes()
  )
}

/** `checksums.txt` for `assets`, as the release writes it: `<sha256>  <name>`; mise's `SHASUMS256.txt` with `./`. */
export function checksumsOf(
  assets: ReadonlyMap<string, Uint8Array>,
  prefix = ""
): string {
  return [...assets]
    .map(([name, bytes]) => `${sha256(bytes)}  ${prefix}${name}\n`)
    .join("")
}

/** mise's archive of `program`, as mise's release holds it: the program in mise/bin, and more beside it. */
export function miseArchiveOf(program: Uint8Array): Promise<Uint8Array> {
  return archiveOf({
    "mise/bin/mise": program,
    "mise/README.md": "mise\n",
    "mise/man/man1/mise.1": "the manual\n",
  })
}

/** One answer of the stand-in. */
export type Answer = (request: Request) => Response | Promise<Response>

/** A registry index naming `platforms`, made unique by `repository`. */
export function indexOf(
  repository: string,
  platforms = ["linux/amd64", "linux/arm64", "unknown/unknown"]
): Uint8Array {
  return text(
    JSON.stringify({
      schemaVersion: 2,
      mediaType: OCI_INDEX,
      manifests: platforms.map((platform) => ({
        mediaType: "application/vnd.oci.image.manifest.v1+json",
        digest: `sha256:${sha256(text(repository + platform))}`,
        size: 1,
        platform: {
          os: platform.split("/")[0],
          architecture: platform.split("/")[1],
        },
      })),
      annotations: { repository },
    })
  )
}

/** What the release and the registry hold; a test changes any part before it runs pin.ts. */
export type World = {
  /** The release's files by name; `checksums.txt` is made from the others unless set here. */
  assets: Map<string, Uint8Array>
  /** Where github.com sends the download of a file. */
  redirect: (name: string) => string
  /** mise's release files by name; `SHASUMS256.txt` is made from the others unless set here. */
  miseAssets: Map<string, Uint8Array>
  /** Where github.com sends the download of one of mise's files. */
  miseRedirect: (name: string) => string
  /** The registry's indexes, by `<repository>:<tag>` under ghcr.io; one kept with no tag, by `<repository>@sha256:<hex>`. */
  indexes: Map<string, Uint8Array>
  /** Answers a test adds, by `<host><path>`; they come first. */
  routes: Map<string, Answer>
}

/** A release with a file for each system and some it does not need, and a registry with the frontend and the plan's two images. */
export async function newWorld(): Promise<World> {
  const assets = new Map<string, Uint8Array>()
  for (const system of RAILPACK_SYSTEMS)
    assets.set(
      NAMES[system],
      await archiveOf({ railpack: PROGRAMS[system], LICENSE: "MIT\n" })
    )
  assets.set(`railpack-v${VERSION}-x86_64-pc-windows-msvc.zip`, text("zip"))
  assets.set("source.tar.gz", text("source"))
  // As mise's release: each program bare and in archives of three forms, and builds zekno does not take.
  const miseAssets = new Map<string, Uint8Array>()
  for (const system of RAILPACK_SYSTEMS) {
    const bare = `mise-v${MISE}-${MISE_PLATFORMS[system]}`
    miseAssets.set(bare, MISE_PROGRAMS[system])
    miseAssets.set(
      MISE_NAMES[system],
      await miseArchiveOf(MISE_PROGRAMS[system])
    )
    miseAssets.set(`${bare}.tar.xz`, text("xz"))
  }
  miseAssets.set(`mise-v${MISE}-linux-x64.tar.gz`, text("glibc"))
  miseAssets.set(`mise-v${MISE}-windows-x64.zip`, text("zip"))
  const indexes = new Map<string, Uint8Array>()
  for (const tag of [FRONTEND, BUILDER, RUNTIME]) {
    const key = tag.slice("ghcr.io/".length)
    indexes.set(key, indexOf(key))
  }
  return {
    assets,
    redirect: (name) =>
      `https://${ASSETS}/github-production-release-asset/1/${name}?sp=r`,
    miseAssets,
    miseRedirect: (name) =>
      `https://${ASSETS}/github-production-release-asset/2/${name}?sp=r`,
    indexes,
    routes: new Map(),
  }
}

/** The answer for `<host><path>` in `world`. */
async function answer(
  world: World,
  where: string,
  request: Request
): Promise<Response> {
  const added = world.routes.get(where)
  if (added) return added(request)
  const latest = "github.com/railwayapp/railpack/releases/latest/download/"
  if (where.startsWith(latest))
    return Response.redirect(
      `https://${DOWNLOAD}/${where.slice(latest.length)}`,
      302
    )
  if (where.startsWith(`${DOWNLOAD}/`))
    return Response.redirect(world.redirect(where.split("/").pop()!), 302)
  if (where.startsWith(`${MISE_DOWNLOAD}/`))
    return Response.redirect(world.miseRedirect(where.split("/").pop()!), 302)
  const asset = `${ASSETS}/github-production-release-asset/1/`
  if (where.startsWith(asset)) {
    const name = where.slice(asset.length)
    const bytes =
      name === "checksums.txt" && !world.assets.has(name)
        ? text(checksumsOf(world.assets))
        : world.assets.get(name)
    return bytes
      ? new Response(bytes)
      : new Response("not found", { status: 404 })
  }
  const miseAsset = `${ASSETS}/github-production-release-asset/2/`
  if (where.startsWith(miseAsset)) {
    const name = where.slice(miseAsset.length)
    const bytes =
      name === "SHASUMS256.txt" && !world.miseAssets.has(name)
        ? text(checksumsOf(world.miseAssets, "./"))
        : world.miseAssets.get(name)
    return bytes
      ? new Response(bytes)
      : new Response("not found", { status: 404 })
  }
  if (where === "ghcr.io/token")
    return Response.json({ token: TOKEN, expires_in: 300 })
  const manifest = /^ghcr\.io\/v2\/(.+)\/manifests\/([^/]+)$/.exec(where)
  if (manifest) {
    const repository = manifest[1]!
    if (request.headers.get("authorization") !== `Bearer ${TOKEN}`)
      return new Response("", {
        status: 401,
        headers: {
          "www-authenticate": `Bearer realm="https://ghcr.io/token",service="ghcr.io",scope="repository:${repository}:pull"`,
        },
      })
    // By a tag, or by a digest, under which a registry keeps an index no tag names any more.
    const index = world.indexes.get(
      `${repository}${manifest[2]!.startsWith("sha256:") ? "@" : ":"}${manifest[2]}`
    )
    return index
      ? new Response(index, {
          headers: {
            "content-type": OCI_INDEX,
            "docker-content-digest": `sha256:${sha256(index)}`,
          },
        })
      : new Response("unknown", { status: 404 })
  }
  return new Response("not found", { status: 404 })
}

/** What pin.ts asked for: each request, with what it sent. */
export type Asked = {
  url: string
  redirect: RequestInit["redirect"]
  authorization: string | null
}

/** Serves `world` (a test may swap it with `use`); its fetch is the one pin.ts gets. */
export function standIn(first: World) {
  let world = first
  let server: ReturnType<typeof Bun.serve>
  const fetchAnswer = (request: Request) => {
    const url = new URL(request.url)
    return answer(world, url.pathname.slice(1), request)
  }
  // A free port above 1024 chosen by the system; never 3000 or 3100.
  for (;;) {
    server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: fetchAnswer })
    if (server.port! > 1024 && server.port !== 3000 && server.port !== 3100)
      break
    server.stop(true)
  }
  const asked: Asked[] = []
  const viaStandIn: Fetch = (url, init) => {
    asked.push({
      url: url.href,
      redirect: init.redirect,
      authorization: new Headers(init.headers).get("authorization"),
    })
    return fetch(
      `http://127.0.0.1:${server.port}/${url.host}${url.pathname}${url.search}`,
      init
    )
  }
  return {
    fetch: viaStandIn,
    asked,
    port: server.port!,
    use: (next: World) => {
      world = next
      asked.length = 0
    },
    stop: () => server.stop(true),
  }
}
