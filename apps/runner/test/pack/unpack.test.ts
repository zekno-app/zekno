/**
 * Writing a Railpack build's code and plan out, after the number (specs/
 * 016-build-from-source, step 2, T229; contracts/runner.md RB8 first
 * paragraph; FR-046 to FR-050). `unpackBuild` streams the pieces of
 * `building/<app>/` through core's `openPiece` and checker again, and
 * writes each entry the checker yields, in its one order, under
 * `<work>/code/`: a folder made with mode 0755, a file opened exclusive and
 * given 0644 or 0755 by `fchmod`, whatever the umask, no link ever made or
 * followed, at most the signed size and `LIMITS.packEntries` entries. The
 * plan piece, opened to its signed size and fingerprint, goes to
 * `<work>/plan/plan.json`, beside the code, with an empty
 * `plan.json.dockerignore` (FR-049; R1 showed the frontend applies no ignore
 * file of the code folder, pick 6). Nothing goes under `<home>`.
 *
 * Everything runs in this process: the server, the deploy verified by core
 * (`support/verified.ts`), the pack and the plan sealed by core
 * (`support/code-packs.ts`, `support/railpack-packs.ts`). Real Docker: R1,
 * R5 (T246).
 */
import { afterEach, describe, expect, test } from "bun:test"
import {
  header,
  LIMITS,
  type Build,
  type VerifiedDeployV2,
} from "@workspace/core"
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { unpackBuild } from "../../src/pack/unpack"
import {
  file,
  folder,
  packHash,
  packOf,
  sealAll,
  type PackFile,
  type Piece,
} from "../support/code-packs"
import { filesUnder, tempDir } from "../support/helpers"
import {
  planBytes,
  railpackBuild,
  sealPlan,
  type SealedPlan,
} from "../support/railpack-packs"
import { deployOf, server } from "../support/verified"

const APP = "web"
const umask = process.umask()
afterEach(() => {
  process.umask(umask)
})

/** A Node app as Railpack plans one, with a script that runs, a folder and a `.git` (R5: nothing more is refused). */
const nodeApp = (): PackFile[] => [
  folder(".git/"),
  file(".git/config", "[core]\n\thooksPath = /tmp/never\n"),
  file("package.json", '{"name":"web","scripts":{"start":"node server.js"}}\n'),
  folder("public/"),
  folder("public/css/"),
  file("public/css/site.css", "body { margin: 0 }\n"),
  file("run.sh", "#!/bin/sh\nexec node server.js\n", 0o755),
  file("server.js", 'require("http").createServer().listen(8080)\n'),
]

/** Puts each piece in `building/<app>/` under its fingerprint, as K14d's move leaves them. */
function placed(home: string, pieces: readonly Piece[]): string {
  const building = join(home, "building", APP)
  mkdirSync(building, { recursive: true, mode: 0o700 })
  for (const piece of pieces)
    writeFileSync(join(building, piece.fingerprint), piece.sealed)
  return building
}

/**
 * A server, a deploy of one Railpack build of `files` (or of `files` as a
 * tar written already) and the plan, its pieces and plan piece placed, and
 * an empty work folder.
 */
async function ready(
  files: readonly PackFile[] | { tar: Uint8Array; hash: string } = nodeApp(),
  bytes = planBytes()
) {
  const s = await server()
  const pack = "tar" in files ? files : packOf(files)
  const pieces = sealAll(pack.tar, s.keys.publicKey)
  const plan: SealedPlan = sealPlan(bytes, s.keys.publicKey)
  const { verified } = await deployOf(s, [
    railpackBuild({ hash: pack.hash, size: pack.tar.length }, pieces, plan),
  ])
  const building = placed(s.home, [...pieces, plan.piece])
  const work = tempDir("work")
  return { ...s, pack, pieces, plan, verified, building, work }
}
type Ready = Awaited<ReturnType<typeof ready>>

