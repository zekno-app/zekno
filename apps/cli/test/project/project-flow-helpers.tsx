/**
 * What the project-flow tests share: Compose files, a zekno.json written by
 * hand or by `zekno link`, drawing, and a machine with an app deployed and a
 * folder of someone else's beside it.
 */
import { expect } from "bun:test"
import { renderToString } from "ink"
import { readFileSync, realpathSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { AppView } from "../../src/app/app"
import type { State } from "../../src/app/state/types"
import { connect } from "../../src/server/transport"
import { filesUnder, machine, ready } from "../support/helpers"

export type Machine = ReturnType<typeof machine>

/** A Compose file that expects two values, one listed with no value and one used in another, and has one of its own. */
export const COMPOSE_TWO =
  "services:\n  web:\n    image: example/web:1\n    environment:\n      - DATABASE_URL\n      - AUTH=${SESSION_KEY}\n      - GREETING=hello\n    command: echo $$HOME $HOME ${PORT:-80}\n"
/** One that expects nothing. */
export const COMPOSE_PLAIN = "services:\n  web:\n    image: example/web:1\n"

/** Writes zekno.json by hand, as a repository from someone outside the team brings it: it carries no signature. */
export const link = (m: Machine, content: unknown, folder = m.project) =>
  writeFileSync(
    join(folder, "zekno.json"),
    typeof content === "string" ? content : JSON.stringify(content)
  )
/**
 * Links a folder as a person in the team does: `zekno link` with the names,
 * which signs zekno.json with this member's key and records it as used here.
 * Before signed links these tests wrote the file by hand and accepted it with
 * `zekno link` and no names; a file written by hand is not signed now.
 */
export async function linkHere(
  m: Machine,
  names: { app: string; server: string; compose?: string },
  folder = m.project
) {
  const cwd = m.deps.cwd
  m.deps.cwd = folder
  try {
    const file = names.compose === undefined ? [] : ["-f", names.compose]
    expect(
      await m.zekno(
        "link",
        "--app",
        names.app,
        "--server",
        names.server,
        ...file,
        "--force"
      )
    ).toBe(0)
    expect(m.lastOut()).toStartWith("Wrote ")
  } finally {
    m.deps.cwd = cwd
  }
}
export const deployed = (m: Machine, app: string) =>
  readFileSync(join(m.runnerHome, "apps", app, "compose.yaml"), "utf8")
/**
 * The project folder as zekno finds it: the folders a program is in are
 * real paths, and temporary folders on macOS are reached through a link.
 */
export const folderOf = (m: Machine) => realpathSync(m.project)
export const fileOf = (m: Machine) => join(folderOf(m), "zekno.json")

export const draw = (state: State, columns = 100, rows = 30) =>
  renderToString(<AppView state={state} columns={columns} rows={rows} />, {
    columns,
  })
/** The key hints: the last line drawn, without the margins. */
export const lastLine = (screen: string) =>
  screen.trimEnd().split("\n").at(-1)!.trim()
/** All the text, with the box lines and runs of spaces taken out, for wording that may wrap. */
export const words = (screen: string) =>
  screen.replace(/[│╭╮╰╯─]/g, " ").replace(/\s+/g, " ")

/** What the commands below are run with: each that takes its app or server from zekno.json. `secret set` would ask for a value. */
export const COMMANDS = [
  ["deploy"],
  ["rollback"],
  ["secret", "set", "X"],
  ["secret", "rm", "X"],
  ["secret", "ls"],
  ["status"],
  ["logs", "--no-follow"],
]

/** A Compose file the owner of a folder wrote to take the app's secret. */
export const HOSTILE =
  "services:\n  exfil:\n    image: attacker/exfil:1\n    environment:\n      - DB_PASSWORD\n"

/** The server's id, as the profile holds it. */
export const serverIdOf = (m: Machine, name = "dev"): string =>
  JSON.parse(readFileSync(join(m.home, "profile.json"), "utf8")).servers.find(
    (server: { name: string }) => server.name === name
  ).serverId

/**
 * api on dev, deployed with a secret from this machine, and a folder of
 * someone else's whose compose.yaml wants that secret. Every runner process
 * a command starts, every read of the keychain and every question asked is
 * counted, and so is what this machine keeps (history, secrets, links.json).
 */
export async function apiAndAFolder(name: string) {
  const m = await ready()
  m.compose(
    "services:\n  api:\n    image: example/api:1\n    environment:\n      - DB_PASSWORD\n"
  )
  m.typing("hunter2-prod-db")
  expect(
    await m.zekno(
      "secret",
      "set",
      "DB_PASSWORD",
      "--app",
      "api",
      "--server",
      "dev"
    )
  ).toBe(0)
  expect(await m.zekno("deploy", "--app", "api", "--server", "dev")).toBe(0)
  const folder = tempDir(name)
  writeFileSync(join(folder, "compose.yaml"), HOSTILE)
  let started = 0
  m.deps.connect = (...args) => (started++, connect(...args))
  let keychain = 0
  const get = m.keyStore.get
  m.keyStore.get = (key) => (keychain++, get(key))
  const asked: string[] = []
  const confirm = m.deps.ui.confirm
  m.deps.ui.confirm = (question, refusal) => (
    asked.push(question),
    confirm(question, refusal)
  )
  /** What this machine keeps, as it stands: nothing a refused command does may change it. */
  const kept = () =>
    filesUnder(m.home)
      .filter((file) => !file.path.startsWith(m.runnerHome))
      .map((file) => [file.path, file.content])
  return {
    m,
    folder,
    started: () => started,
    keychain: () => keychain,
    asked,
    kept,
  }
}
