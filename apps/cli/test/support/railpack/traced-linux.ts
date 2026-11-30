/**
 * `railpack prepare` under strace in the Linux stand-in, for check R16's
 * Linux side (specs/016-build-from-source, T218; plan item 26): the run of
 * `prepare-run.ts`'s `prepareInStandIn` (CL10's arguments and environment,
 * on a copy of the app in the run's own folder, `env -i`, no standard
 * input, `/usr/bin/timeout` at 120 seconds), with `/usr/bin/strace` of
 * pins.json between `env -i` and `timeout`:
 *
 *   strace -f -qq -yy -x -s 1024 -e trace=process,file,network,write,writev,fchdir -o <run>/trace/strace.txt -- /usr/bin/timeout -k 2 120 <program> prepare ...
 *
 * `process,file,network` is the task's; `write` and `writev` add the bytes a
 * program sends on a connected UDP socket, where a DNS question is, and
 * `fchdir` the working folder a relative path is read against. strace runs
 * the command itself, so it traces from its first instruction, and gives its
 * exit status back. Of the trace, the writes to anything but a UDP socket
 * and the ends of such calls are left in the stand-in (they hold only the
 * bytes of files and pipes), and at most 32 MiB of the rest is read.
 *
 * After the run, which of the hostile app's markers exist; then what the run
 * added under /tmp/railpack, the markers and the run's folder are removed.
 *
 * Since T246 the run is zekno's of step 2: its arguments and environment
 * are `src/railpack/run.ts`'s, and with `mise` given, the checked mise is
 * placed first at `/tmp/railpack/mise/mise-<version>`, its folders made
 * mode 700, as zekno places it (pick 1), and removed with the rest after.
 */
import { randomBytes } from "node:crypto"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { InStandIn } from "../../../../runner/test/support/linux-server/build-runs/rb7"
import { firstLine } from "../../../../runner/test/support/linux-server/host/host-lists"
import { prepareArgs, prepareEnv } from "../../../src/railpack/run"
import {
  addedTops,
  type AppFile,
  OUTPUT_LIMIT,
  PLAN_LIMIT,
  PREPARE_SECONDS,
  type Prepared,
  RAILPACK_TMP,
  runPaths,
} from "./prepare-run"

export const STRACE = "/usr/bin/strace"
export const TRACE_SET = "process,file,network,write,writev,fchdir"
/** The most of the trace a check reads. */
export const TRACE_LIMIT = 32 * 1024 * 1024

/** strace's options, the trace written to `trace`. */
export function straceArgs(trace: string): string[] {
  return [
    STRACE,
    "-f",
    "-qq",
    "-yy",
    "-x",
    "-s",
    "1024",
    "-e",
    `trace=${TRACE_SET}`,
    "-o",
    trace,
    "--",
  ]
}

const DATA_CALLS =
  "write|writev|sendto|sendmsg|sendmmsg|recvfrom|recvmsg|recvmmsg"

/**
 * The lines left in the stand-in, as `grep -E` reads it: a call that carries
 * bytes on a descriptor `-yy` says is not a UDP socket, and the end of any
 * such call, which holds a result only.
 */
export const LEFT_OUT = `^[0-9]+ +((${DATA_CALLS})\\([0-9]+<([^U]|U[^D])|<\\.\\.\\. (${DATA_CALLS}) resumed>)`

