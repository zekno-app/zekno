/**
 * Railpack's plan made ready to sign (specs/016-build-from-source,
 * contracts/cli.md CL10, "The plan"; core.md CO15; tasks T238; pick 4): the
 * committed plan Railpack 0.44.0 made for `node-railpack`, with this zekno's
 * pin, gives byte for byte the plan core's tests keep as signed
 * (`packages/core/test/fixtures/railpack/plan.pinned.json`, made there by a
 * reading of its own); the same bytes for keys in any order; an image not
 * pinned in each of the four fields; an unknown key; and each bound, each by
 * I25's form for it.
 */
import { describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  generateServerKeyPair,
  LIMITS,
  pieceFingerprint,
  planHash,
} from "@workspace/core"

import {
  railpackLineText,
  RailpackStop,
  type RailpackLine,
} from "../../src/railpack/lines"
import {
  oneForm,
  PLAN_READ_LIMIT,
  readPlan,
  sealPlan,
} from "../../src/railpack/plan"
import { readRailpackRelease } from "../../src/railpack/release"

const ROOT = join(import.meta.dir, "../../../..")
const COMMITTED = join(
  ROOT,
  "apps/runner/test/support/linux-server/fixtures/node-railpack/plan.macos.json"
)
const SIGNED = join(
  ROOT,
  "packages/core/test/fixtures/railpack/plan.pinned.json"
)
const PIN = readRailpackRelease(
  JSON.parse(
    readFileSync(
      join(ROOT, "apps/cli/src/railpack/railpack-release.json"),
      "utf8"
    )
  )
)!

const BUILDER = "ghcr.io/railwayapp/railpack-builder:mise-2026.11.12"
const RUNTIME = "ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12"
const pinned = (tag: string) =>
  `${tag}@${PIN.images.find((image) => image.tag === tag)!.digest}`

const bytesOf = (value: unknown, space?: number) =>
  new TextEncoder().encode(JSON.stringify(value, null, space))
type Json = Record<string, unknown> & {
  steps: (Record<string, unknown> & {
    inputs?: Record<string, unknown>[]
    commands?: Record<string, unknown>[]
  })[]
  deploy: Record<string, unknown> & {
    base?: Record<string, unknown>
    inputs?: Record<string, unknown>[]
  }
}
/** The committed plan, read as JSON, a new copy each time. */
const committed = (): Json =>
  JSON.parse(readFileSync(COMMITTED, "utf8")) as Json

/** The I25 a plan stops with, by its line. */
function stopOf(
  written: Uint8Array,
  service: string | null = "web"
): RailpackLine {
  try {
    readPlan(written, PIN, service)
  } catch (error) {
    if (error instanceof RailpackStop) return error.line
    throw error
  }
  throw new Error("it did not stop")
}

