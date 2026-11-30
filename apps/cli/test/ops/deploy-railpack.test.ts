/**
 * A Railpack service read before signing (specs/016-build-from-source, step
 * 2; contracts/cli.md CL10, "Refused before signing"; FR-036d, FR-037h;
 * picks 3 and 8; tasks T239): I36 for what its file sets that a Railpack
 * build reads not, H15 for a build secret, I37 for a plain variable named
 * `RAILPACK_…` or `MISE_…`, I16 for a credential name and B16 or B17 for core's
 * other never-given names, I27 past
 * 32, C15 past 4 KiB; the plain variables given with their values, sorted,
 * `PORT` among them, an app's secret never; B20's Railpack form; I23 for a
 * system the pin has no file for. Each line by its id.
 */
import { describe, expect, test } from "bun:test"

import { RAILPACK_PIN } from "../../src/railpack/pin"
import {
  checkRailpackSettings,
  railpackReads,
  railpackSystem,
} from "../../src/ops/deploy-railpack"
import type { ServiceSettings } from "../../src/settings/types"
import { BuildStop, exitStatusOf } from "../../src/shared/build-lines"

const FILE = "zekno.app.json"

/** The line a stop holds, or the test fails. */
function stopOf(run: () => unknown) {
  try {
    run()
  } catch (error) {
    if (error instanceof BuildStop) return error.line
    throw error
  }
  throw new Error("expected a stop")
}

const railpack = (more: Partial<ServiceSettings> = {}, build = {}) =>
  ({ build: { builder: "railpack", ...build }, ...more }) as ServiceSettings

describe("I36, then H15: from the settings alone, before anything is walked", () => {
  test.each([
    [{ network: "none" }, "network"],
    [{ dockerfile: "Dockerfile" }, "dockerfile"],
    [{ stage: "runner" }, "stage"],
    // The first in the order network, Dockerfile, stage.
    [{ stage: "runner", dockerfile: "Dockerfile" }, "dockerfile"],
    [{ stage: "runner", network: "none", dockerfile: "x" }, "network"],
  ] as const)("%o: I36's %s form", (build, setting) => {
    expect(
      stopOf(() => checkRailpackSettings(FILE, "web", railpack({}, build)))
    ).toEqual({ id: "I36", file: FILE, service: "web", setting })
    expect(exitStatusOf("I36")).toBe(1)
  })

  test("a build secret: H15 naming the first in the file's order, after I36", () => {
    expect(
      stopOf(() =>
        checkRailpackSettings(
          FILE,
          "web",
          railpack({}, { secrets: ["NPM_TOKEN", "A_TOKEN"] })
        )
      )
    ).toEqual({ id: "H15", service: "web", secret: "NPM_TOKEN" })
    expect(
      stopOf(() =>
        checkRailpackSettings(
          FILE,
          "web",
          railpack({}, { secrets: ["NPM_TOKEN"], network: "none" })
        )
      ).id
    ).toBe("I36")
  })

  test("network internet, a time limit: nothing to say", () => {
    expect(() =>
      checkRailpackSettings(
        FILE,
        "web",
        railpack({}, { network: "internet", timeout: 600 })
      )
    ).not.toThrow()
  })
})