const buildOf = (verified: VerifiedDeployV2): Build =>
  verified.deploy.builds[0]!
/** True when the file at `path` holds exactly `bytes`. */
const sameBytes = (path: string, bytes: Uint8Array) =>
  readFileSync(path).equals(Buffer.from(bytes))
const unpack = (w: Ready, seams?: Parameters<typeof unpackBuild>[6]) =>
  unpackBuild(
    w.work,
    w.home,
    APP,
    w.verified,
    buildOf(w.verified),
    w.keys.secretKey,
    seams
  )

/** Every entry under `root`, sorted by its name's bytes, a folder's name ending with `/`, each with its kind and mode; links read, never followed. */
function written(
  root: string,
  under = ""
): { name: string; kind: string; mode: number }[] {
  const found: { name: string; kind: string; mode: number }[] = []
  for (const name of readdirSync(join(root, under))) {
    const path = `${under}${name}`
    const info = lstatSync(join(root, path))
    const kind = info.isDirectory()
      ? "folder"
      : info.isFile()
        ? "file"
        : "other"
    found.push({
      name: kind === "folder" ? `${path}/` : path,
      kind,
      mode: info.mode & 0o7777,
    })
    if (kind === "folder") found.push(...written(root, `${path}/`))
  }
  return found.sort((a, b) =>
    Buffer.compare(Buffer.from(a.name), Buffer.from(b.name))
  )
}

