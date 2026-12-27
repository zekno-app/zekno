/**
 * `railpack prepare` as contracts/cli.md CL10 runs it (prepare-run.ts;
 * specs/016-build-from-source, T217): its arguments and environment, the
 * fixture's app, and the run on this machine with a stand-in program written
 * here (a shell script, never Railpack): nothing of this machine's
 * environment reaches it, its home is its own, no standard input, and what
 * it adds under the shared folder is removed after while what was there
 * stays. The stand-in side is checked by the exact commands it sends.
 */
import { afterAll, describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type {
  Answer,
  RunOptions,
} from "../../../../runner/test/support/linux-server/host/host-docker"
import {
  addedTops,
  fixtureApp,
  prepareArgs,
  prepareEnv,
  prepareInStandIn,
  prepareOnHost,
  runPaths,
} from "./prepare-run"

const folders: string[] = []
afterAll(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true })
})
const tempFolder = () => {
  const folder = mkdtempSync(join(tmpdir(), "zekno-railpack-run-"))
  folders.push(folder)
  return folder
}
const bytes = (text: string) => new TextEncoder().encode(text)
const text = (value: Uint8Array | undefined) =>
  new TextDecoder().decode(value ?? new Uint8Array())

describe("CL10's arguments, environment and folders", () => {
  test("prepare's flags before the folder, and the environment set whole under the run's home", () => {
    const paths = runPaths("/r")
    expect(paths).toEqual({
      root: "/r",
      program: "/r/program/railpack",
      code: "/r/railpack/code",
      home: "/r/railpack/home",
      plan: "/r/railpack/plan.json",
      info: "/r/railpack/info.json",
    })
    expect(prepareArgs(paths)).toEqual([
      "prepare",
      "--plan-out",
      "/r/railpack/plan.json",
      "--info-out",
      "/r/railpack/info.json",
      "/r/railpack/code",
    ])
    expect(prepareEnv("/h")).toEqual({
      HOME: "/h",
      XDG_CONFIG_HOME: "/h/.config",
      XDG_CACHE_HOME: "/h/.cache",
      XDG_DATA_HOME: "/h/.local/share",
      XDG_STATE_HOME: "/h/.local/state",
      TMPDIR: "/h/tmp",
      PATH: "/usr/bin:/bin",
      LANG: "C",
    })
  })

  test("a fixture's app is every file but its top plan.* files; a link is refused", () => {
    expect(fixtureApp("node-railpack").map((file) => file.path)).toEqual([
      "package-lock.json",
      "package.json",
      "server.js",
    ])
    const root = tempFolder()
    mkdirSync(join(root, "app", "lib"), { recursive: true })
    writeFileSync(join(root, "app", "plan.macos.json"), "{}")
    writeFileSync(join(root, "app", "plan.macos.md"), "#")
    writeFileSync(join(root, "app", "lib", "plan.txt"), "kept")
    writeFileSync(join(root, "app", "a.js"), "a")
    expect(fixtureApp("app", root)).toEqual([
      { path: "a.js", bytes: bytes("a") },
      { path: "lib/plan.txt", bytes: bytes("kept") },
    ])
    symlinkSync("a.js", join(root, "app", "link.js"))
    expect(() => fixtureApp("app", root)).toThrow(
      "app/link.js is neither a file nor a folder"
    )
  })

  test("what was added: the top of each new branch, and all it held counted", () => {
    expect(
      addedTops(new Set(["/t", "/t/a"]), [
        "/t",
        "/t/a",
        "/t/b",
        "/t/b/c",
        "/t/a/d",
      ])
    ).toEqual({ tops: ["/t/a/d", "/t/b"], count: 3 })
    expect(addedTops(new Set(), ["/t", "/t/x"])).toEqual({
      tops: ["/t"],
      count: 2,
    })
  })
})

