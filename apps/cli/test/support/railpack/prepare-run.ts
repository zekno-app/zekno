/**
 * `railpack prepare` as contracts/cli.md CL10 says zekno runs it, for the
 * Railpack checks (specs/016-build-from-source, T217; T218 to T220 run it
 * the same way, as the contract writes it until `src/railpack/run.ts`
 * exists, then as that file does):
 *
 * - on a copy of the app's files in the run's own folder, `<run>/railpack/code`;
 * - `railpack prepare --plan-out <run>/railpack/plan.json --info-out
 *   <run>/railpack/info.json <run>/railpack/code`, the flags confirmed at M3
 *   on 0.44.0 by `railpack prepare --help` (2026-12-01), options before the
 *   folder as its help writes them; no start command and no `--env`, since
 *   the fixture has no settings and check R7 has not run;
 * - the environment set whole: `HOME`, the four `XDG_*` folders and `TMPDIR`
 *   under `<run>/railpack/home/`, `PATH=/usr/bin:/bin`, `LANG=C`, nothing of
 *   the machine's; no standard input; the home as its working folder; output
 *   kept to 64 KiB; at most 120 seconds.
 *
 * Given zekno's checked mise, the run on this machine is zekno's own of
 * step 2 (T218): the mise placed first at `/tmp/railpack/mise/mise-<version>`
 * as pick 1 says, and the arguments and environment of
 * `src/railpack/run.ts` itself.
 *
 * On this machine (the macOS side) or in the Linux stand-in through
 * `gate.ts` (the Linux side). Railpack 0.44.0 also keeps `mise` in
 * `/tmp/railpack`, whatever its environment says (fixtures/node-railpack/
 * plan.macos.md): what a run adds there is removed after it, so the next
 * run, R16's among them, meets the folder as it was; what was there before
 * is left. The run's own folder is removed too.
 */
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { randomBytes } from "node:crypto"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import type { InStandIn } from "../../../../runner/test/support/linux-server/build-runs/rb7"
import { firstLine } from "../../../../runner/test/support/linux-server/host/host-lists"
import {
  prepareArgs as zeknoArgs,
  prepareEnv as zeknoEnv,
} from "../../../src/railpack/run"

export const PREPARE_SECONDS = 120
export const OUTPUT_LIMIT = 64 * 1024
/** The most of a plan a check reads, as CL10's reading of it. */
export const PLAN_LIMIT = 1024 * 1024
/** Where Railpack 0.44.0 keeps mise, outside the run's folders. */
export const RAILPACK_TMP = "/tmp/railpack"
/** The Linux checks' fixtures; a Railpack fixture's plans are its `plan.*` files. */
export const FIXTURES = join(
  import.meta.dir,
  "../../../../runner/test/support/linux-server/fixtures"
)

export type RunPaths = {
  readonly root: string
  readonly program: string
  readonly code: string
  readonly home: string
  readonly plan: string
  readonly info: string
}

/** A run's folders and files under `root`. */
export function runPaths(root: string): RunPaths {
  return {
    root,
    program: `${root}/program/railpack`,
    code: `${root}/railpack/code`,
    home: `${root}/railpack/home`,
    plan: `${root}/railpack/plan.json`,
    info: `${root}/railpack/info.json`,
  }
}

/** CL10's arguments after the program. */
export function prepareArgs(paths: RunPaths): string[] {
  return [
    "prepare",
    "--plan-out",
    paths.plan,
    "--info-out",
    paths.info,
    paths.code,
  ]
}

/** CL10's environment, set whole. */
export function prepareEnv(home: string): Record<string, string> {
  return {
    HOME: home,
    XDG_CONFIG_HOME: `${home}/.config`,
    XDG_CACHE_HOME: `${home}/.cache`,
    XDG_DATA_HOME: `${home}/.local/share`,
    XDG_STATE_HOME: `${home}/.local/state`,
    TMPDIR: `${home}/tmp`,
    PATH: "/usr/bin:/bin",
    LANG: "C",
  }
}

export type AppFile = { readonly path: string; readonly bytes: Uint8Array }

/** A fixture's app: every file of its folder but its `plan.*` files, by `/`-separated path, sorted. */
export function fixtureApp(name: string, root: string = FIXTURES): AppFile[] {
  const files: AppFile[] = []
  const walk = (relative: string) => {
    for (const entry of readdirSync(join(root, name, relative)).sort()) {
      const path = relative === "" ? entry : `${relative}/${entry}`
      const info = lstatSync(join(root, name, path))
      if (info.isDirectory()) walk(path)
      else if (!info.isFile())
        throw new Error(`${name}/${path} is neither a file nor a folder`)
      else if (relative !== "" || !entry.startsWith("plan."))
        files.push({ path, bytes: readFileSync(join(root, name, path)) })
    }
  }
  walk("")
  return files
}

export type Prepared = {
  /** The exit status; -1 when it was stopped at its time limit. */
  readonly code: number
  readonly seconds: number
  /** Standard output, then standard error, kept to 64 KiB. */
  readonly output: string
  /** The plan it wrote, or undefined. */
  readonly plan: Uint8Array | undefined
  /** How many entries it added under /tmp/railpack, all removed after. */
  readonly added: number
}

