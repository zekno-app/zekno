/**
 * mise's half of pin.ts (specs/016-build-from-source, T216;
 * research/step2-decisions.md, pick 1): the mise the pinned Railpack asks
 * for, fetched from mise's release as Railpack forms the address, each
 * archive checked against the release's SHASUMS256.txt and its
 * `mise/bin/mise` hashed; kept beside Railpack's with `--keep`; compared
 * with the committed pin by `--against`. Against release-stand-in.ts; nothing
 * reaches the network and nothing is run.
 */
import { afterAll, beforeEach, describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { MISE_ENTRY, RAILPACK_SYSTEMS } from "../../../src/railpack/release"
import { cleaned } from "./fetching"
import { MISE_HOSTS, MISE_VERSIONS } from "./mise"
import { pin, type PinDeps } from "./pin"
import {
  archiveOf,
  MISE,
  MISE_NAMES,
  MISE_OF_STAND_IN,
  MISE_PROGRAMS,
  miseArchiveOf,
  NAMES,
  newWorld,
  PLAN,
  sha256,
  standIn,
  VERSION,
  type World,
} from "./release-stand-in"
import { tarOf } from "./tar-blocks"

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
  const folder = mkdtempSync(join(tmpdir(), "zekno-railpack-mise-"))
  folders.push(folder)
  return folder
}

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

/** The one line pin.ts stopped with, having printed nothing. */
async function stopLine(argv = [VERSION], extra: Partial<PinDeps> = {}) {
  const ran = await run(argv, extra)
  expect(ran.status).toBe(1)
  expect(ran.out).toBe("")
  expect(ran.err.trimEnd()).not.toContain("\n")
  return ran.err.trimEnd()
}

const MISE_PATH = `/jdx/mise/releases/download/v${MISE}/`
const askedOfMise = () =>
  server.asked
    .map((ask) => new URL(ask.url))
    .filter(
      (url) => url.host === "github.com" && url.pathname.startsWith(MISE_PATH)
    )
    .map((url) => url.pathname.slice(MISE_PATH.length))

describe("pin.ts pins the mise Railpack asks for (pick 1, T216)", () => {
  test("the mise of each Railpack version is the one its source names: 0.44.0 asks for 2026.11.12", () => {
    expect(MISE_VERSIONS).toEqual({ "0.44.0": "2026.11.12" })
    expect(MISE_HOSTS).toEqual([
      "github.com",
      "release-assets.githubusercontent.com",
    ])
  })

  test("downloads.mise: each system's archive by name, size and SHA-256, and its mise/bin/mise by SHA-256 and size", async () => {
    const ran = await run([VERSION])
    expect(ran.err).toBe("")
    expect(ran.status).toBe(0)
    const record = JSON.parse(ran.out)
    expect(record.downloads).toEqual({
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
                entry: MISE_ENTRY,
                program: sha256(MISE_PROGRAMS[system]),
                programSize: MISE_PROGRAMS[system].length,
              },
            ]
          })
        ),
      },
    })
    // mise's downloads went to the hosts Railpack's did, and the record lists no other.
    expect(record.hosts).toEqual([
      "github.com",
      "release-assets.githubusercontent.com",
    ])
  })

  test("asks mise's release for SHASUMS256.txt and the four archives only, with no credentials, following each redirect itself", async () => {
    await run([VERSION])
    expect(askedOfMise()).toEqual([
      "SHASUMS256.txt",
      ...RAILPACK_SYSTEMS.map((system) => MISE_NAMES[system]),
    ])
    for (const ask of server.asked) expect(ask.redirect).toBe("manual")
    const ofMise = server.asked.filter(
      (ask) =>
        ask.url.includes(MISE_PATH) ||
        ask.url.includes("/github-production-release-asset/2/")
    )
    expect(ofMise).toHaveLength(10)
    expect(ofMise.map((ask) => ask.authorization)).toEqual(
      ofMise.map(() => null)
    )
  })

  test("--keep: mise's four archives beside Railpack's, byte for byte, not executable", async () => {
    const keep = join(tempFolder(), "archives")
    expect((await run([VERSION, "--keep", keep])).status).toBe(0)
    expect(readdirSync(keep).sort()).toEqual(
      [
        ...RAILPACK_SYSTEMS.map((system) => NAMES[system]),
        ...RAILPACK_SYSTEMS.map((system) => MISE_NAMES[system]),
      ].sort()
    )
    for (const system of RAILPACK_SYSTEMS) {
      const kept = join(keep, MISE_NAMES[system])
      expect(sha256(new Uint8Array(await Bun.file(kept).bytes()))).toBe(
        sha256(world.miseAssets.get(MISE_NAMES[system])!)
      )
      expect(statSync(kept).mode & 0o777).toBe(0o600)
    }
  })

  test("--against: a committed pin whose mise program differs fails on that field, the record printed", async () => {
    const committed = JSON.parse((await run([VERSION])).out)
    const fetched = committed.downloads.mise.files["linux-arm64"].program
    committed.downloads.mise.files["linux-arm64"].program = "0".repeat(64)
    const file = join(tempFolder(), "railpack-release.json")
    writeFileSync(file, `${JSON.stringify(committed, null, 2)}\n`)
    const ran = await run(["--against", file])
    expect(ran.status).toBe(1)
    expect(
      JSON.parse(ran.out).downloads.mise.files["linux-arm64"].program
    ).toBe(fetched)
    expect(ran.err).toBe(
      `${cleaned(file)}: downloads.mise.files["linux-arm64"].program differs: the committed pin has "${"0".repeat(64)}", this network's record "${fetched}"\n`
    )
  })
})

