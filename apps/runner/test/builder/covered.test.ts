/**
 * The newest Docker the Linux check covered for a build with secrets
 * (specs/016-build-from-source, T196; contracts/runner.md RB5 last bullet;
 * plan item 12 (i); FR-037d). `COVERED` is raised only with a passing
 * check: it must equal the engine and buildx of the stand-in's `newest`
 * leg in `pins.json`, where the checks L12 to L15 run at the newest engine.
 * So raising that leg without raising `COVERED`, or the other way round,
 * fails here. On 2026-11-28 check L15 settled item 12 (a) at the floor and
 * at the newest, Docker Engine 29.10.1 with buildx 0.39.1, on both stores
 * (GitHub `ubuntu-24.04`, x86-64, run 46113655947 on `bfb4efb`).
 */
import { describe, expect, test } from "bun:test"
import { DOCKER_VERSION } from "@workspace/core"

import { COVERED } from "../../src/builder/covered"
import { canBuild } from "../../src/builder/facts"
import { loadPins, upstream } from "../support/linux-server/pins"

describe("COVERED (item 12 (i))", () => {
  test("equals the engine and buildx of pins.json's newest leg", () => {
    const newest = loadPins().engines.newest
    expect(newest.buildx).toBeDefined()
    expect(COVERED).toEqual({ engine: newest.engine, buildx: newest.buildx! })
    // As apt names them: the pin and the value read the same versions.
    expect(upstream(newest.packages["docker-ce"]!)).toBe(COVERED.engine)
    expect(upstream(newest.packages["docker-buildx-plugin"]!)).toBe(
      COVERED.buildx
    )
  })

  test("the versions of 2026-11-28, each a version core reads, at or above the floor, and fixed", () => {
    expect(COVERED).toEqual({ engine: "29.10.1", buildx: "0.39.1" })
    expect(DOCKER_VERSION.test(COVERED.engine)).toBe(true)
    expect(DOCKER_VERSION.test(COVERED.buildx)).toBe(true)
    // At or above both floors: a Docker of exactly these versions builds, with or without secrets.
    const facts = {
      ...COVERED,
      arch: "amd64" as const,
      context: "default",
      driver: "docker",
      buildkit: null,
      policy: true,
      maxUsedSpace: true,
    }
    expect(canBuild(facts)).toEqual({ can: "yes" })
    expect(canBuild(facts, { secrets: true })).toEqual({ can: "yes" })
    expect(Object.isFrozen(COVERED)).toBe(true)
  })
})
