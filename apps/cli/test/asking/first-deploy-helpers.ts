/**
 * What the three first-deploy tests share: a person's answers and the
 * questions they meet, the stand-in server's release and its journal, and a
 * deploy from nothing as mock-up 3 draws it.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import runnerPackage from "../../../runner/package.json"
import { runner, tempDir } from "../../../runner/test/support/helpers"
import {
  KEY_CREATED,
  rememberFolder,
  SERVER_CODE_ABOUT,
  TEAM_CODE_ABOUT,
} from "../../src/asking/first-deploy"
import { SSH_IDENTITY } from "../../src/commands/server"
import type { RunnerRelease } from "../../src/version/runner-release"
import type { ListQuestion, Ui } from "../../src/ui/types"
import { answering, machine, type Answer } from "../support/helpers"
import {
  realRunner,
  sshStandIn,
  standInServer,
  withSsh,
  type StandInServer,
} from "../support/stand-in-server"

export type Machine = ReturnType<typeof machine>

/** The version the repository's runner reports: a stand-in release made from it carries it, so no runner warning is said. */
export const OWN = runnerPackage.version

/** A Compose file that expects one value, DATABASE_URL. */
export const COMPOSE_DB =
  "services:\n  web:\n    image: example/web:1\n    environment:\n      - DATABASE_URL\n"
export const DESTINATION = "deploy@example.test"
export const VALUE = "postgres://u:p@h/db"
/** The six answers of a deploy from nothing (SC-001). */
export const ALL: Answer[] = [
  { type: "ada" },
  { type: DESTINATION },
  { type: "prod" },
  { type: "demo" },
  { yes: true },
  { value: VALUE },
]
export const VALUE_QUESTION = "Value for DATABASE_URL (demo on prod): "
export const QUESTIONS = [
  "Your name",
  "Where is the server?",
  "A name for it",
  "Name for this app",
  rememberFolder("demo", "prod"),
  VALUE_QUESTION,
]
export const DOCKER_MISSING =
  "Docker with Compose was not found on the server. Install Docker with its Compose plugin there, then try again."
export const RUNNING =
  '{"Service":"web","State":"running","ExitCode":0,"Health":""}\n'

/** A release of the runner whose x64 file is `content`, as the stand-in server serves it. */
export function releaseOf(
  server: StandInServer,
  content: string
): RunnerRelease {
  return {
    version: OWN,
    files: {
      "linux-x64": { sha256: server.release(content) },
      "linux-arm64": { sha256: null },
    },
  }
}

/**
 * Everything the interface was told, in order, one string each: `✔ `, `! `,
 * `✖ `, `i ` (info) and two spaces (a note) before a line's words; `? ` before
 * a question; `code <label> <value> <about>`; `deploy <app> <server>` for the
 * deploy panel; and an empty string for an empty line between blocks.
 */
export function journal(m: Machine): string[] {
  const events: string[] = []
  const ui = m.deps.ui
  const say =
    <A extends unknown[], R>(
      draw: (...args: A) => R,
      text: (...args: A) => string
    ) =>
    (...args: A): R => {
      events.push(text(...args))
      return draw(...args)
    }
  m.deps.ui = {
    ...ui,
    info: say(ui.info, (text) => `i ${text}`),
    success: say(
      ui.success,
      (text, detail) => `✔ ${text}${detail === undefined ? "" : `  ${detail}`}`
    ),
    warn: say(ui.warn, (text) => `! ${text}`),
    error: say(ui.error, (text) => `✖ ${text}`),
    note: say(ui.note, (text) => `  ${text}`),
    code: say(
      ui.code,
      (label, value, about) => `code ${label} ${value} ${about}`
    ),
    gap: say(ui.gap, () => ""),
    ask: say(ui.ask, (question) => `? ${question.question}`),
    confirm: say(ui.confirm, (question) => `? ${question}`),
    askValue: say(ui.askValue, (question) => `? ${question}`),
    deploy: say(ui.deploy, (start) => `deploy ${start.app} ${start.server}`),
    choose: <T>(question: ListQuestion<T>) => (
      events.push(`? ${question.question}`),
      ui.choose(question)
    ),
  } satisfies Ui
  return events
}

