/**
 * Where the first questions of a folder with no Dockerfile are not asked
 * (specs/016-build-from-source, step 2; contracts/cli.md CL10, "The first
 * questions"; FR-003, FR-060b; design/lines.md I18 and I31; tasks T240),
 * through the real command:
 *
 * - I31: with no terminal, or `--json`, in a folder with no Dockerfile, no
 *   settings file and no Compose file, `zekno deploy` says today's sentence
 *   for a folder with no Compose file on standard error and ends with
 *   status 1; nothing is fetched, run or written, and no connection opened.
 * - I18: a deploy whose settings already chose Railpack, on a machine that
 *   keeps neither program, asks nothing: it fetches Railpack, then mise,
 *   with I6 for each (on standard error with no terminal, I19; before the
 *   one question of a folder first sent, for a person at a terminal), and
 *   goes on to the deploy. A second deploy fetches nothing.
 *
 * Stand-ins for Railpack's release and for the `railpack` program
 * (test/railpack/stand-ins.ts, test/support/railpack-machine.ts), a
 * temporary profile folder and a temporary folder in place of
 * `/tmp/railpack`, so nothing reaches the network and no real Railpack or
 * mise runs.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { I2 } from "../../src/shared/build-words-step2"
import { standInSessions } from "../support/build-session"
import { answering, ready } from "../support/helpers"
import {
  cleanRailpackMachines,
  PACKAGE,
  railpackMachine,
  startedServer,
} from "../support/railpack-machine"
import { releaseFetch, standInRelease } from "../railpack/stand-ins"

const made: string[] = []
afterEach(() => {
  cleanRailpackMachines()
  for (const path of made.splice(0))
    rmSync(path, { recursive: true, force: true })
})

describe("with no terminal, or --json, in a folder with no Dockerfile (I31)", () => {
  test("today's sentence for a folder with no Compose file, status 1; nothing fetched, run or written, no connection", async () => {
    // With --json the program's interface is the plain one, as with no terminal (main.ts, `wantsPlain`).
    for (const json of [false, true]) {
      const m = await ready()
      rmSync(join(m.project, "compose.yaml"))
      writeFileSync(join(m.project, "package.json"), PACKAGE)
      writeFileSync(join(m.project, "server.js"), "console.log(1)\n")
      const at = mkdtempSync(join(tmpdir(), "zekno-railpack-quiet-"))
      made.push(at)
      const ran = join(at, "ran")
      // A Railpack that leaves a mark if it is ever run.
      const release = await standInRelease(
        ["#!/bin/sh", `touch '${ran}'`, "exit 9", ""].join("\n")
      )
      const network = releaseFetch(release.files)
      m.deps.fetch = network.fetch
      m.deps.railpack = { pin: release.pin, folder: join(at, "railpack") }
      const stand = standInSessions(m.deps, {})
      m.err.length = 0
      const before = m.out.length
      const args = ["deploy", "--app", "shop", "--server", "dev"]
      expect(await m.zekno(...args, ...(json ? ["--json"] : []))).toBe(1)
      expect(m.err).toEqual([
        `No Compose file at ${join(m.project, "compose.yaml")}. Point to one with \`-f <file>\`.`,
      ])
      expect(m.out.slice(before)).toEqual([])
      expect(network.asked).toEqual([])
      expect(existsSync(ran)).toBe(false)
      expect(existsSync(join(at, "railpack"))).toBe(false)
      for (const name of ["zekno.app.json", ".dockerignore"])
        expect(existsSync(join(m.project, name))).toBe(false)
      expect(existsSync(join(m.home, "agreed.json"))).toBe(false)
      expect(stand.connections()).toBe(0)
      stand.restore()
    }
  }, 60_000)
})

describe("a deploy whose settings already chose Railpack, on a machine without it (I18)", () => {
  const DEPLOY = ["deploy", "--app", "shop", "--server", "dev", "--yes"]
  const fetched = (program: string, version: string) =>
    `${program} ${version} fetched  1 MB from ${program}'s release on GitHub, checksum verified`

  test("with no terminal: no question, I6 for Railpack, then for mise, on standard error; the deploy goes on, and a second fetches nothing", async () => {
    const { m, release, network } = await railpackMachine()
    const run = startedServer(m)
    m.err.length = 0
    const before = m.out.length
    expect(await m.zekno(...DEPLOY)).toBe(0)
    expect(m.err.slice(0, 2)).toEqual([
      fetched("Railpack", release.pin.version),
      fetched("mise", release.pin.downloads.mise.version),
    ])
    // Standard output keeps only the result (I19).
    expect(m.out.slice(before)).toEqual([
      "Deploy 1 of shop is running on dev with no secrets.",
    ])
    const first = [...network.asked]
    expect(first.length).toBeGreaterThan(0)
    m.err.length = 0
    expect(await m.zekno(...DEPLOY)).toBe(0)
    expect(m.err.filter((line) => line.includes(" fetched  "))).toEqual([])
    expect(network.asked).toEqual(first)
    run.stand.restore()
  }, 60_000)

  test("at a terminal: neither I1 nor I2 is asked, only the yes of a folder first sent; I6 for each program comes before it", async () => {
    const { m, release, network } = await railpackMachine()
    const run = startedServer(m)
    const asking = answering(m, [{ yes: true }])
    const before = m.out.length
    expect(await m.zekno(...DEPLOY)).toBe(0)
    expect(
      asking.asked.map(({ kind, question }) => ({ kind, question }))
    ).toEqual([
      {
        kind: "confirm",
        question:
          "Send this folder to dev and build it there? zekno asks once for each folder on this machine.",
      },
    ])
    const said = m.out.slice(before).join("\n")
    const railpack = said.indexOf(`Railpack ${release.pin.version} fetched`)
    const mise = said.indexOf(
      `mise ${release.pin.downloads.mise.version} fetched`
    )
    expect(railpack).toBeGreaterThan(-1)
    expect(mise).toBeGreaterThan(railpack)
    for (const words of ["Fetch Railpack", I2])
      expect({ words, said: said.includes(words) }).toEqual({
        words,
        said: false,
      })
    expect(network.asked.length).toBeGreaterThan(0)
    run.stand.restore()
  }, 60_000)
})
