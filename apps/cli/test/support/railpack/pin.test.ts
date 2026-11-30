/**
 * The tool that establishes Railpack's pin, pin.ts (specs/016-build-from-source,
 * T214; plan item 1; contracts/cli.md CL10, "The fetch"), against a release
 * and a registry served by `Bun.serve` on 127.0.0.1 (release-stand-in.ts):
 * the record it prints, `latest`, `--keep`, and the four stops of the task,
 * each with one line. pin-bounds.test.ts holds the rest of what it refuses.
 * Nothing here reaches the network, runs Docker or runs a downloaded file.
 */
import { afterAll, beforeEach, describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  RAILPACK_SYSTEMS,
  RailpackReleaseSchema,
} from "../../../src/railpack/release"
import { pin, type PinDeps } from "./pin"
import {
  archiveOf,
  BUILDER,
  checksumsOf,
  FRONTEND,
  MISE,
  MISE_NAMES,
  MISE_OF_STAND_IN,
  MISE_PROGRAMS,
  NAMES,
  newWorld,
  PLAN,
  PROGRAMS,
  RUNTIME,
  sha256,
  standIn,
  VERSION,
  type World,
} from "./release-stand-in"

let world: World
const server = standIn(await newWorld())
const folders: string[] = []
afterAll(() => {
  server.stop()
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true })
})
beforeEach(async () => {
  world = await newWorld()
})

const tempFolder = () => {
  const folder = mkdtempSync(join(tmpdir(), "zekno-railpack-pin-"))
  folders.push(folder)
  return folder
}

/** Runs pin.ts on `world` with the plan of the node fixture. */
async function run(argv: string[], extra: Partial<PinDeps> = {}) {
  server.use(world)
  const out: string[] = []
  const err: string[] = []
  const status = await pin(argv, {
    fetch: server.fetch,
    plans: () => [{ file: "node-railpack/plan.macos.json", text: PLAN }],
    miseVersions: MISE_OF_STAND_IN,
    out: (text) => out.push(text),
    err: (text) => err.push(text),
    ...extra,
  })
  return { status, out: out.join(""), err: err.join("") }
}

/** Runs pin.ts on `world` and gives the one line it stopped with. */
async function stopLine(argv = [VERSION], extra: Partial<PinDeps> = {}) {
  const ran = await run(argv, extra)
  expect(ran.status).toBe(1)
  expect(ran.out).toBe("")
  expect(ran.err).toEndWith("\n")
  expect(ran.err.trimEnd()).not.toContain("\n")
  return ran.err.trimEnd()
}

const digestOf = (tag: string) =>
  `sha256:${sha256(world.indexes.get(tag.slice("ghcr.io/".length))!)}`

/** The record pin.ts prints for the stand-in release. */
function expected() {
  return {
    version: VERSION,
    files: Object.fromEntries(
      RAILPACK_SYSTEMS.map((system) => {
        const archive = world.assets.get(NAMES[system])!
        return [
          system,
          {
            name: NAMES[system],
            size: archive.length,
            sha256: sha256(archive),
            program: sha256(PROGRAMS[system]),
          },
        ]
      })
    ),
    hosts: ["github.com", "release-assets.githubusercontent.com"],
    frontend: { tag: FRONTEND, digest: digestOf(FRONTEND) },
    images: [BUILDER, RUNTIME].map((tag) => ({ tag, digest: digestOf(tag) })),
    downloads: {
      mise: {
        version: MISE,
        files: Object.fromEntries(
          RAILPACK_SYSTEMS.map((system) => {
            const archive = world.miseAssets.get(MISE_NAMES[system])!
            return [
              system,
              {
                name: MISE_NAMES[system],
                size: archive.length,
                sha256: sha256(archive),
                entry: "mise/bin/mise",
                program: sha256(MISE_PROGRAMS[system]),
                programSize: MISE_PROGRAMS[system].length,
              },
            ]
          })
        ),
      },
    },
  }
}

