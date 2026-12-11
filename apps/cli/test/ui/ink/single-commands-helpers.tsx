/**
 * What single-commands.test.tsx and single-commands-piped.test.tsx share: how
 * a command's output is read at the stand-in terminal and piped, and a
 * deploy's block as the board draws it.
 */
import { expect } from "bun:test"
import { renderToString } from "ink"
import { PassThrough, Writable } from "node:stream"

import {
  type DeployProgress,
  type DeployStart,
} from "../../../src/shared/deploy"
import { DeployBlock, type DeployShown } from "../../../src/ui/ink/deploy-view"
import { inkUi } from "../../../src/ui/ink/ink"
import { plainUi } from "../../../src/ui/plain/plain"
import { machine } from "../../support/helpers"

export type Machine = ReturnType<typeof machine>

export const where = ["--app", "web", "--server", "dev"]

/** Escape sequences, as Ink writes them for colour and for redrawing. */
export const strip = (text: string) =>
  text.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").replace(/\x1b\][^\x07]*\x07/g, "")

/** Every line, with the space at its end taken off. */
export const linesOf = (text: string) =>
  text.split("\n").map((line) => line.trimEnd())

/** Nothing is drawn past the window. */
export function fits(text: string, columns: number) {
  for (const line of text.split("\n"))
    expect([...line].length).toBeLessThanOrEqual(columns)
}

/**
 * Runs `zekno <args>` with the interface a terminal gets (Ink), drawing into
 * a stream `columns` wide, and gives back the exit status and what was drawn.
 */
export async function atTerminal(
  m: Machine,
  columns: number,
  ...args: string[]
): Promise<{ code: number; text: string }> {
  let text = ""
  const stdout = Object.assign(
    new Writable({
      write(chunk, _encoding, done) {
        text += String(chunk)
        done()
      },
    }),
    { columns, rows: 40 }
  )
  const ui = inkUi({
    stdout: stdout as unknown as NodeJS.WriteStream,
    stdin: new PassThrough() as unknown as NodeJS.ReadStream,
  })
  const before = m.deps.ui
  m.deps.ui = { ...ui, askSecret: before.askSecret }
  try {
    const code = await m.zekno(...args)
    await ui.close()
    return { code, text: strip(text) }
  } finally {
    m.deps.ui = before
  }
}

/** Plain output, as when piped: every line written, and where, in the order written. */
export function piped(m: Machine) {
  const written: { to: "out" | "err" | "remote"; line: string }[] = []
  m.deps.ui = {
    ...plainUi(
      (line) => void written.push({ to: "out", line }),
      (line) => void written.push({ to: "err", line }),
      (text) =>
        void written.push({ to: "remote", line: text.replace(/\n$/, "") })
    ),
    askSecret: m.deps.ui.askSecret,
  }
  return {
    written,
    out: () =>
      written.filter((entry) => entry.to === "out").map((entry) => entry.line),
    err: () =>
      written.filter((entry) => entry.to !== "out").map((entry) => entry.line),
    clear: () => void written.splice(0),
  }
}

export const START: DeployStart = {
  app: "demo",
  server: "prod",
  file: "compose.yaml",
  flags: "",
}

/** A deploy as the terminal shows it, at the board's numbers. */
export function shown(
  deploy: Partial<DeployProgress>,
  extra: Partial<DeployShown> = {}
): DeployShown {
  return {
    start: START,
    dropped: 0,
    ...extra,
    deploy: {
      server: "prod",
      app: "demo",
      sequence: 5,
      secrets: 2,
      lines: [],
      running: true,
      since: 0,
      ...deploy,
    },
  }
}

export const drawn = (value: DeployShown, columns = 100) =>
  renderToString(<DeployBlock shown={value} columns={columns} />, { columns })