describe("unpackBuild (RB8, after K17 only)", () => {
  test("the code folder equals the pack entry for entry, with its modes and bytes, whatever the umask; the plan beside it with an empty ignore file", async () => {
    for (const mask of [0o000, 0o022, 0o077, 0o777]) {
      const w = await ready()
      process.umask(mask)
      const made = unpack(w)
      process.umask(umask)
      expect(made).toEqual({
        code: join(w.work, "code"),
        plan: join(w.work, "plan", "plan.json"),
      })
      expect(written(made.code)).toEqual(
        nodeApp().map(({ name, kind, mode }) => ({ name, kind, mode }))
      )
      for (const each of nodeApp().filter((entry) => entry.kind === "file"))
        expect(sameBytes(join(made.code, each.name), each.data)).toBe(true)
      // The code folder and the plan's folder are folders of 0755; the plan and its ignore file are plain files.
      expect(statSync(made.code).mode & 0o7777).toBe(0o755)
      expect(written(join(w.work, "plan"))).toEqual([
        { name: "plan.json", kind: "file", mode: 0o644 },
        { name: "plan.json.dockerignore", kind: "file", mode: 0o644 },
      ])
      expect(statSync(join(w.work, "plan")).mode & 0o7777).toBe(0o755)
      expect(sameBytes(made.plan, w.plan.bytes)).toBe(true)
      expect(readFileSync(`${made.plan}.dockerignore`, "utf8")).toBe("")
    }
  })

  test("the plan sits beside the code, never in it: a pack's own plan/plan.json stays a file of the code", async () => {
    const own = [
      ...nodeApp(),
      folder("plan/"),
      file("plan/plan.json", '{"steps":"not this"}'),
    ]
    const w = await ready(own)
    const made = unpack(w)
    expect(readFileSync(join(made.code, "plan", "plan.json"), "utf8")).toBe(
      '{"steps":"not this"}'
    )
    expect(sameBytes(made.plan, w.plan.bytes)).toBe(true)
    expect(existsSync(join(made.code, "plan.json"))).toBe(false)
    expect(existsSync(join(made.code, "plan", "plan.json.dockerignore"))).toBe(
      false
    )
    expect(readdirSync(w.work).sort()).toEqual(["code", "plan"])
  })

  test("nothing opened goes under <home>; the pieces stay in building/<app>/ as they were", async () => {
    const w = await ready()
    const before = filesUnder(w.home)
    unpack(w)
    expect(filesUnder(w.home)).toEqual(before)
  })

  test("a link planted at an entry's name is not followed: the build fails, and what it points to is untouched", async () => {
    for (const target of ["server.js", "public/"]) {
      const w = await ready()
      const outside = tempDir("outside")
      writeFileSync(join(outside, "kept"), "the server's own file")
      const planted = target.endsWith("/") ? target.slice(0, -1) : target
      const name = target.endsWith("/") ? outside : join(outside, "kept")
      expect(() =>
        unpack(w, {
          beforeEntry: (path) => {
            if (path === join(w.work, "code", planted)) symlinkSync(name, path)
          },
        })
      ).toThrow()
      expect(readFileSync(join(outside, "kept"), "utf8")).toBe(
        "the server's own file"
      )
      expect(readdirSync(outside)).toEqual(["kept"])
      expect(lstatSync(join(w.work, "code", planted)).isSymbolicLink()).toBe(
        true
      )
    }
  })

  test("a code folder or plan folder already there, a link among them, is never used: the build fails", async () => {
    for (const name of ["code", "plan"]) {
      const w = await ready()
      const outside = tempDir("outside")
      symlinkSync(outside, join(w.work, name))
      expect(() => unpack(w)).toThrow()
      expect(readdirSync(outside)).toEqual([])
    }
    const w = await ready()
    mkdirSync(join(w.work, "code"))
    expect(() => unpack(w)).toThrow()
  })

  test("a piece changed on disk since K14d, or a plan piece changed, stops it before any byte of that piece is written", async () => {
    const w = await ready()
    const path = join(w.building, w.pieces[0]!.fingerprint)
    const bytes = new Uint8Array(readFileSync(path))
    bytes[bytes.length - 1]! ^= 0x01
    writeFileSync(path, bytes)
    expect(() => unpack(w)).toThrow()
    expect(existsSync(join(w.work, "code", "server.js"))).toBe(false)

    const p = await ready()
    const planPath = join(p.building, p.plan.piece.fingerprint)
    const plan = new Uint8Array(readFileSync(planPath))
    plan[plan.length - 1]! ^= 0x01
    writeFileSync(planPath, plan)
    expect(() => unpack(p)).toThrow()
    expect(existsSync(join(p.work, "plan", "plan.json"))).toBe(false)
  })

  test("a pack over the entry count stops at LIMITS.packEntries, and the build fails", async () => {
    const names = Array.from(
      { length: LIMITS.packEntries },
      (_, i) => `d${String(i).padStart(5, "0")}/`
    )
    // Core's writer stops at the count: the one entry more is written by hand, in the one form.
    const { tar } = packOf(names.map((name) => folder(name)))
    const over = new Uint8Array(
      Buffer.concat([
        tar.subarray(0, tar.length - 1024),
        header({ name: "d50000/", kind: "folder", mode: 0o755, size: 0 }),
        new Uint8Array(1024),
      ])
    )
    const w = await ready({ tar: over, hash: packHash(over) })
    expect(w.pieces.length).toBeGreaterThan(1)
    expect(() => unpack(w)).toThrow()
    expect(readdirSync(join(w.work, "code")).length).toBeLessThanOrEqual(
      LIMITS.packEntries
    )
    expect(existsSync(join(w.work, "plan", "plan.json"))).toBe(false)
  }, 120_000)

  test("a Dockerfile build, and a deploy core did not verify, are never unpacked", async () => {
    const w = await ready()
    const dockerfile = {
      ...buildOf(w.verified),
      builder: { name: "dockerfile", dockerfile: "Dockerfile", target: null },
    } as Build
    expect(() =>
      unpackBuild(w.work, w.home, APP, w.verified, dockerfile, w.keys.secretKey)
    ).toThrow()
    const forged = { ...w.verified } as VerifiedDeployV2
    expect(() =>
      unpackBuild(
        w.work,
        w.home,
        APP,
        forged,
        buildOf(w.verified),
        w.keys.secretKey
      )
    ).toThrow()
    expect(readdirSync(w.work)).toEqual([])
  })
})
