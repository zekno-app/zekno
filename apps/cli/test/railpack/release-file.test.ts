/**
 * The committed pin, `src/railpack/railpack-release.json`
 * (specs/016-build-from-source, T216; plan item 1, M3; contracts/cli.md
 * CL10, "The pin"): the strict reader of T215 reads it, and it holds exactly
 * the Mac's record of 2026-12-01 that research/railpack-pin.md keeps. It
 * equals GitHub's record of 2026-11-30 (results/railpack-pin-github.json,
 * kept in the same page) in every field but `images`, which that record
 * could not hold: no plan was committed yet. The images are those the
 * fixtures' committed plans name, so a plan that changes fails here until
 * the pin is made again.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  readRailpackRelease,
  type RailpackRelease,
} from "../../src/railpack/release"
import { fixturePlans, planImages } from "../support/railpack/plans"

const ROOT = join(import.meta.dir, "../../../..")
const SPEC = join(ROOT, "specs/016-build-from-source")
const FILE = join(import.meta.dir, "../../src/railpack/railpack-release.json")
const text = readFileSync(FILE, "utf8")
const page = readFileSync(join(SPEC, "research/railpack-pin.md"), "utf8")

/** The JSON block under `heading` in research/railpack-pin.md, as written. */
function blockUnder(heading: string): string {
  const at = page.indexOf(`\n${heading}\n`)
  if (at < 0) throw new Error(`railpack-pin.md has no heading ${heading}`)
  const block = /\n```json\n([\s\S]*?)\n```\n/.exec(page.slice(at))
  if (!block) throw new Error(`railpack-pin.md has no JSON under ${heading}`)
  return block[1]!
}

const mac = blockUnder("### The pin: the Mac's record of 2026-12-01")
const github = blockUnder("### GitHub's record of 2026-11-30")

describe("railpack-release.json, the pin (T216)", () => {
  test("the strict reader of release.ts reads it", () => {
    const pin = readRailpackRelease(JSON.parse(text))
    expect(pin).toBeDefined()
    expect(pin!.version).toBe("0.44.0")
  })

  test("it is the Mac's record of 2026-12-01, byte for byte, as railpack-pin.md keeps it", () => {
    expect(text).toBe(`${mac}\n`)
  })

  test("GitHub's record in railpack-pin.md is the one results/ keeps of run 46403114664", () => {
    expect(JSON.parse(github)).toEqual(
      JSON.parse(
        readFileSync(join(SPEC, "results/railpack-pin-github.json"), "utf8")
      )
    )
  })

  test("it equals GitHub's record field for field, but the images GitHub's record could not name yet", () => {
    const pin = JSON.parse(text) as Record<string, unknown>
    const fromGitHub = JSON.parse(github) as Record<string, unknown>
    const withoutImages: Record<string, unknown> = { ...pin, images: [] }
    expect(fromGitHub.images).toEqual([])
    expect(withoutImages).toEqual(fromGitHub)
  })

  test("its images are exactly those the fixtures' committed plans name", () => {
    const pin = JSON.parse(text) as RailpackRelease
    expect(pin.images.map((image) => image.tag)).toEqual(
      planImages(fixturePlans(ROOT), 1024 * 1024)
    )
  })
})