describe("pin.ts stops with one line on mise (pick 1, T216)", () => {
  test("a Railpack version whose mise it does not know, before anything is asked", async () => {
    expect(await stopLine([VERSION], { miseVersions: {} })).toBe(
      `Railpack ${VERSION}: pin.ts does not know which mise it asks for; read core/mise/version.txt at v${VERSION} in Railpack's source and add it to MISE_VERSIONS in mise.ts`
    )
    expect(server.asked).toHaveLength(0)
  })

  test("a system mise's release has no archive for, before any of mise's archives is asked for, keeping nothing", async () => {
    world.miseAssets.delete(MISE_NAMES["linux-x64"])
    const keep = join(tempFolder(), "kept")
    expect(await stopLine([VERSION, "--keep", keep])).toBe(
      `SHASUMS256.txt: mise's release has no file for linux-x64 (${MISE_NAMES["linux-x64"]})`
    )
    expect(askedOfMise()).toEqual(["SHASUMS256.txt"])
    expect(existsSync(keep)).toBe(false)
  })

  test("an archive whose SHA-256 is not the one SHASUMS256.txt lists, keeping nothing", async () => {
    const name = MISE_NAMES["darwin-x64"]
    const listed = sha256(world.miseAssets.get(name)!)
    world.miseAssets.set(
      "SHASUMS256.txt",
      new TextEncoder().encode(
        [...world.miseAssets]
          .map(([each, bytes]) => `${sha256(bytes)}  ./${each}\n`)
          .join("")
      )
    )
    world.miseAssets.set(
      name,
      await miseArchiveOf(new TextEncoder().encode("x"))
    )
    const keep = join(tempFolder(), "kept")
    expect(await stopLine([VERSION, "--keep", keep])).toBe(
      `${name}: its SHA-256 is ${sha256(world.miseAssets.get(name)!)}, and SHASUMS256.txt says ${listed}`
    )
    expect(existsSync(keep)).toBe(false)
  })

  test("a system whose program SHASUMS256.txt does not list bare, before any of mise's archives is asked for", async () => {
    world.miseAssets.delete(`mise-v${MISE}-macos-x64`)
    expect(await stopLine()).toBe(
      `SHASUMS256.txt: mise's release has no file for darwin-x64 (mise-v${MISE}-macos-x64)`
    )
    expect(askedOfMise()).toEqual(["SHASUMS256.txt"])
  })

  test("an archive whose mise/bin/mise is not the program SHASUMS256.txt lists bare, though the archive's SHA-256 is listed", async () => {
    const name = MISE_NAMES["linux-arm64"]
    const other = new TextEncoder().encode("another mise\n")
    world.miseAssets.set(name, await miseArchiveOf(other))
    expect(await stopLine()).toBe(
      `${name}: its mise/bin/mise has SHA-256 ${sha256(other)}, and SHASUMS256.txt says ${sha256(MISE_PROGRAMS["linux-arm64"])} for mise-v${MISE}-linux-arm64-musl`
    )
  })

  test("SHASUMS256.txt not in its form: a name without ./", async () => {
    world.miseAssets.set(
      "SHASUMS256.txt",
      new TextEncoder().encode(
        `${"a".repeat(64)}  ${MISE_NAMES["linux-x64"]}\n`
      )
    )
    expect(await stopLine()).toBe(
      'SHASUMS256.txt: line 1 is not "<sha256>  ./<name>"'
    )
  })

  test("a redirect off mise's two hosts, objects.githubusercontent.com among them", async () => {
    world.miseRedirect = (name) =>
      `https://objects.githubusercontent.com/github-production-release-asset/2/${name}`
    expect(await stopLine()).toBe(
      "SHASUMS256.txt: a redirect to objects.githubusercontent.com, which is not one of the listed hosts: github.com, release-assets.githubusercontent.com"
    )
  })

  const gz = (tar: Uint8Array) =>
    new Uint8Array(Bun.gzipSync(new Uint8Array(tar)))
  const cases: [string, () => Promise<Uint8Array>, string][] = [
    [
      "an archive with the program elsewhere: bin/mise, ./mise/bin/mise, mise/mise",
      () =>
        archiveOf({
          "bin/mise": MISE_PROGRAMS["darwin-arm64"],
          "./mise/bin/mise": MISE_PROGRAMS["darwin-arm64"],
          "mise/mise": MISE_PROGRAMS["darwin-arm64"],
        }),
      "it has no mise/bin/mise entry",
    ],
    [
      "an archive with mise/bin/mise twice",
      async () =>
        gz(
          tarOf([
            { name: MISE_ENTRY, data: MISE_PROGRAMS["darwin-arm64"] },
            { name: MISE_ENTRY, data: "another program" },
          ])
        ),
      "it has 2 mise/bin/mise entries",
    ],
    [
      "an archive whose mise/bin/mise is a link",
      async () => gz(tarOf([{ name: MISE_ENTRY, type: "2" }])),
      "its mise/bin/mise entry is a link",
    ],
    [
      "an archive whose mise/bin/mise is empty",
      async () => gz(tarOf([{ name: MISE_ENTRY, data: "" }])),
      "its mise/bin/mise entry is empty",
    ],
    [
      "an archive that is gzip of no tar",
      async () => gz(new TextEncoder().encode("not a tar ".repeat(100))),
      "it is not a tar archive",
    ],
  ]
  for (const [what, make, says] of cases)
    test(what, async () => {
      const name = MISE_NAMES["darwin-arm64"]
      world.miseAssets.set(name, await make())
      expect(await stopLine()).toBe(`${name}: ${says}`)
    })
})
