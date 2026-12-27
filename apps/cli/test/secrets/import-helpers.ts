/**
 * What the tests of `zekno secret import` share: a machine with one app,
 * marked values, and readers of what was stored.
 */
import { expect } from "bun:test"
import { join } from "node:path"

import { profileStore } from "../../src/profile/profile"
import { parseImport, type ImportEntry } from "../../src/secrets/import-file"
import { filesUnder, machine } from "../support/helpers"

export type Machine = ReturnType<typeof machine>

export const WEB = { app: "web", server: "dev" }
export const HELP_LINE = "\nRun `zekno --help` for the list of commands."

/** Values that must never appear anywhere but sealed. Each holds the sentinel, so one search finds any of them. */
export const SENTINEL = "zk_SENTINEL_9f3a"
export const secret = (name: string) => `${SENTINEL}_${name.toLowerCase()}`

/** The entries of a text that fits. */
export function entriesOf(text: string): ImportEntry[] {
  const parsed = parseImport(text)
  if (!("entries" in parsed))
    throw new Error(`the test's file stops at line ${parsed.line}`)
  return parsed.entries
}

/** The app's store file on `server`, and its server's id. */
export function storeOf(m: Machine, app = "web", server = "dev") {
  const serverId = profileStore(m.home)
    .load()
    .servers.find((entry) => entry.name === server)!.serverId
  return {
    serverId,
    folder: join(m.home, "secrets", serverId),
    path: join(m.home, "secrets", serverId, `${app}.json`),
  }
}

/** Every file under `dir` that holds the sentinel in plain text. */
export const holding = (dir: string) =>
  filesUnder(dir).filter((file) => file.content.includes(SENTINEL))

/** The names and versions `zekno secret ls` lists. */
export async function listed(m: Machine, where = WEB): Promise<string[]> {
  const before = m.out.length
  expect(
    await m.zekno("secret", "ls", "--app", where.app, "--server", where.server)
  ).toBe(0)
  return m.out.slice(before)
}

/** A file of `count` values with distinct valid names, each holding the sentinel. */
export const manyValues = (count: number, prefix = "V") =>
  Array.from(
    { length: count },
    (_, index) => `${prefix}${index}=${secret(`${prefix}${index}`)}`
  ).join("\n")
