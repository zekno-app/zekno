/**
 * Starting a build's client (specs/016-build-from-source, contracts/runner.md
 * RB7 "Working folder", "Standard input", "The client's time limit", RB8
 * last bullet, RB15; FR-031, FR-033a, FR-039, FR-050).
 *
 * Before each build everything left in the work folders' parent
 * (`unpackedDir()`) is deleted, then the build's own work folder is made
 * (`workFolder()`, outside the runner's folder) and the source policy
 * written into it (`policy.ts`, item 17 (c)). The client starts with
 * `Bun.spawn`, no shell: RB7's list (`args.ts`), the environment of
 * `buildEnv` and nothing else, its working folder the work folder. A build
 * that reads named secrets gets their values, as K16 opened them, in that
 * environment only, under the runner's names (step 1b, FR-037). Its
 * standard error goes to `progress.ts`, with those values, in memory, so
 * each is replaced by `[hidden <NAME>]` in every line handed on and in the
 * failing step (`hide.ts`; security review S2-2 (a), decided on
 * 2026-11-30); its standard output is drained and dropped. Its standard
 * input gets the checked pack again, each piece's
 * fingerprint checked before it is opened, and each header given the
 * build's start time (`pack/stream.ts`, item 14 (A)); a piece that no
 * longer matches stops the client before any byte of it is written, and the
 * build fails as `step_failed`.
 *
 * Item 27 (a), as check L5 settled it on 2026-11-28: on a server that has
 * `/usr/bin/timeout`, the client starts as `/usr/bin/timeout -k 2 <seconds
 * left> docker buildx build …`, so the limit holds even when the runner
 * dies. On a server without it the client starts alone, and nothing is
 * refused: the limit holds while the runner lives (RB10), and a client whose
 * runner died is stopped by the next request that reads the state (RB15).
 *
 * A Railpack build (step 2, RB8): after K17 only, its code and plan are
 * written into the work folder (`pack/unpack.ts`), beside the source
 * policy; the client gets RB8's list (`railpackArgs`), the context the code
 * folder, each plain variable's value only in its environment under the
 * runner's name, and no standard input.
 *
 * The handle goes to the watch (`watch.ts`, RB10): the process, when it
 * started, its work folder, when it must end, its exit status, and how to
 * signal and stop it, so that under `timeout` nothing of the build is left.
 *
 *   const client = startClient({ dir, app, verified, serverSecretKey, build, building, facts, secrets, onLine })
 *   const ended = await client.ended   // { code, input, timedOut, seen }
 *   client.kill("SIGTERM")             // or await client.stop(): asked, then killed
 */
import type {
  Build,
  Building,
  ServerSecretKey,
  VerifiedDeployV2,
} from "@workspace/core"
import { readdirSync, rmSync } from "node:fs"
import { join } from "node:path"

import { stopChild } from "../docker/inspect"
import { unpackedDir, workFolder } from "../home/home"
import { streamPack, type Streamed } from "../pack/stream"
import { unpackBuild } from "../pack/unpack"
import {
  buildEnv,
  clientCommand,
  dockerfileArgs,
  KILL_AFTER_SECONDS,
  railpackArgs,
  secretValues,
  timeoutProgram,
  varValues,
} from "./args"
import type { DockerFacts } from "./facts"
import { newHider } from "./hide"
import { writeSourcePolicy } from "./policy"
import { readProgress, type BuilderSeen, type LineSink } from "./progress"

/** What starting a build's client needs. */
export type ClientInput = {
  /** The runner's folder, `<home>`: the pieces are in `building/<app>/`, buildx's folder is `buildx/`. */
  readonly dir: string
  readonly app: string
  /** The deploy as `verifyDeployV2` gave it: its pieces open only for it. */
  readonly verified: VerifiedDeployV2
  readonly serverSecretKey: ServerSecretKey
  /** The signed build not kept: a Dockerfile build, or from step 2 a Railpack build. */
  readonly build: Build
  /** The state's `building` K17 wrote: the deploy's number, its limit from `since`, and the run token. */
  readonly building: Pick<Building, "sequence" | "since" | "limit" | "run">
  /** What Docker said of itself at K14b (RB5): the context, and whether buildx has `--policy`. */
  readonly facts: Pick<DockerFacts, "context" | "policy">
  /** The secrets K16 opened, by name: the build's named secrets go to its client from here, nowhere else (RB7). */
  readonly secrets: Readonly<Record<string, string>>
  /** Each line of the plain form, each value of the build's secrets replaced, for a `build_line` event (RB9). */
  readonly onLine: LineSink
}

