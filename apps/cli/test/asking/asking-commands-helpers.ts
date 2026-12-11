/**
 * The world of asking-commands.test.ts and asking-says.test.ts: two servers
 * on this machine with an app deployed, a command run at the stand-in
 * terminal with a person's answers, and the commands that ask, each with what
 * it asks.
 */
import { expect } from "bun:test"
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import {
  answering,
  COMPOSE_V1,
  filesUnder,
  machine,
  ready,
  type Answer,
} from "../support/helpers"

export const RUNNING =
  '{"Service":"web","State":"running","ExitCode":0,"Health":""}\n'
export const BOTH_SERVERS = ["dev\tthis machine", "staging\tthis machine"]

/** Two servers on this machine, dev and staging; web deployed twice to dev, running, with GREETING set; a folder with no zekno.json. */
export async function twoServers() {
  const m = await ready()
  expect(
    await m.zekno(
      "server",
      "add",
      "staging",
      "--local",
      "--home",
      tempDir("staging")
    )
  ).toBe(0)
  expect(await m.zekno("deploy", "--app", "web", "--server", "dev")).toBe(0)
  m.typing("hello")
  expect(
    await m.zekno(
      "secret",
      "set",
      "GREETING",
      "--app",
      "web",
      "--server",
      "dev"
    )
  ).toBe(0)
  expect(await m.zekno("deploy", "--app", "web", "--server", "dev")).toBe(0)
  m.docker.ps("web", RUNNING)
  return m
}

/**
 * Runs `zekno <args>` as at a terminal, its questions answered by `answers`,
 * and gives back the exit status, what was asked and drawn, what was written,
 * how many times the keychain was read, and each connection made (`batch` or
 * not). Everything the interface was told is in `events`, in order.
 */
export async function atTerminal(
  m: ReturnType<typeof machine>,
  answers: Answer[],
  ...args: string[]
) {
  const plain = m.deps.ui
  const keyStore = m.deps.keyStore
  const connect = m.deps.connect
  let gets = 0
  const connections: string[] = []
  m.deps.keyStore = { ...keyStore, get: (name) => (gets++, keyStore.get(name)) }
  m.deps.connect = (target, localRunner, options) => (
    connections.push(options?.batch ? "batch" : "session"),
    connect(target, localRunner, options)
  )
  const asking = answering(m, answers)
  const answered = m.deps.ui
  const events: string[] = []
  m.deps.ui = {
    ...answered,
    warn: (text) => (events.push(`! ${text}`), answered.warn(text)),
    note: (text) => (events.push(`  ${text}`), answered.note(text)),
    step: (label, work, options) => (
      events.push(`step ${label}`),
      answered.step(label, work, options)
    ),
    confirm: (question, refusal, options) => (
      events.push(`? ${question}`),
      answered.confirm(question, refusal, options)
    ),
    choose: (question) => (
      events.push(`? ${question.question}`),
      answered.choose(question)
    ),
  }
  const [out, err] = [m.out.length, m.err.length]
  try {
    const code = await m.zekno(...args)
    return {
      code,
      ...asking,
      events,
      gets,
      connections,
      out: m.out.slice(out),
      err: m.err.slice(err),
    }
  } finally {
    m.deps.ui = plain
    m.deps.keyStore = keyStore
    m.deps.connect = connect
  }
}

/** The files of the profile folder and the project folder, with their bytes and modes. */
export const snapshot = (m: ReturnType<typeof machine>) => [
  ...filesUnder(m.home),
  ...filesUnder(m.deps.cwd),
]

/** Lines with numbers and the folder they were run in written the same, to compare two runs of a command. */
export const alike = (lines: string[], cwd: string) =>
  lines.map((line) => line.replaceAll(cwd, "<folder>").replace(/\d+/g, "N"))

/** The commands that ask, each with what it asks at a terminal (plan.md, "What each command asks"), and what it needs before each run. */
export const COMMANDS: {
  args: string[]
  asks: ("server" | "app")[]
  before?: (m: ReturnType<typeof machine>) => Promise<void>
}[] = [
  { args: ["rollback"], asks: ["server", "app"] },
  { args: ["status"], asks: ["server"] },
  { args: ["logs", "--no-follow"], asks: ["server", "app"] },
  {
    args: ["secret", "set", "GREETING"],
    asks: ["server", "app"],
    before: async (m) => m.typing("again"),
  },
  {
    args: ["secret", "rm", "GREETING"],
    asks: ["server", "app"],
    before: async (m) => {
      m.typing("again")
      expect(
        await m.zekno(
          "secret",
          "set",
          "GREETING",
          "--app",
          "web",
          "--server",
          "dev"
        )
      ).toBe(0)
    },
  },
  { args: ["secret", "ls"], asks: ["server", "app"] },
  {
    args: ["link"],
    asks: ["server", "app"],
    // Each run links a folder of its own, so the one before does not answer for it.
    before: async (m) => {
      m.deps.cwd = tempDir("unlinked")
      writeFileSync(join(m.deps.cwd, "compose.yaml"), COMPOSE_V1)
    },
  },
  { args: ["server", "update"], asks: ["server"] },
]

/** The answers to what a command asks: dev, then web. */
export const answersFor = (asks: ("server" | "app")[]): Answer[] =>
  asks.map((detail) =>
    detail === "server" ? { choose: "dev" } : { choose: "web" }
  )
/** The flags that say the same. */
export const flagsFor = (
  args: string[],
  asks: ("server" | "app")[]
): string[] =>
  args[0] === "server"
    ? [...args, "dev"]
    : [
        ...args,
        ...(asks.includes("server") ? ["--server", "dev"] : []),
        ...(asks.includes("app") ? ["--app", "web"] : []),
      ]
