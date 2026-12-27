/**
 * What the tests of an app's state and logs share: keys and events, drawing,
 * the boards' team and log lines, the app opened on a test machine, runners
 * that count, lie or flood, and `zekno logs` as a process of its own.
 */
import { expect } from "bun:test"
import { renderToString } from "ink"
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  filesUnder,
  isAlive,
  runner,
  RUNNER_MAIN,
  tempDir,
  waitFor,
} from "../../../runner/test/support/helpers"
import { AppView, createStore } from "../../src/app/app"
import { createEffects, type Effects } from "../../src/app/effects/effects"
import { loadStart } from "../../src/app/effects/profile"
import { type Timing } from "../../src/app/effects/servers"
import type { Terminal } from "../../src/app/hand-over"
import type { AppKey } from "../../src/app/keys"
import type { AppEvent } from "../../src/app/state/events"
import { visibleLines } from "../../src/app/state/logs"
import { top } from "../../src/app/state/reading"
import { initialState, update } from "../../src/app/state/state"
import {
  type LogLine,
  type State,
  type TeamView,
} from "../../src/app/state/types"
import { type OpDeps } from "../../src/cli/context"
import { type ServiceState } from "../../src/ops/status"
import { connect } from "../../src/server/transport"
import { machine, ready } from "../support/helpers"

export type Machine = ReturnType<typeof machine>

// ---------------------------------------------------------------------------
// Helpers

export const play = (state: State, ...events: AppEvent[]) =>
  events.reduce((current, event) => update(current, event).state, state)
export const effectsOf = (state: State, event: AppEvent) =>
  update(state, event).effects
export const key = (k: AppKey): AppEvent => ({ type: "key", key: k })
export const text = (value: string): AppEvent =>
  key({ kind: "text", text: value })
export const K = {
  up: key({ kind: "up" }),
  down: key({ kind: "down" }),
  enter: key({ kind: "enter" }),
  esc: key({ kind: "escape" }),
  right: key({ kind: "right" }),
}
export const typing = (value: string): AppEvent[] => [...value].map(text)

export const draw = (state: State, columns = 100, rows = 30) =>
  renderToString(<AppView state={state} columns={columns} rows={rows} />, {
    columns,
  })
export const lastLine = (screen: string) =>
  screen
    .split("\n")
    .filter((line) => line.trim() !== "")
    .at(-1)!
    .trim()
/** Nothing is drawn past the window. */
export function fits(screen: string, columns: number, rows: number) {
  const lines = screen.split("\n")
  expect(lines.length).toBeLessThanOrEqual(rows)
  for (const line of lines)
    expect([...line].length).toBeLessThanOrEqual(columns)
}

/** One row of `docker compose ps --format json`, with the fields the runner reads. */
export const psRow = (service: string, state: string, exitCode = 0) =>
  JSON.stringify({
    Service: service,
    State: state,
    ExitCode: exitCode,
    Health: "",
    Labels: "x",
  })
export const service = (
  name: string,
  state: ServiceState["state"]
): ServiceState => ({
  service: name,
  state,
  exitCode: 0,
  health: "",
})

export const TEAM: TeamView = {
  member: "ada",
  version: 2,
  servers: [
    {
      name: "prod",
      destination: "deploy@203.0.113.7",
      reachable: true,
      apps: [
        {
          name: "demo",
          deploy: 4,
          state: "unknown",
          outcome: "started",
          previous: 3,
        },
        { name: "api", deploy: 12, state: "unknown" },
        { name: "worker", deploy: 3, state: "unknown" },
      ],
    },
    {
      name: "staging",
      destination: "staging-box",
      reachable: true,
      apps: [{ name: "web", deploy: 7, state: "unknown" }],
    },
  ],
}
export const SIZE = { columns: 100, rows: 30 }
export const home = (size = SIZE) =>
  play(initialState({ kind: "team", team: TEAM }, size), K.right)
/** A read of prod: what runs, and the last deploy of each app the runner accepted, as the runner said in the same read. */
export const states = {
  type: "app-states",
  server: "prod",
  states: { demo: "running", api: "partly running", worker: "stopped" },
  accepted: { demo: 4, api: 12, worker: 3 },
} as const

