/**
 * Running `railpack prepare` (specs/016-build-from-source, contracts/cli.md
 * CL10, "mise's folder, around each run" and "The run"; FR-055, FR-056;
 * tasks T237; picks 1 and 3), with a stand-in `railpack`, a shell script
 * this test writes, that records what it was given and does what the test
 * asks; a temporary folder in place of `/tmp/railpack` and a temporary
 * profile folder. Nothing runs the real Railpack or mise, and nothing
 * reaches the network.
 */
import { afterEach, describe, expect, test } from "bun:test"
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { seenOf } from "../../src/pack/spool"
import type { SentEntry } from "../../src/pack/entries"
import {
  railpackLineText,
  RailpackStop,
  type RailpackLine,
} from "../../src/railpack/lines"
import { RAILPACK_LOCK } from "../../src/railpack/lock"
import {
  prepareArgs,
  prepareEnv,
  reasonOf,
  runRailpack,
  type RunInput,
} from "../../src/railpack/run"
import { sha256 } from "./stand-ins"

const COMMITTED = join(
  import.meta.dir,
  "../../../runner/test/support/linux-server/fixtures/node-railpack/plan.macos.json"
)
const MISE_BYTES = new TextEncoder().encode("the checked mise\n".repeat(64))
const NAME = "mise-2026.11.12"
const temporary = (label: string) =>
  mkdtempSync(join(tmpdir(), `zekno-run-${label}-`))

/** The app sent: two files and a folder, as pass 1 would list them. */
function app(): readonly SentEntry[] {
  const root = temporary("app")
  mkdirSync(join(root, "src"))
  writeFileSync(join(root, "package.json"), '{"name":"shop"}\n')
  writeFileSync(join(root, "src/server.js"), "console.log(1)\n", {
    mode: 0o755,
  })
  const file = (name: string, mode: 0o644 | 0o755): SentEntry => ({
    name,
    kind: "file",
    mode,
    size: lstatSync(join(root, name)).size,
    path: join(root, name),
    seen: seenOf(lstatSync(join(root, name), { bigint: true })),
  })
  return [
    file("package.json", 0o644),
    { name: "src/", kind: "folder", mode: 0o755, size: 0 },
    file("src/server.js", 0o755),
  ]
}

type World = {
  readonly input: RunInput
  readonly record: string
  readonly mise: string
  readonly run: string
}

/**
 * A run of a stand-in `railpack` whose behaviour is `script`, a few lines of
 * sh run after it recorded its arguments, environment, folder, the files it
 * was given and what mise's folder held; `$plan` is where it writes a plan,
 * `$mise` mise's folder.
 */
function world(script: string, change: Partial<RunInput> = {}): World {
  const at = temporary("world")
  const record = join(at, "record")
  const folder = join(at, "railpack")
  const mise = join(folder, "mise")
  const program = join(at, "railpack-stand-in")
  writeFileSync(
    program,
    [
      "#!/bin/sh",
      `rec='${record}'`,
      `mise='${mise}'`,
      `committed='${COMMITTED}'`,
      'pwd > "$rec.cwd"',
      'env > "$rec.env"',
      'for a in "$@"; do printf "%s\\n" "$a"; done > "$rec.args"',
      'cat > "$rec.stdin"',
      'plan=""; code=""; prev=""',
      'for a in "$@"; do [ "$prev" = "--plan-out" ] && plan="$a"; prev="$a"; code="$a"; done',
      '(cd "$code" && find . | sort) > "$rec.files"',
      'ls -A "$mise" > "$rec.mise"',
      'cp "$mise/' + NAME + '" "$rec.program"',
      '[ -e "$HOME/left-behind" ] && echo yes > "$rec.saw-left"',
      'echo here > "$HOME/left-behind"',
      script,
      "",
    ].join("\n"),
    { mode: 0o755 }
  )
  const run = join(at, "run")
  mkdirSync(run, { mode: 0o700 })
  return {
    record,
    mise,
    run,
    input: {
      tools: {
        railpack: program,
        mise: {
          version: "2026.11.12",
          sha256: sha256(MISE_BYTES),
          bytes: MISE_BYTES,
        },
      },
      home: join(at, "home"),
      run,
      entries: app(),
      variables: [],
      service: "web",
      folder,
      watchMs: 20,
      lookMs: 20,
      ...change,
    },
  }
}

