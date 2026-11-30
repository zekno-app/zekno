/**
 * A service the last deploy had and the file no longer has, as `zekno
 * settings` says it (security review S3 of feature 010; specs/016-build-from-
 * source, G12 and G13 of "Written on 2026-12-01, step 2"; security-review.md
 * part 3, S3-16): a built service by its source as G12 and G13 word it,
 * `built with Railpack` for a Railpack build, `built with <Dockerfile>` for
 * one built with a Dockerfile, and an image by its name.
 */
import { describe, expect, test } from "bun:test"

import { removedServices } from "../../src/settings/rows"
import type { Settings } from "../../src/settings/types"

const settings = {
  services: [["web", { image: "nginx:1" }]],
} as unknown as Settings

describe("removedServices (S3-16)", () => {
  test("a removed Railpack service was built with Railpack, never with a Dockerfile", () => {
    const deployed = {
      services: [
        ["web", { image: "nginx:1" }],
        ["worker", { build: { builder: "railpack" } }],
      ],
    } as unknown as Settings
    expect(removedServices(settings, deployed)).toEqual([
      { name: "worker", was: "built with Railpack" },
    ])
  })

  test("a removed Dockerfile service by its Dockerfile, an image by its name, as before", () => {
    const deployed = {
      services: [
        ["web", { image: "nginx:1" }],
        ["worker", { build: {} }],
        ["jobs", { build: { dockerfile: "docker/jobs.Dockerfile" } }],
        ["cache", { image: "redis:7" }],
      ],
    } as unknown as Settings
    expect(removedServices(settings, deployed)).toEqual([
      { name: "worker", was: "built with Dockerfile" },
      { name: "jobs", was: "built with docker/jobs.Dockerfile" },
      { name: "cache", was: "redis:7" },
    ])
  })
})
