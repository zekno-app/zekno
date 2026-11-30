/**
 * `zekno doctor`'s rows of step 2 (specs/016-build-from-source,
 * contracts/cli.md CL9; picks 1 and 7; tasks T241): G40 for this machine's
 * kept Railpack, then mise, in its three states (verified, changed since it
 * was fetched, not fetched), shown once this machine fetched Railpack or
 * with `--builds`; G50 with `--builds` only, for a runner that reports its
 * image store, good for containerd and a warning for another. Each row by
 * its line, with its row's words (T243), pinned against lines.md.
 * A stand-in release in a temporary profile folder; nothing is fetched from
 * the network.
 */
import { describe, expect, test } from "bun:test"
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { railpackRows, rowsOf } from "../../src/ops/doctor-builds"
import {
  FETCHED_AGAIN,
  keptChanged,
  keptVerified,
  STORE_CONTAINERD,
  STORE_OTHER,
  turnOnContainerd,
} from "../../src/ops/doctor-words"
import { keptPaths, readyTools } from "../../src/railpack/kept"
import {
  railpackFileFor,
  type RailpackSystem,
} from "../../src/railpack/release"
import { builderAnswer } from "../support/build-session"
import { pins } from "../support/build-rows"
import { pinsIn } from "../support/build-rows-sections"
import { releaseFetch, standInRelease } from "../railpack/stand-ins"

const home = () => mkdtempSync(join(tmpdir(), "zekno-doctor-railpack-"))

/** lines.md's section of step 2's rows, approved as written on 2026-12-01. */
const STEP_2 = "## Written on 2026-12-01, step 2"

/** A row as the board draws it: its mark, a space, its label padded to 15, its detail. */
const drawn = (mark: string, label: string, detail: string) =>
  `${mark} ${label.padEnd(15)}${detail}`

describe("G40's and G50's words (T243)", () => {
  test("G40 for Railpack and for mise: verified, and changed with its next step", () => {
    pins("G40", drawn("✔", "Railpack", keptVerified("0.43.1")))
    pins("G40", drawn("!", "Railpack", keptChanged("0.43.1")))
    pins("G40", FETCHED_AGAIN)
    pinsIn(STEP_2, "G40", drawn("✔", "mise", keptVerified("2026.11.12")))
    pinsIn(STEP_2, "G40", drawn("!", "mise", keptChanged("2026.11.12")))
  })

  test("G50: containerd, and another store with its next step and its plain line", () => {
    pinsIn(STEP_2, "G50", drawn("✔", "Image store", STORE_CONTAINERD))
    pinsIn(STEP_2, "G50", drawn("!", "Image store", STORE_OTHER))
    pinsIn(STEP_2, "G50", turnOnContainerd("prod-1"))
    pinsIn(
      STEP_2,
      "G50",
      ["prod-1", "image_store", "warning", STORE_OTHER].join("<TAB>")
    )
  })
})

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
    // Its words (T243): `– Railpack       not fetched on this machine`, its next step under it; mise's the same (2026-12-01).
    pins("G40", `– ${rows[0]!.label.padEnd(15)}${rows[0]!.detail}`)
    pins("G40", rows[0]!.next!)
    pinsIn(STEP_2, "G40", `– ${rows[1]!.label.padEnd(15)}${rows[1]!.detail}`)
    pinsIn(STEP_2, "G40", rows[1]!.next!)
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
