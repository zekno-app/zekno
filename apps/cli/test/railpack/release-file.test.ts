/**
 * The committed pin, `src/railpack/railpack-release.json`
 * (specs/016-build-from-source, T216; plan item 1, M3; contracts/cli.md
 * CL10, "The pin"; research/step2-decisions.md, pick 1): the strict reader of
 * T215 reads it, and it holds exactly the record of 2026-12-11 that
 * research/railpack-pin.md keeps: the Mac's third record of 2026-12-01 with
 * the digests the plan's two image tags named ten days later, when Railpack
 * had moved both. It is, byte for byte, the record GitHub's run 48809441849
 * printed that day (results/railpack-pin-github-48809441849.json). It equals
 * GitHub's record of 2026-11-30 (results/railpack-pin-github.json, kept in
 * the same page) in every field but two that record could not hold:
 * `images`, as no plan was committed yet, and `downloads`, as pin.ts did not
 * fetch mise yet. The images are those the fixtures' committed plans name,
 * so a plan that changes fails here until the pin is made again.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  MISE_ENTRY,
  RAILPACK_SYSTEMS,
  readRailpackRelease,
  type RailpackRelease,
} from "../../src/railpack/release"
import { MISE_VERSIONS } from "../support/railpack/mise"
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

const kept = blockUnder("### The pin: the record of 2026-12-11")
const github = blockUnder("### GitHub's record of 2026-11-30")

describe("railpack-release.json, the pin (T216)", () => {
  test("the strict reader of release.ts reads it", () => {
    const pin = readRailpackRelease(JSON.parse(text))
    expect(pin).toBeDefined()
    expect(pin!.version).toBe("0.44.0")
  })

  test("it is the record of 2026-12-11, byte for byte, as railpack-pin.md keeps it", () => {
    expect(text).toBe(`${kept}\n`)
  })

  test("it is, byte for byte, the record GitHub's run 48809441849 printed on 2026-12-11", () => {
    expect(text).toBe(
      readFileSync(
        join(SPEC, "results/railpack-pin-github-48809441849.json"),
        "utf8"
      )
    )
  })

  test("GitHub's record in railpack-pin.md is the one results/ keeps of run 46403114664", () => {
    expect(JSON.parse(github)).toEqual(
      JSON.parse(
        readFileSync(join(SPEC, "results/railpack-pin-github.json"), "utf8")
      )
    )
  })

  test("it equals GitHub's record field for field, but the images and mise, which GitHub's record could not name yet", () => {
    const pin = JSON.parse(text) as Record<string, unknown>
    const fromGitHub = JSON.parse(github) as Record<string, unknown>
    expect(fromGitHub.images).toEqual([])
    expect(fromGitHub.downloads).toEqual([])
    const withoutThem: Record<string, unknown> = {
      ...pin,
      images: [],
      downloads: [],
    }
    expect(withoutThem).toEqual(fromGitHub)
  })

  test("its images are exactly those the fixtures' committed plans name", () => {
    const pin = JSON.parse(text) as RailpackRelease
    expect(pin.images.map((image) => image.tag)).toEqual(
      planImages(fixturePlans(ROOT), 1024 * 1024)
    )
  })
})

describe("railpack-release.json, mise (pick 1, T216)", () => {
  const pin = readRailpackRelease(JSON.parse(text))!

  test("the mise pinned is the one Railpack 0.44.0's source names, as the plan's images name it too", () => {
    expect(pin.downloads.mise.version).toBe(MISE_VERSIONS[pin.version]!)
    expect(pin.downloads.mise.version).toBe("2026.11.12")
    for (const image of pin.images)
      expect(image.tag).toEndWith(`:mise-${pin.downloads.mise.version}`)
  })

  test("each system's program is mise/bin/mise", () => {
    for (const system of RAILPACK_SYSTEMS)
      expect(pin.downloads.mise.files[system].entry).toBe(MISE_ENTRY)
  })

  test("the macOS ARM64 program is the one railpack prepare downloaded itself on the Mac on 2026-12-01 (fixtures/node-railpack/plan.macos.md)", () => {
    const seen = readFileSync(
      join(
        ROOT,
        "apps/runner/test/support/linux-server/fixtures/node-railpack/plan.macos.md"
      ),
      "utf8"
    )
    const file = pin.downloads.mise.files["darwin-arm64"]
    expect(seen).toContain(
      `a Mach-O arm64 program, ${file.programSize.toLocaleString("en-US")} bytes, SHA-256 \`${file.program}\``
    )
  })
})
