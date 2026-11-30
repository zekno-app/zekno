/**
 * A server that builds, for the scenarios of the upload and what can
 * interrupt it (specs/016-build-from-source, contracts/cli.md CL7 step 12;
 * tasks T130, T131, T133): this repository's runner, whose stand-in for
 * Docker now builds (apps/runner/test/support/docker/fake.ts), started
 * with a folder of its own for work folders and for the stand-in's `/proc`,
 * so no test writes outside its temporary folders. A relay around
 * `deps.connect` sees every request, those sent in pieces with `send`
 * (`pack`) as well as those written whole, and can answer one in place of
 * the runner, or cut the connection: as a request's line comes in (the
 * runner is stopped, as SSH ending would stop it), or once the runner wrote
 * a frame (the runner goes on, its input closed, as one whose connection
 * dropped does). A temporary `ZEKNO_HOME` and `memoryKeyStore()`; never the
 * real keychain, `~/.zekno` or a network.
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { pieceFingerprint } from "@workspace/core"

import { RUNNER_MAIN } from "../../../runner/test/support/helpers"
import type { Deps } from "../../src/cli/context"
import { prepareDeploy, sendDeploy } from "../../src/ops/deploy"
import type { BuildCallbacks } from "../../src/ops/deploy-send-build"
import type { RunnerProcess } from "../../src/server/transport"
import type { BuildLine, LineOf } from "../../src/shared/build-lines"
import type { DeployStage } from "../../src/shared/deploy"
import { machine } from "./helpers"

export type Machine = ReturnType<typeof machine>

export const DOCKERFILE = "FROM alpine:3.20\nCOPY . /app\n"

/** A ready machine (a team and the local server `dev`) whose runner builds with the stand-in for Docker. */
export async function buildingMachine(): Promise<Machine> {
  const m = machine()
  const unpacked = mkdtempSync(join(tmpdir(), "zekno-unpacked-"))
  // Docker's root, whose free disk a build is held to (RB6), in a temporary folder of its own.
  m.docker.script({
    docker: {
      dockerRootDir: mkdtempSync(join(tmpdir(), "zekno-docker-root-")),
    },
  })
  m.deps.localRunner = [
    "env",
    `ZEKNO_DOCKER=${m.docker.path}`,
    `ZEKNO_RUNNER_UNPACKED=${unpacked}`,
    `ZEKNO_RUNNER_PROC=${m.docker.procRoot}`,
    process.execPath,
    "--no-env-file",
    RUNNER_MAIN,
  ]
  if ((await m.zekno("init", "--name", "Ada")) !== 0)
    throw new Error(m.lastErr())
  if ((await m.zekno("server", "add", "dev", "--local")) !== 0)
    throw new Error(m.lastErr())
  return m
}

/** Writes `files` and a settings file of `services` into `folder`. */
export function writeFolder(
  folder: string,
  services: Record<string, unknown>,
  files: Record<string, string | Uint8Array> = { Dockerfile: DOCKERFILE }
): string {
  for (const [name, bytes] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), bytes)
  }
  writeFileSync(
    join(folder, "zekno.app.json"),
    `${JSON.stringify({ zekno: 1, services }, null, 2)}\n`
  )
  return folder
}

/** A service built with a Dockerfile, with `more` of its settings. */
export const built = (
  build: Record<string, unknown> = {},
  more: Record<string, unknown> = {}
) => ({ build: { builder: "dockerfile", ...build }, ...more })

/** A request the relay saw: its command, the connection it came on (from 1), its input but a piece's, and a piece's fingerprint and bytes. */
export type Asked = {
  command: string
  connection: number
  input?: unknown
  piece?: string
  bytes?: number
}

/** The frames written for a request in place of the runner's: events, then `{ result }`. */
export type Frames = readonly Record<string, unknown>[]