export const at = (second: number) =>
  `2026-11-14T21:52:${String(second).padStart(2, "0")}Z`
export const LINES: LogLine[] = [
  { time: at(3), service: "web", line: "started" },
  { time: at(4), service: "worker", line: "connected to the queue" },
  { time: at(9), service: "web", line: "GET /healthz 200 2ms" },
  {
    time: at(21),
    service: "worker",
    line: "job 1842 failed: connection refused, retry in 5s",
  },
  { time: at(29), service: "web", line: "GET /healthz 200 1ms" },
]
export const onLogs = (lines = LINES) =>
  play(home(), K.enter, text("l"), { type: "log-lines", lines, fresh: true })
export const logsOf = (state: State) => {
  const screen = top(state)
  if (screen.name !== "logs")
    throw new Error(`the logs screen is not showing: ${screen.name}`)
  return screen
}
export const shown = (state: State) =>
  visibleLines(logsOf(state)).map((line) => line.line)

/** The effects of every app a test opened: closed after each test, so no runner a test reached is left running. */
export const opened: Effects[] = []
/** Closes them: each test file calls it after each test. */
export async function closeOpened() {
  await Promise.all(opened.splice(0).map((effects) => effects.close()))
}

/**
 * The app on a test machine, without a terminal unless one is given: the
 * reducer, the effects, and the window drawn on request. `events` holds
 * every event the effects sent, in order.
 */
export function openApp(
  m: Machine,
  start: Awaited<ReturnType<typeof loadStart>>,
  terminal?: Terminal,
  deps: OpDeps = m.deps,
  timing?: Timing
) {
  const failures: unknown[] = []
  const events: AppEvent[] = []
  let effects: Effects | undefined
  const store = createStore(initialState(start, SIZE), (effect) => {
    if (effect.kind !== "exit") effects!.run(effect)
  })
  const dispatch = (event: AppEvent) => {
    events.push(event)
    store.dispatch(event)
  }
  effects = createEffects(
    deps,
    dispatch,
    (error) => failures.push(error),
    terminal,
    timing
  )
  opened.push(effects)
  return {
    store,
    effects,
    failures,
    events,
    get state() {
      return store.get()
    },
    press: (...keys: AppKey[]) => keys.forEach((k) => store.dispatch(key(k))),
    type: (value: string) =>
      [...value].forEach((char) => store.dispatch(text(char))),
    draw: (columns = 100, rows = 30) => draw(store.get(), columns, rows),
    until: (ready: () => boolean, what: string, ms = 15_000) =>
      waitFor(ready, what, ms),
  }
}

/**
 * Counts the runner's starts on a machine: each start is noted in a file.
 * A runner on this machine that is slow to give its first answer is started
 * once more (session.ts); these checks are about reads sharing or not
 * starting a process, so the runner is given as long as it needs.
 */
export function counting(m: Machine) {
  const log = join(m.project, "starts.log")
  m.deps.localRunner = [
    "sh",
    "-c",
    'echo start >> "$0"; exec "$@"',
    log,
    ...m.deps.localRunner,
  ]
  m.deps.connect = (target, localRunner, options) => ({
    ...connect(target, localRunner, options),
    firstAnswerMs: undefined,
  })
  return () =>
    existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").length : 0
}

/**
 * A runner that answers each request with the lines prepared for its
 * command, whatever they say: what a runner or server that lies can send.
 * Without lines for a command it ends the session.
 */
export function lyingRunner(
  answers: Partial<Record<"version" | "status" | "state" | "logs", string>>
): string[] {
  const dir = tempDir("liar")
  for (const [command, lines] of Object.entries(answers))
    writeFileSync(join(dir, command), lines)
  const script = join(dir, "runner")
  writeFileSync(
    script,
    `#!/bin/sh
answer() { [ -f "${dir}/$1" ] || exit 0; cat "${dir}/$1"; }
while IFS= read -r line; do
  case "$line" in
    *'"command":"version"'*) answer version ;;
    *'"command":"status"'*) answer status ;;
    *'"command":"state"'*) answer state ;;
    *'"command":"logs"'*) answer logs; exit 0 ;;
  esac
done
`
  )
  chmodSync(script, 0o755)
  return ["sh", script]
}
export const VERSION = `${JSON.stringify({ result: { version: "0.1.0", protocol: 2 } })}\n`
export const frame = (value: unknown) => `${JSON.stringify(value)}\n`
export const logEvent = (service: string, time: string, line: string) =>
  frame({ event: "log", service, time, line })

