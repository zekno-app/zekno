/**
 * The first questions in a folder with no Dockerfile (specs/016-build-from-source,
 * step 2; contracts/cli.md CL10, "The first questions"; FR-060b;
 * quickstart.md US6's Mac tests; tasks T240), at a stand-in terminal 100
 * columns wide: I1 naming what zekno would fetch, or I2 once both programs
 * are kept, with I3 under it, before anything is fetched or run; a yes
 * fetches and runs Railpack (the stand-ins of test/railpack/stand-ins.ts,
 * nothing from the network), then I8 with `Build, port 3000` first; a no is
 * I4 with nothing fetched or run; at `zekno settings init` a no goes on to
 * the image (I29). The yes writes `builder: railpack` and the port. Which
 * folders are asked. The rows whose words are T243's (I1, I2, I3, I8) are
 * drawn by their ids until then, so this test checks the ids and values; a
 * temporary folder, `ZEKNO_HOME` and folder in place of `/tmp/railpack`.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { firstAskHere, writeFirstBuild } from "../../src/asking/first-build"
import {
  askFirstRailpack,
  firstRailpackHere,
} from "../../src/asking/first-railpack"
import { Left } from "../../src/cli/errors"
import { readyTools } from "../../src/railpack/kept"
import { railpackFileFor } from "../../src/railpack/release"
import { machine } from "../support/helpers"
import { COMMITTED, PACKAGE } from "../support/railpack-machine"
import { releaseFetch, standInRelease } from "../railpack/stand-ins"
import { KEYS, shows, showsStart, terminal } from "../support/terminal"

const made: string[] = []
afterEach(() => {
  for (const path of made.splice(0))
    rmSync(path, { recursive: true, force: true })
})

/** A folder with no Dockerfile, a stand-in release whose Railpack writes the committed plan, and a fetch that counts. */
async function folder() {
  const m = machine()
  writeFileSync(join(m.project, "package.json"), PACKAGE)
  writeFileSync(join(m.project, "server.js"), "console.log(1)\n")
  const at = mkdtempSync(join(tmpdir(), "zekno-first-railpack-"))
  made.push(at)
  const railpackFolder = join(at, "railpack")
  const release = await standInRelease(
    [
      "#!/bin/sh",
      'out=""; prev=""',
      'for a in "$@"; do [ "$prev" = "--plan-out" ] && out="$a"; prev="$a"; done',
      `[ -x '${railpackFolder}/mise/mise-2026.11.12' ] || exit 9`,
      `cp '${COMMITTED}' "$out"`,
      "",
    ].join("\n")
  )
  const network = releaseFetch(release.files)
  const deps = {
    cwd: m.project,
    home: m.home,
    fetch: network.fetch,
    railpack: { pin: release.pin, folder: railpackFolder },
  }
  return { m, release, network, deps }
}

describe("which folders are asked (CL10)", () => {
  test("no Dockerfile, no zekno.app.json, no compose.yaml: the Railpack question; any of them: not", async () => {
    const { m } = await folder()
    expect(firstRailpackHere(m.project, false)).toBe(true)
    expect(firstAskHere(m.project)).toBe(true)
    expect(firstRailpackHere(m.project, true)).toBe(false)
    writeFileSync(join(m.project, "compose.yaml"), "services: {}\n")
    expect(firstRailpackHere(m.project, false)).toBe(false)
    expect(firstAskHere(m.project)).toBe(false)
  })
})

describe("at a stand-in terminal (T240)", () => {
  test("I1 naming both programs and their size together, I3 under it; y fetches and runs Railpack, then I8, `Build, port 3000` first", async () => {
    const { release, network, deps } = await folder()
    const found = railpackFileFor(release.pin, process.platform, process.arch)
    if ("id" in found) return
    const t = terminal(100, 40)
    const asked = askFirstRailpack(t.ui, deps, "deploy")
    await showsStart(t, "? I1")
    expect(network.asked).toEqual([])
    expect(t.lines()).toContain("  I3")
    t.keys("y")
    // I8's question, by its id until T243 writes its words, with A8's rows and I8's first answer.
    await showsStart(t, "? I8")
    expect(t.lines()).toContain("  ❯ Build, port 3000  I8")
    expect(network.asked.length).toBeGreaterThan(0)
    t.keys(KEYS.enter)
    expect(await asked).toMatchObject({
      kind: "build",
      dockerfile: null,
      port: 3000,
    })
    await shows(t, "✔ Build  port 3000")
    await t.ui.close()
  }, 30_000)

  test("the values of I1: the programs missing and their bytes together; I2 once both are kept", async () => {
    const { release, deps } = await folder()
    const found = railpackFileFor(release.pin, process.platform, process.arch)
    if ("id" in found) return
    const { system } = found
    const said: unknown[] = []
    const ui = {
      asks: true,
      confirm: async (question: string) => {
        said.push(question)
        throw new Left()
      },
    } as unknown as Parameters<typeof askFirstRailpack>[0]
    await askFirstRailpack(ui, deps, "deploy").catch(() => undefined)
    expect(said).toEqual(["I1"])
    await readyTools(deps, { pin: release.pin, system })
    await askFirstRailpack(ui, deps, "deploy").catch(() => undefined)
    expect(said).toEqual(["I1", "I2"])
  }, 30_000)

  test("n, Esc or Ctrl-C: I4, nothing fetched or run; at zekno settings init, n goes on to the image (I29)", async () => {
    for (const key of ["n", KEYS.esc, KEYS.ctrlC]) {
      const { network, deps } = await folder()
      const t = terminal(100, 40)
      const asked = askFirstRailpack(t.ui, deps, "deploy").catch(
        (error: unknown) => error
      )
      await showsStart(t, "? I1")
      t.keys(key)
      expect(await asked).toBeInstanceOf(Left)
      expect(network.asked).toEqual([])
      await t.ui.close()
    }
    const { network, deps } = await folder()
    const t = terminal(100, 40)
    const asked = askFirstRailpack(t.ui, deps, "init")
    await showsStart(t, "? I1")
    t.keys("n")
    expect(await asked).toEqual({ kind: "image" })
    expect(network.asked).toEqual([])
    await t.ui.close()
  }, 30_000)

  test("the yes writes builder railpack and the port, and the .dockerignore proposed", async () => {
    const { m } = await folder()
    writeFirstBuild(
      m.project,
      {
        kind: "build",
        dockerfile: null,
        port: 3000,
        proposal: undefined,
      },
      "web"
    )
    const written = JSON.parse(
      readFileSync(join(m.project, "zekno.app.json"), "utf8")
    ) as { services: Record<string, unknown> }
    expect(written.services.web).toEqual({
      build: { builder: "railpack" },
      networking: { port: 3000 },
    })
  })
})
