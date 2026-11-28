/**
 * Two sides of one scene, for the tests that hold an app that does not
 * build to what the release before feature 016 did (specs/016-build-from-
 * source, contracts/cli.md CL14; tasks T187): zekno 0.1.1 with runner
 * 0.1.1, both taken from this clone's history at their tag, and this zekno
 * with this repository's runner. Each side has the stand-in Docker, a
 * temporary profile folder and a key store in memory, never `~/.zekno` or
 * the keychain, and runs commands with no terminal.
 *
 * What a command did comes back with every value that differs between two
 * runs or two sides replaced (folders, codes, ids, keys, times, and the
 * side's own runner version), and with the requests the zekno sent its
 * runner, one-shot or in a session. This zekno's side also notes every use
 * of `fetch`, through its own seam or the global one.
 */
import { readdirSync } from "node:fs"

import runnerPackage from "../../../runner/package.json"
import { olderRunner } from "../../../runner/test/support/older-programs"
import { AGREED_FILE } from "../../src/profile/agreed"
import { BUILD_OUTPUTS } from "../../src/profile/build-output"
import { RUN_FOLDERS } from "../../src/profile/run-folder"
import { machine } from "./helpers"
import { olderMachine } from "./older-runner"

/** One request a zekno sent its runner: the command, and for `builds` its input too. */
export type Asked = string

/** What one command did: its exit status, its lines on each stream and the requests it sent. */
export type Said = {
  code: number
  out: string[]
  err: string[]
  asked: Asked[]
}

/** One side of a scene: a zekno, its runner and a profile folder of its own. */
export type Side = {
  home: string
  /** Moves the side to `folder`, or back to its own project folder; gives the folder it is in. */
  cwd(folder?: string): string
  says(...args: string[]): Promise<Said>
}

/** The parts of a zekno's transport watched here, as 0.1.1 and this zekno both shape it. */
type Wire = {
  run(command: string, input?: string, signal?: AbortSignal): Promise<unknown>
  open(): { write(text: string): void }
}

/** How a request is noted: `builds` with its input, which CL14 names; any other by its command alone. */
const noted = (command: string, input: unknown): Asked =>
  command === "builds" ? `builds ${JSON.stringify(input)}` : command

/** Wraps a zekno's `connect` so that every request it sends, one-shot or in a session, is noted in `asked`. */
function watched<C>(connect: C, asked: Asked[]): C {
  const original = connect as unknown as (...args: unknown[]) => Wire
  const wrapped = (...args: unknown[]): Wire => {
    const transport = original(...args)
    return {
      ...transport,
      run(command, input, signal) {
        asked.push(command)
        return transport.run(command, input, signal)
      },
      open() {
        const child = transport.open()
        return {
          ...child,
          write(text: string) {
            for (const line of text.split("\n").filter(Boolean)) {
              try {
                const request = JSON.parse(line) as {
                  command?: unknown
                  input?: unknown
                }
                if (typeof request.command === "string")
                  asked.push(noted(request.command, request.input))
              } catch {
                // Not a request line: a piece's bytes, say.
              }
            }
            child.write(text)
          },
        }
      },
    }
  }
  return wrapped as unknown as C
}

/** A release that names the side's own runner, so neither side says anything of the other's version. */
const releaseOf = (version: string) => ({
  version,
  files: {
    "linux-x64": { sha256: "0123456789abcdef".repeat(4) },
    "linux-arm64": { sha256: "0123456789abcdef".repeat(4) },
  },
})

/** Replaces what differs between two runs and two sides: folders, codes, ids, keys, times and the side's runner version. */
function normalizer(places: [string, string][], runner: string) {
  return (text: string): string => {
    let line = text
    for (const [path, name] of places) line = line.split(path).join(name)
    return line
      .split(runner)
      .join("<runner>")
      .replace(/\b[0-9A-Z]{4}(-[0-9A-Z]{4}){4}\b/g, "<code>")
      .replace(/srv_[0-9a-f]{32}/g, "<server-id>")
      .replace(/team_[A-Za-z0-9_-]{16,}/g, "<team-id>")
      .replace(/zk_[a-z]+_[A-Za-z0-9_-]{16,}/g, "<key>")
      .replace(/\b[0-9a-f]{64}\b/g, "<hash>")
      .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, "<time>")
      .replace(/\b\d+(\.\d+)?s\b/g, "<seconds>")
  }
}