const OK =
  'cp "$committed" "$plan"; mkdir -p "$mise/cache"; echo c > "$mise/cache/x"; touch "$mise/.lock"'

async function stopOf(promise: Promise<unknown>): Promise<RailpackLine> {
  try {
    await promise
  } catch (error) {
    if (error instanceof RailpackStop) return error.line
    throw error
  }
  throw new Error("it did not stop")
}

const read = (path: string) => readFileSync(path, "utf8")

const MARKER = "ZEKNO_TEST_MARKER_T237"
afterEach(() => {
  delete process.env[MARKER]
})

describe("runRailpack (T237)", () => {
  test("gives back the plan it wrote, run as CL10 writes it, on a copy of exactly the packed files, from a home of its own", async () => {
    const { input, record, run } = world(OK, {
      variables: [
        { name: "NODE_ENV", value: "production" },
        { name: "API_URL", value: "https://api.shop.example.com" },
      ],
    })
    const prepared = await runRailpack(input)
    expect(prepared.plan).toEqual(new Uint8Array(readFileSync(COMMITTED)))
    // By its real path: where the system's temporary folder is a link, as macOS's is, the names differ.
    const own = join(realpathSync(run), "railpack")
    expect(read(`${record}.args`).split("\n").slice(0, -1)).toEqual([
      "prepare",
      "--plan-out",
      join(own, "plan.json"),
      "--info-out",
      join(own, "info.json"),
      "--env",
      "API_URL=https://api.shop.example.com",
      "--env",
      "NODE_ENV=production",
      join(own, "code"),
    ])
    expect(read(`${record}.cwd`).trim()).toEndWith(join(own, "home"))
    expect(read(`${record}.files`).split("\n").slice(0, -1)).toEqual([
      ".",
      "./package.json",
      "./src",
      "./src/server.js",
    ])
    // No standard input.
    expect(read(`${record}.stdin`)).toBe("")
    // Its own folder is gone after the run: the copy, the home, the plan.
    expect(existsSync(own)).toBe(false)
  })

  test("a run folder reached through a link is given to Railpack by its real path, every folder of it", async () => {
    // Railpack 0.44.0 keeps the versions an app's own files ask of mise only
    // when the path mise names for them starts with the folder as given, and
    // mise names real paths: through a link, `.tool-versions` was not used
    // (check R16's macOS side, run 52150426778 of `linux checks`).
    const real = realpathSync(temporary("real"))
    mkdirSync(join(real, "run"), { mode: 0o700 })
    const link = join(temporary("link"), "profile")
    symlinkSync(real, link)
    const { input, record } = world(OK, { run: join(link, "run") })
    const prepared = await runRailpack(input)
    expect(prepared.plan).toEqual(new Uint8Array(readFileSync(COMMITTED)))
    const own = join(real, "run/railpack")
    const args = read(`${record}.args`).split("\n").slice(0, -1)
    expect(args).toEqual([
      "prepare",
      "--plan-out",
      join(own, "plan.json"),
      "--info-out",
      join(own, "info.json"),
      join(own, "code"),
    ])
    const env = read(`${record}.env`).split("\n")
    for (const [name, value] of Object.entries(prepareEnv(join(own, "home"))))
      expect(env).toContain(`${name}=${value}`)
    expect(env.join("\n")).not.toContain(link)
    expect(read(`${record}.cwd`).trim()).toBe(join(own, "home"))
    expect(existsSync(own)).toBe(false)
  })

  test("a marker in the person's environment never reaches it: its environment is set whole", async () => {
    process.env[MARKER] = "seen"
    const { input, record, run } = world(OK)
    await runRailpack(input)
    const env = read(`${record}.env`)
    expect(env).not.toContain(MARKER)
    const names = env
      .split("\n")
      .filter((line) => line !== "")
      .map((line) => line.slice(0, line.indexOf("=")))
    // The shell adds PWD, SHLVL and `_` of its own.
    expect(
      names
        .filter((name) => !["PWD", "SHLVL", "_", "OLDPWD"].includes(name))
        .sort()
    ).toEqual(Object.keys(prepareEnv("/x")).sort())
    const home = join(run, "railpack", "home")
    for (const [name, value] of Object.entries(prepareEnv(home)))
      expect(env).toContain(`${name}=${value}\n`)
  })

  test("a file one run leaves in its home is gone at the next", async () => {
    const first = world(OK)
    await runRailpack(first.input)
    await runRailpack(first.input)
    expect(existsSync(`${first.record}.saw-left`)).toBe(false)
  })

  test("mise's folder: cleared before the run and after it, the checked mise placed, the lock released", async () => {
    const { input, record, mise } = world(OK)
    mkdirSync(join(mise, "state"), { recursive: true })
    writeFileSync(
      join(mise, "state", "tracked"),
      "from a run zekno did not start"
    )
    await runRailpack(input)
    // During the run: the program only (cleared before), and it is the checked bytes.
    expect(read(`${record}.mise`).trim()).toBe(NAME)
    expect(new Uint8Array(readFileSync(`${record}.program`))).toEqual(
      MISE_BYTES
    )
    // After it: what the stand-in's mise left is gone.
    expect(readdirSync(mise)).toEqual([NAME])
    expect(lstatSync(mise).mode & 0o777).toBe(0o700)
    expect(existsSync(join(input.home, RAILPACK_LOCK))).toBe(false)
  })

  test("no plan: I24 with Railpack's reason, cleaned, in its form with a service or at a first deploy", async () => {
    const failing =
      'printf "\\033[31mError:\\033[0m\\n" >&2; echo "no start command was found." >&2; exit 1'
    expect(await stopOf(runRailpack(world(failing).input))).toEqual({
      id: "I24",
      service: "web",
      reason: "no start command was found",
    })
    expect(
      await stopOf(runRailpack(world(failing, { service: null }).input))
    ).toMatchObject({ id: "I24", service: null })
    // Exit 0 with no plan written is no plan either.
    expect(
      await stopOf(runRailpack(world('echo "nothing to do"').input))
    ).toEqual({ id: "I24", service: "web", reason: "nothing to do" })
  })

  test("output past its 64 KiB is not kept, and the reason is still its last line", async () => {
    const flood =
      'i=0; while [ $i -lt 3000 ]; do echo "line $i of the flood, a long one to fill the pipe quickly" >&2; i=$((i+1)); done; echo "the real reason." >&2; exit 1'
    expect(await stopOf(runRailpack(world(flood).input))).toEqual({
      id: "I24",
      service: "web",
      reason: "the real reason",
    })
  })

  test("a kept program that cannot be started is I24's form for it, with the pin's version (2026-12-01)", async () => {
    const { input } = world(OK, { version: "0.43.1" })
    chmodSync(input.tools.railpack, 0o600)
    const line = await stopOf(runRailpack(input))
    expect(line).toEqual({
      id: "I24",
      service: "web",
      reason: "",
      unstarted: "0.43.1",
    })
    expect(railpackLineText(line)).toStartWith(
      "zekno could not start Railpack 0.43.1 on this machine."
    )
    expect(existsSync(join(input.home, RAILPACK_LOCK))).toBe(false)
    // With no version given, the form has no words to say, and says its id.
    const bare = world(OK)
    chmodSync(bare.input.tools.railpack, 0o600)
    expect(railpackLineText(await stopOf(runRailpack(bare.input)))).toBe("I24")
  })

  test("no reason at all: I24's form with no reason (2026-12-01)", async () => {
    const line = await stopOf(runRailpack(world("exit 3").input))
    expect(line).toEqual({ id: "I24", service: "web", reason: "" })
    expect(railpackLineText(line)).toStartWith(
      "Railpack made no plan for this folder, and gave no reason."
    )
  })

  test("an entry of mise's folder that cannot be removed before the run: I40, nothing run, the lock released", async () => {
    const { input, record, mise } = world(OK)
    const stuck = join(mise, "state")
    mkdirSync(stuck, { recursive: true, mode: 0o700 })
    chmodSync(input.folder!, 0o700)
    writeFileSync(join(stuck, "left"), "an earlier run's")
    chmodSync(stuck, 0o500)
    try {
      expect(await stopOf(runRailpack(input))).toEqual({ id: "I40" })
      expect(existsSync(`${record}.args`)).toBe(false)
      expect(existsSync(join(input.home, RAILPACK_LOCK))).toBe(false)
    } finally {
      chmodSync(stuck, 0o700)
    }
  })

  test("a run past its time limit is cut: I35, and mise's folder and the lock are cleared after it", async () => {
    const { input, mise } = world(`${OK}; exec sleep 30`, { limitMs: 300 })
    const started = Date.now()
    expect(await stopOf(runRailpack(input))).toMatchObject({
      id: "I35",
      service: "web",
    })
    expect(Date.now() - started).toBeLessThan(5000)
    expect(readdirSync(mise)).toEqual([NAME])
    expect(existsSync(join(input.home, RAILPACK_LOCK))).toBe(false)
  })

  test("the placed mise removed while Railpack runs: it is stopped, I33's form for a program removed", async () => {
    const { input } = world(`rm "$mise/${NAME}"; exec sleep 30`)
    const started = Date.now()
    expect(await stopOf(runRailpack(input))).toEqual({ id: "I33", gone: true })
    expect(Date.now() - started).toBeLessThan(5000)
  })

  test("the placed mise changed, even by a run that ends at once: I33, and its plan is not used", async () => {
    const { input } = world(`${OK}; printf x >> "$mise/${NAME}"`)
    expect(await stopOf(runRailpack(input))).toEqual({ id: "I33", gone: false })
  })

  test("a program Railpack left holding its output does not hold the run past a short grace", async () => {
    const { input } = world(`${OK}; (sleep 3 &); exit 0`)
    const started = Date.now()
    const prepared = await runRailpack(input)
    expect(prepared.plan.length).toBeGreaterThan(0)
    expect(Date.now() - started).toBeLessThan(2800)
    // The stand-in's own sleep ends by itself; nothing of this test is left running.
    await Bun.sleep(3100 - (Date.now() - started))
  })

  test("a link in place of Railpack's folder stops before anything runs: I32", async () => {
    const { input, record } = world(OK)
    const elsewhere = temporary("elsewhere")
    symlinkSync(elsewhere, input.folder!)
    expect(await stopOf(runRailpack(input))).toEqual({
      id: "I32",
      path: input.folder!,
      fault: "link",
    })
    expect(existsSync(`${record}.args`)).toBe(false)
    expect(readdirSync(elsewhere)).toEqual([])
    expect(existsSync(join(input.home, RAILPACK_LOCK))).toBe(false)
  })

  test("two runs at once: the second waits for the first, said once (I34)", async () => {
    const first = world(`${OK}; sleep 0.5`)
    const second = world(OK)
    let waits = 0
    const both = await Promise.all([
      runRailpack(first.input),
      (async () => {
        await Bun.sleep(100)
        return runRailpack({
          ...second.input,
          home: first.input.home,
          folder: first.input.folder,
          waiting: () => waits++,
        })
      })(),
    ])
    expect(both.length).toBe(2)
    expect(waits).toBe(1)
  })
})

describe("its arguments", () => {
  const paths = { plan: "/r/plan.json", info: "/r/info.json", code: "/r/code" }

  test("the settings' start command, when given, as --start-cmd after --info-out", () => {
    expect(prepareArgs(paths, [], "bun run start")).toEqual([
      "prepare",
      "--plan-out",
      "/r/plan.json",
      "--info-out",
      "/r/info.json",
      "--start-cmd",
      "bun run start",
      "/r/code",
    ])
    expect(prepareArgs(paths, [], null)).not.toContain("--start-cmd")
  })

  test("a name never given to a Railpack build, or not a variable's name, is never passed", () => {
    for (const name of [
      "RAILPACK_BUILD_CMD",
      "mise_env",
      "HTTP_PROXY",
      "-x",
      "A=B",
    ])
      expect(() => prepareArgs(paths, [{ name, value: "1" }])).toThrow()
  })

  test("Railpack's reason: its last line with words, cleaned, without a last full stop", () => {
    expect(reasonOf("first\n\u001b[1mno plan.\u001b[0m\n\n", "")).toBe(
      "no plan"
    )
    expect(reasonOf("", "only on standard output\n")).toBe(
      "only on standard output"
    )
    expect(reasonOf("", "")).toBe("")
  })
})