const keep = (text: string) =>
  text.length > OUTPUT_LIMIT ? text.slice(0, OUTPUT_LIMIT) : text

/** Every path under `folder` and `folder` itself, links not followed; none when it is not there. */
function entriesUnder(folder: string): Set<string> {
  const found = new Set<string>()
  if (!existsSync(folder)) return found
  const walk = (path: string) => {
    found.add(path)
    if (lstatSync(path).isDirectory())
      for (const entry of readdirSync(path)) walk(join(path, entry))
  }
  walk(folder)
  return found
}

/** Of `after`, the paths not in `before` whose folder was there before: removing each removes all that was added. */
export function addedTops(
  before: ReadonlySet<string>,
  after: Iterable<string>
): { tops: string[]; count: number } {
  const added = [...after].filter((path) => !before.has(path)).sort()
  const tops = added.filter((path) => !added.includes(dirname(path)))
  return { tops, count: added.length }
}

/** Removes what was added under `folder` since `there`; counts what was added since `before`, which may hold the mise placed. */
function removeAddedOnHost(
  folder: string,
  before: ReadonlySet<string>,
  there: ReadonlySet<string> = before
) {
  const now = entriesUnder(folder)
  for (const path of addedTops(there, now).tops)
    rmSync(path, { recursive: true, force: true })
  return addedTops(before, now).count
}

/** The checked mise zekno places where Railpack runs it, and its version. */
export type PlacedMise = {
  readonly version: string
  readonly bytes: Uint8Array
}

/** Where zekno places mise for Railpack 0.44.0 (pick 1), under the folder Railpack fixes. */
export const placedMiseUnder = (shared: string, version: string): string =>
  `${shared}/mise/mise-${version}`

