/**
 * Step 1b, a deploy whose build reads named secrets refused before the
 * number, against the real runner program in a session and the stand-in
 * for Docker (specs/016-build-from-source, T198, beside
 * build-secrets.test.ts; contracts/runner.md RB3 K14b, K16, K14d, RB4, RB5
 * last bullet; FR-037c, FR-037d; item 11 (a), item 12 (i)):
 *
 * - a `# syntax=` line: `unsupported_version` at K14d, no build, and the
 *   next deploy takes the number the refusal left unused;
 * - an engine or buildx newer than `COVERED`: `docker_unchecked` with both
 *   versions, before the disk is read; the same Docker builds a build that
 *   reads no secret;
 * - a build secret whose sealed value does not open: `secrets_mismatch`.
 *
 * Each refusal changes nothing but the team lists, calls Docker only to
 * read and leaves no piece in `building/<app>/` (`refusedWith`), and the
 * value, a marker made for each test, is in no file under `<home>`.
 */
import { describe, expect, test } from "bun:test"
import { createSecret, PAYLOAD_TYPES, type SecretRecord } from "@workspace/core"
import { randomBytes } from "node:crypto"

import { COVERED } from "../../src/builder/covered"
import {
  APP,
  FACTS_AND_DISK,
  ready,
  refusedWith,
  serverKey,
  stage,
  type Ready,
} from "../support/build-checks"
import { deployWith, holding, sendThrough } from "../support/build-deploys"
import {
  DOCKERFILE,
  dockerfileBuild,
  file,
  packOf,
  project,
  sealAll,
} from "../support/code-packs"
import {
  buildDeployV2,
  GREETING,
  payloadOf,
  signPayload,
} from "../support/deploy-v2"

/** Deploys and builds of the runner program, on a loaded machine. */
const TEST_MS = 60_000
const SECRET = "NPM_TOKEN"

/** A value made for one test: no file under `<home>` may hold it. */
const marker = (label: string) =>
  `zekno-t198-${label}-${randomBytes(12).toString("hex")}`

function inNoFile(w: Ready, value: string) {
  expect(holding(w.home, value)).toEqual([])
  expect(holding(w.unpacked, value)).toEqual([])
}

describe("a build that reads a secret, refused before the number (RB3)", () => {
  test(
    "a # syntax= line: unsupported_version at K14d, no build; the next deploy takes number 2",
    async () => {
      const w = await ready()
      const value = marker("syntax")
      const files = project().map((each) =>
        each.name === "Dockerfile"
          ? file("Dockerfile", `# syntax=docker/dockerfile:1\n${DOCKERFILE}`)
          : each
      )
      const sent = await deployWith(w, {
        files,
        values: { GREETING, [SECRET]: value },
        builds: [{ secrets: [SECRET] }],
      })
      expect(
        await refusedWith(w, sent.input, {
          outcome: "refused",
          reason: "unsupported_version",
        })
      ).toEqual(FACTS_AND_DISK)
      expect(w.docker.model().builds).toEqual([])
      inNoFile(w, value)

      const next = await deployWith(w, {
        values: { GREETING, [SECRET]: value },
        builds: [{ secrets: [SECRET] }],
      })
      expect((await sendThrough(w, w.docker.path, next.input)).result).toEqual({
        outcome: "started",
        app: APP,
        sequence: 2,
      })
      inNoFile(w, value)
    },
    TEST_MS
  )

  test(
    "an engine or buildx one patch newer than COVERED: docker_unchecked with both versions, before the disk is read; the same Docker builds a build that reads none",
    async () => {
      expect(COVERED).toEqual({ engine: "29.10.1", buildx: "0.39.1" })
      const w = await ready()
      for (const { engine, buildx, shown } of [
        { engine: "29.10.2", buildx: "v0.39.1", shown: "0.39.1" },
        { engine: "29.10.1", buildx: "v0.39.2", shown: "0.39.2" },
      ]) {
        w.docker.script({ docker: { engine, buildx } })
        const sent = await deployWith(w, {
          values: { GREETING, [SECRET]: marker("newer") },
          builds: [{ secrets: [SECRET] }],
        })
        expect(
          await refusedWith(w, sent.input, {
            outcome: "refused",
            reason: "docker_unchecked",
            docker: { engine, buildx: shown },
          })
        ).toEqual(FACTS_AND_DISK.slice(0, -1))
      }
      expect(w.docker.model().builds).toEqual([])
      const plain = await deployWith(w, { values: { GREETING } })
      expect((await sendThrough(w, w.docker.path, plain.input)).result).toEqual(
        { outcome: "started", app: APP, sequence: 2 }
      )
    },
    TEST_MS
  )

  test(
    "a build secret whose sealed value does not open: secrets_mismatch at K16, after Docker and the disk were read",
    async () => {
      const w = await ready()
      const value = marker("crossed")
      const forApi = await createSecret({
        trust: w.newer.trust,
        serverId: w.serverId,
        app: "api",
        name: SECRET,
        value,
        version: 2,
        signer: w.signer,
      })
      // A member signs a statement for web over it: it verifies, and does not open.
      const crossed: SecretRecord = {
        envelope: signPayload(
          PAYLOAD_TYPES.secret,
          JSON.stringify({ ...payloadOf(forApi.envelope), app: APP }),
          w.signer
        ),
        sealed: forApi.sealed,
      }
      const pack = packOf(project())
      const pieces = sealAll(pack.tar, serverKey(w))
      const { envelope, records } = await buildDeployV2({
        trust: w.newer.trust,
        serverId: w.serverId,
        signer: w.signer,
        previous: 1,
        values: { GREETING },
        statements: [crossed.envelope],
        builds: [
          dockerfileBuild({ hash: pack.hash, size: pack.tar.length }, pieces, {
            secrets: [SECRET],
          }),
        ],
      })
      stage(w, envelope, 1, pieces)
      expect(
        await refusedWith(
          w,
          {
            rosters: w.newer.rosters,
            envelope,
            records: [...records, crossed],
          },
          { outcome: "refused", reason: "secrets_mismatch" }
        )
      ).toEqual(FACTS_AND_DISK)
      expect(w.docker.model().builds).toEqual([])
      inNoFile(w, value)
    },
    TEST_MS
  )
})
