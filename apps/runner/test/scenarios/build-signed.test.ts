/**
 * What is signed (specs/016-build-from-source, T100; contracts/runner.md,
 * "Tests" eighth bullet, RB2, RB3 K14d, RB4; SC-006; FR-026, FR-029;
 * quickstart.md US4), against the real runner program and the stand-in for
 * Docker:
 *
 * - a change after signing, to the code, a piece, or a field of the build
 *   (its Dockerfile's path, its stage, its builder's name, a plain
 *   variable's value, `fresh`, its network): `malformed` or
 *   `pack_mismatch`, no number used;
 * - pieces sealed for server A in a deploy to server B: `pack_mismatch`,
 *   and the same envelope sent again: `pack_missing`.
 *
 * What stays, the second pass and what the builder is given are
 * `build-signed-stays.test.ts`'s.
 */
import { describe, expect, test } from "bun:test"
import { type Envelope } from "@workspace/core"

import {
  APP,
  FACTS_AND_DISK,
  ready,
  refusedWith,
  serverKey,
  stage,
  stateOf,
} from "../support/build-checks"
import {
  dockerfileBuild,
  file,
  packOf,
  project,
  sealAll,
} from "../support/code-packs"
import { buildDeployV2, payloadOf } from "../support/deploy-v2"
import { world } from "../support/helpers"
import { stagedIn } from "../support/pack-staging"
import {
  inputOf,
  oneByteChanged,
  packEach,
  refused,
  resigned,
  signedBuild,
} from "../support/signed-builds"

describe("a change after signing is refused, no number used (SC-006)", () => {
  test("a field of the build, signed again by a member with the key as signed: malformed, before Docker is asked anything; the relay's change, not signed again: bad_signature", async () => {
    const w = await ready()
    const signed = await signedBuild(w, project(), {
      builder: { name: "dockerfile", dockerfile: "Dockerfile", target: "prod" },
      args: [{ name: "NODE_ENV", value: "production" }],
    })
    const { envelope, records } = signed

    // The control: the same payload signed again, unchanged, passes the checks and asks for its pieces.
    const same = resigned(envelope, w.signer, () => {})
    expect(
      await refusedWith(w, inputOf(w, same, records), {
        outcome: "refused",
        reason: "pack_missing",
        missing: {
          pieces: signed.pieces.map((piece) => piece.fingerprint).sort(),
          images: [],
        },
      })
    ).toEqual(FACTS_AND_DISK)

    const changes: [string, (build: Record<string, unknown>) => void][] = [
      [
        "the Dockerfile's path",
        (build) => {
          build.builder = {
            ...(build.builder as object),
            dockerfile: "src/Dockerfile",
          }
        },
      ],
      [
        "the stage",
        (build) => {
          build.builder = { ...(build.builder as object), target: "dev" }
        },
      ],
      [
        "the builder's name",
        (build) => {
          build.builder = { ...(build.builder as object), name: "railpack" }
        },
      ],
      [
        "a plain variable's value",
        (build) => {
          build.args = [{ name: "NODE_ENV", value: "development" }]
        },
      ],
      [
        "fresh",
        (build) => {
          build.fresh = 2
        },
      ],
      [
        "the network",
        (build) => {
          build.network = "none"
        },
      ],
    ]
    for (const [what, change] of changes) {
      const changed = resigned(envelope, w.signer, change)
      const calls = await refusedWith(
        w,
        inputOf(w, changed, records),
        refused("malformed")
      )
      expect([what, calls]).toEqual([what, []])
    }

    // A relay cannot sign: its change keeps the member's signature, which no longer matches.
    const payload = payloadOf(envelope)
    ;(payload.builds as Record<string, unknown>[])[0]!.network = "none"
    const relayed: Envelope = {
      ...envelope,
      payload: Buffer.from(JSON.stringify(payload)).toString("base64url"),
    }
    expect(
      await refusedWith(
        w,
        inputOf(w, relayed, records),
        refused("bad_signature")
      )
    ).toEqual([])
  }, 60_000)

  test("one byte of the code: its pieces, sealed honestly for this server, are listed by no build (`pack`), and staged under the signed names they are pack_mismatch", async () => {
    const w = await ready()
    const signed = await signedBuild(w)
    // The same names, sizes and form; one byte of one file differs.
    const changed = packOf(
      project().map((each) =>
        each.name === "src/index.ts"
          ? file("src/index.ts", 'console.log("jello")\n')
          : each
      )
    )
    expect(changed.tar.length).toBe(signed.pack.tar.length)
    expect(changed.hash).not.toBe(signed.pack.hash)
    const resealed = sealAll(changed.tar, serverKey(w))

    expect(
      await packEach(
        w,
        signed.envelope,
        resealed.map((piece) => piece.sealed)
      )
    ).toEqual(resealed.map(() => refused("pack_mismatch")))
    expect(stagedIn(w.home, APP)).toEqual([])

    stage(
      w,
      signed.envelope,
      1,
      signed.pieces.map((piece, index) => ({
        fingerprint: piece.fingerprint,
        sealed: resealed[index]!.sealed,
      }))
    )
    expect(
      await refusedWith(
        w,
        inputOf(w, signed.envelope, signed.records),
        refused("pack_mismatch")
      )
    ).toEqual(FACTS_AND_DISK)
  }, 60_000)

  test("one byte of the code, the deploy signed with the pack's fingerprint read before the change and the pieces sealed after it: staged by `pack`, then pack_mismatch by the fingerprint", async () => {
    const w = await ready()
    const before = packOf(project())
    const after = packOf(
      project().map((each) =>
        each.name === "src/index.ts"
          ? file("src/index.ts", 'console.log("jello")\n')
          : each
      )
    )
    const pieces = sealAll(after.tar, serverKey(w))
    const { envelope, records } = await buildDeployV2({
      trust: w.newer.trust,
      serverId: w.serverId,
      signer: w.signer,
      previous: 1,
      builds: [
        dockerfileBuild({ hash: before.hash, size: before.tar.length }, pieces),
      ],
    })
    expect(
      await packEach(
        w,
        envelope,
        pieces.map((piece) => piece.sealed)
      )
    ).toEqual(pieces.map((piece) => ({ staged: piece.fingerprint })))
    expect(
      await refusedWith(
        w,
        inputOf(w, envelope, records),
        refused("pack_mismatch")
      )
    ).toEqual(FACTS_AND_DISK)
  }, 60_000)

  test("one byte of a sealed piece: `pack` lists it for no build, and staged under its signed name it is pack_mismatch", async () => {
    const w = await ready()
    const signed = await signedBuild(w)
    const piece = signed.pieces[0]!
    for (const at of [0, piece.sealed.length >> 1, piece.sealed.length - 1]) {
      const changed = oneByteChanged(piece.sealed, at)
      expect(await packEach(w, signed.envelope, [changed])).toEqual([
        refused("pack_mismatch"),
      ])
      stage(w, signed.envelope, 1, [
        { fingerprint: piece.fingerprint, sealed: changed },
      ])
      expect(
        await refusedWith(
          w,
          inputOf(w, signed.envelope, signed.records),
          refused("pack_mismatch")
        )
      ).toEqual(FACTS_AND_DISK)
    }
  }, 60_000)
})

