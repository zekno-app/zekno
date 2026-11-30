/**
 * The last Railpack plan of each service, kept on this machine
 * (specs/016-build-from-source, contracts/cli.md CL10, "The plan"; tasks
 * T238): `plans/<server id>/<app>.json` in a temporary profile folder, each
 * service's entry in place of its last, the others kept; folders mode 700,
 * the file mode 600; a file past its rule, or names that are not names, read
 * as none.
 */
import { describe, expect, test } from "bun:test"
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  keepPlans,
  PLANS_FOLDER,
  readKeptPlans,
} from "../../src/railpack/kept-plans"

const SERVER = `srv_${"0".repeat(32)}`
const home = () => mkdtempSync(join(tmpdir(), "zekno-kept-plans-"))
const bytes = (text: string) => new TextEncoder().encode(text)

describe("keepPlans and readKeptPlans (T238)", () => {
  test("each service of a build gets its plan, its fingerprint and its Node version; read back as kept", () => {
    const at = home()
    keepPlans(at, SERVER, "shop", [
      {
        services: ["web", "worker"],
        hash: "a".repeat(64),
        bytes: bytes('{"steps":[]}'),
        node: "22.23.5",
      },
    ])
    const kept = readKeptPlans(at, SERVER, "shop")
    expect([...kept.keys()]).toEqual(["web", "worker"])
    expect(kept.get("web")).toEqual({
      hash: "a".repeat(64),
      node: "22.23.5",
      plan: '{"steps":[]}',
    })
    const folder = join(at, PLANS_FOLDER, SERVER)
    expect(lstatSync(join(at, PLANS_FOLDER)).mode & 0o777).toBe(0o700)
    expect(lstatSync(folder).mode & 0o777).toBe(0o700)
    expect(readdirSync(folder)).toEqual(["shop.json"])
    expect(lstatSync(join(folder, "shop.json")).mode & 0o777).toBe(0o600)
  })

  test("a later deploy replaces its services' entries and keeps the others; no version, none kept", () => {
    const at = home()
    keepPlans(at, SERVER, "shop", [
      {
        services: ["web"],
        hash: "a".repeat(64),
        bytes: bytes("{}"),
        node: "1",
      },
      { services: ["worker"], hash: "b".repeat(64), bytes: bytes("{}") },
    ])
    keepPlans(at, SERVER, "shop", [
      { services: ["web"], hash: "c".repeat(64), bytes: bytes("[]") },
    ])
    const kept = readKeptPlans(at, SERVER, "shop")
    expect(kept.get("web")).toEqual({ hash: "c".repeat(64), plan: "[]" })
    expect(kept.get("worker")?.hash).toBe("b".repeat(64))
  })

  test("none kept, a file past its rule, or names that are not names: none read, nothing written", () => {
    const at = home()
    expect(readKeptPlans(at, SERVER, "shop").size).toBe(0)
    mkdirSync(join(at, PLANS_FOLDER, SERVER), { recursive: true })
    writeFileSync(
      join(at, PLANS_FOLDER, SERVER, "shop.json"),
      JSON.stringify({ services: { web: { hash: "x" } } })
    )
    expect(readKeptPlans(at, SERVER, "shop").size).toBe(0)
    keepPlans(at, "../elsewhere", "shop", [
      { services: ["web"], hash: "a".repeat(64), bytes: bytes("{}") },
    ])
    keepPlans(at, SERVER, "../shop", [
      { services: ["web"], hash: "a".repeat(64), bytes: bytes("{}") },
    ])
    expect(readdirSync(join(at, PLANS_FOLDER))).toEqual([SERVER])
    expect(readdirSync(join(at, PLANS_FOLDER, SERVER))).toEqual(["shop.json"])
  })
})
