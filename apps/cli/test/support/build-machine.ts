/**
 * A machine whose runner builds (specs/016-build-from-source, tasks T134 and
 * T136): this repository's runner on this machine, with the runner's
 * stand-in for Docker, which builds and keeps images (apps/runner/test/
 * scenarios/build-kept.test.ts), Docker's root and the work folders of
 * builds in temporary folders, never the real home. A temporary `ZEKNO_HOME`
 * and `memoryKeyStore()`.
 *
 * Every session goes through `uploading`: it notes each request zekno sends,
 * and does the upload of CL7 step 12 for the tests that need a server that
 * has built, whatever zekno itself does with `pack_missing` (tasks T130).
 * When a `deploy` is refused `pack_missing` with no image gone or changed,
 * each piece it names is sent with `pack`, from this run's folder
 * (`tmp/<random>/<fingerprint>`, where pass 2 sealed it), then the same
 * `deploy` again, once; zekno sees only the answer to that second `deploy`.
 * A `pack_missing` that names images, a rollback's, is passed on as it came.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { RUNNER_MAIN, tempDir } from "../../../runner/test/support/helpers"
import type { Deps } from "../../src/cli/context"
import { RUN_FOLDERS } from "../../src/profile/run-folder"
import type { RunnerProcess } from "../../src/server/transport"
import { machine } from "./helpers"

/** A request zekno sent: its command and its input. */
export type Sent = { command: string; input: unknown }

/** The command and input of a request line, or undefined for anything else. */
function requestOf(line: string): Sent | undefined {
  try {
    const request = JSON.parse(line) as { command?: unknown; input?: unknown }
    return typeof request.command === "string"
      ? { command: request.command, input: request.input }
      : undefined
  } catch {
    return undefined
  }
}

/** A sealed piece of this run's folder, by its fingerprint, as base64url; undefined when no run's folder holds it. */
function pieceOf(home: string, fingerprint: string): string | undefined {
  const runs = join(home, RUN_FOLDERS)
  let folders: string[]
  try {
    folders = readdirSync(runs)
  } catch {
    return undefined
  }
  for (const folder of folders) {
    try {
      return readFileSync(join(runs, folder, fingerprint)).toString("base64url")
    } catch {
      // Not in this run's folder.
    }
  }
  return undefined
}

type Missing = { pieces: string[]; images: unknown[] }
type Refusal = { outcome?: string; reason?: string; missing?: Missing }

/** Wraps `deps.connect` in place: every session opened from now on goes through the upload described above. */
export function uploading(deps: Pick<Deps, "connect" | "home">) {
  const original = deps.connect
  const sent: Sent[] = []
  let pieces = 0

  function watch(child: RunnerProcess): RunnerProcess {
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
    const writer = writable.getWriter()
    const encoder = new TextEncoder()
    /** The commands handed to the runner and not answered yet, oldest first; `piece` for one sent here. */
    const waiting: string[] = []
    /** The last `deploy` zekno sent, and whether its `pack_missing` was answered here already. */
    let deploy: { line: string; uploaded: boolean } | undefined
    let partial = ""
    const give = (line: string) =>
      writer.write(encoder.encode(`${line}\n`)).catch(() => {})
    const note = (line: string) => {
      const request = requestOf(line)
      if (request !== undefined) sent.push(request)
      if (request?.command === "deploy") deploy = { line, uploaded: false }
      waiting.push(request?.command ?? "")
    }
    /** Sends the pieces a refusal names and the `deploy` again; false when it is not one to answer here. */
    const upload = (refusal: Refusal): boolean => {
      if (
        deploy === undefined ||
        deploy.uploaded ||
        refusal.outcome !== "refused" ||
        refusal.reason !== "pack_missing" ||
        refusal.missing === undefined ||
        refusal.missing.images.length > 0
      )
        return false
      const envelope = (
        JSON.parse(deploy.line) as { input: { envelope: unknown } }
      ).input.envelope
      const found = refusal.missing.pieces.map((fingerprint) =>
        pieceOf(deps.home, fingerprint)
      )
      if (found.some((piece) => piece === undefined)) return false
      deploy.uploaded = true
      for (const piece of found) {
        pieces++
        waiting.push("piece")
        child.write(
          `${JSON.stringify({ command: "pack", input: { envelope, piece } })}\n`
        )
      }
      waiting.push("deploy")
      child.write(`${deploy.line}\n`)
      return true
    }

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
            let frame: { result?: unknown } | undefined
            try {
              frame = JSON.parse(line) as { result?: unknown }
            } catch {
              frame = undefined
            }
            if (frame !== undefined && "result" in frame) {
              const command = waiting.shift()
              if (command === "piece") continue
              if (command === "deploy" && upload(frame.result as Refusal))
                continue
            }
            await give(line)
          }
        }
      } catch {
        // The runner went away: its output ends here.
      }
      if (rest !== "") await give(rest)
      await writer.close().catch(() => {})
    })()

    return {
      ...child,
      output: readable,
      write(text) {
        for (const line of text.split("\n").filter(Boolean)) note(line)
        child.write(text)
      },
      send(bytes) {
        partial += new TextDecoder().decode(bytes)
        for (
          let end = partial.indexOf("\n");
          end !== -1;
          end = partial.indexOf("\n")
        ) {
          note(partial.slice(0, end))
          partial = partial.slice(end + 1)
        }
        return child.send(bytes)
      },
    }
  }

  deps.connect = (target, localRunner, options) => {
    const transport = original(target, localRunner, options)
    return { ...transport, open: () => watch(transport.open()) }
  }

  return {
    /** Every request zekno sent, in order, of every session. */
    sent,
    /** The commands zekno sent, in order. */
    commands: () => sent.map((request) => request.command),
    /** The inputs of every request of `command` zekno sent, in order. */
    inputs: (command: string) =>
      sent.filter((each) => each.command === command).map((each) => each.input),
    /** The pieces sent here with `pack`. */
    pieces: () => pieces,
  }
}