const sha256 = (bytes: Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")

/**
 * Places `mise` where Railpack runs it, as zekno does before each run
 * (research/step2-decisions.md, pick 1): each of the two folders made
 * closed to others when it is not there, and a real folder when it is; the
 * program closed to others. The same program already there is used as it
 * is; another one stops the check, which places its own only where none is.
 */
function placeMiseOnHost(shared: string, mise: PlacedMise) {
  for (const folder of [shared, `${shared}/mise`]) {
    const stat = lstatSync(folder, { throwIfNoEntry: false })
    if (stat === undefined) {
      mkdirSync(folder, { mode: 0o700 })
      chmodSync(folder, 0o700)
    } else if (!stat.isDirectory())
      throw new Error(
        `${folder} is there and is not a folder: the check places no mise in it`
      )
  }
  const path = placedMiseUnder(shared, mise.version)
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (stat === undefined) {
    writeFileSync(path, mise.bytes, { mode: 0o700, flag: "wx" })
    chmodSync(path, 0o700)
    return
  }
  if (
    !stat.isFile() ||
    sha256(new Uint8Array(readFileSync(path))) !== sha256(mise.bytes)
  )
    throw new Error(
      `${path} holds another program than the pinned mise ${mise.version}: the check places zekno's mise only where none is, and removes only its own`
    )
}

/** Runs `program` (the bytes of a `railpack` for this machine) as CL10 does, on a copy of `app`, with `options.mise` placed first when given. */
export async function prepareOnHost(
  program: Uint8Array,
  app: readonly AppFile[],
  options: {
    readonly tmp?: string
    readonly railpackTmp?: string
    /** zekno's checked mise, placed first as zekno places it; without it Railpack fetches its own. */
    readonly mise?: PlacedMise
  } = {}
): Promise<Prepared> {
  const shared = options.railpackTmp ?? RAILPACK_TMP
  const there = entriesUnder(shared)
  let before = there
  if (options.mise !== undefined) {
    try {
      placeMiseOnHost(shared, options.mise)
    } catch (error) {
      removeAddedOnHost(shared, there)
      throw error
    }
    before = entriesUnder(shared)
  }
  const paths = runPaths(
    mkdtempSync(join(options.tmp ?? tmpdir(), "zekno-check-railpack-"))
  )
  let ran: Omit<Prepared, "added"> | undefined
  let added: number
  try {
    mkdirSync(dirname(paths.program), { mode: 0o700 })
    writeFileSync(paths.program, program, { mode: 0o700, flag: "wx" })
    for (const file of app) {
      mkdirSync(dirname(join(paths.code, file.path)), {
        recursive: true,
        mode: 0o700,
      })
      writeFileSync(join(paths.code, file.path), file.bytes, { mode: 0o644 })
    }
    // With zekno's mise placed, the run is zekno's own: its arguments and environment, from the program.
    const zeknos = options.mise !== undefined
    const env = zeknos ? zeknoEnv(paths.home) : prepareEnv(paths.home)
    const args = zeknos ? zeknoArgs(paths, []) : prepareArgs(paths)
    mkdirSync(env.TMPDIR!, { recursive: true, mode: 0o700 })
    const started = performance.now()
    const child = Bun.spawn([paths.program, ...args], {
      cwd: paths.home,
      env,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
      timeout: PREPARE_SECONDS * 1000,
      killSignal: "SIGKILL",
    })
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    ran = {
      code: child.signalCode === null ? code : -1,
      seconds: (performance.now() - started) / 1000,
      output: keep(out + err),
      plan: existsSync(paths.plan)
        ? new Uint8Array(readFileSync(paths.plan)).subarray(0, PLAN_LIMIT + 1)
        : undefined,
    }
  } finally {
    added = removeAddedOnHost(shared, before, there)
    rmSync(paths.root, { recursive: true, force: true })
  }
  return { ...ran!, added }
}

/** The answer of a command in the stand-in; a failure throws one line naming `what`. */
async function must(run: InStandIn, what: string, args: string[]) {
  const answer = await run(args)
  if (answer.code !== 0)
    throw new Error(
      `${what} in the stand-in failed (exit ${answer.code}): ${firstLine(answer)}`
    )
  return answer
}

/** Writes `bytes` to `path` in the stand-in with `mode`, through a file of this machine on standard input. */
async function putBytes(
  run: InStandIn,
  path: string,
  bytes: Uint8Array,
  mode: "700" | "644"
) {
  const folder = mkdtempSync(join(tmpdir(), "zekno-check-railpack-put-"))
  try {
    const file = join(folder, "file")
    writeFileSync(file, bytes, { mode: 0o600 })
    const answer = await run(
      [
        "sh",
        "-c",
        'umask 077 && mkdir -p "$(dirname "$1")" && cat > "$1" && chmod "$2" "$1"',
        "sh",
        path,
        mode,
      ],
      { stdin: { file } }
    )
    if (answer.code !== 0)
      throw new Error(
        `writing ${path} in the stand-in failed (exit ${answer.code}): ${firstLine(answer)}`
      )
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

/** Every path under /tmp/railpack in the stand-in, and the folder itself; none when it is not there. */
async function entriesInStandIn(run: InStandIn): Promise<Set<string>> {
  const answer = await must(run, "listing /tmp/railpack", [
    "sh",
    "-c",
    'if [ -e "$1" ]; then find "$1" -print0; fi',
    "sh",
    RAILPACK_TMP,
  ])
  return new Set(answer.stdout.split("\0").filter((path) => path !== ""))
}

/** Runs `program` (a Linux `railpack` for the stand-in's processor) in the stand-in as CL10 does, on a copy of `app`. */
export async function prepareInStandIn(
  run: InStandIn,
  program: Uint8Array,
  app: readonly AppFile[]
): Promise<Prepared> {
  const before = await entriesInStandIn(run)
  const paths = runPaths(
    `/tmp/zekno-check-railpack-${randomBytes(4).toString("hex")}`
  )
  let ran: Omit<Prepared, "added"> | undefined
  let added: number
  try {
    await putBytes(run, paths.program, program, "700")
    for (const file of app)
      await putBytes(run, `${paths.code}/${file.path}`, file.bytes, "644")
    const env = prepareEnv(paths.home)
    await must(run, "making the run's home", [
      "mkdir",
      "-p",
      "-m",
      "700",
      paths.home,
      env.TMPDIR!,
    ])
    const started = performance.now()
    const answer = await run(
      [
        "sh",
        "-c",
        'cd "$1" || exit 125; shift; exec env -i "$@"',
        "sh",
        paths.home,
        ...Object.entries(env).map(([name, value]) => `${name}=${value}`),
        "/usr/bin/timeout",
        "-k",
        "2",
        String(PREPARE_SECONDS),
        paths.program,
        ...prepareArgs(paths),
      ],
      { timeoutMs: (PREPARE_SECONDS + 30) * 1000 }
    )
    const seconds = (performance.now() - started) / 1000
    const plan = await run([
      "sh",
      "-c",
      'if [ -f "$1" ]; then exec head -c "$2" "$1"; else exit 3; fi',
      "sh",
      paths.plan,
      String(PLAN_LIMIT + 1),
    ])
    ran = {
      // timeout(1) ends with 124 when it stopped the program at its limit.
      code: answer.code === 124 ? -1 : answer.code,
      seconds,
      output: keep(answer.stdout + answer.stderr),
      plan: plan.code === 0 ? new TextEncoder().encode(plan.stdout) : undefined,
    }
  } finally {
    const found = addedTops(before, await entriesInStandIn(run))
    added = found.count
    // find lists only what is under the folder; this holds it again before rm.
    const tops = found.tops.filter(
      (path) => path === RAILPACK_TMP || path.startsWith(`${RAILPACK_TMP}/`)
    )
    if (tops.length > 0)
      await must(run, "removing what Railpack added under /tmp/railpack", [
        "rm",
        "-rf",
        "--",
        ...tops,
      ])
    await must(run, "removing the run's folder", [
      "rm",
      "-rf",
      "--",
      paths.root,
    ])
  }
  return { ...ran!, added }
}