describe("the run on this machine", () => {
  /** A program that writes what it was given into the plan, and adds under `shared`. */
  const program = (shared: string) =>
    bytes(
      [
        "#!/bin/sh",
        `mkdir -p '${shared}/mise' && echo x > '${shared}/mise/added'`,
        "{",
        '  echo "args=$*"',
        '  echo "cwd=$(pwd)"',
        '  echo "stdin=$(cat)"',
        '  echo "code=$(ls "$6" | tr "\\n" " ")"',
        "  env | LC_ALL=C sort",
        '} > "$3"',
        "echo printed",
        "echo warned >&2",
        "",
      ].join("\n")
    )

  test("nothing of this machine's environment, its own home, no input; what it added under the shared folder removed, what was there kept", async () => {
    const tmp = tempFolder()
    const shared = join(tempFolder(), "railpack")
    mkdirSync(join(shared, "before"), { recursive: true })
    process.env.ZEKNO_CHECK_MARKER = "must-not-reach-railpack"
    let made
    try {
      made = await prepareOnHost(
        program(shared),
        [
          { path: "package.json", bytes: bytes("{}") },
          { path: "src/a.js", bytes: bytes("a") },
        ],
        { tmp, railpackTmp: shared }
      )
    } finally {
      delete process.env.ZEKNO_CHECK_MARKER
    }
    expect(made.code).toBe(0)
    expect(made.output).toBe("printed\nwarned\n")
    expect(made.added).toBe(2)
    expect(readdirSync(shared)).toEqual(["before"])
    expect(readdirSync(tmp)).toEqual([])
    const seen = text(made.plan).split("\n")
    const root = /--plan-out (.+)\/railpack\/plan\.json /.exec(seen[0]!)?.[1]
    expect(root).toBeDefined()
    expect(root!.startsWith(`${tmp}/zekno-check-railpack-`)).toBe(true)
    expect(seen[0]).toBe(`args=${prepareArgs(runPaths(root!)).join(" ")}`)
    // The shell prints the home's real path: the system's temporary folder may be a link.
    expect(seen[1]).toBe(
      `cwd=${realpathSync(tmp)}${root!.slice(tmp.length)}/railpack/home`
    )
    expect(seen[2]).toBe("stdin=")
    expect(seen[3]).toBe("code=package.json src ")
    const env = Object.fromEntries(
      seen
        .slice(4)
        .filter((line) => line !== "")
        .map((line) => [
          line.slice(0, line.indexOf("=")),
          line.slice(line.indexOf("=") + 1),
        ])
    )
    const expected = prepareEnv(`${root}/railpack/home`)
    expect(env).toMatchObject(expected)
    // The shell itself may set these; nothing else is there.
    expect(
      Object.keys(env).filter(
        (name) =>
          !(name in expected) && !["PWD", "SHLVL", "_", "OLDPWD"].includes(name)
      )
    ).toEqual([])
  })

  test("no plan: undefined, with its status", async () => {
    const tmp = tempFolder()
    const made = await prepareOnHost(
      bytes("#!/bin/sh\necho no plan >&2\nexit 3\n"),
      [{ path: "a", bytes: bytes("a") }],
      { tmp, railpackTmp: join(tempFolder(), "none") }
    )
    expect(made).toMatchObject({ code: 3, plan: undefined, added: 0 })
    expect(made.output).toBe("no plan\n")
    expect(readdirSync(tmp)).toEqual([])
  })
})

describe("the run on this machine with zekno's mise placed (pick 1; T218)", () => {
  const MISE = { version: "9.9.9", bytes: bytes("the checked mise\n") }
  /** A program that writes into the plan what it finds where Railpack runs mise, then adds a file beside it. */
  const looking = (shared: string) =>
    bytes(
      [
        "#!/bin/sh",
        "{",
        `  ls -ld '${shared}' '${shared}/mise' '${shared}/mise/mise-9.9.9' | cut -c1-10`,
        `  cat '${shared}/mise/mise-9.9.9'`,
        '} > "$3"',
        `echo x > '${shared}/mise/added'`,
        "",
      ].join("\n")
    )
  const APP = [{ path: "a", bytes: bytes("a") }]

  test("the program is there before Railpack starts, it and its folders closed to others; after, it is removed with what Railpack added, and is not counted as added", async () => {
    const tmp = tempFolder()
    const shared = join(tempFolder(), "railpack")
    const made = await prepareOnHost(looking(shared), APP, {
      tmp,
      railpackTmp: shared,
      mise: MISE,
    })
    expect(made.code).toBe(0)
    expect(text(made.plan)).toBe(
      "drwx------\ndrwx------\n-rwx------\nthe checked mise\n"
    )
    expect(made.added).toBe(1)
    expect(existsSync(shared)).toBe(false)
    expect(readdirSync(tmp)).toEqual([])
  })

  test("a folder that was there keeps what it held, and loses only the program placed and what Railpack added", async () => {
    const shared = join(tempFolder(), "railpack")
    mkdirSync(join(shared, "before"), { recursive: true })
    mkdirSync(join(shared, "mise"))
    writeFileSync(join(shared, "mise", "kept"), "kept")
    const made = await prepareOnHost(looking(shared), APP, {
      tmp: tempFolder(),
      railpackTmp: shared,
      mise: MISE,
    })
    expect(text(made.plan)).toContain("the checked mise\n")
    expect(made.added).toBe(1)
    expect(readdirSync(shared).sort()).toEqual(["before", "mise"])
    expect(readdirSync(join(shared, "mise"))).toEqual(["kept"])
  })

  test("the same program already there is used and left; another one there stops the check before Railpack runs, and is left", async () => {
    const shared = join(tempFolder(), "railpack")
    mkdirSync(join(shared, "mise"), { recursive: true })
    const placed = join(shared, "mise", "mise-9.9.9")
    writeFileSync(placed, MISE.bytes, { mode: 0o700 })
    const made = await prepareOnHost(looking(shared), APP, {
      tmp: tempFolder(),
      railpackTmp: shared,
      mise: MISE,
    })
    expect(made.added).toBe(1)
    expect(text(new Uint8Array(readFileSync(placed)))).toBe(
      "the checked mise\n"
    )
    writeFileSync(placed, "another program\n")
    const tmp = tempFolder()
    await expect(
      prepareOnHost(looking(shared), APP, {
        tmp,
        railpackTmp: shared,
        mise: MISE,
      })
    ).rejects.toThrow(
      `${placed} holds another program than the pinned mise 9.9.9: the check places zekno's mise only where none is, and removes only its own`
    )
    expect(readFileSync(placed, "utf8")).toBe("another program\n")
    expect(readdirSync(join(shared, "mise"))).toEqual(["mise-9.9.9"])
    expect(readdirSync(tmp)).toEqual([])
  })

  test("a link where one of the two folders should be stops the check before Railpack runs", async () => {
    const base = tempFolder()
    const shared = join(base, "railpack")
    mkdirSync(join(base, "elsewhere"))
    mkdirSync(shared)
    symlinkSync(join(base, "elsewhere"), join(shared, "mise"))
    await expect(
      prepareOnHost(looking(shared), APP, {
        tmp: tempFolder(),
        railpackTmp: shared,
        mise: MISE,
      })
    ).rejects.toThrow(`${shared}/mise is there and is not a folder`)
    expect(readdirSync(join(base, "elsewhere"))).toEqual([])
  })
})