describe("readPlan (T238)", () => {
  test("the committed plan with this zekno's pin is, byte for byte, the plan core's tests keep as signed", () => {
    const plan = readPlan(new Uint8Array(readFileSync(COMMITTED)), PIN, "web")
    expect(new TextDecoder().decode(plan.bytes)).toBe(
      readFileSync(SIGNED, "utf8")
    )
    expect(plan.images).toEqual([pinned(BUILDER), pinned(RUNTIME)])
    expect(plan.hash).toBe(planHash(plan.bytes))
    expect(plan.size).toBe(plan.bytes.length)
  })

  test("the same bytes for its keys in any order and any spacing", () => {
    const reversed = (value: unknown): unknown =>
      Array.isArray(value)
        ? value.map(reversed)
        : typeof value === "object" && value !== null
          ? Object.fromEntries(
              Object.entries(value)
                .reverse()
                .map(([key, inner]) => [key, reversed(inner)])
            )
          : value
    const first = readPlan(bytesOf(committed()), PIN, "web")
    const second = readPlan(bytesOf(reversed(committed()), 4), PIN, "web")
    expect(second.bytes).toEqual(first.bytes)
    expect(oneForm({ b: [1, { d: null, c: "é" }], a: true })).toBe(
      '{"a":true,"b":[1,{"c":"é","d":null}]}'
    )
  })

  test("an image of each of the four fields is rewritten to its digest, and core reads them all", () => {
    const plan = committed()
    const build = plan.steps.find((step) => step.name === "build")!
    build.inputs = [...(build.inputs ?? []), { image: BUILDER }]
    build.commands = [
      ...(build.commands ?? []),
      { src: "/a", dest: "/b", image: RUNTIME },
    ]
    plan.deploy.base = { image: RUNTIME }
    plan.deploy.inputs = [...(plan.deploy.inputs ?? []), { image: BUILDER }]
    const read = readPlan(bytesOf(plan), PIN, "web")
    expect(read.images).toEqual([pinned(BUILDER), pinned(RUNTIME)])
    const text = new TextDecoder().decode(read.bytes)
    expect(text).not.toContain(`"${BUILDER}"`)
    expect(text).not.toContain(`"${RUNTIME}"`)
  })

  test("an image the pin does not hold, in each of the four fields, is I25 naming it, cleaned", () => {
    const other = "ghcr.io/acme/base:1"
    const places: ((plan: Json) => void)[] = [
      (plan) => (plan.steps[0]!.inputs ??= []).push({ image: other }),
      (plan) =>
        (plan.steps[0]!.commands ??= []).push({
          src: "/a",
          dest: "/b",
          image: other,
        }),
      (plan) => (plan.deploy.base = { image: other }),
      (plan) => (plan.deploy.inputs ??= []).push({ image: other }),
    ]
    for (const place of places) {
      const plan = committed()
      place(plan)
      expect(stopOf(bytesOf(plan))).toEqual({
        id: "I25",
        service: "web",
        form: "image",
        image: other,
      })
    }
    const plan = committed()
    plan.deploy.base = { image: "ghcr.io/acme/\u001b]52;c;aGk=\u0007base:1" }
    const line = stopOf(bytesOf(plan))
    expect(line).toMatchObject({ form: "image" })
    expect(railpackLineText(line)).not.toContain("\u001b")
    // Already by digest is not a tag of the pin's: it is named too.
    const byDigest = committed()
    byDigest.deploy.base = { image: pinned(RUNTIME) }
    expect(stopOf(bytesOf(byDigest))).toMatchObject({
      form: "image",
      image: pinned(RUNTIME),
    })
  })

  test("an unknown key, at the top, in a step or in the deploy's base, or an image key in a fifth place, is I25 for a plan it cannot read whole", () => {
    const changes: ((plan: Json) => void)[] = [
      (plan) => (plan.zeknoCheckUnknown = { image: BUILDER }),
      (plan) => (plan.steps[0]!.unknown = true),
      (plan) =>
        (plan.deploy.base = { step: "packages:apt:runtime", unknown: 1 }),
      (plan) => (plan.steps[0]!.image = BUILDER),
      (plan) => (plan.deploy.base = { image: 7 }),
    ]
    for (const change of changes) {
      const plan = committed()
      change(plan)
      expect(stopOf(bytesOf(plan))).toEqual({
        id: "I25",
        service: "web",
        form: "unreadable",
      })
    }
  })

  test("a character a terminal would not draw, kept in the one form, is I25 for a plan it cannot read whole: signed and shown must be one text (security review S3-7)", () => {
    for (const hidden of ["​", "‮", " ", "\u0085", "­"]) {
      const plan = committed()
      plan.deploy.startCommand = `npm run start${hidden}`
      expect(stopOf(bytesOf(plan))).toEqual({
        id: "I25",
        service: "web",
        form: "unreadable",
      })
    }
    // A control character the one form writes escaped is drawn as written: it reads.
    const escaped = committed()
    escaped.deploy.startCommand = "npm run start\n\tnode server.js"
    expect(readPlan(bytesOf(escaped), PIN, "web").images).toHaveLength(2)
  })

  test("not UTF-8, not JSON, or nested past what a reader holds, is I25 for a plan it cannot read whole", () => {
    for (const written of [
      new Uint8Array([0x7b, 0xff, 0x7d]),
      new TextEncoder().encode("{"),
      new TextEncoder().encode(`${"[".repeat(200_000)}${"]".repeat(200_000)}`),
    ])
      expect(stopOf(written)).toEqual({
        id: "I25",
        service: "web",
        form: "unreadable",
      })
  })

  test("over 1 MiB as written, or over 256 KiB in the one form, is I25's form for a plan larger than zekno signs", () => {
    expect(stopOf(new Uint8Array(PLAN_READ_LIMIT + 1).fill(0x20))).toEqual({
      id: "I25",
      service: "web",
      form: "size",
    })
    const plan = committed()
    plan.deploy.startCommand = "x".repeat(LIMITS.planBytes)
    expect(stopOf(bytesOf(plan, 2))).toEqual({
      id: "I25",
      service: "web",
      form: "size",
    })
  })

  test("a plan that names no image cannot be signed: I25's form for it (2026-12-01)", () => {
    const plan = committed()
    for (const step of plan.steps)
      step.inputs = (step.inputs ?? []).filter((input) => !("image" in input))
    const line = stopOf(bytesOf(plan))
    expect(line).toEqual({ id: "I25", service: "web", form: "none" })
    expect(railpackLineText(line)).toStartWith(
      "Railpack's plan for web names no image to build from."
    )
  })

  test("at a first deploy, with no service yet, I25 says `this folder` (2026-12-01)", () => {
    const plan = committed()
    plan.deploy.base = { image: "ghcr.io/acme/base:1" }
    expect(railpackLineText(stopOf(bytesOf(plan), null))).toStartWith(
      "Railpack's plan for this folder names ghcr.io/acme/base:1, an image this zekno does not pin."
    )
  })
})

describe("sealPlan (T238)", () => {
  test("seals the plan as its own piece, written once in the run's folder under its fingerprint, mode 600", () => {
    const plan = readPlan(new Uint8Array(readFileSync(COMMITTED)), PIN, "web")
    const folder = mkdtempSync(join(tmpdir(), "zekno-plan-piece-"))
    const piece = sealPlan(plan, {
      serverKey: generateServerKeyPair().publicKey,
      folder,
    })
    expect(piece.file).toBe(join(folder, piece.fingerprint))
    expect(piece.length).toBe(plan.size)
    expect(pieceFingerprint(new Uint8Array(readFileSync(piece.file)))).toBe(
      piece.fingerprint
    )
    expect(statSync(piece.file).mode & 0o777).toBe(0o600)
  })
})
