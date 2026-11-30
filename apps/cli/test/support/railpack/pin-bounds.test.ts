/**
 * What pin.ts refuses before it trusts a file (specs/016-build-from-source,
 * T214): everything it downloads is hostile until its checksum matches. Its
 * redirects stay on the listed hosts and on HTTPS, every file is read to a
 * bound, an archive is opened only once its checksum matches and is unpacked
 * to a bound, `checksums.txt` is read in exactly its form, the fixtures'
 * plans to a bound, and nothing is written outside `--keep` or run. Against
 * the stand-in of release-stand-in.ts; nothing reaches the network.
 */
import { afterAll, beforeEach, describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { pin, type PinDeps } from "./pin"
import {
  archiveOf,
  checksumsOf,
  MISE_OF_STAND_IN,
  NAMES,
  newWorld,
  PLAN,
  PROGRAMS,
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

const encode = (text: string) => new TextEncoder().encode(text)
const DOWNLOAD = `github.com/railwayapp/railpack/releases/download/v${VERSION}`

/** Runs pin.ts on `world`, and gives the one line it stopped with and its status. */
async function stopped(extra: Partial<PinDeps> = {}, argv = [VERSION]) {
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
  expect(out).toEqual([])
  expect(err).toHaveLength(1)
  expect(err[0]!.trimEnd()).not.toContain("\n")
  return { status, line: err[0]!.trimEnd() }
}

describe("redirects (T214)", () => {
  const cases: [string, string, string][] = [
    [
      "a redirect that is not HTTPS",
      "http://release-assets.githubusercontent.com/x",
      "checksums.txt: a redirect to http://release-assets.githubusercontent.com, which is not HTTPS",
    ],
    [
      "a listed host on another port",
      "https://release-assets.githubusercontent.com:8443/x",
      "checksums.txt: a redirect to release-assets.githubusercontent.com:8443, which is not one of the listed hosts: github.com, objects.githubusercontent.com, release-assets.githubusercontent.com",
    ],
    [
      "an address with a user and a password",
      "https://user:secret@release-assets.githubusercontent.com/x",
      "checksums.txt: a redirect to an address with a user name or a password",
    ],
    [
      "an address on this machine",
      "https://127.0.0.1/x",
      "checksums.txt: a redirect to 127.0.0.1, which is not one of the listed hosts: github.com, objects.githubusercontent.com, release-assets.githubusercontent.com",
    ],
  ]
  for (const [what, to, line] of cases)
    test(`refuses ${what}`, async () => {
      world.redirect = () => to
      expect(await stopped()).toEqual({ status: 1, line })
      expect(server.asked).toHaveLength(1)
    })

  test("refuses more than five redirects", async () => {
    world.routes.set(`${DOWNLOAD}/checksums.txt`, () =>
      Response.redirect(`https://github.com/railwayapp/railpack/again`, 302)
    )
    world.routes.set("github.com/railwayapp/railpack/again", () =>
      Response.redirect(`https://github.com/railwayapp/railpack/again`, 302)
    )
    expect(await stopped()).toEqual({
      status: 1,
      line: "checksums.txt: more than 5 redirects",
    })
    expect(server.asked).toHaveLength(6)
  })

  test("refuses a redirect with no address, and an answer that is not 200", async () => {
    world.routes.set(
      `${DOWNLOAD}/checksums.txt`,
      () => new Response("", { status: 302 })
    )
    expect((await stopped()).line).toBe(
      "checksums.txt: a redirect with no address"
    )
    world.routes.set(
      `${DOWNLOAD}/checksums.txt`,
      () => new Response("gone", { status: 404 })
    )
    expect((await stopped()).line).toBe(
      "checksums.txt: the server answered 404"
    )
  })
})

describe("bounds (T214)", () => {
  test("checksums.txt past 64 KiB, with its length said and without it", async () => {
    const big = encode("a".repeat(64 * 1024 + 1))
    world.assets.set("checksums.txt", big)
    expect((await stopped()).line).toBe("checksums.txt: larger than 64 KiB")
    world.routes.set(
      `release-assets.githubusercontent.com/github-production-release-asset/1/checksums.txt`,
      () =>
        new Response(
          new ReadableStream({
            pull(controller) {
              controller.enqueue(new Uint8Array(16 * 1024))
            },
          })
        )
    )
    expect((await stopped()).line).toBe("checksums.txt: larger than 64 KiB")
  })

  test("an archive past its bound is not read further, opened or kept", async () => {
    const keep = join(mkdtempSync(join(tmpdir(), "zekno-railpack-pin-")), "k")
    folders.push(keep)
    const ran = await stopped({ limits: { archive: 16 } }, [
      VERSION,
      "--keep",
      keep,
    ])
    expect(ran).toEqual({
      status: 1,
      line: `${NAMES["darwin-arm64"]}: larger than 16 bytes`,
    })
    expect(existsSync(keep)).toBe(false)
  })

  test("an archive that unpacks past its bound, once its checksum matched", async () => {
    world.assets.set(
      NAMES["darwin-arm64"],
      await archiveOf({ railpack: new Uint8Array(4 * 1024 * 1024) })
    )
    expect(await stopped({ limits: { unpacked: 1024 * 1024 } })).toEqual({
      status: 1,
      line: `${NAMES["darwin-arm64"]}: it unpacks to more than 1 MiB`,
    })
  })

  test("an archive that is not gzip, or gzip of no tar", async () => {
    const name = NAMES["darwin-arm64"]
    world.assets.set(
      name,
      new Uint8Array(await new Bun.Archive({ railpack: "x" }).bytes())
    )
    expect((await stopped()).line).toBe(`${name}: it is not a gzip file`)
    world.assets.set(name, Bun.gzipSync(encode("not a tar ".repeat(100))))
    expect((await stopped()).line).toBe(`${name}: it is not a tar archive`)
  })
})

describe("checksums.txt in exactly its form (T214)", () => {
  const cases: [string, string, string][] = [
    ["a line with one space", `${"a".repeat(64)} x.tar.gz\n`, "line 1"],
    ["a name with a path", `${"a".repeat(64)}  ../x.tar.gz\n`, "line 1"],
    ["a name with a folder", `${"a".repeat(64)}  bin/x.tar.gz\n`, "line 1"],
    ["upper-case hex", `${"A".repeat(64)}  x.tar.gz\n`, "line 1"],
    ["an empty line", `${"a".repeat(64)}  x.tar.gz\n\n`, "line 2"],
    ["Windows line ends", `${"a".repeat(64)}  x.tar.gz\r\n`, "line 1"],
  ]
  for (const [what, text, at] of cases)
    test(`refuses ${what}, before any archive is asked for`, async () => {
      world.assets.set("checksums.txt", encode(text))
      expect(await stopped()).toEqual({
        status: 1,
        line: `checksums.txt: ${at} is not "<sha256>  <name>"`,
      })
      expect(server.asked.some((ask) => ask.url.endsWith(".tar.gz"))).toBe(
        false
      )
    })

  test("refuses a name listed twice, text that is not UTF-8, and an empty file", async () => {
    const listed = checksumsOf(world.assets)
    world.assets.set("checksums.txt", encode(listed + listed.split("\n")[0]))
    expect((await stopped()).line).toStartWith("checksums.txt: it lists ")
    expect((await stopped()).line).toEndWith(" twice")
    world.assets.set("checksums.txt", new Uint8Array([0xff, 0xfe, 0x0a]))
    expect((await stopped()).line).toBe("checksums.txt: it is not UTF-8 text")
    world.assets.set("checksums.txt", new Uint8Array())
    expect((await stopped()).line).toBe("checksums.txt: it is empty")
  })
})

describe("the fixtures' plans (T214)", () => {
  const plan = (text: string) => () => [{ file: "a/plan.macos.json", text }]
  test("an image field that is not a tag of ghcr.io or docker.io stops it before anything is asked", async () => {
    for (const image of [
      "node:22",
      "quay.io/x/y:1",
      `ghcr.io/x/y@sha256:${"a".repeat(64)}`,
      "ghcr.io/x/y",
    ]) {
      const ran = await stopped({
        plans: plan(JSON.stringify({ deploy: { base: { image } } })),
      })
      expect(ran).toEqual({
        status: 1,
        line: `a/plan.macos.json: the image ${image} is not a tag of ghcr.io or docker.io`,
      })
      expect(server.asked).toHaveLength(0)
    }
  })

  test("a plan that is not JSON, an image that is not text, a plan past 1 MiB", async () => {
    expect((await stopped({ plans: plan("{") })).line).toBe(
      "a/plan.macos.json: it is not JSON"
    )
    expect(
      (await stopped({ plans: plan('{"steps":[{"image":3}]}') })).line
    ).toBe("a/plan.macos.json: an image field that is not text")
    expect(
      (await stopped({ plans: plan(" ".repeat(1024 * 1024 + 1)) })).line
    ).toBe("a/plan.macos.json: larger than 1 MiB")
  })
})

describe("nothing written outside --keep, nothing run (T214)", () => {
  test("a run that stops at an archive leaves the folder's parent as it was", async () => {
    const parent = mkdtempSync(join(tmpdir(), "zekno-railpack-pin-"))
    folders.push(parent)
    world.assets.set(
      NAMES["linux-x64"],
      await archiveOf({ "../../railpack": PROGRAMS["linux-x64"] })
    )
    await stopped({}, [VERSION, "--keep", join(parent, "k")])
    expect(readdirSync(parent)).toEqual([])
  })

  test("the tool's own files start no process, unpack nothing to disk and make no file executable", () => {
    const modes: string[] = []
    for (const file of [
      "pin.ts",
      "fetching.ts",
      "checksums.ts",
      "archive.ts",
      "registry.ts",
      "plans.ts",
      "mise.ts",
      "tar-entries.ts",
    ]) {
      const source = readFileSync(join(import.meta.dir, file), "utf8")
      for (const word of [
        /\bspawn/,
        /\bexec\w*\s*\(/,
        /Bun\.\$/,
        /\bchmod/,
        /child_process/,
        /\.extract\(/,
        /\bArchive\.write\(/,
      ])
        expect({ file, word, written: word.test(source) }).toEqual({
          file,
          word,
          written: false,
        })
      modes.push(...[...source.matchAll(/mode: (0o[0-7]+)/g)].map((m) => m[1]!))
    }
    // The --keep folder, and each archive in it.
    expect(modes.sort()).toEqual(["0o600", "0o700"])
  })
})
