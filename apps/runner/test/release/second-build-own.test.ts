/**
 * The second build's own build (apps/runner/scripts/second-build.ts,
 * `realBuild`), run for real in a small repository that needs no network,
 * and, when asked for, the real build twice. The script's checks are in
 * second-build.test.ts.
 */
import { describe, expect, test } from "bun:test"
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"

import { realBuild } from "../../scripts/second-build"
import { tempDir } from "../support/helpers"
import { git } from "./release-helpers"
import { sha } from "./second-build-world"

/**
 * A small repository that builds with no network: a workspace whose root and
 * whose one package each have a `postinstall` that would leave a mark, and a
 * runner whose two compile scripts write, in place of a binary, the
 * environment they were given and how many entries their cache folder held.
 */
function buildRepo(options: { runner: boolean }): {
  root: string
  commit: string
  marks: string
} {
  const dir = tempDir("build-repo")
  const root = join(dir, "repo")
  const marks = join(dir, "marks")
  mkdirSync(marks)
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  write(
    "package.json",
    JSON.stringify({
      name: "probe",
      private: true,
      workspaces: ["apps/*", "packages/*"],
      scripts: { postinstall: `echo root > ${marks}/root` },
    })
  )
  write(
    "packages/a/package.json",
    JSON.stringify({
      name: "a",
      version: "1.0.0",
      scripts: { postinstall: `echo a > ${marks}/a` },
    })
  )
  write(".gitignore", "node_modules\n")
  if (options.runner) {
    write(
      "apps/runner/package.json",
      JSON.stringify({
        name: "runner",
        private: true,
        dependencies: { a: "workspace:*" },
        scripts: {
          "compile:linux-x64": "sh compile.sh dist/zekno-runner-linux-x64",
          "compile:linux-arm64": "sh compile.sh dist/zekno-runner-linux-arm64",
        },
      })
    )
    write(
      "apps/runner/compile.sh",
      'mkdir -p dist\n{ env; printf "CACHE_HOLDS=%s\\n" "$(ls -A "$BUN_INSTALL_CACHE_DIR" | wc -l | tr -d " ")"; } > "$1"\n'
    )
  }
  // The lock file: workspaces only, so nothing is fetched to make it.
  const lock = Bun.spawnSync(
    [process.execPath, "install", "--ignore-scripts"],
    {
      cwd: root,
      env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: dir },
      stdout: "pipe",
      stderr: "pipe",
    }
  )
  if (lock.exitCode !== 0)
    throw new Error(`bun install: ${lock.stderr.toString()}`)
  git(dir, "init", "-q", "-b", "main", root)
  git(root, "add", "-A")
  git(root, "commit", "-q", "-m", "probe")
  return { root, commit: git(root, "rev-parse", "HEAD"), marks }
}

/** `NAME=value` lines, as `env` prints them, into an object. */
const envOf = (bytes: Uint8Array): Record<string, string> =>
  Object.fromEntries(
    new TextDecoder()
      .decode(bytes)
      .trim()
      .split("\n")
      .map((line) => [
        line.slice(0, line.indexOf("=")),
        line.slice(line.indexOf("=") + 1),
      ])
  )