/** Every entry of a profile folder but the runner's own folder, as paths from it, ids replaced. */
export function profileEntries(home: string): string[] {
  return readdirSync(home, { recursive: true })
    .map(String)
    .filter((path) => path !== "runner" && !path.startsWith("runner/"))
    .map((path) => path.replace(/srv_[0-9a-f]{32}/g, "<server-id>"))
    .sort()
}

/** The profile entries CL14 says a deploy that builds nothing never makes. */
const BUILD_ENTRIES = [RUN_FOLDERS, BUILD_OUTPUTS, AGREED_FILE]

/** Whether a profile entry is one of those, or inside one. */
export const isBuildEntry = (path: string): boolean =>
  BUILD_ENTRIES.some((name) => path === name || path.startsWith(`${name}/`))

/** The requests of `said` without `builds` with no input, and how many of those there were. */
export function withoutBuilds(said: Said): { asked: Asked[]; builds: number } {
  const plain = said.asked.filter((each) => each !== "builds {}")
  return { asked: plain, builds: said.asked.length - plain.length }
}

/** zekno 0.1.1 with runner 0.1.1, from the tag's tree. */
export async function releasedSide(tree: string): Promise<Side> {
  const o = await olderMachine(tree, (docker) => olderRunner(tree, docker))
  const version = "0.1.1"
  o.deps.release = releaseOf(version)
  const asked: Asked[] = []
  o.deps.connect = watched(o.deps.connect, asked)
  const project = o.deps.cwd
  return {
    home: o.deps.home,
    cwd: (folder = project) => (o.deps.cwd = folder),
    async says(...args) {
      const [out, err] = [o.out.length, o.err.length]
      asked.length = 0
      const { code } = await o.says(...args)
      const n = normalizer(
        [
          [o.deps.home, "<home>"],
          [o.deps.cwd, "<project>"],
        ],
        version
      )
      return {
        code,
        out: o.out.slice(out).map(n),
        err: o.err.slice(err).map(n),
        asked: [...asked],
      }
    },
  }
}

/**
 * This zekno with this repository's runner. Every use of `fetch` during a
 * command is pushed to `fetched`, by the command, and fails: through its
 * seam for every command but `zekno doctor`, which asks GitHub for the
 * newest release and is given no seam, as the older side is not; and the
 * global one for every command.
 */
export function todaysSide(fetched: string[]): Side {
  const m = machine()
  m.deps.release = releaseOf(runnerPackage.version)
  const asked: Asked[] = []
  m.deps.connect = watched(m.deps.connect, asked)
  const project = m.deps.cwd
  const refuse = (by: string) => async () => {
    fetched.push(by)
    throw new Error("no fetch in this test")
  }
  return {
    home: m.home,
    cwd: (folder = project) => (m.deps.cwd = folder),
    async says(...args) {
      const [out, err] = [m.out.length, m.err.length]
      asked.length = 0
      m.deps.fetch =
        args[0] === "doctor" ? undefined : refuse(`zekno ${args.join(" ")}`)
      const globalFetch = globalThis.fetch
      globalThis.fetch = Object.assign(refuse(`global ${args.join(" ")}`), {
        preconnect: () => {},
      }) as typeof fetch
      let code: number
      try {
        code = await m.zekno(...args)
      } finally {
        globalThis.fetch = globalFetch
      }
      const n = normalizer(
        [
          [m.home, "<home>"],
          [m.deps.cwd, "<project>"],
        ],
        runnerPackage.version
      )
      return {
        code,
        out: m.out.slice(out).map(n),
        err: m.err.slice(err).map(n),
        asked: [...asked],
      }
    },
  }
}
