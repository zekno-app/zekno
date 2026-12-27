/**
 * Check R16 (specs/016-build-from-source, T218, and T246 on its Linux side;
 * plan item 26; contracts/cli.md CL10, "What the run starts, writes and
 * reaches"; quickstart.md, step 2, "GitHub and Mac (R16, item 26)"): what
 * `railpack prepare` at the pinned version starts, writes and reaches. On
 * the Linux side it runs as zekno of step 2 runs it, with
 * `src/railpack/run.ts`'s arguments and environment and zekno's checked
 * mise placed first (pick 1), and asserts after its record lines that what
 * it started, changed and asked is what T221 recorded
 * (`support/railpack/r16-record.ts`), so a new one fails; the macOS side
 * runs it the same way since 2026-12-27 (zekno's mise placed, `run.ts`'s
 * arguments and environment, the run's folder named by its real path) and
 * stays a record. It runs on the fixture `node-railpack` and on
 * a hostile app written at run time (`support/railpack/hostile-app.ts`:
 * `mise.toml` with an `exec` template and `_.source`, `.tool-versions`,
 * `railpack.json` with commands). Railpack is the pinned program from the
 * kept archives ZEKNO_RAILPACK_ARCHIVES names, checked against the pin
 * before it runs; nothing here fetches it.
 *
 * The macOS side runs the hostile app once more, its folder named through
 * a link the check makes. In run 52150426778 of `linux checks` the macOS
 * plan named Node 22.12.0, package.json's, where Linux named 22.11.0,
 * `.tool-versions`'s: the check's folder was under macOS's temporary
 * folder, which is reached through a link, and Railpack 0.44.0 keeps the
 * versions mise reads from an app's files only when mise's path for them
 * starts with the folder as given (`src/railpack/run.ts`, `realOf`). The
 * two runs differ in that name only, and the record says what each plan
 * names.
 *
 * - The Linux side, in job `checks` at the floor and in the Mac's stand-in:
 *   in the stand-in gate.ts names, the Linux program for its processor
 *   under strace of pins.json (`support/railpack/traced-linux.ts`), read by
 *   `strace-read.ts`. Without ZEKNO_LINUX_SERVER it prints its one skip line.
 * - The macOS side, in job `macos`: the macOS program watched by fs_usage
 *   and nettop (`support/railpack/traced-macos.ts`), read by
 *   `macos-read.ts`. fs_usage needs root, so it runs where ZEKNO_R16_SUDO=1
 *   says sudo needs no password: the macos job's step "The tracing tools of
 *   R16" sets it on GitHub; on the Mac, only with the maintainer there
 *   (`sudo -v`, then ZEKNO_R16_SUDO=1). Otherwise, on the Mac, its record
 *   says the macOS side rests on GitHub's macos job.
 *
 * For each app it prints record lines, `R16 <engine> <store>: ...`: the run
 * (its exit, its time, its plan, and what it added under /tmp/railpack,
 * removed after), the programs started, the names changed outside the
 * run's folders, the names asked and the addresses reached; for the hostile
 * app, which markers its programs wrote and what the plan names. It fails
 * only on its own fault: no kept archives where it runs, a program that is
 * not the pinned one, strace not the version of pins.json, a trace that
 * holds nothing, a watcher that did not start, a command in the stand-in
 * that failed.
 */
import { describe, expect, test } from "bun:test"
import { randomBytes } from "node:crypto"
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from "node:fs"
import { arch, platform, tmpdir } from "node:os"
import { join } from "node:path"