describe("pin.ts prints one record of the release (T214)", () => {
  test("in the form railpack-release.json takes, read by its strict schema", async () => {
    const ran = await run([VERSION])
    expect(ran.err).toBe("")
    expect(ran.status).toBe(0)
    expect(ran.out).toEndWith("}\n")
    const record = JSON.parse(ran.out)
    expect(record).toEqual(expected())
    expect(RailpackReleaseSchema.safeParse(record).success).toBe(true)
    expect(ran.out).toBe(`${JSON.stringify(expected(), null, 2)}\n`)
  })

  test("follows each redirect itself, lists each host it was sent to, and sends no credentials to the release", async () => {
    await run([VERSION])
    const hosts = [...new Set(server.asked.map((ask) => new URL(ask.url).host))]
    expect(hosts.sort()).toEqual([
      "ghcr.io",
      "github.com",
      "release-assets.githubusercontent.com",
    ])
    for (const ask of server.asked) expect(ask.redirect).toBe("manual")
    const release = server.asked.filter(
      (ask) => new URL(ask.url).host !== "ghcr.io"
    )
    expect(release.map((ask) => ask.authorization)).toEqual(
      release.map(() => null)
    )
    expect(
      release.filter((ask) => new URL(ask.url).host === "github.com").length
    ).toBe(10)
    expect(release.map((ask) => new URL(ask.url).pathname)).toContain(
      `/railwayapp/railpack/releases/download/v${VERSION}/checksums.txt`
    )
  })

  test("asks the registry for an index with its anonymous token only", async () => {
    await run([VERSION])
    const registry = server.asked.filter((ask) => ask.url.includes("ghcr.io"))
    const tokens = new Set(registry.map((ask) => ask.authorization))
    expect(tokens).toEqual(new Set([null, "Bearer stand-in-token"]))
    expect(
      registry.filter((ask) => ask.url.startsWith("https://ghcr.io/token"))
    ).toHaveLength(3)
  })

  test("latest: the version GitHub's redirect names, and the same record", async () => {
    const ran = await run(["latest"])
    expect(ran.err).toBe("")
    expect(ran.status).toBe(0)
    expect(JSON.parse(ran.out)).toEqual(expected())
    expect(server.asked[0]!.url).toBe(
      "https://github.com/railwayapp/railpack/releases/latest/download/checksums.txt"
    )
  })

  test("latest: a redirect that names no version, or a version not of the form, stops it", async () => {
    const latest =
      "github.com/railwayapp/railpack/releases/latest/download/checksums.txt"
    const download = "https://github.com/railwayapp/railpack/releases/download"
    for (const to of [
      "https://github.com/railwayapp/railpack",
      `${download}/v1.2.3-rc.1/checksums.txt`,
      `${download}/v1.2.3/../checksums.txt`,
      `https://objects.githubusercontent.com/railwayapp/railpack/releases/download/v1.2.3/checksums.txt`,
    ]) {
      world.routes.set(latest, () => Response.redirect(to, 302))
      expect({ to, line: await stopLine(["latest"]) }).toEqual({
        to,
        line: "latest: GitHub's redirect names no release of the form v<x.y.z>",
      })
    }
    world.routes.set(latest, () => new Response("checksums"))
    expect(await stopLine(["latest"])).toBe(
      "latest: GitHub's redirect names no release of the form v<x.y.z>"
    )
  })

  test("--keep: the four checked archives, byte for byte, not executable, and mise's four beside them", async () => {
    const parent = tempFolder()
    const keep = join(parent, "railpack-archives")
    const ran = await run([VERSION, "--keep", keep])
    expect(ran.status).toBe(0)
    expect(readdirSync(parent)).toEqual(["railpack-archives"])
    expect(readdirSync(keep).sort()).toEqual(
      RAILPACK_SYSTEMS.flatMap((system) => [
        NAMES[system],
        MISE_NAMES[system],
      ]).sort()
    )
    for (const system of RAILPACK_SYSTEMS) {
      const kept = join(keep, NAMES[system])
      expect(sha256(new Uint8Array(readFileSync(kept)))).toBe(
        sha256(world.assets.get(NAMES[system])!)
      )
      expect(statSync(kept).mode & 0o777).toBe(0o600)
    }
    expect(statSync(keep).mode & 0o777).toBe(0o700)
    // A second run into the same folder replaces them with the same files.
    expect((await run([VERSION, "--keep", keep])).status).toBe(0)
    expect(readdirSync(keep)).toHaveLength(8)
  })
})