describe("pieces sealed for another server (FR-026)", () => {
  test("sealed for server A, signed into a deploy to server B: staged by `pack`, then pack_mismatch, no number used; the same envelope sent again: pack_missing", async () => {
    const serverA = await world()
    const w = await ready()
    const pack = packOf(project())
    const forA = sealAll(pack.tar, serverA.setup.json!.serverPublicKey as never)
    const forB = sealAll(pack.tar, serverKey(w))

    // Offered for the honest deploy to B, A's pieces are listed by no build.
    const honest = await signedBuild(w)
    expect(
      await packEach(
        w,
        honest.envelope,
        forA.map((piece) => piece.sealed)
      )
    ).toEqual(forA.map(() => refused("pack_mismatch")))
    expect(forA.map((piece) => piece.fingerprint)).not.toEqual(
      forB.map((piece) => piece.fingerprint)
    )

    // Signed into a deploy to B, they pass the gate and are staged, and do not open with B's key.
    const { envelope, records } = await buildDeployV2({
      trust: w.newer.trust,
      serverId: w.serverId,
      signer: w.signer,
      previous: 1,
      builds: [
        dockerfileBuild({ hash: pack.hash, size: pack.tar.length }, forA),
      ],
    })
    expect(
      await packEach(
        w,
        envelope,
        forA.map((piece) => piece.sealed)
      )
    ).toEqual(forA.map((piece) => ({ staged: piece.fingerprint })))
    const input = inputOf(w, envelope, records)
    expect(await refusedWith(w, input, refused("pack_mismatch"))).toEqual(
      FACTS_AND_DISK
    )
    expect(stagedIn(w.home, APP)).toEqual(["deploy.json"])

    // Its pieces are gone: sent again, the deploy asks for them, and each full check costs a full upload.
    expect(
      await refusedWith(w, input, {
        outcome: "refused",
        reason: "pack_missing",
        missing: {
          pieces: forA.map((piece) => piece.fingerprint).sort(),
          images: [],
        },
      })
    ).toEqual(FACTS_AND_DISK)
    expect(stateOf(w.home).lastSequence).toEqual({ [APP]: 1 })
  }, 60_000)
})