import { gate } from "../../../runner/test/support/linux-server/gate"
import { runsHere } from "../../../runner/test/support/linux-server/jobs/jobs"
import { record } from "../../../runner/test/support/linux-server/jobs/record"
import { loadPins } from "../../../runner/test/support/linux-server/pins"
import type { RailpackSystem } from "../../src/railpack/release"
import {
  differenceWords,
  firstDifference,
} from "../support/railpack/difference"
import {
  hostileApp,
  hostileWords,
  type Marker,
} from "../support/railpack/hostile-app"
import {
  ARCHIVES_VARIABLE,
  archivesFolder,
  committedPin,
  keptMise,
  keptProgram,
  linuxSystem,
} from "../support/railpack/kept-program"
import { r16Faults } from "../support/railpack/r16-record"
import {
  macSeen,
  namesFrom,
  readFsUsage,
  readNettop,
} from "../support/railpack/macos-read"
import {
  type AppFile,
  FIXTURES,
  fixtureApp,
  type Prepared,
} from "../support/railpack/prepare-run"
import { readTrace } from "../support/railpack/strace-read"
import {
  prepareTraced,
  straceVersion,
  TRACE_LIMIT,
} from "../support/railpack/traced-linux"
import { prepareWatched, watchedWords } from "../support/railpack/traced-macos"
import {
  changeWords,
  clipped,
  contactWords,
  listed,
  programWords,
  type Seen,
  type Shorten,
  shortener,
} from "../support/railpack/traced-words"

const CHECK = "R16"
const FIXTURE = "node-railpack"
/** Set to 1 where sudo needs no password: by the macos job's step on GitHub, by the maintainer on the Mac. */
const SUDO_VARIABLE = "ZEKNO_R16_SUDO"
const env = process.env
const job = env.ZEKNO_CHECK_JOB ?? ""
const onGitHub = job !== "" && env.GITHUB_ACTIONS === "true"
const MINUTE = 60_000
const committed = new Uint8Array(
  readFileSync(join(FIXTURES, FIXTURE, "plan.macos.json"))
)

/** The environment a record line goes with: GitHub's step summary only in a job of linux checks. */
const recordEnv = () =>
  job === "" ? { ...env, GITHUB_STEP_SUMMARY: undefined } : env
const say = (seen: string) => record(CHECK, seen, recordEnv())