/** The events with the two codes and the runner's size written as patterns, so the rest can be compared exactly. */
export const general = (events: string[]) =>
  events.map((event) =>
    event
      .replace(/[0-9A-Z]{4}(-[0-9A-Z]{4}){4}/, "<code>")
      .replace(/\d+ MB/, "<n> MB")
  )

/** The lines of mock-up 3 a deploy from nothing tells the interface, before the deploy itself. */
export const FROM_NOTHING = [
  "  Nothing is set up on this machine yet. Three things first: your key, a server, this app.",
  "",
  "? Your name",
  `✔ ${KEY_CREATED}`,
  `code Team code <code> ${TEAM_CODE_ABOUT}`,
  "",
  "? Where is the server?",
  "? A name for it",
  "✔ Connected over SSH",
  "✔ Docker with Compose found",
  "✔ Runner installed  <n> MB, checksum verified",
  "✔ Added prod to the signed team list",
  `code Server code <code> ${SERVER_CODE_ABOUT}`,
  `  ${SSH_IDENTITY}`,
  "",
  "? Name for this app",
  `? ${rememberFolder("demo", "prod")}`,
  "",
  "! compose.yaml expects 1 value that has no secret yet.",
  `? ${VALUE_QUESTION}`,
  // No empty line is added before the deploy: at a terminal its panel has one above it of its own.
  "deploy demo prod",
]

/**
 * An empty machine: no profile, an empty key store, a project folder named
 * `demo` (or `folder`) whose compose.yaml expects DATABASE_URL, and a
 * stand-in server reached over the stand-in `ssh`, whose release is the real
 * runner with the stand-in Docker.
 */
export function fromNothing(
  options: { compose?: string | null; folder?: string } = {}
) {
  const m = machine()
  const project = join(tempDir("projects"), options.folder ?? "demo")
  mkdirSync(project)
  m.deps.cwd = project
  if (options.compose !== null)
    writeFileSync(join(project, "compose.yaml"), options.compose ?? COMPOSE_DB)
  const server = standInServer()
  m.deps.release = releaseOf(server, realRunner(m.docker.path))
  const ssh = sshStandIn(server)
  const plain = m.deps.ui
  const keyStore = m.keyStore
  let gets = 0
  m.deps.keyStore = { ...keyStore, get: (name) => (gets++, keyStore.get(name)) }
  return {
    m,
    project,
    server,
    ssh,
    /** How many times the keychain was read in the last run. */
    gets: () => gets,
    /** Runs `zekno deploy <args>` at a terminal, answered by `answers`, with `ssh` meaning the stand-in. */
    async deploy(answers: Answer[], ...args: string[]) {
      m.deps.ui = plain
      const [out, err] = [m.out.length, m.err.length]
      const asking = answering(m, answers)
      const events = journal(m)
      gets = 0
      const code = await withSsh(ssh, () => m.zekno("deploy", ...args))
      // What `run` said went wrong: the error line, apart from the warnings that plain output also writes on standard error.
      const errors = events
        .filter((event) => event.startsWith("✖ "))
        .map((event) => event.slice(2))
      return {
        code,
        ...asking,
        events,
        errors,
        questions: asking.asked.map((question) => question.question),
        out: m.out.slice(out),
        err: m.err.slice(err),
      }
    },
    profile: ():
      { servers: { name: string; serverId: string }[] } | undefined =>
      existsSync(join(m.home, "profile.json"))
        ? JSON.parse(readFileSync(join(m.home, "profile.json"), "utf8"))
        : undefined,
    /** The secret records this machine holds for `app` on its first server. */
    records(app = "demo"): unknown[] {
      const servers = this.profile()?.servers ?? []
      const file =
        servers[0] &&
        join(m.home, "secrets", servers[0].serverId, `${app}.json`)
      return file && existsSync(file)
        ? JSON.parse(readFileSync(file, "utf8")).records
        : []
    },
    linked: () => existsSync(join(project, "zekno.json")),
    /** The team list version the runner on the stand-in server holds, or undefined when none is set up there. */
    async rosterOnServer(): Promise<number | undefined> {
      if (!existsSync(server.folder)) return undefined
      const read = await runner(server.folder, m.docker.path, "status")
      return (read.json as { team?: { version: number } } | undefined)?.team
        ?.version
    },
  }
}
