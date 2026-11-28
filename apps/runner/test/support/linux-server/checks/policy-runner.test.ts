/**
 * `policy-runner.ts` (specs/016-build-from-source, T162): L9's and L10's
 * packs through the runner, the runner's own reading of a build's
 * metadata (item 17 (a)), where L10's marker was found, and the builder's
 * words for the source policy. Nothing here runs Docker.
 */
import { describe, expect, test } from "bun:test"

import { newMarker } from "../build-runs/marker-search"
import {
  anyHolds,
  printedFiles,
  reservedByRunner,
  reservedFiles,
  saysDenied,
  whereFound,
} from "./policy-runner"

const BASE = `busybox@sha256:${"ab".repeat(32)}`
const OTHER = "zekno.invalid/check-other:k1"
const text = (data: Uint8Array) => new TextDecoder().decode(data)

/** Metadata as L9 recorded it on 2026-11-28, its materials naming `material`. */
const metadataNaming = (material: string) => ({
  "containerimage.digest": `sha256:${"1".repeat(64)}`,
  "containerimage.config.digest": `sha256:${"2".repeat(64)}`,
  "buildx.build.provenance": {
    buildType: "https://mobyproject.org/buildkit@v1",
    materials: [{ uri: material, digest: { sha256: "3".repeat(64) } }],
  },
})

describe("L9 and L10 through the runner", () => {
  test("L9's pack: FROM the local image, a step that prints the marker were it run, kept running", () => {
    const marker = newMarker("zekno-l9")
    const [dockerfile, ...more] = reservedFiles(OTHER, marker)
    expect(more).toEqual([])
    const lines = text(dockerfile!.data).split("\n")
    expect(lines[0]).toBe(`FROM ${OTHER}`)
    expect(lines[1]).toStartWith("RUN printf '%s%s%s\\n' zekno-l9- ")
    expect(lines[2]).toBe('CMD ["sleep", "86400"]')
    expect(text(dockerfile!.data)).not.toContain(marker)
    expect(() => reservedFiles(`${OTHER}\nRUN x`, marker)).toThrow(
      "is not a local image's name"
    )
    expect(() => reservedFiles("zekno.invalid/check-other", marker)).toThrow(
      "is not a local image's name"
    )
  })

  test("L10's pack: the base by digest, the printing step, kept running", () => {
    const marker = newMarker("zekno-l10")
    const [dockerfile] = printedFiles(BASE, marker)
    const lines = text(dockerfile!.data).split("\n")
    expect(lines[0]).toBe(`FROM ${BASE}`)
    expect(lines[1]).toStartWith("RUN printf '%s%s%s\\n' zekno-l10- ")
    expect(lines[2]).toBe('CMD ["sleep", "86400"]')
  })

  test("item 17 (a): the runner's reader takes a material under zekno.invalid/ as reserved_image, and none other", () => {
    expect(
      reservedByRunner(
        metadataNaming(
          "pkg:docker/zekno.invalid/check-other@k1?platform=linux%2Famd64"
        )
      )
    ).toEqual({ reserved: true, reason: "reserved_image" })
    expect(
      reservedByRunner(
        metadataNaming("pkg:docker/busybox@1.36.1?platform=linux%2Famd64")
      )
    ).toEqual({ reserved: false, reason: "step_failed" })
    expect(reservedByRunner(undefined)).toEqual({
      reserved: false,
      reason: "step_failed",
    })
  })

  test("L10: what was found under Docker's root, in its content blobs or not, and elsewhere", () => {
    const blob = `/var/lib/docker/buildkit/content/blobs/sha256/${"e".repeat(64)}`
    const other = "/var/lib/docker/buildkit/history.db"
    expect(
      whereFound(
        { files: [blob, other, "/tmp/zekno-check-x/home/log"] },
        "/var/lib/docker"
      )
    ).toEqual({
      blobs: [blob],
      otherInRoot: [other],
      elsewhere: ["/tmp/zekno-check-x/home/log"],
    })
    expect(whereFound({ files: [] }, "/var/lib/docker")).toEqual({
      blobs: [],
      otherInRoot: [],
      elsewhere: [],
    })
  })

  test("the builder's lines and errors: the marker, and the source policy's words", () => {
    const marker = newMarker("zekno-l9")
    expect(anyHolds([`#4 0.1 ${marker}`], marker)).toBe(true)
    expect(anyHolds(["#4 [2/2] RUN printf ..."], marker)).toBe(false)
    const denied =
      'source "docker-image://zekno.invalid/check-other:k1" denied by policy'
    expect(saysDenied([`#2 ERROR: ${denied}`], [])).toBe(true)
    expect(saysDenied([], [{ step: "x", error: denied }])).toBe(true)
    expect(saysDenied(["#2 DONE"], [{ step: "x", error: "exit 3" }])).toBe(
      false
    )
  })
})
