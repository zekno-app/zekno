/**
 * `railpack prepare` in the Linux stand-in with variables given to it, for
 * checks R7 and R10 (specs/016-build-from-source, T220; contracts/cli.md
 * CL10, "The run"; FR-036d, FR-037h, FR-056): R7 asks whether planning
 * needs the plain variables, R10 whether a secret's name with a stand-in
 * value is enough. CL10 runs it with "the plain variables when check R7
 * shows the plan needs them", in a form not yet written, so this gives each
 * as `--env NAME=value`, the option `railpack prepare --help` of 0.44.0
 * lists (`--env string, -e string`, seen on the Mac on 2026-12-01), before
 * the folder. With none, the run is exactly CL10's as
 * `support/railpack/prepare-run.ts` (T217) makes it, whose arguments,
 * environment, folders and limits this file takes from there:
 *
 * - the program and a copy of the app in a folder of the run's own,
 *   `/tmp/zekno-check-railpack-<hex>/`, sent as one tar on standard input;
 * - the environment set whole (`env -i`), the run's home as its working
 *   folder, `/usr/bin/timeout -k 2 120`, no standard input;
 * - what Railpack adds under `/tmp/railpack` (mise, fixtures/node-railpack/
 *   plan.macos.md) removed after, and the run's folder too.
 *
 * A value given here is in an argument of the call: a plain variable, or
 * R10's stand-in, never a secret's value.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { SECRET_NAME } from "@workspace/core"

import {
  addedTops,
  OUTPUT_LIMIT,
  PLAN_LIMIT,
  PREPARE_SECONDS,
  prepareArgs,
  prepareEnv,
  RAILPACK_TMP,
  runPaths,
  type Prepared,
  type RunPaths,
} from "../../../../../cli/test/support/railpack/prepare-run"
import { randomHex } from "../build-runs/marker-search"
import { packOf, type PackFile } from "../build-runs/pack-tar"
import type { InStandIn } from "../build-runs/rb7"
import { firstLine } from "../host/host-lists"

export type Variable = readonly [name: string, value: string]

/** CL10's arguments with each variable as `--env NAME=value`, before the folder. */
export function prepareArgsWith(
  paths: RunPaths,
  variables: readonly Variable[]
): string[] {
  for (const [name, value] of variables) {
    if (!SECRET_NAME.test(name))
      throw new Error(`${JSON.stringify(name)} is not a variable's name`)
    if (/[\0\r\n]/.test(value))
      throw new Error(`the value given for ${name} is not one line`)
  }
  const args = prepareArgs(paths)
  return [
    ...args.slice(0, -1),
    ...variables.flatMap(([name, value]) => ["--env", `${name}=${value}`]),
    args.at(-1)!,
  ]
}

/** Unpacks the run's tar into its folder and makes its home. */
export const UNPACK_SCRIPT = [
  "set -eu",
  "umask 077",
  'mkdir -p -- "$1"',
  'tar -x -f - -C "$1" --no-same-owner',
  'mkdir -p -m 700 -- "$2" "$3"',
].join("\n")

/** Lists every path under /tmp/railpack and the folder itself, NUL-ended; nothing when it is not there. */
export const LIST_SCRIPT = 'if [ -e "$1" ]; then find "$1" -print0; fi'

/** Runs the rest in the folder `$1` with exactly the environment given (`env -i`). */
export const RUN_SCRIPT = 'cd "$1" || exit 125; shift; exec env -i "$@"'

/** Prints at most `$2` bytes of the plan `$1`; status 3 when there is none. */
export const PLAN_SCRIPT =
  'if [ -f "$1" ]; then exec head -c "$2" "$1"; else exit 3; fi'

async function must(run: InStandIn, what: string, args: readonly string[]) {
  const answer = await run(args)
  if (answer.code !== 0)
    throw new Error(
      `${what} in the stand-in failed (exit ${answer.code}): ${firstLine(answer)}`
    )
  return answer
}

async function entries(run: InStandIn): Promise<Set<string>> {
  const answer = await must(run, "listing /tmp/railpack", [
    "sh",
    "-c",
    LIST_SCRIPT,
    "sh",
    RAILPACK_TMP,
  ])
  return new Set(answer.stdout.split("\0").filter((path) => path !== ""))
}

const keep = (text: string) =>
  text.length > OUTPUT_LIMIT ? text.slice(0, OUTPUT_LIMIT) : text

/**
 * Runs `program` (a Linux `railpack` for the stand-in's processor) as CL10
 * does on a copy of `app`, with `variables` given as `--env`. Gives what
 * T217's `prepareInStandIn` gives: the exit status (-1 at the time limit),
 * the seconds, the output kept to 64 KiB, the plan, and how many entries
 * it added under /tmp/railpack, all removed.
 */
export async function prepareWithVariables(
  run: InStandIn,
  program: Uint8Array,
  app: readonly PackFile[],
  variables: readonly Variable[]
): Promise<Prepared> {
  const before = await entries(run)
  const paths = runPaths(`/tmp/zekno-check-railpack-${randomHex(4)}`)
  const args = prepareArgsWith(paths, variables)
  const env = prepareEnv(paths.home)
  const local = mkdtempSync(join(tmpdir(), "zekno-check-railpack-vars-"))
  let ran: Omit<Prepared, "added"> | undefined
  let added: number
  try {
    const tar = join(local, "run.tar")
    writeFileSync(
      tar,
      packOf([
        { path: "program/railpack", data: program, mode: 0o700 },
        ...app.map((file) => ({
          ...file,
          path: `railpack/code/${file.path}`,
          mode: 0o644,
        })),
      ]),
      { mode: 0o600 }
    )
    const unpacked = await run(
      ["sh", "-c", UNPACK_SCRIPT, "sh", paths.root, paths.home, env.TMPDIR!],
      { stdin: { file: tar } }
    )
    if (unpacked.code !== 0)
      throw new Error(
        `writing the run's folder in the stand-in failed (exit ${unpacked.code}): ${firstLine(unpacked)}`
      )
    const started = performance.now()
    const answer = await run(
      [
        ...["sh", "-c", RUN_SCRIPT, "sh", paths.home],
        ...Object.entries(env).map(([name, value]) => `${name}=${value}`),
        ...["/usr/bin/timeout", "-k", "2", String(PREPARE_SECONDS)],
        paths.program,
        ...args,
      ],
      { timeoutMs: (PREPARE_SECONDS + 30) * 1000 }
    )
    const seconds = (performance.now() - started) / 1000
    const plan = await run([
      ...["sh", "-c", PLAN_SCRIPT, "sh", paths.plan],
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
    rmSync(local, { recursive: true, force: true })
    const found = addedTops(before, await entries(run))
    added = found.count
    const tops = found.tops.filter(
      (path) => path === RAILPACK_TMP || path.startsWith(`${RAILPACK_TMP}/`)
    )
    if (tops.length > 0)
      await must(run, "removing what Railpack added under /tmp/railpack", [
        ...["rm", "-rf", "--"],
        ...tops,
      ])
    await must(run, "removing the run's folder", [
      ...["rm", "-rf", "--"],
      paths.root,
    ])
  }
  return { ...ran!, added }
}