/**
 * Makes Docker's log command print without pause, as a container that logs
 * in a loop does, and notes the process id of each runner started and of
 * Docker's log command in the folder it returns.
 */
export function floodingLogs(m: Machine): string {
  const dir = tempDir("flood")
  const docker = join(dir, "docker")
  writeFileSync(
    docker,
    `#!/bin/sh\nif [ "$4" = logs ]; then echo $$ > "${dir}/logs.pid"; exec yes "web-1  | 2026-11-14T00:00:00Z ${"x".repeat(200)}"; fi\nexec "${m.docker.path}" "$@"\n`
  )
  chmodSync(docker, 0o755)
  m.deps.localRunner = [
    "sh",
    "-c",
    'echo $$ >> "$0"; exec "$@"',
    join(dir, "runner.pids"),
    "env",
    `ZEKNO_DOCKER=${docker}`,
    process.execPath,
    "--no-env-file",
    RUNNER_MAIN,
  ]
  return dir
}

export const LATE = "still running"

/** What `promise` gives, or `LATE` after `ms` milliseconds. */
export const within = <T,>(
  promise: Promise<T>,
  ms: number
): Promise<T | typeof LATE> =>
  Promise.race([promise, Bun.sleep(ms).then(() => LATE as typeof LATE)])

/**
 * `zekno logs` as a process of its own, run as `main.ts` runs it when its
 * output is piped (logs-driver.ts), against a runner whose Docker prints
 * without pause. Its standard output is a pipe this test reads.
 */
export function logsProcess() {
  const dir = tempDir("logs-process")
  const child = Bun.spawn(
    [
      process.execPath,
      "--no-env-file",
      join(import.meta.dir, "../support/logs-driver.ts"),
      dir,
    ],
    { stdin: "ignore", stdout: "pipe", stderr: "pipe" }
  )
  const errors = new Response(child.stderr).text()
  const reader = child.stdout.getReader()
  const decoder = new TextDecoder()
  let text = ""
  let bytes = 0
  const read = async () => {
    const chunk = await reader
      .read()
      .catch(() => ({ done: true as const, value: undefined }))
    if (!chunk.done) bytes += chunk.value.length
    return chunk
  }
  const pidsIn = (file: string) =>
    existsSync(join(dir, file))
      ? readFileSync(join(dir, file), "utf8").trim().split("\n").map(Number)
      : []
  return {
    child,
    /** The first line it printed. */
    async firstLine(): Promise<string> {
      while (!text.includes("\n")) {
        const chunk = await read()
        if (chunk.done)
          throw new Error(
            `zekno logs ended before its first line: ${await errors}`
          )
        text += decoder.decode(chunk.value, { stream: true })
      }
      return text.split("\n")[0]!
    },
    /** Reads everything it prints, until it ends. */
    async drain(): Promise<void> {
      while (!(await read()).done) {
        // Counted in `received`.
      }
    },
    received: () => bytes,
    /** Closes this end of its standard output, as `head -1` does once it has its line. */
    closeOutput: () => reader.cancel(),
    /** The runners and the Docker log command it started that are still running. */
    left: () =>
      [...pidsIn("runner.pids"), ...pidsIn("logs.pid")].filter(isAlive),
  }
}

/** What the real runner of a machine says it holds, as a frame: so a lying runner passes for the right server. */
export async function realStatus(m: Machine): Promise<string> {
  const real = await runner(m.runnerHome, m.docker.path, "status")
  return frame({ result: real.json })
}

/** A machine with `apps` deployed to its runner on this machine. */
export async function deployed(...apps: string[]) {
  const m = await ready()
  for (const app of apps)
    expect(await m.zekno("deploy", "--app", app, "--server", "dev")).toBe(0)
  m.out.length = 0
  return m
}

/** Every file under the profile folder (the runner's folder is inside it) and the project folder, with its content. */
export const disk = (m: Machine) => [
  ...filesUnder(m.home),
  ...filesUnder(m.project),
]