const sha256 = (bytes: Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")

type App = {
  readonly name: string
  readonly files: readonly AppFile[]
  readonly markers: readonly Marker[]
}

/** node-railpack, then the hostile app, whose markers are `/tmp/zekno-check-r16-<hex>-<kind>`. */
function apps(hex: string): App[] {
  const base = fixtureApp(FIXTURE)
  const hostile = hostileApp(base, `/tmp/zekno-check-r16-${hex}`)
  return [
    { name: FIXTURE, files: base, markers: [] },
    { name: "the hostile app", files: hostile.files, markers: hostile.markers },
  ]
}

/** A plan's hash and size; node-railpack's against the committed macOS plan. */
function planWords(plan: Uint8Array, app: App): string {
  const head = `plan ${sha256(plan)} (${plan.length} bytes)`
  if (app.name !== FIXTURE) return head
  if (Buffer.compare(plan, committed) === 0)
    return `${head}, the committed plan byte for byte`
  let value: unknown
  try {
    value = JSON.parse(new TextDecoder().decode(plan))
  } catch {
    return `${head}, not JSON`
  }
  const found = firstDifference(
    JSON.parse(new TextDecoder().decode(committed)),
    value
  )
  return found === undefined
    ? `${head}, the committed plan's JSON in other bytes`
    : `${head}; ${differenceWords(found, "the committed plan", "this one")}`
}

/** What a run did, for its record line. */
function runWords(made: Prepared, app: App): string {
  const ran = `exit ${made.code} in ${made.seconds.toFixed(1)} s`
  const left = `Railpack added ${made.added} entries under /tmp/railpack, removed after`
  if (made.plan === undefined)
    return `${ran}; no plan; ${left}; it printed: ${clipped(made.output, 400)}`
  return `${ran}; ${planWords(made.plan, app)}; ${left}`
}

/** The lines of what was seen, and the hostile app's markers; `asked` false where names cannot be seen. */
function sayAll(
  app: App,
  seen: Seen,
  own: readonly string[],
  written: ReadonlySet<string>,
  plan: Uint8Array | undefined,
  shorten: Shorten,
  asked: boolean
) {
  say(`${app.name}, ${programWords(seen, shorten)}`)
  say(`${app.name}, ${changeWords(seen, own, shorten)}`)
  say(`${app.name}, ${contactWords(seen, shorten, asked)}`)
  if (app.markers.length > 0)
    say(`${app.name}, ${hostileWords(app.markers, written, plan, shorten)}`)
}

/** The kept archives' folder; where the check runs without one, it fails. */
function folderOrFail(side: string): string {
  const folder = archivesFolder()
  if (folder === undefined)
    throw new Error(
      `R16's ${side} needs the kept Railpack archives, and ${ARCHIVES_VARIABLE} is not set (the step "Railpack's release (R6)" or "The pinned Railpack" keeps them on GitHub; on the Mac, M3's folder)`
    )
  return folder
}

const linux = job !== "macos" && runsHere(CHECK)
const open = gate(CHECK)
if (linux && !open.ready) console.log(open.skip)

describe.skipIf(!linux || !open.ready)(
  "R16, the Linux side: railpack prepare under strace in the stand-in",
  () => {
    test(
      "as zekno runs it, with its mise placed: the programs it starts, the names it changes outside its folders and the hosts it asks are T221's record, for node-railpack and a hostile app",
      async () => {
        if (!open.ready) return
        const folder = folderOrFail("Linux side")
        const pinned = loadPins().ubuntu.strace
        const strace = await straceVersion(open.inStandIn)
        if (strace.installed !== pinned)
          throw new Error(
            `strace in the stand-in is ${strace.installed || "not installed"}, not ${pinned} of pins.json`
          )
        const system = linuxSystem(
          (await open.inStandIn(["uname", "-m"])).stdout
        )
        const program = await keptProgram(folder, system)
        const mise = await keptMise(folder, system)
        const hex = randomBytes(4).toString("hex")
        const faults: string[] = []
        for (const app of apps(hex)) {
          const made = await prepareTraced(
            open.inStandIn,
            program.bytes,
            app.files,
            app.markers.map((marker) => marker.path),
            { version: mise.version, bytes: mise.bytes }
          )
          const trace = readTrace(made.trace, made.home)
          if (trace.programs.length === 0)
            throw new Error(
              `the trace of ${app.name} holds no execve this check understood (${made.traceLines} lines, ${trace.unread} not understood; its first: ${clipped(made.trace.split("\n").slice(0, 3).join(" / "), 300)}); the run printed: ${clipped(made.output, 300)}`
            )
          const shorten = shortener([
            [made.root, "<run>"],
            [hex, "<id>"],
          ])
          const read =
            made.keptBytes > TRACE_LIMIT
              ? `the first ${TRACE_LIMIT} bytes read`
              : "all read"
          say(
            `${app.name}, Railpack ${committedPin().version} (${system}) under ${strace.says} (Ubuntu's ${strace.installed}): ${runWords(made, app)}; the trace: ${made.traceLines} lines, ${made.traceBytes} bytes, ${made.keptBytes} kept without file and pipe writes, ${read}, ${trace.unread} lines not understood`
          )
          sayAll(
            app,
            trace,
            [made.root],
            made.written,
            made.plan,
            shorten,
            true
          )
          const run = {
            root: made.root,
            mise: mise.version,
            written: made.written,
          }
          for (const fault of r16Faults(trace, run))
            faults.push(`${app.name}: ${shorten(fault)}`)
          if (made.plan === undefined)
            faults.push(`${app.name}: no plan (exit ${made.code})`)
          else if (
            app.name === FIXTURE &&
            Buffer.compare(made.plan, committed) !== 0
          )
            faults.push(`${app.name}: ${planWords(made.plan, app)}`)
        }
        expect(faults).toEqual([])
      },
      15 * MINUTE
    )
  }
)

const mac = platform() === "darwin" && (job === "" || job === "macos")
const sudoGiven = env[SUDO_VARIABLE] === "1"
const mustRun = job === "macos" && onGitHub
if (mac && !sudoGiven && !mustRun)
  say(
    `the macOS side did not run on this Mac: fs_usage needs root, and ${SUDO_VARIABLE} is not 1, so no sudo password was given; the macOS side rests on GitHub's macos job`
  )

describe.skipIf(!mac || (!sudoGiven && !mustRun))(
  "R16, the macOS side: railpack prepare watched by fs_usage and nettop",
  () => {
    test(
      "as zekno runs it, with its mise placed: records the programs it starts, the names it changes outside its folders and the addresses it reaches, for node-railpack and a hostile app",
      async () => {
        if (!sudoGiven)
          throw new Error(
            `job macos on GitHub runs R16's macOS side with ${SUDO_VARIABLE}=1, which its step "The tracing tools of R16" sets once sudo needs no password; it is not set`
          )
        const folder = folderOrFail("macOS side")
        const machine = arch()
        if (machine !== "arm64" && machine !== "x64")
          throw new Error(`the processor ${machine} has no Railpack archive`)
        const system = `darwin-${machine}` as RailpackSystem
        const program = await keptProgram(folder, system)
        const mise = await keptMise(folder, system)
        const hex = randomBytes(4).toString("hex")
        const [fixture, hostile] = apps(hex)
        const runs = [
          { app: fixture!, linked: false },
          { app: hostile!, linked: false },
          {
            app: {
              ...hostile!,
              name: "the hostile app, its folder named through a link",
            },
            linked: true,
          },
        ]
        for (const { app, linked } of runs) {
          // By its real path, as zekno names a run's folder; or through a link made here.
          const real = realpathSync(
            mkdtempSync(join(tmpdir(), "zekno-check-r16-"))
          )
          const tmp = linked ? `${real}-link` : real
          if (linked) symlinkSync(real, tmp)
          try {
            const run = await prepareWatched(
              program.bytes,
              app.files,
              tmp,
              undefined,
              { version: mise.version, bytes: mise.bytes }
            )
            const fs = readFsUsage(run.fsUsage.text)
            const names = namesFrom(fs.lines, ["railpack"])
            const sockets = readNettop(run.nettop.text)
            const { seen, theirs, network } = macSeen(fs.lines, sockets, names)
            const shorten = shortener([
              [tmp, "<run>"],
              [real, "<run>"],
              [hex, "<id>"],
            ])
            const written = new Set(
              app.markers
                .filter((marker) => existsSync(marker.path))
                .map((marker) => marker.path)
            )
            const sample =
              theirs === 0
                ? `; its first lines: ${listed(
                    run.fsUsage.text
                      .split("\n")
                      .slice(0, 3)
                      .map((line) => clipped(line.trim(), 200)),
                    3
                  )}`
                : ""
            say(
              `${app.name}, Railpack ${committedPin().version} (${system}) as zekno runs it, with its mise ${mise.version} placed, watched by fs_usage and nettop: ${runWords(run.prepared, app)}; ${watchedWords("fs_usage", run.fsUsage)}, ${fs.lines.length} lines read, ${fs.unread} not understood, ${theirs} of processes named ${[...names].sort().join(", ")} (matched by name), ${network} of them network calls${sample}; ${watchedWords("nettop", run.nettop)}${run.nettopOver ? ", its samples over before the run ended" : ""}, ${sockets.length} sockets listed`
            )
            sayAll(
              app,
              seen,
              [tmp, real],
              written,
              run.prepared.plan,
              shorten,
              false
            )
          } finally {
            for (const marker of app.markers)
              rmSync(marker.path, { force: true })
            // The link first, as a link; then the folder.
            if (linked) rmSync(tmp, { force: true })
            rmSync(real, { recursive: true, force: true })
          }
        }
      },
      15 * MINUTE
    )
  }
)