describe("the second build's own build, without the network", () => {
  test("no package's script runs, and the build is given only HOME, PATH with this Bun first, and a TMPDIR and an empty runtime cache of its own (security review RV1, RV7)", async () => {
    const repo = buildRepo({ runner: true })
    const folder = tempDir("build")
    const home = tempDir("build-home")
    const from: Record<string, string> = {
      HOME: home,
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      TMPDIR: "/nowhere/tmp",
      BUN_OPTIONS: "--preload /nowhere/preload.ts",
      BUN_INSTALL: "/nowhere/bun",
      BUN_INSTALL_CACHE_DIR: "/nowhere/cache",
      BUN_COMPILE_TARGET_TARBALL_URL: "http://127.0.0.1:9/bun.tgz",
      BUN_FEATURE_FLAG_DISABLE_IGNORE_SCRIPTS: "1",
      NPM_CONFIG_IGNORE_SCRIPTS: "false",
      NODE_OPTIONS: "--require /nowhere/hook.js",
      NODE_TLS_REJECT_UNAUTHORIZED: "0",
      HTTPS_PROXY: "http://127.0.0.1:9",
      ZEKNO_CANARY: "passed on",
    }
    const result = await realBuild(repo.root, repo.commit, folder, from)
    if (!result.ok) throw new Error(`${result.step}: ${result.output}`)
    // Neither the root's nor the package's postinstall ran.
    expect(readdirSync(repo.marks)).toEqual([])
    for (const bytes of [result.x64, result.arm64]) {
      const env = envOf(bytes)
      // None of this machine's values is passed on but HOME and PATH; TMPDIR and the cache are the build's own.
      const own: Record<string, string> = {
        TMPDIR: join(folder, "tmp"),
        BUN_INSTALL_CACHE_DIR: join(folder, "bun-cache"),
      }
      for (const name of Object.keys(from)) {
        if (name !== "HOME" && name !== "PATH")
          expect({ name, value: env[name] }).toEqual({ name, value: own[name] })
      }
      expect(env["HOME"]).toBe(home)
      // `bun run` puts its own folders in front (one holds `bun` as this Bun); behind them, this Bun's folder, then this machine's PATH.
      expect(
        env["PATH"]!.endsWith(`:${dirname(process.execPath)}:${from["PATH"]}`)
      ).toBe(true)
      expect(env["TMPDIR"]).toBe(join(folder, "tmp"))
      // The runtimes come from a folder that started empty, so Bun downloads them again.
      expect(env["BUN_INSTALL_CACHE_DIR"]).toBe(join(folder, "bun-cache"))
      expect(env["CACHE_HOLDS"]).toBe("0")
      // Nothing else, but what `bun run` adds for a package script itself.
      const others = Object.keys(env).filter(
        (name) =>
          ![
            "HOME",
            "PATH",
            "TMPDIR",
            "BUN_INSTALL_CACHE_DIR",
            "CACHE_HOLDS",
            "PWD",
            "OLDPWD",
            "SHLVL",
            "_",
            "NODE",
          ].includes(name) && !name.startsWith("npm_")
      )
      expect(others).toEqual([])
    }
  })

  test("a step that cannot even start is a failed build with its step named, not a crash (security review RV9)", async () => {
    const repo = buildRepo({ runner: false })
    const result = await realBuild(repo.root, repo.commit, tempDir("build"), {
      HOME: tempDir("build-home"),
      PATH: process.env.PATH ?? "/usr/bin:/bin",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.step).toBe("bun run compile:linux-x64")
      expect(result.output).toContain("ENOENT")
    }
  })
})

/**
 * The real build of the second build, twice, from the same commit in two
 * separate temporary folders. Needs the network and a few minutes, so it runs
 * only when asked: `ZEKNO_REAL_BUILD=1 bun test test/release/second-build.test.ts`.
 * Each build downloads Bun's two Linux runtimes into its own empty folder,
 * about 107 MB each unpacked, and takes npm packages from Bun's cache on this machine,
 * downloading any that are not there. It builds HEAD, or the commit in
 * ZEKNO_REAL_BUILD_COMMIT. Nothing leaves this machine.
 */
test.skipIf(process.env.ZEKNO_REAL_BUILD !== "1")(
  "the real build gives the same bytes twice",
  async () => {
    const root = join(import.meta.dir, "../../../..")
    const commit =
      process.env.ZEKNO_REAL_BUILD_COMMIT || git(root, "rev-parse", "HEAD")
    const results = []
    for (const label of ["first", "second"]) {
      const folder = tempDir(`real-build-${label}`)
      const started = performance.now()
      const result = await realBuild(root, commit, folder)
      const seconds = (performance.now() - started) / 1000
      if (!result.ok) throw new Error(`${result.step}: ${result.output}`)
      // The runtimes it downloaded, by the names Bun gave them.
      const cache = join(folder, "bun-cache")
      const runtimes = Object.fromEntries(
        readdirSync(cache, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => [
            join(entry.parentPath, entry.name).slice(cache.length + 1),
            sha(
              new Uint8Array(readFileSync(join(entry.parentPath, entry.name)))
            ),
          ])
      )
      results.push({
        label,
        seconds,
        x64: sha(result.x64),
        arm64: sha(result.arm64),
        sizes: [result.x64.length, result.arm64.length],
        runtimes,
      })
      rmSync(folder, { recursive: true, force: true })
    }
    console.log(JSON.stringify({ commit, bun: Bun.version, results }, null, 2))
    expect(results[0]!.x64).toBe(results[1]!.x64)
    expect(results[0]!.arm64).toBe(results[1]!.arm64)
  },
  30 * 60 * 1000
)