/** The app every build test deploys, its settings and how a deploy names it. */
export const APP = "shop"
export const WHERE = ["--app", APP, "--server", "dev"]

/**
 * A machine with a team and a server `dev` on this machine whose runner
 * builds with the stand-in for Docker, every session going through
 * `uploading`.
 */
export async function buildingMachine() {
  const m = machine()
  m.deps.localRunner = [
    "env",
    `ZEKNO_DOCKER=${m.docker.path}`,
    `ZEKNO_RUNNER_UNPACKED=${tempDir("unpacked")}`,
    process.execPath,
    "--no-env-file",
    RUNNER_MAIN,
  ]
  m.docker.script({ docker: { dockerRootDir: tempDir("docker-root") } })
  if ((await m.zekno("init", "--name", "Ada")) !== 0)
    throw new Error(m.lastErr())
  if ((await m.zekno("server", "add", "dev", "--local")) !== 0)
    throw new Error(m.lastErr())
  return { ...m, stand: uploading(m.deps) }
}
export type BuildingMachine = Awaited<ReturnType<typeof buildingMachine>>

/** Writes `files` into the machine's project folder. */
function write(folder: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), text)
  }
}

/** The project's code at `version`: `web` built with its Dockerfile, a file that changes with each version. */
export function codeAt(m: BuildingMachine, version: number): void {
  write(m.project, {
    Dockerfile: "FROM alpine:3.20\nCOPY . /app\n",
    "src/version.txt": `${version}\n`,
    "zekno.app.json": `${JSON.stringify(
      { zekno: 1, services: { web: { build: { builder: "dockerfile" } } } },
      null,
      2
    )}\n`,
  })
}

/** Deploys the project's code at each version, one deploy each, with no terminal; throws when one does not exit 0. */
export async function deployVersions(
  m: BuildingMachine,
  versions: readonly number[]
): Promise<void> {
  for (const version of versions) {
    codeAt(m, version)
    const code = await m.zekno("deploy", ...WHERE)
    if (code !== 0)
      throw new Error(`deploy of version ${version}: ${m.err.join("\n")}`)
  }
}

/** The runner's state of the app's builds, as its file holds it. */
export function runnerBuilds(m: BuildingMachine): {
  running: number | null
  deploys: { sequence: number; keys: string[] }[]
  last: { sequence: number; outcome: string; reason: string | null } | null
} {
  const state = JSON.parse(
    readFileSync(join(m.runnerHome, "state.json"), "utf8")
  ) as { builds: Record<string, ReturnType<typeof runnerBuilds>> }
  return state.builds[APP]!
}

/** The runner's last deploy number of the app. */
export function lastNumber(m: BuildingMachine): number {
  const state = JSON.parse(
    readFileSync(join(m.runnerHome, "state.json"), "utf8")
  ) as { lastSequence: Record<string, number> }
  return state.lastSequence[APP] ?? 0
}
