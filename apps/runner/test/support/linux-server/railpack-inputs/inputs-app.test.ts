/**
 * `inputs-app.ts` (specs/016-build-from-source, T220): the app's files,
 * and its build step `build.js` run here by Bun in a folder of its own, as
 * Node runs it in the build: what it reads, the cache folder it lists and
 * marks, the connection it tries (to a port of this machine only), and what
 * it writes, read back by `seenOf`. Nothing here runs Docker or reaches
 * another machine.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  appFiles,
  hashWords,
  NODE_VERSION,
  readWords,
  saltedHash,
  SEEN_FILE,
  SEEN_TAG,
  seenOf,
  type AppConfig,
} from "./inputs-app"

const TOKEN = "0123456789abcdef0123456789abcdef"
const SALT = "zekno-check-test/"
const folders: string[] = []

afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true })
})

const text = (data: string | Uint8Array) =>
  typeof data === "string" ? data : new TextDecoder().decode(data)

/** Writes the app into a new folder, runs `build.js` there with `env`, gives what it printed and wrote. */
async function runBuildStep(
  config: AppConfig,
  env: Record<string, string> = {}
): Promise<{ printed: string; written: string; code: number }> {
  const folder = mkdtempSync(join(tmpdir(), "zekno-check-inputs-app-"))
  folders.push(folder)
  for (const file of appFiles(config))
    writeFileSync(join(folder, file.path), file.data)
  const child = Bun.spawn(
    [process.execPath, "--no-env-file", join(folder, "build.js")],
    {
      cwd: folder,
      env: { PATH: process.env.PATH ?? "/usr/bin:/bin", ...env },
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    }
  )
  const [printed, , code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return {
    printed,
    written: readFileSync(join(folder, SEEN_FILE), "utf8"),
    code,
  }
}

describe("the app's files", () => {
  test("a package with an exact Node version and a build script, its lockfile with no dependency, the server, the build step, and the config", () => {
    const files = appFiles({ token: TOKEN, salt: SALT, reads: ["API_URL"] })
    expect(files.map((file) => file.path)).toEqual([
      "build.js",
      "package-lock.json",
      "package.json",
      "server.js",
      "zekno-check.json",
    ])
    const read = (path: string) =>
      JSON.parse(text(files.find((file) => file.path === path)!.data))
    expect(read("package.json")).toEqual({
      name: "zekno-check-inputs",
      version: "1.0.0",
      private: true,
      scripts: { build: "node build.js", start: "node server.js" },
      engines: { node: NODE_VERSION },
    })
    expect(Object.keys(read("package-lock.json").packages)).toEqual([""])
    expect(read("zekno-check.json")).toEqual({
      token: TOKEN,
      salt: SALT,
      reads: ["API_URL"],
    })
    // Two apps share every file but the config, so a plan made of one is the other's.
    const other = appFiles({ token: "f".repeat(32), salt: "x", cache: "a1" })
    expect(
      files.filter(
        (file, at) =>
          file.path !== "zekno-check.json" &&
          text(file.data) !== text(other[at]!.data)
      )
    ).toEqual([])
  })

  test("refuses a config outside its form", () => {
    for (const config of [
      { token: "x", salt: SALT },
      { token: TOKEN, salt: "" },
      { token: TOKEN, salt: "a\nb" },
      { token: TOKEN, salt: SALT, reads: ["API-URL"] },
      { token: TOKEN, salt: SALT, cache: "../a" },
      { token: TOKEN, salt: SALT, probe: { host: "github.com", port: 0 } },
      { token: TOKEN, salt: SALT, probe: { host: "a b", port: 443 } },
    ])
      expect(() => appFiles(config)).toThrow()
  })
})

describe("the build step, run here", () => {
  test("reads each name from its environment and /run/secrets, writes only salted hashes, prints the same on one tagged line", async () => {
    const value = "zekno-test-value-0123456789abcdef"
    const ran = await runBuildStep(
      { token: TOKEN, salt: SALT, reads: ["API_URL", "MISSING"] },
      { API_URL: value }
    )
    expect(ran.code).toBe(0)
    const seen = seenOf(ran.written)!
    expect(seen).toEqual({
      token: TOKEN,
      reads: {
        API_URL: { env: saltedHash(SALT, value), file: null },
        MISSING: { env: null, file: null },
      },
    })
    expect(ran.written.includes(value)).toBe(false)
    const line = ran.printed.split("\n").find((l) => l.startsWith(SEEN_TAG))!
    expect(seenOf(line.slice(SEEN_TAG.length))).toEqual(seen)
    expect(
      readWords(seen, "API_URL", SALT, [
        { value: "other", words: "the other" },
        { value, words: "the value given" },
      ])
    ).toBe(
      "API_URL from its environment: the value given; from /run/secrets/API_URL: nothing"
    )
    expect(readWords(seen, "NONE", SALT, [])).toBe(
      "the build step said nothing of NONE"
    )
    expect(hashWords(SALT, saltedHash(SALT, "y"), [])).toBe("another value")
  })

  test("lists the cache folder before leaving its mark there", async () => {
    const first = await runBuildStep({ token: TOKEN, salt: SALT, cache: "a1" })
    const folder = folders.at(-1)!
    expect(seenOf(first.written)!.cache).toEqual([])
    // T246: whether the cache folder is a mount point, read from /proc where there is one.
    expect(seenOf(first.written)!.mount).toMatch(
      /^(?:mounted at |not a mount point: |mounts not readable$)/
    )
    expect(
      readFileSync(join(folder, "node_modules/.cache/zekno-check/a1"), "utf8")
    ).toBe(TOKEN)
  })

  test("says whether a connection opened: to a listening port of this machine, and to a closed one", async () => {
    const server = createServer((socket) => socket.end())
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
    const port = (server.address() as { port: number }).port
    try {
      const reached = await runBuildStep({
        token: TOKEN,
        salt: SALT,
        probe: { host: "127.0.0.1", port },
      })
      expect(seenOf(reached.written)!.network).toBe("reached")
    } finally {
      await new Promise((resolve) => server.close(resolve))
    }
    const closed = await runBuildStep({
      token: TOKEN,
      salt: SALT,
      probe: { host: "127.0.0.1", port },
    })
    expect(seenOf(closed.written)!.network).toMatch(/^not reached \(/)
  })
})

describe("seenOf", () => {
  test("reads only what build.js writes", () => {
    const hash = "a".repeat(64)
    expect(
      seenOf(
        JSON.stringify({
          token: TOKEN,
          reads: { A: { env: hash, file: null } },
          cache: ["a1"],
          mount: "not a mount point: /app/node_modules/.cache",
          network: "reached",
        })
      )
    ).toEqual({
      token: TOKEN,
      reads: { A: { env: hash, file: null } },
      cache: ["a1"],
      mount: "not a mount point: /app/node_modules/.cache",
      network: "reached",
    })
    for (const bad of [
      undefined,
      "not json",
      "[]",
      JSON.stringify({ reads: {} }),
      JSON.stringify({
        token: TOKEN,
        reads: { A: { env: "short", file: null } },
      }),
      JSON.stringify({ token: TOKEN, reads: {}, cache: [1] }),
      JSON.stringify({ token: TOKEN, reads: {}, network: 1 }),
      JSON.stringify({ token: TOKEN, reads: {}, mount: 1 }),
    ])
      expect(seenOf(bad)).toBeUndefined()
  })
})
