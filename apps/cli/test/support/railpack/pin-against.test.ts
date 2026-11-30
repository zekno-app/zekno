/**
 * pin.ts `--against <pin file>`, the form check R6 runs once the pin is
 * committed (specs/016-build-from-source, T216): the version comes from the
 * committed pin, the record is printed as ever, and the first field in which
 * it differs from the pin stops it with one line and status 1. Against the
 * release and registry of release-stand-in.ts; nothing reaches the network.
 */
import { afterAll, beforeEach, describe, expect, test } from "bun:test"
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { cleaned } from "./fetching"
import { pin } from "./pin"
import {
  MISE_OF_STAND_IN,
  newWorld,
  PLAN,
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
  const status = await pin(argv, {
    fetch: server.fetch,
    plans: () => [{ file: "node-railpack/plan.macos.json", text: PLAN }],
    miseVersions: MISE_OF_STAND_IN,
    out: (text) => out.push(text),
    err: (text) => err.push(text),
  })
  return { status, out: out.join(""), err: err.join("") }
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
    })
    expect(server.asked[0]!.url).toBe(
      `https://github.com/railwayapp/railpack/releases/download/v${VERSION}/checksums.txt`
    )
  })

  test("an image digest that differs: the record still printed, one line naming the field, status 1; the archives kept", async () => {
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
      `${cleaned(file)}: images[1].digest differs: the committed pin has "${changed}", this network's record "${fetched}"\n`
    )
    expect(readdirSync(keep)).toHaveLength(8)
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
    })
    expect(server.asked).toHaveLength(0)
    const text = join(tempFolder(), "pin.json")
    writeFileSync(text, "not json")
    expect(await run(["--against", text])).toEqual({
      status: 1,
      out: "",
      err: `${cleaned(text)}: it is not JSON\n`,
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
