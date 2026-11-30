/**
 * Check R16 held to its record (specs/016-build-from-source, T246 after
 * T218 and T221; plan item 26; research/step2-decisions.md, picks 1 and 2;
 * results/step2-mac.md, R16). Pure.
 *
 * `railpack prepare` run as zekno of step 2 runs it, with zekno's checked
 * mise placed first, may start, change and ask only what T221's record
 * holds, so anything new fails:
 *
 * - programs: `/usr/bin/timeout` around the run, the run's own `railpack
 *   prepare`, and the placed mise with `--version`, `--cd <code> list
 *   --current --json` or `latest node@<x.y.z>`;
 * - names changed outside the run's folders: only under `/tmp/railpack`,
 *   and never the placed mise itself nor a `mise-temp-*` beside it, which
 *   is how T221 saw Railpack download mise when none was there (pick 1:
 *   with zekno's placed, Railpack runs it and fetches none);
 * - names asked of DNS: only the four hosts T221 saw asked;
 * - the hostile app's markers: none written (pick 2, item 26).
 *
 *   r16Faults(trace, { root, mise: "2026.11.12", written })   // [] when it holds
 */
import type { Seen } from "./traced-words"

/** The names T221 saw `railpack prepare` ask of DNS (R16, both apps, both stores). */
export const RECORDED_HOSTS = [
  "github.com",
  "release-assets.githubusercontent.com",
  "mise.jdx.dev",
  "mise-versions.jdx.dev",
] as const

/** Railpack 0.44.0's own folder, where it runs mise from. */
export const RAILPACK_FOLDER = "/tmp/railpack"

export type R16Run = {
  /** The run's folder in the stand-in: `<root>/program/railpack`, `<root>/railpack/code`. */
  readonly root: string
  /** mise's version, the `<version>` of `mise-<version>`. */
  readonly mise: string
  /** The hostile app's markers that were there after the run. */
  readonly written: ReadonlySet<string>
}

const NODE = /^node@\d+\.\d+\.\d+$/

const same = (left: readonly string[], right: readonly string[]) =>
  left.length === right.length && left.every((word, at) => word === right[at])

/** Whether a program started is one T221 recorded. */
export function recordedProgram(
  program: Seen["programs"][number],
  run: Pick<R16Run, "root" | "mise">
): boolean {
  const railpack = `${run.root}/program/railpack`
  const args = program.argv.slice(1)
  if (program.path === "/usr/bin/timeout")
    return same(args.slice(0, 5), ["-k", "2", "120", railpack, "prepare"])
  if (program.path === railpack) return args[0] === "prepare"
  if (program.path !== `${RAILPACK_FOLDER}/mise/mise-${run.mise}`) return false
  return (
    same(args, ["--version"]) ||
    same(args, [
      "--cd",
      `${run.root}/railpack/code`,
      "list",
      "--current",
      "--json",
    ]) ||
    (args.length === 2 && args[0] === "latest" && NODE.test(args[1]!))
  )
}

const under = (path: string, folder: string) =>
  path === folder || path.startsWith(`${folder}/`)

/** What differs from T221's record: each program, change, name asked or marker it does not hold, in words. */
export function r16Faults(seen: Seen, run: R16Run): string[] {
  const faults: string[] = []
  const placed = `${RAILPACK_FOLDER}/mise/mise-${run.mise}`
  for (const program of seen.programs)
    if (program.result !== "0" && program.result !== "?") continue
    else if (!recordedProgram(program, run))
      faults.push(
        `a program the record does not hold: ${[program.path, ...program.argv.slice(1)].join(" ")}`
      )
  for (const change of seen.changes) {
    if (under(change.path, run.root)) continue
    if (!under(change.path, RAILPACK_FOLDER))
      faults.push(
        `a name changed outside /tmp/railpack: ${change.path} [${change.call}]`
      )
    else if (change.path === placed)
      faults.push(
        `the placed mise was changed: ${change.path} [${change.call}]`
      )
    else if (change.path.startsWith(`${RAILPACK_FOLDER}/mise/mise-temp-`))
      faults.push(
        `mise was downloaded beside the placed one: ${change.path} [${change.call}]`
      )
  }
  const hosts: readonly string[] = RECORDED_HOSTS
  for (const name of new Set(seen.questions.map((one) => one.name)))
    if (!hosts.includes(name))
      faults.push(`a name asked the record does not hold: ${name}`)
  for (const marker of [...run.written].sort())
    faults.push(`a program of the app ran: ${marker} was written`)
  return faults
}
