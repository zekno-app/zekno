/**
 * `zekno doctor`'s rows of step 2 (specs/016-build-from-source,
 * contracts/cli.md CL9; picks 1 and 7; tasks T241): G40 for this machine's
 * kept Railpack, then mise, in its three states (verified, changed since it
 * was fetched, not fetched), shown once this machine fetched Railpack or
 * with `--builds`; G50 with `--builds` only, for a runner that reports its
 * image store, good for containerd and a warning for another. Each row by
 * its line; the words are T243's, so a row's detail is its id until then.
 * A stand-in release in a temporary profile folder; nothing is fetched from
 * the network.
 */
import { describe, expect, test } from "bun:test"
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { railpackRows, rowsOf } from "../../src/ops/doctor-builds"
import { keptPaths, readyTools } from "../../src/railpack/kept"
import {
  railpackFileFor,
  type RailpackSystem,
} from "../../src/railpack/release"
import { builderAnswer } from "../support/build-session"
import { releaseFetch, standInRelease } from "../railpack/stand-ins"

const home = () => mkdtempSync(join(tmpdir(), "zekno-doctor-railpack-"))

async function fetched() {
  const release = await standInRelease()
  const at = home()
  const found = railpackFileFor(release.pin, process.platform, process.arch)
  const system = (
    "system" in found ? found.system : "linux-x64"
  ) as RailpackSystem
  await readyTools(
    { home: at, fetch: releaseFetch(release.files).fetch },
    { pin: release.pin, system }
  )
  return { release, at, system }
}

const shown = (rows: ReturnType<typeof railpackRows>) =>
  rows.map(({ check, label, result, line }) => ({ check, label, result, line }))

describe("G40: this machine's Railpack and mise", () => {
  test("never fetched, no --builds: no row; with --builds, both not checked, not fetched", async () => {
    const release = await standInRelease()
    const at = home()
    expect(railpackRows(at, release.pin, false)).toEqual([])
    const rows = railpackRows(at, release.pin, true)
    expect(shown(rows)).toEqual([
      {
        check: "railpack",
        label: "Railpack",
        result: "not checked",
        line: {
          id: "G40",
          program: "railpack",
          version: release.pin.version,
          state: "missing",
        },
      },
      {
        check: "mise",
        label: "mise",
        result: "not checked",
        line: {
          id: "G40",
          program: "mise",
          version: "2026.11.12",
          state: "missing",
        },
      },
    ])
    // Its words are T243's: the detail says the row's id until then.
    expect(rows[0]!.detail).toBe("G40")
  })

  test("fetched and checked: both good, shown without --builds", async () => {
    const { release, at } = await fetched()
    expect(
      shown(railpackRows(at, release.pin, false)).map(({ result, line }) => [
        line!.id,
        result,
      ])
    ).toEqual([
      ["G40", "good"],
      ["G40", "good"],
    ])
  })

  test("mise changed on disk since it was fetched: its row a warning, Railpack's good", async () => {
    const { release, at, system } = await fetched()
    const mise = keptPaths(at, release.pin, system).mise
    chmodSync(mise, 0o700)
    writeFileSync(mise, "changed\n")
    const rows = railpackRows(at, release.pin, false)
    expect(rows.map(({ result }) => result)).toEqual(["good", "warning"])
    expect(rows[1]!.line).toEqual({
      id: "G40",
      program: "mise",
      version: "2026.11.12",
      state: "changed",
    })
  })
})

describe("G50: the image store, with --builds only (pick 7)", () => {
  const docker = (store?: "containerd" | "other" | null) =>
    builderAnswer({
      docker: {
        engine: "29.5.0",
        buildx: "0.34.1",
        buildkit: "0.25.1",
        driver: "docker",
        ...(store === undefined ? {} : { store }),
      },
    })

  test("containerd: good, after Builds; other: a warning", () => {
    const good = rowsOf("prod-1", docker("containerd"), true).rows
    expect(good.map(({ check }) => check).slice(0, 2)).toEqual([
      "builds",
      "image_store",
    ])
    expect(good[1]).toMatchObject({
      label: "Image store",
      result: "good",
      line: { id: "G50", server: "prod-1", store: "containerd" },
    })
    expect(rowsOf("prod-1", docker("other"), true).rows[1]).toMatchObject({
      result: "warning",
      line: { id: "G50", server: "prod-1", store: "other" },
    })
  })

  test("no G50 without --builds, nor when the runner says nothing of its store", () => {
    for (const [answer, builds] of [
      [docker("other"), false],
      [docker(null), true],
      [docker(), true],
    ] as const)
      expect(
        rowsOf("prod-1", answer, builds).rows.map(({ check }) => check)
      ).not.toContain("image_store")
  })
})