export type TracedRun = Prepared & {
  /** The run's folder in the stand-in. */
  readonly root: string
  readonly home: string
  /** The trace's lines that were read. */
  readonly trace: string
  readonly traceLines: number
  readonly traceBytes: number
  /** Bytes of the lines kept, of which at most TRACE_LIMIT were read. */
  readonly keptBytes: number
  /** The markers that were there after the run. */
  readonly written: ReadonlySet<string>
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
  const folder = mkdtempSync(join(tmpdir(), "zekno-check-r16-put-"))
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
async function railpackEntries(run: InStandIn): Promise<Set<string>> {
  const answer = await must(run, "listing /tmp/railpack", [
    "sh",
    "-c",
    'if [ -e "$1" ]; then find "$1" -print0; fi',
    "sh",
    RAILPACK_TMP,
  ])
  return new Set(answer.stdout.split("\0").filter((path) => path !== ""))
}

/** strace's package version as dpkg has it, and the first line `strace -V` prints. */
export async function straceVersion(
  run: InStandIn
): Promise<{ readonly installed: string; readonly says: string }> {
  const listed = await must(run, "asking dpkg for strace", [
    "dpkg-query",
    "-W",
    "strace",
  ])
  const says = await must(run, "strace -V", [STRACE, "-V"])
  return {
    installed: listed.stdout.trim().split(/\s+/)[1] ?? "",
    says: says.stdout.trim().split("\n")[0] ?? "",
  }
}

/** The checked mise zekno places where Railpack runs it, and its version. */
export type PlacedMise = {
  readonly version: string
  readonly bytes: Uint8Array
}

/** Where zekno places mise for Railpack 0.44.0 (pick 1). */
export const placedMisePath = (version: string): string =>
  `${RAILPACK_TMP}/mise/mise-${version}`

/** Runs `program` (a Linux `railpack` for the stand-in's processor) under strace on a copy of `app`, with `mise` placed first when given. */
export async function prepareTraced(
  run: InStandIn,
  program: Uint8Array,
  app: readonly AppFile[],
  markers: readonly string[] = [],
  mise?: PlacedMise
): Promise<TracedRun> {
  const there = await railpackEntries(run)
  let before = there
  if (mise !== undefined) {
    // putBytes makes the folders under umask 077: mode 700, as zekno holds them.
    await putBytes(run, placedMisePath(mise.version), mise.bytes, "700")
    before = await railpackEntries(run)
  }
  const paths = runPaths(
    `/tmp/zekno-check-railpack-${randomBytes(4).toString("hex")}`
  )
  const trace = `${paths.root}/trace/strace.txt`
  const kept = `${paths.root}/trace/kept.txt`
  let ran: Omit<TracedRun, "added"> | undefined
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
      `${paths.root}/trace`,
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
        ...straceArgs(trace),
        "/usr/bin/timeout",
        "-k",
        "2",
        String(PREPARE_SECONDS),
        paths.program,
        ...prepareArgs(paths, []),
      ],
      { timeoutMs: (PREPARE_SECONDS + 60) * 1000 }
    )
    const seconds = (performance.now() - started) / 1000
    const sizes = await run([
      "sh",
      "-c",
      'if [ ! -f "$1" ]; then exit 3; fi; wc -l < "$1"; wc -c < "$1"; grep -v -E -e "$3" "$1" > "$2"; [ $? -le 1 ] || exit 4; wc -c < "$2"',
      "sh",
      trace,
      kept,
      LEFT_OUT,
    ])
    if (sizes.code !== 0)
      throw new Error(
        `strace wrote no trace that could be read (strace's exit ${answer.code}, then ${sizes.code}): ${firstLine(answer) || firstLine(sizes)}`
      )
    const [lines, bytes, keptBytes] = sizes.stdout
      .trim()
      .split(/\s+/)
      .map(Number)
    const read = await must(run, "reading the trace", [
      "head",
      "-c",
      String(TRACE_LIMIT),
      kept,
    ])
    const plan = await run([
      "sh",
      "-c",
      'if [ -f "$1" ]; then exec head -c "$2" "$1"; else exit 3; fi',
      "sh",
      paths.plan,
      String(PLAN_LIMIT + 1),
    ])
    const found = await must(run, "looking for the markers", [
      "sh",
      "-c",
      'for path do if [ -e "$path" ]; then printf "%s\\n" "$path"; fi; done',
      "sh",
      ...markers,
    ])
    ran = {
      // timeout(1) ends with 124 when it stopped the program at its limit.
      code: answer.code === 124 ? -1 : answer.code,
      seconds,
      output:
        answer.stdout.length + answer.stderr.length > OUTPUT_LIMIT
          ? (answer.stdout + answer.stderr).slice(0, OUTPUT_LIMIT)
          : answer.stdout + answer.stderr,
      plan: plan.code === 0 ? new TextEncoder().encode(plan.stdout) : undefined,
      root: paths.root,
      home: paths.home,
      trace: read.stdout,
      traceLines: lines ?? 0,
      traceBytes: bytes ?? 0,
      keptBytes: keptBytes ?? 0,
      written: new Set(found.stdout.split("\n").filter((path) => path !== "")),
    }
  } finally {
    const now = await railpackEntries(run)
    added = addedTops(before, now).count
    // What Railpack added, and the mise placed for it; find lists only what is under the folder, which this holds again before rm.
    const tops = addedTops(there, now).tops.filter(
      (path) => path === RAILPACK_TMP || path.startsWith(`${RAILPACK_TMP}/`)
    )
    if (tops.length > 0)
      await must(run, "removing what Railpack added under /tmp/railpack", [
        "rm",
        "-rf",
        "--",
        ...tops,
      ])
    if (markers.length > 0)
      await must(run, "removing the markers", ["rm", "-f", "--", ...markers])
    await must(run, "removing the run's folder", [
      "rm",
      "-rf",
      "--",
      paths.root,
    ])
  }
  return { ...ran!, added }
}
