/**
 * The Railpack proof's helper (linux-proof-railpack.ts; T247), on what runs
 * no Docker and reaches no network: the fetch answered from kept archives,
 * the system, where `/tmp/railpack` may be used and its removal after (in a
 * folder of the test's), the app written, and the labels.
 */
import { afterAll, describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { RAILPACK_PIN } from "../../src/railpack/pin"
import {
  answerOf,
  failingPackage,
  hostSystem,
  keptFetch,
  mayUseTmpRailpack,
  pinnedAddresses,
  railpackProofLabels,
  serverText,
  SETTINGS,
  standsAt,
  TMP_RAILPACK,
  TMP_RAILPACK_VARIABLE,
  tmpRailpackAfter,
  writeRailpackApp,
} from "./linux-proof-railpack"

const folders: string[] = []
afterAll(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true })
})
const newFolder = () => {
  const folder = mkdtempSync(join(tmpdir(), "zekno-proof-railpack-"))
  folders.push(folder)
  return folder
}

describe("the fetch from kept archives", () => {
  test("answers the pin's two addresses for the system with the kept files, anything else with 404, and lists every address asked", async () => {
    const folder = newFolder()
    const [railpack, mise] = pinnedAddresses(RAILPACK_PIN, "linux-x64")
    expect(railpack!.url).toBe(
      `https://github.com/railwayapp/railpack/releases/download/v${RAILPACK_PIN.version}/${RAILPACK_PIN.files["linux-x64"].name}`
    )
    expect(mise!.name).toBe(RAILPACK_PIN.downloads.mise.files["linux-x64"].name)
    writeFileSync(join(folder, railpack!.name), "railpack bytes")
    const kept = keptFetch(folder, RAILPACK_PIN, "linux-x64")
    const init = { method: "GET" }
    const got = await kept.fetch(railpack!.url, init)
    expect(got.status).toBe(200)
    expect(await got.text()).toBe("railpack bytes")
    // Kept, but not in the folder: no answer.
    expect((await kept.fetch(mise!.url, init)).status).toBe(404)
    const darwin = pinnedAddresses(RAILPACK_PIN, "darwin-arm64")[0]!.url
    expect((await kept.fetch(darwin, init)).status).toBe(404)
    expect((await kept.fetch("https://example.com/", init)).status).toBe(404)
    expect(kept.asked).toEqual([
      railpack!.url,
      mise!.url,
      darwin,
      "https://example.com/",
    ])
  })

  test("the system of this machine as the pin names it; one the pin has no file for throws", () => {
    expect(hostSystem(RAILPACK_PIN, "linux", "arm64")).toBe("linux-arm64")
    expect(hostSystem(RAILPACK_PIN, "darwin", "x64")).toBe("darwin-x64")
    expect(() => hostSystem(RAILPACK_PIN, "freebsd", "riscv64")).toThrow(
      "the pin has no Railpack for freebsd on riscv64"
    )
  })
})

describe("/tmp/railpack", () => {
  test("is the folder Railpack 0.44.0 runs mise from", () => {
    expect(TMP_RAILPACK).toBe("/tmp/railpack")
  })

  test("may be used in a job on GitHub, or with the variable at 1; else the proof says why not", () => {
    expect(
      mayUseTmpRailpack({ GITHUB_ACTIONS: "true", ZEKNO_CHECK_JOB: "proof" })
    ).toEqual({ may: true })
    expect(mayUseTmpRailpack({ [TMP_RAILPACK_VARIABLE]: "1" })).toEqual({
      may: true,
    })
    for (const env of [
      {},
      { GITHUB_ACTIONS: "true" },
      { [TMP_RAILPACK_VARIABLE]: "yes" },
    ]) {
      const said = mayUseTmpRailpack(env)
      expect(said.may).toBe(false)
      if (!said.may)
        expect(said.why).toContain(`set ${TMP_RAILPACK_VARIABLE}=1`)
    }
  })

  test("after the proof: removed when it was not there before, left when it was", () => {
    const folder = join(newFolder(), "railpack")
    expect(tmpRailpackAfter(false, folder)).toBe(`${folder} was not made`)
    mkdirSync(join(folder, "mise"), { recursive: true })
    expect(tmpRailpackAfter(true, folder)).toBe(
      `${folder} was there before; left as zekno left it`
    )
    expect(existsSync(folder)).toBe(true)
    expect(tmpRailpackAfter(false, folder)).toBe(
      `${folder} made by the proof, removed`
    )
    expect(standsAt(folder)).toBe(false)
  })
})

describe("the app", () => {
  test("the fixture's files but its plans, the server's answer for a version, and the settings file", () => {
    const folder = newFolder()
    expect(writeRailpackApp(folder, "v1")).toEqual([
      "package-lock.json",
      "package.json",
      "server.js",
      "zekno.app.json",
    ])
    expect(readFileSync(join(folder, "server.js"), "utf8")).toBe(
      serverText("v1")
    )
    expect(
      JSON.parse(readFileSync(join(folder, "zekno.app.json"), "utf8"))
    ).toEqual(SETTINGS)
    writeRailpackApp(folder, "v2")
    expect(readFileSync(join(folder, "server.js"), "utf8")).toContain(
      '"node-railpack v2\\n"'
    )
    expect(answerOf("v1")).toBe("node-railpack\n")
    expect(answerOf("v2")).toBe("node-railpack v2\n")
  })

  test("a package whose build step fails, the rest of the fixture's kept", () => {
    const folder = newFolder()
    writeRailpackApp(folder, "v2", { failing: true })
    const value = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"))
    expect(value.scripts).toEqual({
      start: "node server.js",
      build: 'node -e "process.exit(3)"',
    })
    expect(readFileSync(join(folder, "package.json"), "utf8")).toBe(
      failingPackage()
    )
  })

  test("its labels: B1's Railpack part in arm64, else B4's proof part", () => {
    expect(railpackProofLabels({ ZEKNO_CHECK_JOB: "arm64" })).toEqual([
      "B1 (Railpack part)",
    ])
    expect(railpackProofLabels({ ZEKNO_CHECK_JOB: "proof" })).toEqual([
      "B4 (proof part)",
    ])
    expect(railpackProofLabels({})).toEqual(["B4 (proof part)"])
  })
})
