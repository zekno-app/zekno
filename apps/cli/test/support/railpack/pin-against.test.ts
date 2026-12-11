/**
 * pin.ts `--against <pin file>`, the form check R6 runs once the pin is
 * committed (specs/016-build-from-source, T216): the version comes from the
 * committed pin, the record is printed as ever, and the first field in which
 * it differs from the pin stops it with one line and status 1. One
 * difference does not stop it: an image tag of the plans that names another
 * index now, while the registry still serves the pinned one by its digest,
 * is a note (Railpack moved both `mise-2026.11.12` tags between 2026-12-01
 * and 2026-12-11). Against the release and registry of release-stand-in.ts;
 * nothing reaches the network.
 */
import { afterAll, beforeEach, describe, expect, test } from "bun:test"
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { cleaned } from "./fetching"
import { pin } from "./pin"
import {
  indexOf,
  MISE_OF_STAND_IN,
  newWorld,
  PLAN,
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
  const folder = mkdtempSync(join(tmpdir(), "zekno-railpack-against-"))
  folders.push(folder)
  return folder
}

async function run(argv: string[]) {
  server.use(world)
  const out: string[] = []
  const err: string[] = []
  const notes: string[] = []
  const status = await pin(argv, {
    fetch: server.fetch,
    plans: () => [{ file: "node-railpack/plan.macos.json", text: PLAN }],
    miseVersions: MISE_OF_STAND_IN,
    out: (text) => out.push(text),
    err: (text) => err.push(text),
    note: (text) => notes.push(text),
  })
  return {
    status,
    out: out.join(""),
    err: err.join(""),
    notes: notes.join(""),
  }
}

/** The record pin.ts prints of `world` for VERSION, as a committed pin would hold it. */
async function recordOfWorld(): Promise<Record<string, unknown>> {
  const ran = await run([VERSION])
  expect(ran.status).toBe(0)
  return JSON.parse(ran.out) as Record<string, unknown>
}

/** Writes `value` as a pin file in a folder of its own. */
function pinFile(value: unknown): string {
  const file = join(tempFolder(), "railpack-release.json")
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
  return file
}

