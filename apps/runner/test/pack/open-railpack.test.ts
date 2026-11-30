/**
 * K14d for a Railpack build (specs/016-build-from-source, step 2, T230,
 * T231; contracts/runner.md RB4 Railpack bullet, RB3 K14d; core.md CO15;
 * FR-049a). Beside open.test.ts, which would pass 500 lines.
 *
 * Before the number, the plan piece opens to exactly `plan.size`, hashes to
 * `plan.hash` under `zekno/v1/plan`, and core's `railpackPlanImages` (a
 * strict schema of Railpack 0.44.0's plan, CO15, pick 4) must give exactly
 * the signed `images`; `"unreadable"` or any difference is `pack_mismatch`,
 * and `building/<app>/` is deleted. The code pieces are checked as a
 * Dockerfile build's are, with no Dockerfile named. A plan piece not staged
 * counts in `pack_missing`. Check R5 (record mode, the Mac's ARM64
 * stand-in, the floor on the containerd store, 2026-12-01): the frontend
 * pulled a named image from the four fields CO15 reads and not from an
 * unknown key; and with RB8's environment (`BUILDX_GIT_INFO=0`,
 * `BUILDX_GIT_LABELS=0`) `git` never ran on the server and no program named
 * in a `.git` ran. So, by pick 5 of 2026-12-01, nothing more is refused for
 * `.git` in a Railpack pack (T231). Real Docker: R5 (T246).
 *
 * Everything runs in this process (`support/verified.ts`,
 * `support/code-packs.ts`, `support/railpack-packs.ts`).
 */
import { describe, expect, test } from "bun:test"
import {
  generateServerKeyPair,
  sealPiece,
  type Build,
  type ServerPublicKey,
  type VerifiedDeployV2,
} from "@workspace/core"
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { checkBuild, moveToBuilding, stagedDeployOf } from "../../src/pack/open"
import { stagePiece } from "../../src/pack/stage"
import {
  file,
  folder,
  packOf,
  sealAll,
  type PackFile,
  type Piece,
} from "../support/code-packs"
import { filesUnder } from "../support/helpers"
import {
  byDigest,
  planBytes,
  railpackBuild,
  sealPlan,
  signedPlanValue,
  type Json,
  type SealedPlan,
} from "../support/railpack-packs"
import { deployOf, server } from "../support/verified"

const APP = "web"
const MISMATCH = { outcome: "refused", reason: "pack_mismatch" } as const
type Plan = { [key: string]: Json }

const nodeApp = (): PackFile[] => [
  file("package.json", '{"name":"web"}\n'),
  file("server.js", 'require("http").createServer().listen(8080)\n'),
]

/**
 * A server and a deploy of one Railpack build of `files`, the plan sealed
 * from `plan` (its own `plan.sealed` when given: a piece no zekno would
 * make) and signed with `signed` over what the build would sign; its pieces
 * and plan piece placed in `building/<app>/`.
 */
async function ready(
  options: {
    files?: readonly PackFile[]
    plan?: Uint8Array
    sealed?: (server: ServerPublicKey) => Piece
    signed?: Partial<SealedPlan["signed"]>
    images?: string[]
  } = {}
) {
  const s = await server()
  const pack = packOf(options.files ?? nodeApp())
  const pieces = sealAll(pack.tar, s.keys.publicKey)
  const sealed = sealPlan(options.plan ?? planBytes(), s.keys.publicKey)
  const piece = options.sealed?.(s.keys.publicKey) ?? sealed.piece
  const plan: SealedPlan = {
    ...sealed,
    piece,
    signed: { ...sealed.signed, piece: piece.fingerprint, ...options.signed },
  }
  const { envelope, verified } = await deployOf(s, [
    railpackBuild(
      { hash: pack.hash, size: pack.tar.length },
      pieces,
      plan,
      options.images === undefined ? {} : { images: options.images }
    ),
  ])
  const building = join(s.home, "building", APP)
  mkdirSync(building, { recursive: true, mode: 0o700 })
  for (const each of [...pieces, piece])
    writeFileSync(join(building, each.fingerprint), each.sealed)
  return { ...s, envelope, pieces, plan, verified, building }
}
type Ready = Awaited<ReturnType<typeof ready>>

const buildOf = (verified: VerifiedDeployV2): Build =>
  verified.deploy.builds[0]!
const check = (w: Ready) =>
  checkBuild(w.home, APP, w.verified, buildOf(w.verified), w.keys.secretKey)

/** The signed plan's images, as core reads them. */
const signedImages = () =>
  ((signedPlanValue() as Plan).steps as Plan[])
    .flatMap((step) => (step.inputs as Plan[] | undefined) ?? [])
    .map((input) => input.image)
    .filter((image): image is string => typeof image === "string")
    .sort()

/** The signed plan, changed by `change`, as bytes. */
function changed(change: (plan: Plan) => void): Uint8Array {
  const plan = signedPlanValue() as Plan
  change(plan)
  return planBytes(plan)
}