describe("the run in the stand-in", () => {
  test("sends the program and the app on standard input, runs CL10's command under env -i and timeout, and removes what was added", async () => {
    const calls: { args: readonly string[]; stdin?: string }[] = []
    let listed = 0
    const run = async (
      args: readonly string[],
      options?: RunOptions
    ): Promise<Answer> => {
      const stdin =
        options?.stdin && "file" in options.stdin
          ? readFileSync(options.stdin.file, "utf8")
          : undefined
      calls.push({ args, stdin })
      if (args[2]?.includes("find"))
        return listed++ === 0
          ? { code: 0, stdout: "", stderr: "" }
          : {
              code: 0,
              stdout: "/tmp/railpack\0/tmp/railpack/mise\0",
              stderr: "",
            }
      if (args[2]?.includes("head -c"))
        return { code: 0, stdout: '{"plan":1}', stderr: "" }
      if (args[2]?.includes("env -i"))
        return { code: 0, stdout: "out\n", stderr: "err\n" }
      return { code: 0, stdout: "", stderr: "" }
    }
    const made = await prepareInStandIn(run, bytes("program"), [
      { path: "package.json", bytes: bytes("{}") },
    ])
    expect(made).toMatchObject({
      code: 0,
      output: "out\nerr\n",
      plan: bytes('{"plan":1}'),
      added: 2,
    })
    const root =
      /^(\/tmp\/zekno-check-railpack-[0-9a-f]{8})\/program\/railpack$/.exec(
        String(calls[1]!.args[4])
      )![1]!
    const paths = runPaths(root)
    const put =
      'umask 077 && mkdir -p "$(dirname "$1")" && cat > "$1" && chmod "$2" "$1"'
    expect(calls.map((call) => [call.args, call.stdin])).toEqual([
      [
        [
          "sh",
          "-c",
          'if [ -e "$1" ]; then find "$1" -print0; fi',
          "sh",
          "/tmp/railpack",
        ],
        undefined,
      ],
      [["sh", "-c", put, "sh", paths.program, "700"], "program"],
      [["sh", "-c", put, "sh", `${paths.code}/package.json`, "644"], "{}"],
      [
        ["mkdir", "-p", "-m", "700", paths.home, `${paths.home}/tmp`],
        undefined,
      ],
      [
        [
          "sh",
          "-c",
          'cd "$1" || exit 125; shift; exec env -i "$@"',
          "sh",
          paths.home,
          ...Object.entries(prepareEnv(paths.home)).map(
            ([k, v]) => `${k}=${v}`
          ),
          "/usr/bin/timeout",
          "-k",
          "2",
          "120",
          paths.program,
          ...prepareArgs(paths),
        ],
        undefined,
      ],
      [
        [
          "sh",
          "-c",
          'if [ -f "$1" ]; then exec head -c "$2" "$1"; else exit 3; fi',
          "sh",
          paths.plan,
          String(1024 * 1024 + 1),
        ],
        undefined,
      ],
      [
        [
          "sh",
          "-c",
          'if [ -e "$1" ]; then find "$1" -print0; fi',
          "sh",
          "/tmp/railpack",
        ],
        undefined,
      ],
      [["rm", "-rf", "--", "/tmp/railpack"], undefined],
      [["rm", "-rf", "--", root], undefined],
    ])
  })
})
