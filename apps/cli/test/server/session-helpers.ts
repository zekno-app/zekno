/**
 * What session.test.ts and session-commands.test.ts share: a runner command
 * that counts its starts, a scripted runner, and a local target for either.
 */
import { RUNNER_PROTOCOL } from "@workspace/core"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { RUNNER_MAIN, tempDir } from "../../../runner/test/support/helpers"
import { type Target } from "../../src/server/transport"
import runnerPackage from "../../../runner/package.json"

export const where = ["--app", "web", "--server", "dev"]
/** What the repository's runner answers to `version`; the scripted runners below answer the same. */
export const VERSION = {
  version: runnerPackage.version,
  protocol: RUNNER_PROTOCOL,
}

/**
 * A runner command that notes its process id and command word in `log`
 * each time it is started, then becomes the real runner with the stand-in
 * Docker. `before` runs first, for a runner that is slow to start.
 */
export function counted(log: string, docker: string, before = ""): string[] {
  return [
    "sh",
    "-c",
    `for word; do :; done; echo "$$ $word" >> "$0"; ${before} exec "$@"`,
    log,
    "env",
    `ZEKNO_DOCKER=${docker}`,
    process.execPath,
    "--no-env-file",
    RUNNER_MAIN,
  ]
}

/** Each start noted by `counted`, in order. */
export function starts(log: string): { pid: number; word: string }[] {
  if (!existsSync(log)) return []
  return readFileSync(log, "utf8")
    .trim()
    .split("\n")
    .map((line) => {
      const [pid, word] = line.split(" ")
      return { pid: Number(pid), word: word! }
    })
}
export const words = (log: string) => starts(log).map((start) => start.word)

/** A shell step that prints one line. */
export const say = (line: unknown) =>
  `printf '%s\\n' '${typeof line === "string" ? line : JSON.stringify(line)}'`

/** A stand-in that speaks sessions: before each step it reads one request; at the end it waits for its input to close. */
export const scripted = (...steps: string[]) => [
  "sh",
  "-c",
  `${steps.map((step) => `read -r line; ${step}`).join("; ")}; cat >/dev/null`,
]

export const local = (home = tempDir("runner")): Target => ({
  kind: "local",
  home,
})

/** What the profile says this machine's server is. */
export const serverIdOf = (home: string): string =>
  JSON.parse(readFileSync(join(home, "profile.json"), "utf8")).servers[0]
    .serverId