/** Seams for tests; each is left out in the runner. */
export type ClientOptions = {
  /** The program that holds the time limit: `/usr/bin/timeout` when the server has it; null starts the client alone. */
  readonly timeoutProgram?: string | null
  /** The clock, in milliseconds since 1970. */
  readonly now?: () => number
  /** Once the client has exited: how long its error output may stay silent before reading stops. */
  readonly quietMs?: number
  /** Once the client has exited: how long its error output is read at most. */
  readonly afterExitMs?: number
}

/** How a client ended, once it exited and its output was read. */
export type ClientEnded = {
  /** Its exit status; 128 and the signal's number for one a signal ended. */
  readonly code: number
  /** How its standard input ended: "mismatch" is a piece that no longer matched, and the build fails as `step_failed`. */
  readonly input: Streamed
  /** `/usr/bin/timeout` stopped it at the limit (status 124, or 137 once the limit had passed). */
  readonly timedOut: boolean
  /** What `progress.ts` kept of its output (RB9). */
  readonly seen: BuilderSeen
}

/** A build's client, as the watch needs it (RB10). */
export type Client = {
  /** The process started: `/usr/bin/timeout` on a server that has it, else `docker`; a Railpack build's has no standard input. */
  readonly child: Bun.Subprocess<"pipe" | "ignore", "pipe", "pipe">
  /** When it started, in milliseconds since 1970; each file's time is its whole seconds. */
  readonly startedAt: number
  /** The build's own work folder: it holds the source policy and receives `meta.json`. */
  readonly work: string
  /** When it must end, in milliseconds since 1970 (`deadlineOf`): the watch's timer is set at it. */
  readonly deadline: number
  /** The seconds `/usr/bin/timeout` was given; null when the client started without it. */
  readonly timeoutSeconds: number | null
  /** Settles with its exit status once it has ended; never rejects. */
  readonly exited: Promise<number>
  /**
   * Sends it a signal, as the watch does (`watch.ts`, `RunningClient`).
   * Through `timeout`, SIGKILL goes to `timeout`'s whole process group, so
   * `docker` and its plugin end with it and none is left without it.
   */
  kill(signal: "SIGTERM" | "SIGKILL"): void
  /** Asks it to stop, then kills it (RB10): `stopChild`, or through `timeout`, which stops the whole build. */
  stop(): Promise<void>
  /** Resolves once it exited and its output was read; rejects only when the pack could not be streamed for a fault of the runner's. */
  readonly ended: Promise<ClientEnded>
}

/** How long the error output may stay silent once the client exited, as `runDocker` waits for its outputs. */
const QUIET_MS = 1000
/** How long the error output is read at most once the client exited: a process it left could keep it open. */
const AFTER_EXIT_MS = 10_000
/** How long past `timeout`'s own kill (`-k 2`) the runner waits before it kills `timeout` itself. */
const KILL_MARGIN_MS = 1000
/** `timeout`'s status when it stopped its command at the limit, and the status of a process SIGTERM ended. */
const [TIMEOUT_STATUS, TERM_STATUS] = [124, 143]

/** Deletes everything in the work folders' parent: no build is under way, so whatever is there was left (FR-050). */
export function clearUnpacked(): void {
  const root = unpackedDir()
  for (const name of readdirSync(root))
    rmSync(join(root, name), { recursive: true, force: true })
}

/**
 * When a build started at `start` must end, in milliseconds since 1970: at
 * its own signed `timeout`, and never past the deploy's signed `limit`
 * counted from `since`, the seconds its builds may take together, of which
 * an earlier build of the deploy may have used a part.
 */
export function deadlineOf(
  build: Pick<Build, "timeout">,
  building: Pick<Building, "since" | "limit">,
  start: number
): number {
  const own = start + build.timeout * 1000
  const since = Date.parse(building.since)
  return Number.isFinite(since)
    ? Math.min(own, since + building.limit * 1000)
    : own
}

/**
 * The whole seconds left until `deadline`, at least 1. Rounded up, so that
 * while the runner lives its own timer at the deadline stops the client
 * first, and `timeout` holds the limit within a second when it does not.
 */
export const secondsLeft = (deadline: number, now: number): number =>
  Math.max(1, Math.ceil((deadline - now) / 1000))

/**
 * Sends `signal` to the client. Started alone, the client is `docker`
 * itself. Through `timeout`, SIGTERM goes to `timeout`, which hands it to
 * its whole process group, `docker` and the plugin it runs among it, and
 * kills that group 2 seconds later (`-k 2`); SIGKILL goes to the group
 * itself, since `timeout` cannot hand that one on. `timeout` makes its own
 * group at its start (not `--foreground`), named by its process id; before
 * it has, the kill goes to `timeout` alone. A client already ended is never
 * signalled, so a process id used again is not.
 */