/** What the relay does beyond passing requests on. */
export type RelayScript = {
  /** Frames in place of the runner's, by the request and its count among requests of its command (from 0); undefined passes it on. */
  answer?: (asked: Asked, count: number) => Frames | undefined
  /** Whether the connection drops as this request's line starts to come in: the runner is stopped, and zekno reads the end of its output. */
  cutAt?: (
    asked: { command: string; connection: number },
    count: number
  ) => boolean
  /** Whether the connection drops once the runner wrote this frame: zekno reads no more, and the runner goes on, its input closed. */
  cutAfter?: (frame: Record<string, unknown>, connection: number) => boolean
}

const COMMAND = /^\{"command":"([a-z_]+)"/

/** Wraps `deps.connect` in place: every session opened from now on goes through the relay. */
export function relay(deps: Pick<Deps, "connect">, script: RelayScript = {}) {
  const original = deps.connect
  const asked: Asked[] = []
  const counts = new Map<string, number>()
  const exits: Promise<number>[] = []
  let connections = 0

  function watch(child: RunnerProcess, connection: number): RunnerProcess {
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
    const writer = writable.getWriter()
    const encoder = new TextEncoder()
    let cut: "none" | "stopped" | "going_on" = "none"
    let queue = Promise.resolve()
    const give = (bytes: Uint8Array) => {
      queue = queue.then(() =>
        cut === "none" ? writer.write(bytes).catch(() => {}) : undefined
      )
      return queue
    }
    const closeOutput = () => void writer.close().catch(() => {})
    exits.push(child.exited)

    // The runner's lines, passed on one by one, so a frame can end what zekno reads.
    void (async () => {
      const reader = child.output.getReader()
      const decoder = new TextDecoder()
      let rest = ""
      try {
        for (;;) {
          const chunk = await reader.read()
          if (chunk.done) break
          rest += decoder.decode(chunk.value, { stream: true })
          for (
            let end = rest.indexOf("\n");
            end !== -1;
            end = rest.indexOf("\n")
          ) {
            const line = rest.slice(0, end)
            rest = rest.slice(end + 1)
            await give(encoder.encode(`${line}\n`))
            if (cut === "none" && script.cutAfter !== undefined) {
              let frame: Record<string, unknown> | undefined
              try {
                frame = JSON.parse(line) as Record<string, unknown>
              } catch {
                frame = undefined
              }
              if (frame !== undefined && script.cutAfter(frame, connection)) {
                await queue
                cut = "going_on"
                closeOutput()
                child.end()
              }
            }
          }
        }
      } catch {
        // The runner went away: its output ends here.
      }
      await queue
      closeOutput()
    })()

    // Every request, as it comes in bytes, whether written whole or sent in pieces.
    let pending: Uint8Array[] = []
    let decided = false
    const take = async (bytes: Uint8Array) => {
      if (cut !== "none") return
      let at = 0
      while (at < bytes.length) {
        const end = bytes.indexOf(0x0a, at)
        const piece = bytes.subarray(at, end === -1 ? bytes.length : end + 1)
        at += piece.length
        pending.push(piece)
        if (!decided) {
          decided = true
          const head = COMMAND.exec(Buffer.concat(pending).toString("utf8"))
          const command = head?.[1] ?? ""
          const count = counts.get(`cut:${command}`) ?? 0
          counts.set(`cut:${command}`, count + 1)
          if (script.cutAt?.({ command, connection }, count) === true) {
            cut = "stopped"
            closeOutput()
            child.kill()
            return
          }
        }
        if (end === -1) continue
        const whole = Buffer.concat(pending)
        pending = []
        decided = false
        await request(whole)
      }
    }
    const request = async (whole: Uint8Array) => {
      let parsed: { command?: unknown; input?: unknown } = {}
      try {
        parsed = JSON.parse(
          Buffer.from(whole).toString("utf8")
        ) as typeof parsed
      } catch {
        // Passed on as it came.
      }
      const command = typeof parsed.command === "string" ? parsed.command : ""
      const piece =
        command === "pack"
          ? (parsed.input as { piece?: string } | undefined)?.piece
          : undefined
      const sealed =
        piece === undefined ? undefined : Buffer.from(piece, "base64url")
      const one: Asked =
        sealed === undefined
          ? { command, connection, input: parsed.input }
          : {
              command,
              connection,
              piece: pieceFingerprint(sealed),
              bytes: sealed.length,
            }
      asked.push(one)
      const count = counts.get(command) ?? 0
      counts.set(command, count + 1)
      const frames = script.answer?.(one, count)
      if (frames === undefined) return child.send(whole)
      for (const frame of frames)
        void give(encoder.encode(`${JSON.stringify(frame)}\n`))
    }

    return {
      output: readable,
      errorsRead: child.errorsRead,
      // Once the runner goes on alone, zekno closing or stopping its session leaves it to finish.
      get exited() {
        return cut === "going_on" ? Promise.resolve(0) : child.exited
      },
      write: (text) => void take(encoder.encode(text)),
      send: (bytes) => take(bytes),
      end: () => {
        if (cut !== "going_on") child.end()
      },
      kill: () => {
        if (cut !== "going_on") child.kill()
      },
    }
  }

  deps.connect = (target, localRunner, options) => {
    const transport = original(target, localRunner, options)
    return {
      ...transport,
      open: () => watch(transport.open(), ++connections),
    }
  }

  return {
    asked,
    commands: () => asked.map((each) => each.command),
    /** The commands of one connection, from 1. */
    on: (connection: number) =>
      asked
        .filter((each) => each.connection === connection)
        .map((each) => each.command),
    inputs: (command: string) =>
      asked
        .filter((each) => each.command === command)
        .map((each) => each.input),
    /** The fingerprints `pack` carried, in order. */
    pieces: () =>
      asked
        .filter((each) => each.command === "pack")
        .map((each) => each.piece!),
    /** The bytes of the sealed pieces `pack` carried, in all. */
    bytes: () => asked.reduce((sum, each) => sum + (each.bytes ?? 0), 0),
    connections: () => connections,
    /** Waits until every runner process this relay started has exited. */
    exited: () => Promise.all(exits),
    restore: () => void (deps.connect = original),
  }
}

/** The runner's state, as its folder holds it. */
export const stateOf = (m: Pick<Machine, "runnerHome">) =>
  JSON.parse(readFileSync(join(m.runnerHome, "state.json"), "utf8")) as {
    lastSequence: Record<string, number>
    building: { app: string } | null
  }

/** What one deploy through the operations said and became. */
export type Said = {
  lines: BuildLine[]
  live: LineOf<"D2" | "D3" | "D19">[]
  stages: DeployStage[]
}

/** One deploy of `app` from `cwd` through the operations, with what it said; a failure is given back, not thrown. */
export async function deployFrom(
  m: Pick<Machine, "deps">,
  where: { app: string; cwd?: string; fresh?: boolean },
  extra: BuildCallbacks & { onStage?: (stage: DeployStage) => void } = {}
) {
  const deps = { ...m.deps, cwd: where.cwd ?? m.deps.cwd }
  const said: Said = { lines: [], live: [], stages: [] }
  const plan = await prepareDeploy(deps, {
    app: where.app,
    server: "dev",
    fresh: where.fresh === true,
  })
  const { onStage, live, ...callbacks } = extra
  const result = await sendDeploy(
    deps,
    { ...plan, fresh: where.fresh === true },
    {
      ...callbacks,
      line: (line) => said.lines.push(line),
      stage: (stage) => {
        said.stages.push(stage)
        onStage?.(stage)
      },
      ...(live === undefined
        ? {}
        : {
            live: (line: LineOf<"D2" | "D3" | "D19">) => {
              said.live.push(line)
              live(line)
            },
          }),
    }
  ).catch((error: unknown) => error)
  return { plan, result, ...said }
}