describe("pin.ts stops with one line (T214)", () => {
  test("a checksum that does not match, and keeps nothing", async () => {
    const name = NAMES["linux-x64"]
    const listed = checksumsOf(world.assets)
    world.assets.set(name, await archiveOf({ railpack: "another program" }))
    world.assets.set("checksums.txt", new TextEncoder().encode(listed))
    const keep = join(tempFolder(), "kept")
    const line = await stopLine([VERSION, "--keep", keep])
    expect(line).toBe(
      `${name}: its SHA-256 is ${sha256(world.assets.get(name)!)}, and checksums.txt says ${listed
        .split("\n")
        .find((row) => row.endsWith(name))!
        .slice(0, 64)}`
    )
    expect(existsSync(keep)).toBe(false)
  })

  test("R6: a system with no file", async () => {
    world.assets.delete(NAMES["linux-arm64"])
    expect(await stopLine()).toBe(
      `checksums.txt: the release has no file for linux-arm64 (${[
        `railpack-v${VERSION}-arm64-unknown-linux-musl.tar.gz`,
        `railpack-v${VERSION}-aarch64-unknown-linux-musl.tar.gz`,
        `railpack-v${VERSION}-arm64-unknown-linux-gnu.tar.gz`,
        `railpack-v${VERSION}-aarch64-unknown-linux-gnu.tar.gz`,
      ].join(", ")})`
    )
    // Nothing of the archives was asked for.
    expect(
      server.asked.filter((ask) => ask.url.endsWith(".tar.gz"))
    ).toHaveLength(0)
  })

  test("a redirect off the listed hosts, and asks nothing of that host", async () => {
    world.redirect = (name) => `https://downloads.example.com/${name}`
    expect(await stopLine()).toBe(
      "checksums.txt: a redirect to downloads.example.com, which is not one of the listed hosts: github.com, objects.githubusercontent.com, release-assets.githubusercontent.com"
    )
    expect(server.asked.map((ask) => new URL(ask.url).host).sort()).toEqual([
      "github.com",
    ])
  })

  test("an archive with no railpack entry: one in a folder, one above it, a link", async () => {
    const name = NAMES["darwin-x64"]
    const tar = await archiveOf({
      "bin/railpack": PROGRAMS["darwin-x64"],
      "../railpack": PROGRAMS["darwin-x64"],
      LICENSE: "MIT\n",
    })
    world.assets.set(name, tar)
    expect(await stopLine()).toBe(`${name}: it has no railpack entry`)
  })

  test("an archive whose railpack entry is empty", async () => {
    const name = NAMES["darwin-arm64"]
    world.assets.set(name, await archiveOf({ railpack: "" }))
    expect(await stopLine()).toBe(`${name}: its railpack entry is empty`)
  })
})

describe("pin.ts is used as the maintainer runs it", () => {
  const usage =
    "Use: bun --no-env-file apps/cli/test/support/railpack/pin.ts <version>|latest|--against <pin file> [--keep <folder>]\n"
  for (const argv of [
    [],
    ["v1.2.3"],
    ["1.2"],
    ["1.2.3", "--keep"],
    ["1.2.3", "--keep", ""],
    ["1.2.3", "--other", "x"],
    ["1.2.3", "1.2.4"],
    ["--keep", "x"],
    ["--against"],
    ["--against", ""],
    ["--against", "pin.json", "1.2.3"],
    ["1.2.3", "--against", "pin.json"],
    ["--against", "pin.json", "--keep"],
  ])
    test(`refuses ${JSON.stringify(argv)} with status 2 and asks nothing`, async () => {
      const ran = await run(argv)
      expect(ran).toEqual({ status: 2, out: "", err: usage })
      expect(server.asked).toHaveLength(0)
    })

  test("a fetch that fails is one line with status 3", async () => {
    const ran = await run([VERSION], {
      fetch: () => Promise.reject(new Error("the connection was reset")),
    })
    expect(ran).toEqual({
      status: 3,
      out: "",
      err: "checksums.txt: the connection was reset\n",
    })
  })
})
