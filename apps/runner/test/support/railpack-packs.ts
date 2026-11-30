/**
 * Railpack builds for the runner's tests of step 2 (specs/016-build-from-
 * source, T229, T230, T233; contracts/runner.md RB4 Railpack bullet, RB8;
 * core.md CO1, CO5, CO15): a plan as zekno signs it, sealed as its own
 * piece, and a Railpack build that names a pack and that plan, as a zekno of
 * step 2 makes them.
 *
 * The plan is the committed plan of the fixture `node-railpack`
 * (`linux-server/fixtures/node-railpack/plan.macos.json`, made by Railpack
 * 0.44.0 on the Mac on 2026-12-01) with each of its two image tags given a
 * digest made here (the SHA-256 of the tag), written in one form with no
 * spaces: what core's `railpackPlanImages` reads, as zekno rewrites each
 * tag to the pin's digest (contracts/cli.md CL10, "The plan"). A test can
 * change the plan to make what no zekno would.
 */
import {
  planHash,
  railpackPlanImages,
  sealPiece,
  type ServerPublicKey,
} from "@workspace/core"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import type { Piece } from "./code-packs"
import type { BuildRecipeInput } from "./deploy-v2"

/** The committed plan of the fixture `node-railpack`, made on the Mac by Railpack 0.44.0. */
export const COMMITTED_PLAN = join(
  import.meta.dir,
  "linux-server/fixtures/node-railpack/plan.macos.json"
)

/** The pin's frontend of Railpack 0.44.0, by digest (`apps/cli/src/railpack/railpack-release.json`). */
export const FRONTEND =
  "ghcr.io/railwayapp/railpack-frontend:v0.44.0@sha256:ca7b4f62a572e1910cf51dc181bd5b51111a07efe6604f80536e16a9923ffae2"

export type Json =
  null | boolean | number | string | Json[] | { [key: string]: Json }

/** `value` with each text under an `image` key given to `change`, at any depth. */
export function withImages(
  value: Json,
  change: (image: string) => string
): Json {
  if (Array.isArray(value)) return value.map((item) => withImages(item, change))
  if (value === null || typeof value !== "object") return value
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      key === "image" && typeof item === "string"
        ? change(item)
        : withImages(item, change),
    ])
  )
}

/** A tag with a digest made from it: `<tag>@sha256:<sha256 of the tag>`. */
export const byDigest = (tag: string): string =>
  `${tag}@sha256:${createHash("sha256").update(tag).digest("hex")}`

/** The committed plan as an object, each image tag given its digest (`byDigest`). */
export const signedPlanValue = (): Json =>
  withImages(JSON.parse(readFileSync(COMMITTED_PLAN, "utf8")) as Json, byDigest)

/** A plan's bytes as zekno writes them: `JSON.stringify`, no spaces. */
export const planBytes = (value: Json = signedPlanValue()): Uint8Array =>
  new TextEncoder().encode(JSON.stringify(value))

/** The images core reads in `bytes`; throws for a plan it cannot read. */
export function imagesOf(bytes: Uint8Array): string[] {
  const images = railpackPlanImages(bytes)
  if (images === "unreadable") throw new Error("core cannot read this plan")
  return images
}

/** A plan sealed as its own piece for the server, with what the build signs of it. */
export type SealedPlan = {
  readonly bytes: Uint8Array
  readonly piece: Piece
  readonly signed: { hash: string; size: number; piece: string }
}

/** `bytes` sealed for `server` as a plan piece is (CO5): its fingerprint, size and piece. */
export function sealPlan(
  bytes: Uint8Array,
  server: ServerPublicKey
): SealedPlan {
  const piece = sealPiece(bytes, server)
  return {
    bytes,
    piece,
    signed: {
      hash: planHash(bytes),
      size: bytes.length,
      piece: piece.fingerprint,
    },
  }
}

/**
 * A Railpack build of a pack, without its key: the pack's fingerprint and
 * size signed with the pieces' fingerprints, Railpack 0.44.0 and its
 * frontend, the plan's images as core reads them (`images` to sign others)
 * and the plan's fingerprint, size and piece; no variable, no secret, the
 * default network, 600 seconds and no fresh build, unless `change` says
 * otherwise.
 */
export function railpackBuild(
  pack: { hash: string; size: number },
  pieces: readonly Pick<Piece, "fingerprint">[],
  plan: SealedPlan,
  change: Partial<BuildRecipeInput> & { images?: string[] } = {}
): BuildRecipeInput {
  const { images, ...rest } = change
  return {
    pack: {
      hash: pack.hash,
      size: pack.size,
      chunks: pieces.map((piece) => piece.fingerprint),
    },
    builder: {
      name: "railpack",
      version: "0.44.0",
      frontend: FRONTEND,
      images: images ?? imagesOf(plan.bytes),
      plan: plan.signed,
    },
    args: [],
    secrets: [],
    network: "default",
    timeout: 600,
    fresh: null,
    ...rest,
  }
}