describe("checkBuild for a Railpack build (K14d; RB4, CO15)", () => {
  test("its plan and code as signed: passes with no Dockerfile; nothing written under <home>", async () => {
    const w = await ready()
    expect(buildOf(w.verified).builder).toMatchObject({
      name: "railpack",
      images: signedImages(),
    })
    const before = filesUnder(w.home)
    expect(check(w)).toEqual({ dockerfile: null })
    expect(filesUnder(w.home)).toEqual(before)
  })

  test("a plan that opens one byte longer, or one byte shorter, than its signed size: pack_mismatch, building/<app>/ deleted", async () => {
    for (const change of [+1, -1]) {
      const bytes = planBytes()
      const other = new Uint8Array(bytes.length + change)
      other.set(bytes.subarray(0, Math.min(bytes.length, other.length)))
      const w = await ready({ sealed: (key) => sealPiece(other, key) })
      expect(check(w)).toEqual(MISMATCH)
      expect(existsSync(w.building)).toBe(false)
    }
  })

  test("a plan whose fingerprint differs from the signed one, or sealed for another server: pack_mismatch", async () => {
    const differs = await ready({ signed: { hash: "a".repeat(64) } })
    expect(check(differs)).toEqual(MISMATCH)
    expect(existsSync(differs.building)).toBe(false)
    const elsewhere = generateServerKeyPair()
    const w = await ready({
      sealed: () => sealPiece(planBytes(), elsewhere.publicKey),
    })
    expect(check(w)).toEqual(MISMATCH)
    expect(existsSync(w.building)).toBe(false)
  })

  test("a plan naming an image not signed, or signed images the plan does not name: pack_mismatch", async () => {
    const [builder, runtime] = signedImages() as [string, string]
    const other = byDigest("ghcr.io/railwayapp/railpack-builder:other")
    for (const images of [
      [builder],
      [runtime],
      [builder, other].sort(),
      [other],
    ]) {
      const w = await ready({ images })
      expect(check(w)).toEqual(MISMATCH)
      expect(existsSync(w.building)).toBe(false)
    }
    // An image in another of CO15's four fields, the deploy's base, signed too: the plan passes.
    const base = byDigest("ghcr.io/railwayapp/railpack-runtime:other")
    const withBase = changed((plan) => {
      ;(plan.deploy as Plan).base = { image: base }
    })
    const ok = await ready({
      plan: withBase,
      images: [builder, runtime, base].sort(),
    })
    expect(check(ok)).toEqual({ dockerfile: null })
    // The same plan with only the two images the steps name signed: the base's image is not signed.
    const short = await ready({ plan: withBase, images: [builder, runtime] })
    expect(check(short)).toEqual(MISMATCH)
  })

  test("a plan core cannot read: an unknown key at the top, in a step, in the deploy's base; an image without its digest; not JSON", async () => {
    const plans = [
      changed((plan) => {
        plan.zeknoCheckUnknown = { image: byDigest("registry.example/x:1") }
      }),
      changed((plan) => {
        ;(plan.steps as Plan[])[0]!.zeknoCheckUnknown = true
      }),
      changed((plan) => {
        ;(plan.deploy as Plan).base = {
          image: signedImages()[1]!,
          zeknoCheckUnknown: 1,
        }
      }),
      changed((plan) => {
        const input = ((plan.steps as Plan[])[0]!.inputs as Plan[])[0]!
        input.image = String(input.image).split("@")[0]!
      }),
      new TextEncoder().encode("not json"),
    ]
    for (const plan of plans) {
      const w = await ready({ plan, images: signedImages() })
      expect(check(w)).toEqual(MISMATCH)
      expect(existsSync(w.building)).toBe(false)
    }
  })

  test("a code piece that does not match fails as a Dockerfile build's does, the plan as signed", async () => {
    const w = await ready()
    const other = packOf([...nodeApp(), file("extra.js", "x")])
    writeFileSync(
      join(w.building, w.pieces[0]!.fingerprint),
      sealAll(other.tar, w.keys.publicKey)[0]!.sealed
    )
    expect(check(w)).toEqual(MISMATCH)
    expect(existsSync(w.building)).toBe(false)
  })

  test(".git in a Railpack pack is not refused: R5 showed it read by nothing outside the sandbox, so nothing more changes (T231, pick 5)", async () => {
    const w = await ready({
      files: [
        folder(".git/"),
        file(".git/config", "[core]\n\tfsmonitor = /tmp/mark\n"),
        folder(".git/hooks/"),
        file(".git/hooks/post-checkout", "#!/bin/sh\ntouch /tmp/mark\n", 0o755),
        ...nodeApp(),
      ],
    })
    expect(check(w)).toEqual({ dockerfile: null })
    expect(existsSync(w.building)).toBe(true)
  })
})

describe("moveToBuilding for a Railpack build (K14d, RB4 first bullet)", () => {
  test("a plan piece not staged counts in pack_missing with its fingerprint, and nothing moves; staged, it is moved with the code", async () => {
    const w = await ready()
    const build = buildOf(w.verified)
    if (build.builder.name !== "railpack") throw new Error("not Railpack")
    const home = join(w.home, "fresh")
    const deploy = stagedDeployOf(w.envelope, 0)
    for (const piece of w.pieces)
      stagePiece(home, APP, deploy, piece.fingerprint, piece.sealed)
    expect(await moveToBuilding(home, APP, deploy, [build])).toEqual({
      outcome: "refused",
      reason: "pack_missing",
      missing: { pieces: [build.builder.plan.piece], images: [] },
    })
    expect(existsSync(join(home, "building", APP))).toBe(false)
    stagePiece(home, APP, deploy, w.plan.piece.fingerprint, w.plan.piece.sealed)
    expect(await moveToBuilding(home, APP, deploy, [build])).toEqual({
      moved: [
        ...w.pieces.map((piece) => piece.fingerprint),
        build.builder.plan.piece,
      ].sort(),
    })
  })
})