describe("pin.ts --against a committed pin (R6, T216)", () => {
  test("a record equal to the pin: status 0, the record printed, the version read from the pin", async () => {
    const committed = await recordOfWorld()
    const ran = await run(["--against", pinFile(committed)])
    expect(ran).toEqual({
      status: 0,
      out: `${JSON.stringify(committed, null, 2)}\n`,
      err: "",
      notes: "",
    })
    expect(server.asked[0]!.url).toBe(
      `https://github.com/railwayapp/railpack/releases/download/v${VERSION}/checksums.txt`
    )
  })

  test("an image tag that moved, its pinned index still served: status 0, the record printed with the tag's new digest, one note naming both; nothing on standard error", async () => {
    const committed = await recordOfWorld()
    const images = committed.images as { tag: string; digest: string }[]
    const { tag, digest: pinned } = images[1]!
    const key = tag.slice("ghcr.io/".length)
    const repository = key.slice(0, key.indexOf(":"))
    // The registry keeps the pinned index under its digest, and the tag names a new one.
    world.indexes.set(`${repository}@${pinned}`, world.indexes.get(key)!)
    world.indexes.set(key, indexOf(`${key}, built again`))
    const now = `sha256:${sha256(world.indexes.get(key)!)}`
    const file = pinFile(committed)
    const ran = await run(["--against", file])
    expect(ran.status).toBe(0)
    expect(ran.err).toBe("")
    expect(JSON.parse(ran.out).images[1]).toEqual({ tag, digest: now })
    expect(ran.notes).toBe(
      `${cleaned(file)}: images[1].digest: ${tag} names "${now}" now; the registry still serves the committed pin's "${pinned}", which is what zekno builds from\n`
    )
    expect(server.asked.at(-1)!.url).toBe(
      `https://ghcr.io/v2/${repository}/manifests/${pinned}`
    )
  })

  test("an image digest the registry no longer serves: the record still printed, one line naming the field, status 1; the archives kept", async () => {
    const committed = await recordOfWorld()
    const images = committed.images as { tag: string; digest: string }[]
    const changed = `sha256:${"0".repeat(64)}`
    const fetched = images[1]!.digest
    images[1] = { ...images[1]!, digest: changed }
    const file = pinFile(committed)
    const keep = join(tempFolder(), "archives")
    const ran = await run(["--against", file, "--keep", keep])
    expect(ran.status).toBe(1)
    expect(JSON.parse(ran.out).images[1].digest).toBe(fetched)
    expect(ran.err).toBe(
      `${cleaned(file)}: images[1].digest differs: the committed pin has "${changed}", this network's record "${fetched}"; the registry no longer serves the committed one\n`
    )
    expect(ran.notes).toBe("")
    expect(readdirSync(keep)).toHaveLength(8)
  })

  test("the frontend's tag, a version's own, moved: status 1 though its pinned index is still served, and not asked for", async () => {
    const committed = await recordOfWorld()
    const { tag, digest: pinned } = committed.frontend as {
      tag: string
      digest: string
    }
    const key = tag.slice("ghcr.io/".length)
    world.indexes.set(
      `${key.slice(0, key.indexOf(":"))}@${pinned}`,
      world.indexes.get(key)!
    )
    world.indexes.set(key, indexOf(`${key}, built again`))
    const file = pinFile(committed)
    const ran = await run(["--against", file])
    expect(ran.status).toBe(1)
    expect(ran.notes).toBe("")
    expect(ran.err).toBe(
      `${cleaned(file)}: frontend.digest differs: the committed pin has "${pinned}", this network's record "sha256:${sha256(world.indexes.get(key)!)}"\n`
    )
    expect(server.asked.some((ask) => ask.url.endsWith(pinned))).toBe(false)
  })

  test("a pin whose image has another tag than the plans name: the tag is the field named, and no digest is asked for", async () => {
    const committed = await recordOfWorld()
    const images = committed.images as { tag: string; digest: string }[]
    images[0] = { ...images[0]!, tag: `${images[0]!.tag}-older` }
    const file = pinFile(committed)
    const ran = await run(["--against", file])
    expect(ran.status).toBe(1)
    expect(ran.notes).toBe("")
    expect(ran.err).toStartWith(`${cleaned(file)}: images[0].tag differs: `)
  })

  test("an archive that changed on the release: its SHA-256 is the field named", async () => {
    const committed = await recordOfWorld()
    const name = "railpack-v1.2.3-x86_64-unknown-linux-musl.tar.gz"
    world.assets.set(
      name,
      new Uint8Array(
        await new Bun.Archive(
          { railpack: "another build" },
          { compress: "gzip" }
        ).bytes()
      )
    )
    const file = pinFile(committed)
    const ran = await run(["--against", file])
    expect(ran.status).toBe(1)
    expect(ran.err).toStartWith(
      `${cleaned(file)}: files["linux-x64"].size differs: the committed pin has `
    )
  })

  test("a pin the strict reader refuses, or no JSON, stops before anything is fetched", async () => {
    const committed = await recordOfWorld()
    const empty = pinFile({ ...committed, images: [] })
    expect(await run(["--against", empty])).toEqual({
      status: 1,
      out: "",
      err: `${cleaned(empty)}: the strict reader of railpack/release.ts refuses it\n`,
      notes: "",
    })
    expect(server.asked).toHaveLength(0)
    const text = join(tempFolder(), "pin.json")
    writeFileSync(text, "not json")
    expect(await run(["--against", text])).toEqual({
      status: 1,
      out: "",
      err: `${cleaned(text)}: it is not JSON\n`,
      notes: "",
    })
    expect(server.asked).toHaveLength(0)
  })

  test("a pin file it cannot read: status 3, nothing fetched", async () => {
    const missing = join(tempFolder(), "none.json")
    const ran = await run(["--against", missing])
    expect(ran.status).toBe(3)
    expect(ran.out).toBe("")
    expect(ran.err).toStartWith(`${cleaned(missing).slice(0, 60)}`)
    expect(server.asked).toHaveLength(0)
  })
})
