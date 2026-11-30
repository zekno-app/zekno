/**
 * The stops before signing that had no row until 2026-11-30, through `zekno
 * deploy` with no terminal (specs/016-build-from-source, design/lines.md,
 * "Written on 2026-11-29" part A: C32 to C38; tasks T156): exit status 1,
 * one line on standard error, which is the row's words and never the stop's
 * id, before any connection is opened. The stand-in server records no
 * request. Every fixture is written at run time in a temporary folder, with
 * a temporary `ZEKNO_HOME` and `memoryKeyStore()`.
 */
import { describe, expect, test } from "bun:test"
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { spanFrom, spanWith } from "../support/build-rows"
import { standInSessions } from "../support/build-session"
import { ready } from "../support/helpers"

type Machine = Awaited<ReturnType<typeof ready>>

const DOCKERFILE = "FROM alpine:3.20\nCOPY . /app\n"

/** The settings of one built service, `web`. */
const SETTINGS = `${JSON.stringify(
  { zekno: 1, services: { web: { build: { builder: "dockerfile" } } } },
  null,
  2
)}\n`

/** Writes `files` under `folder`, making the folders on the way. */
function write(folder: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), text)
  }
}

/** A ready machine whose folder holds `web`'s settings and no compose.yaml. */
async function builtFolder(): Promise<Machine> {
  const m = await ready()
  rmSync(join(m.project, "compose.yaml"))
  write(m.project, { "zekno.app.json": SETTINGS })
  return m
}

/** Runs `zekno deploy` with no terminal on the folder holding `files`: exit status 1, one line, nothing asked of the server. */
async function says(m: Machine, files: Record<string, string>) {
  for (const name of ["Dockerfile", ".dockerignore"])
    rmSync(join(m.project, name), { force: true })
  write(m.project, files)
  const session = standInSessions(m.deps, {})
  m.err.length = 0
  m.out.length = 0
  const code = await m.zekno("deploy", "--app", "shop", "--server", "dev")
  expect(session.asked).toEqual([])
  expect(session.connections()).toBe(0)
  return { code, out: [...m.out], err: [...m.err] }
}

/** The one form of row `id` whose first sentence starts with `first` and whose rest holds `rest`, as one line. */
const formOf = (id: string, first: string, rest: string): string =>
  `${spanFrom(id, first)} ${spanWith(id, rest)}`

describe("zekno deploy with no terminal: the row's words, exit status 1, nothing asked of the server", () => {
  test("C32 and C33: the ignore file in use", async () => {
    const m = await builtFolder()
    // Line 4 holds a POSIX class, which Go reads otherwise than it is written.
    const pattern = "# notes\nnode_modules\n.next\n[[:digit:]]*.log\n"
    expect(
      await says(m, { Dockerfile: DOCKERFILE, ".dockerignore": pattern })
    ).toEqual({
      code: 1,
      out: [],
      err: [
        formOf("C32", "zekno cannot read line 4 of .dockerignore", "bracket"),
      ],
    })
    // Line 4: a lone `!`, which Docker refuses itself.
    expect(
      await says(m, {
        Dockerfile: DOCKERFILE,
        ".dockerignore": "a\nb\nc\n!\n",
      })
    ).toEqual({
      code: 1,
      out: [],
      err: [formOf("C32", "Line 4 of .dockerignore holds", "Fix that line")],
    })
    // Line 12, of 65,536 bytes.
    const long = `${"x\n".repeat(11)}${"y".repeat(65_536)}\n`
    expect(
      await says(m, { Dockerfile: DOCKERFILE, ".dockerignore": long })
    ).toEqual({
      code: 1,
      out: [],
      err: [formOf("C33", "Line 12 of .dockerignore", "Shorten it")],
    })
  }, 60_000)

  test("C34, C35 and C38: the Dockerfile as the lexer reads it", async () => {
    const m = await builtFolder()
    expect(
      await says(m, {
        Dockerfile: `FROM alpine:3.20\n${"RUN true\n".repeat(20_000)}`,
      })
    ).toEqual({
      code: 1,
      out: [],
      err: [formOf("C34", "Dockerfile has more", "Shorten it")],
    })
    expect(
      await says(m, {
        Dockerfile:
          "# syntax=docker/dockerfile:1\n# syntax=docker/dockerfile:1\nFROM alpine:3.20\n",
      })
    ).toEqual({
      code: 1,
      out: [],
      err: [
        formOf("C35", "Dockerfile has a second # syntax=", "Remove both lines"),
      ],
    })
    expect(
      await says(m, { Dockerfile: "# escape=x\nFROM alpine:3.20\n" })
    ).toEqual({
      code: 1,
      out: [],
      err: [formOf("C35", "Dockerfile sets # escape=", "or a backtick")],
    })
    // Line 12 may start a heredoc whose name is made with `${X#a}`.
    const heredoc = `FROM alpine:3.20\n${"RUN true\n".repeat(10)}RUN <<\${X#a}E\nFROM scratch\nE\n`
    expect(await says(m, { Dockerfile: heredoc })).toEqual({
      code: 1,
      out: [],
      err: [formOf("C38", "Dockerfile has a line", "heredoc (<<)")],
    })
  }, 60_000)

  test("C36 and C37: the images and stages of the Dockerfile", async () => {
    const m = await builtFolder()
    expect(await says(m, { Dockerfile: "FROM Node:22\n" })).toEqual({
      code: 1,
      out: [],
      err: [formOf("C36", "The Dockerfile of web names Node:22", "AS name")],
    })
    expect(
      await says(m, { Dockerfile: "ARG VERSION=22\n# no stage\n" })
    ).toEqual({
      code: 1,
      out: [],
      err: [
        formOf("C37", "The Dockerfile of web has no FROM", "build.dockerfile"),
      ],
    })
  }, 60_000)

  test("C33 and C34 with lines.md's long build.dockerfile path: the first sentence shortened by C7's rule, as in every output (2026-12-01)", async () => {
    const m = await builtFolder()
    const dockerfile = "services/payments/api/docker/production.Dockerfile"
    const settings = `${JSON.stringify(
      {
        zekno: 1,
        services: { web: { build: { builder: "dockerfile", dockerfile } } },
      },
      null,
      2
    )}\n`
    write(m.project, { "zekno.app.json": settings })
    // Line 12 of its own ignore file, of 65,536 bytes.
    const long = `${"x\n".repeat(11)}${"y".repeat(65_536)}\n`
    expect(
      await says(m, {
        [dockerfile]: DOCKERFILE,
        [`${dockerfile}.dockerignore`]: long,
      })
    ).toEqual({
      code: 1,
      out: [],
      err: [formOf("C33", "Line 12 of services/paymen…", "Shorten it")],
    })
    rmSync(join(m.project, `${dockerfile}.dockerignore`))
    expect(
      await says(m, {
        [dockerfile]: `FROM alpine:3.20\n${"RUN true\n".repeat(20_000)}`,
      })
    ).toEqual({
      code: 1,
      out: [],
      err: [
        formOf("C34", "services/…/production.Dockerfile has", "Shorten it"),
      ],
    })
  }, 60_000)
})