describe("the plain variables a Railpack build reads (FR-036d; R7; pick 3)", () => {
  test("every plain variable with its value, sorted, PORT set by zekno among them; an app's secret never", () => {
    const reads = railpackReads({
      service: "web",
      settings: railpack({
        port: 3000,
        plain: [
          ["NODE_ENV", "production"],
          ["API_URL", "https://api.shop.example.com"],
          ["SESSION_KEY", "is a secret elsewhere"],
        ],
        secrets: ["DATABASE_URL"],
      }),
      appSecrets: ["SESSION_KEY", "DATABASE_URL"],
    })
    expect(reads.args).toEqual([
      { name: "API_URL", value: "https://api.shop.example.com" },
      { name: "NODE_ENV", value: "production" },
      { name: "PORT", value: "3000" },
    ])
    expect(reads.secrets).toEqual([])
    expect(reads.notGiven).toEqual([])
    // B20's Railpack form: the service's secrets only.
    expect(reads.onlyApp).toEqual({
      id: "B20",
      service: "web",
      names: ["DATABASE_URL"],
    })
  })

  test("the file's own PORT stays; none with no port", () => {
    expect(
      railpackReads({
        service: "web",
        settings: railpack({ port: 3000, plain: [["PORT", "8080"]] }),
        appSecrets: [],
      }).args
    ).toEqual([{ name: "PORT", value: "8080" }])
    expect(
      railpackReads({ service: "web", settings: railpack(), appSecrets: [] })
        .args
    ).toEqual([])
  })

  test("I37 for the first RAILPACK_ or MISE_ name, in any case, in the sorted order: a stop", () => {
    expect(
      stopOf(() =>
        railpackReads({
          service: "web",
          settings: railpack({
            plain: [
              ["RAILPACK_BUILD_CMD", "make"],
              ["mise_env", "x"],
              ["API_URL", "x"],
            ],
          }),
          appSecrets: [],
        })
      )
    ).toEqual({ id: "I37", service: "web", name: "RAILPACK_BUILD_CMD" })
    expect(exitStatusOf("I37")).toBe(1)
  })

  test("core's other never-given names: left out, in the sorted order, each with its reason's line (security review S3-14): I16 for a credential name (FR-037b), B16 for a name the builder reads as its own, B17 for one zekno reserves; the deploy goes on", () => {
    const reads = railpackReads({
      service: "web",
      settings: railpack({
        plain: [
          ["HTTP_PROXY", "http://proxy"],
          ["GIT_AUTH_TOKEN", "x"],
          ["DOCKER_HOST", "tcp://x"],
          ["API_URL", "x"],
        ],
      }),
      appSecrets: [],
    })
    expect(reads.args).toEqual([{ name: "API_URL", value: "x" }])
    expect(reads.notGiven).toEqual([
      { id: "B17", service: "web", name: "DOCKER_HOST" },
      { id: "I16", service: "web", name: "GIT_AUTH_TOKEN" },
      { id: "B16", service: "web", name: "HTTP_PROXY" },
    ])
  })

  test("more than 32: I27 with the count; a value past 4 KiB: C15", () => {
    const many = Array.from({ length: 33 }, (_, n): [string, string] => [
      `V${String(n).padStart(2, "0")}`,
      "x",
    ])
    expect(
      stopOf(() =>
        railpackReads({
          service: "web",
          settings: railpack({ plain: many }),
          appSecrets: [],
        })
      )
    ).toEqual({ id: "I27", service: "web", count: 33 })
    expect(
      railpackReads({
        service: "web",
        settings: railpack({ plain: many.slice(0, 32) }),
        appSecrets: [],
      }).args
    ).toHaveLength(32)
    expect(
      stopOf(() =>
        railpackReads({
          service: "web",
          settings: railpack({ plain: [["BIG", "é".repeat(2049)]] }),
          appSecrets: [],
        })
      )
    ).toEqual({ id: "C15", service: "web", name: "BIG", bytes: 4098 })
    expect(exitStatusOf("I27")).toBe(1)
  })
})

describe("I23: a system the pin has no Railpack for", () => {
  test("the four systems of the pin; any other is I23 with Node's names", () => {
    expect(railpackSystem(RAILPACK_PIN, "darwin", "arm64")).toBe("darwin-arm64")
    expect(railpackSystem(RAILPACK_PIN, "linux", "x64")).toBe("linux-x64")
    expect(stopOf(() => railpackSystem(RAILPACK_PIN, "win32", "x64"))).toEqual({
      id: "I23",
      platform: "win32",
      arch: "x64",
    })
    expect(
      stopOf(() => railpackSystem(RAILPACK_PIN, "linux", "riscv64"))
    ).toEqual({ id: "I23", platform: "linux", arch: "riscv64" })
    expect(exitStatusOf("I23")).toBe(1)
  })
})