function signalClient(
  child: Bun.Subprocess,
  throughTimeout: boolean,
  signal: "SIGTERM" | "SIGKILL"
): void {
  if (child.exitCode !== null || child.signalCode !== null) return
  if (throughTimeout && signal === "SIGKILL")
    try {
      process.kill(-child.pid, "SIGKILL")
      return
    } catch {
      // No group of that id yet.
    }
  try {
    child.kill(signal)
  } catch {
    // Gone in between.
  }
}

/**
 * Stops the client: `stopChild` (asked, then killed after 2 seconds) for a
 * client started alone. Through `timeout`, it is asked, and `timeout` kills
 * the build 2 seconds later (`-k 2`); the group is killed from here only
 * when it is still there past that, so the two kills never race.
 */
async function stopClient(
  child: Bun.Subprocess,
  throughTimeout: boolean
): Promise<void> {
  if (!throughTimeout) return stopChild(child)
  signalClient(child, true, "SIGTERM")
  const stopped = await Promise.race([
    child.exited.then(() => true),
    Bun.sleep(KILL_AFTER_SECONDS * 1000 + KILL_MARGIN_MS).then(() => false),
  ])
  if (!stopped) signalClient(child, true, "SIGKILL")
}

/** Writes `bytes` to the client's standard input `sink` and waits until they left; false once the client is gone. */
async function put(
  child: Bun.Subprocess,
  sink: Bun.FileSink,
  bytes: Uint8Array
): Promise<boolean> {
  if (child.exitCode !== null || child.signalCode !== null) return false
  try {
    const written: unknown = sink.write(bytes)
    if (written instanceof Promise) written.catch(() => undefined)
    const flushed: unknown = sink.flush()
    if (!(flushed instanceof Promise)) return true
    return await Promise.race([
      flushed.then(
        () => true,
        () => false
      ),
      child.exited.then(() => false),
    ])
  } catch {
    // A broken pipe: the client went away.
    return false
  }
}

/** Closes the client's standard input `sink` once the whole pack is written, so it knows the pack ended. */
async function closeInput(
  child: Bun.Subprocess,
  sink: Bun.FileSink
): Promise<void> {
  try {
    const ended: unknown = sink.end()
    if (ended instanceof Promise)
      await Promise.race([ended.catch(() => undefined), child.exited])
  } catch {
    // Gone already.
  }
}

/**
 * `stream` read to its end, but cut once the client has exited and a read
 * stays unanswered for `quietMs`, or once `afterMs` have passed since the
 * exit: a process the client left could hold the output open for ever. A
 * slow reader of the lines is never cut for being slow: only an unanswered
 * read counts.
 */
function untilExited(
  stream: ReadableStream<Uint8Array>,
  exited: Promise<unknown>,
  quietMs: number,
  afterMs: number
): ReadableStream<Uint8Array> {
  const reader = stream.getReader()
  let exitedAt: number | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let cutRead: (() => void) | undefined
  const arm = () => {
    if (exitedAt === undefined || cutRead === undefined || timer !== undefined)
      return
    const wait = Math.min(quietMs, exitedAt + afterMs - Date.now())
    timer = setTimeout(cutRead, Math.max(0, wait))
  }
  void exited.then(() => {
    exitedAt = Date.now()
    arm()
  })
  const cut = (controller: ReadableStreamDefaultController<Uint8Array>) => {
    controller.close()
    reader.cancel().catch(() => undefined)
  }
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (exitedAt !== undefined && Date.now() - exitedAt >= afterMs)
        return cut(controller)
      const silent = new Promise<"cut">((resolve) => {
        cutRead = () => resolve("cut")
      })
      arm()
      let read: { done: boolean; value?: Uint8Array } | "cut"
      try {
        read = await Promise.race([reader.read(), silent])
      } catch {
        read = { done: true }
      }
      clearTimeout(timer)
      timer = undefined
      cutRead = undefined
      if (read === "cut") return cut(controller)
      if (read.done || read.value === undefined) return controller.close()
      controller.enqueue(read.value)
    },
    cancel() {
      reader.cancel().catch(() => undefined)
    },
  })
}

/** Reads a stream to its end and drops what came. */
async function drain(reader: { read(): Promise<{ done: boolean }> }) {
  try {
    for (;;) if ((await reader.read()).done) return
  } catch {
    // The stream broke off: nothing of it was wanted.
  }
}

