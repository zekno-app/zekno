/**
 * J14 for a deploy built with Railpack (specs/016-build-from-source,
 * design/lines.md J14, and G12 and G13 of "Written on 2026-12-01, step 2";
 * security-review.md part 3, S3-17): the app screen's `services` row names a
 * Railpack build's services with its builder, `built with Railpack` as G12
 * words a build's source, never the reserved image name its Compose text
 * holds. A Dockerfile build, and a deploy that built nothing, read as before.
 */
import { describe, expect, test } from "bun:test"

import { servicesBuilt } from "../../../src/app/effects/app-builds"
import type { HistoryDeploy } from "../../../src/shared/history"

const COMPOSE =
  "services:\n  web:\n    image: zekno.invalid/shop:3f9a1c2b7d4e5f60\n    pull_policy: never\n  worker:\n    image: zekno.invalid/shop:3f9a1c2b7d4e5f60\n    pull_policy: never\n  cache:\n    image: redis:7\n"

const deploy = (builder: Record<string, unknown>) =>
  ({
    compose: COMPOSE,
    builds: [{ services: ["web", "worker"], build: { builder } }],
  }) as unknown as Pick<HistoryDeploy, "compose" | "builds">

describe("J14, the services row of a deploy that built (S3-17)", () => {
  test("built with Railpack: its services named once, with the builder as G12 words it, never zekno.invalid", () => {
    const shown = servicesBuilt(
      deploy({ name: "railpack", version: "0.44.0" })
    )!
    expect(shown).toEqual([
      "web, worker (built with Railpack)",
      "cache (redis:7)",
    ])
    expect(shown.join(" ")).not.toContain("zekno.invalid")
  })

  test("built with a Dockerfile: as before", () => {
    expect(
      servicesBuilt(deploy({ name: "dockerfile", dockerfile: "Dockerfile" }))
    ).toEqual(["web, worker (built with Dockerfile)", "cache (redis:7)"])
  })

  test("a deploy that built nothing: undefined", () => {
    expect(
      servicesBuilt({ compose: COMPOSE, builds: [] } as unknown as Pick<
        HistoryDeploy,
        "compose" | "builds"
      >)
    ).toBeUndefined()
  })
})
