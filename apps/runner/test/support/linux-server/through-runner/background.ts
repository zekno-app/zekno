/**
 * A session of the runner started in the background in the stand-in, so a
 * check can kill the runner while its deploy builds (specs/016-build-from-
 * source, T160; contracts/runner.md RB15; quickstart.md US3, "Linux
 * stand-in (L5)"). The runner is the one `places.ts` names, with the same
 * environment as a session `calls.ts` starts; its input is a file of the
 * check's folder, its output and errors go to files there, its pid too. It
 * is started detached (`setsid`), so the call that starts it returns at
 * once and nothing on this machine holds it.
 *
 * With `freeze`, a watcher beside it reads the runner's `state.json` with
 * no pause and, the moment the state holds a build in progress (`"phase"`,
 * which only `building` has, written with the number at K17), stops the
 * runner with SIGSTOP and writes the time: a stopped runner starts no
 * client, so a SIGKILL after it lands between the number and the client's
 * start.
 *
 *   const files = await launch(run, places, "between", text, { freeze: true })
 *   const pid = await pidOf(run, files)
 *   await framesSoFar(run, files)   // what the runner printed so far
 *   await killNow(run, pid)
 */
import type { InStandIn } from "../build-runs/rb7"
import { putFile } from "../checks/parent-process"
import { killArgs } from "../build-runs/stand-in-processes"
import { framesOf, type Frames } from "../../real-build"
import { must } from "../../real-build-calls"
import { runnerCommand, type Places } from "./places"

const NAME = /^[a-z0-9][a-z0-9-]{0,40}$/

export type SessionFiles = {
  readonly input: string
  readonly output: string
  readonly errors: string
  readonly pid: string
  /** Written by the watcher, with the stand-in's time, once it stopped the runner. */
  readonly frozen: string
}

/** The files of the background session `name` in the check's folder. */
export function sessionFiles(places: Places, name: string): SessionFiles {
  if (!NAME.test(name))
    throw new Error(`${JSON.stringify(name)} is not a session's name`)
  const at = `${places.sessions}/${name}`
  return {
    input: `${at}.in`,
    output: `${at}.out`,
    errors: `${at}.err`,
    pid: `${at}.pid`,
    frozen: `${at}.frozen`,
  }
}

/**
 * The script started detached: the command from `$7` on, its input, output
 * and errors the files `$2` to `$4`, its pid in `$1`; then, when `$5` names
 * the state file, the watcher, which stops the command once the state
 * holds `"phase"` and writes the time to `$6`.
 */
export const SESSION_SCRIPT = [
  "pidfile=$1 input=$2 output=$3 errors=$4 state=$5 frozen=$6",
  "shift 6",
  '"$@" < "$input" > "$output" 2> "$errors" &',
  "pid=$!",
  'echo "$pid" > "$pidfile"',
  'if [ "$state" = - ]; then exit 0; fi',
  'while kill -0 "$pid" 2> /dev/null; do',
  `  if grep -q '"phase"' "$state" 2> /dev/null; then`,
  '    kill -STOP "$pid"',
  '    date +%s > "$frozen"',
  "    exit 0",
  "  fi",
  "done",
].join("\n")

/** Starts `$1` as a script, detached, with the rest as its arguments, its own output nowhere. */
export const DETACH =
  's=$1; shift; setsid sh -c "$s" sh "$@" > /dev/null 2>&1 < /dev/null &'

/** The call that starts `command` in the background with `files`, the watcher on `state` when given. */
export function launchArgs(
  files: SessionFiles,
  command: readonly string[],
  state?: string
): string[] {
  if (command.length === 0) throw new Error("a session runs a command")
  return [
    ...["sh", "-c", DETACH, "sh", SESSION_SCRIPT],
    ...[files.pid, files.input, files.output, files.errors],
    ...[state ?? "-", files.frozen],
    ...command,
  ]
}

/** Writes `text` as the session's input and starts the runner's session on it in the background. */
export async function launch(
  run: InStandIn,
  places: Places,
  name: string,
  text: string,
  options: { readonly freeze?: boolean } = {}
): Promise<SessionFiles> {
  const files = sessionFiles(places, name)
  await putFile(run, files.input, new TextEncoder().encode(text))
  const state = options.freeze ? `${places.home}/state.json` : undefined
  await must(run, launchArgs(files, runnerCommand(places, "session"), state))
  return files
}

/** A pid file's process id, or undefined. */
export function pidIn(text: string): number | undefined {
  const value = text.trim()
  if (!/^[1-9][0-9]*$/.test(value)) return undefined
  const pid = Number(value)
  return Number.isSafeInteger(pid) && pid > 1 ? pid : undefined
}

/** The runner's pid, read from its file, looked for each half second for up to `ms`. */
export async function pidOf(
  run: InStandIn,
  files: SessionFiles,
  ms = 30_000
): Promise<number> {
  const until = performance.now() + ms
  for (;;) {
    const pid = pidIn((await run(["cat", files.pid])).stdout)
    if (pid !== undefined) return pid
    if (performance.now() > until)
      throw new Error(`the runner's session wrote no pid within ${ms / 1000} s`)
    await Bun.sleep(500)
  }
}

/** What the session printed so far: each request's result and the events. */
export async function framesSoFar(
  run: InStandIn,
  files: SessionFiles
): Promise<Frames> {
  return framesOf((await run(["cat", files.output])).stdout)
}

/** The stand-in's time the watcher stopped the runner, or undefined while it has not. */
export async function frozenAt(
  run: InStandIn,
  files: SessionFiles
): Promise<number | undefined> {
  const text = (await run(["cat", files.frozen])).stdout.trim()
  return /^\d+$/.test(text) ? Number(text) : undefined
}

/** SIGKILL to the runner, stopped or not. */
export async function killNow(run: InStandIn, pid: number): Promise<void> {
  await must(run, killArgs([pid]))
}

/** A process's arguments, from `/proc/<pid>/cmdline`; undefined when it is gone. */
export async function cmdlineOf(
  run: InStandIn,
  pid: number
): Promise<string[] | undefined> {
  if (!Number.isSafeInteger(pid) || pid < 1)
    throw new Error(`${pid} is not a process id`)
  const answer = await run(["cat", `/proc/${pid}/cmdline`])
  if (answer.code !== 0 || answer.stdout === "") return undefined
  return argumentsOf(answer.stdout)
}

/** The arguments of a `/proc/<pid>/cmdline`: NUL after each. */
export function argumentsOf(cmdline: string): string[] {
  const parts = cmdline.split("\0")
  if (parts.at(-1) === "") parts.pop()
  return parts
}