/** The list, and the values its environment carries, of `input.build` in the work folder `work` (RB7, RB8). */
function commandOf(input: ClientInput, work: string) {
  const { app, build, building, facts } = input
  const list = {
    app,
    build,
    sequence: building.sequence,
    context: facts.context,
    policyReset: facts.policy,
    work,
    listed: input.verified.deploy.secrets,
  }
  if (build.builder.name === "dockerfile")
    return {
      args: dockerfileArgs(list),
      secrets: secretValues(build, input.secrets),
      vars: [],
    }
  // Step 2, after K17 only: the code and the plan written out, each piece checked again (unpack.ts).
  unpackBuild(
    work,
    input.dir,
    app,
    input.verified,
    build,
    input.serverSecretKey
  )
  return { args: railpackArgs(list), secrets: [], vars: varValues(build) }
}

/**
 * Starts the client of one build, after K17 (above), and gives its handle
 * at once: a Dockerfile build's pack is streamed to it from then on; a
 * Railpack build's code and plan are written before it starts, and it gets
 * no standard input. Throws, with nothing started, for a build `args.ts`
 * refuses, one `unpack.ts` cannot write, and when the client cannot be
 * started; the work folder is then left for B2's cleaning.
 */
export function startClient(
  input: ClientInput,
  options: ClientOptions = {}
): Client {
  const { dir, app, build, building } = input
  const now = options.now ?? Date.now
  clearUnpacked()
  const work = workFolder()
  const policy = writeSourcePolicy(work)
  const { args, secrets: values, vars } = commandOf(input, work)
  const env = buildEnv({
    dir,
    run: building.run,
    policy,
    secrets: values,
    vars,
  })
  // In memory only: each value is replaced in what is read of the output (S2-2 (a)).
  const hider = newHider(build.secrets.map((name, at) => [name, values[at]!]))
  const program =
    options.timeoutProgram === undefined
      ? timeoutProgram()
      : options.timeoutProgram
  const startedAt = now()
  const deadline = deadlineOf(build, building, startedAt)
  const seconds = secondsLeft(deadline, startedAt)
  const child = Bun.spawn(clientCommand(args, { timeout: program, seconds }), {
    cwd: work,
    env,
    stdin: build.builder.name === "dockerfile" ? "pipe" : "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const stop = () => stopClient(child, program !== null)
  const kill = (signal: "SIGTERM" | "SIGKILL") =>
    signalClient(child, program !== null, signal)

  const output = child.stdout.getReader()
  void drain(output)
  const progress = readProgress(
    untilExited(
      child.stderr,
      child.exited,
      options.quietMs ?? QUIET_MS,
      options.afterExitMs ?? AFTER_EXIT_MS
    ),
    input.onLine,
    hider
  )
  const sink = child.stdin
  // A Railpack build's client reads its code from the folder: nothing is fed.
  const feeding: Promise<Streamed> =
    sink === undefined
      ? Promise.resolve("all")
      : streamPack(
          {
            dir,
            app,
            verified: input.verified,
            build,
            serverSecretKey: input.serverSecretKey,
            time: Math.floor(startedAt / 1000),
          },
          (bytes) => put(child, sink, bytes)
        ).then(feed, failed)
  // True once the runner asked the client to stop here, before its limit: the pack could not be fed to its end.
  let halted = false
  async function feed(fed: Streamed): Promise<Streamed> {
    if (fed === "all") await closeInput(child, sink!)
    // Before any byte of the piece that no longer matches reaches it.
    if (fed === "mismatch") {
      halted = true
      await stop()
    }
    return fed
  }
  async function failed(error: unknown): Promise<never> {
    halted = true
    await stop()
    throw error
  }
  // GNU's `timeout`, sent SIGTERM, ends as the signal does; uutils' (Ubuntu 25.10 and later) ends with 124, its
  // status for the limit. A client stopped here was not stopped at the limit: its 124 is given as SIGTERM's status.
  const exited = child.exited.then(
    (code) => (halted && code === TIMEOUT_STATUS ? TERM_STATUS : code),
    () => -1
  )
  const ended = (async (): Promise<ClientEnded> => {
    try {
      const fed = await feeding
      const code = await exited
      const seen = await progress
      const timedOut =
        program !== null &&
        !halted &&
        (code === TIMEOUT_STATUS ||
          (code === 137 && now() - startedAt >= seconds * 1000))
      return { code, input: fed, timedOut, seen }
    } finally {
      output.cancel().catch(() => undefined)
    }
  })()
  // Handled here too, so a fault met before the watch awaits it is not taken as unhandled.
  void ended.catch(() => undefined)
  return {
    child,
    startedAt,
    work,
    deadline,
    timeoutSeconds: program === null ? null : seconds,
    exited,
    kill,
    stop,
    ended,
  }
}
