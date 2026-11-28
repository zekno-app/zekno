/**
 * The first deploy in a folder with a Dockerfile, and `zekno settings init`
 * there (specs/016-build-from-source, contracts/cli.md CL6; FR-002 to FR-005,
 * FR-011; tasks T128, T140, T152; quickstart.md, US1's Mac tests). Each line
 * is checked by its words, as test/settings/build-words.test.ts and
 * test/pack/words.test.ts pin them against lines.md; the block and the
 * question at a stand-in terminal are in
 * build-first-deploy-terminal.test.ts. The server is this repository's
 * runner with the stand-in Docker, `builder`, `builds` and `deploy` answered
 * as CO12 gives them until the upload and the build are built (T130 to
 * T132; test/support/build-session.ts). A temporary `ZEKNO_HOME` and
 * `memoryKeyStore()`; the port 3000 is only a value in a file, and no test
 * opens a port.
 */
import { describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"

import type { Build, Envelope } from "@workspace/core"

import { NOTHING_DONE } from "../../src/cli/errors"
import { packFolder } from "../../src/pack/chunks"
import { readIgnoreFile } from "../../src/pack/ignore"
import { walkFolder } from "../../src/pack/walk"
import { B24 } from "../../src/pack/words"
import { readAgreed } from "../../src/profile/agreed"
import { A12, A14, A18_IMAGE, A7, A8, A9 } from "../../src/settings/build-words"
import {
  builderAnswer,
  buildsAnswer,
  payloadOf,
  standInSessions,
  started,
} from "../support/build-session"
import { answering, machine, ready } from "../support/helpers"

type Machine = ReturnType<typeof machine>

/** The answers' rows, as the list draws each: its label, then its detail after a tab (test/support/helpers.ts). */
const row = ({ label, detail }: { label: string; detail?: string }) =>
  detail === undefined ? label : `${label}\t${detail}`
const ROWS = {
  port: A8(3000).port.label,
  another: A8(3000).another.label,
  none: A8(3000).none.label,
  no: A8(3000).no.label,
  withPort: A9.port.label,
  noneWithout: A9.none.label,
  noWithout: A9.no.label,
  image: A18_IMAGE.label,
}

/** What the stand-in terminal was shown of the first question's block: A1, the blocks' titles and rows, then the notes. */
const block = (asking: ReturnType<typeof answering>) =>
  asking.lines.find(([kind]) => kind === "buildSummary") ?? []

const WEB = "FROM alpine:3.20\nEXPOSE 3000\nCOPY . /app\n"

/** The fingerprint of the folder's pack with its ignore file, zekno's own files given as `own`. */
async function packOf(m: Machine, own: string[]): Promise<string> {
  const root = realpathSync(m.project)
  const ignore = readIgnoreFile(root, {
    builder: "dockerfile",
    dockerfile: "Dockerfile",
  })
  const walk = walkFolder(root, {
    dockerfile: "Dockerfile",
    ignore,
    include: [],
    agreed: () => false,
    zeknoHome: m.home,
    own,
  })
  return (await packFolder(walk, { seal: null })).hash
}

function write(folder: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), text)
  }
}

/** A ready machine (a team and the server `dev`) whose folder holds only `files`. */
async function folderWith(files: Record<string, string>): Promise<Machine> {
  const m = await ready()
  rmSync(join(m.project, "compose.yaml"))
  write(m.project, files)
  return m
}

/** The stand-in server: it can build, keeps nothing, and starts what it is handed. */
const server = (m: Machine) =>
  standInSessions(m.deps, {
    answer: {
      builder: () => builderAnswer(),
      builds: () => buildsAnswer("shop"),
      deploy: started,
    },
  })

/** The settings file written in the folder, as JSON. */
const settingsOf = (m: Machine) =>
  JSON.parse(readFileSync(join(m.project, "zekno.app.json"), "utf8")) as {
    services: Record<string, Record<string, Record<string, unknown>>>
  }

/** Nothing was written in the folder or kept on this machine. */
function nothingWritten(m: Machine): void {
  expect(existsSync(join(m.project, "zekno.app.json"))).toBe(false)
  expect(existsSync(join(m.project, ".dockerignore"))).toBe(false)
  expect(existsSync(join(m.home, "agreed.json"))).toBe(false)
}

describe("zekno deploy at a terminal, in a folder with only a Dockerfile", () => {
  test("A1 to A6 and A7 come first; `Build, port 3000` writes the files, says A12, keeps the folder, and the deploy goes on", async () => {
    const m = await folderWith({ Dockerfile: WEB })
    const stand = server(m)
    const asking = answering(m, [
      { choose: ROWS.port },
      { type: "shop" },
      { yes: false },
    ])
    expect(await m.zekno("deploy")).toBe(0)
    expect(asking.asked[0]).toEqual({
      kind: "choose",
      question: A7({ ignore: true }),
      rows: Object.values(A8(3000)).map(row),
    })
    expect(asking.asked[1]).toMatchObject({
      kind: "ask",
      question: "Name for this app",
    })
    const shown = block(asking)
    expect(shown.slice(0, 3)).toEqual([
      "buildSummary",
      "This folder has a Dockerfile, and no zekno.app.json or compose.yaml.",
      "Sends this folder to your server",
    ])
    expect(shown).toContain("Writes zekno.app.json")
    // A4 under the settings file, then A5's block (T152): its title, and its box's lines, A6 first.
    expect(shown.slice(-5)).toEqual([
      "web is given PORT=3000, to match its port.",
      "Writes .dockerignore",
      "# Written by zekno deploy. What is listed here is not sent to the server.",
      "**/node_modules",
      "**/.venv",
    ])
    expect(m.out).toContain(A12({ id: "A12", ignore: true }))

    expect(settingsOf(m).services.web).toEqual({
      build: { builder: "dockerfile", dockerfile: "Dockerfile" },
      networking: { port: 3000 },
    })
    expect(readFileSync(join(m.project, ".dockerignore"), "utf8")).toBe(
      "# Written by zekno deploy. What is listed here is not sent to the server.\n**/node_modules\n**/.venv\n"
    )
    expect(readAgreed(m.home).folders).toEqual([
      {
        folder: realpathSync(m.project),
        settings: realpathSync(join(m.project, "zekno.app.json")),
      },
    ])
    // B24 is not asked again: the first question's yes was it (FR-002).
    expect(asking.asked.map(({ question }) => question)).not.toContain(
      B24({ id: "B24", server: "dev" })
    )
    const signed = stand.inputs("deploy").at(-1) as { envelope: Envelope }
    const payload = payloadOf(signed.envelope)
    expect((payload.builds as Build[]).length).toBe(1)
    expect(payload.compose).toContain('"PORT": "3000"')
    // The pack signed holds the .dockerignore written, and never the zekno.app.json written before it (CL2).
    const pack = (payload.builds as Build[])[0]!.pack.hash
    const settings = join(realpathSync(m.project), "zekno.app.json")
    expect(pack).toBe(await packOf(m, [settings]))
    expect(pack).not.toBe(await packOf(m, []))
  }, 60_000)

  test("it comes before the key question, and needs no keychain", async () => {
    const m = machine()
    write(m.project, { Dockerfile: WEB })
    const asking = answering(m, [
      { choose: ROWS.port },
      { type: "Ada" },
      "leave",
    ])
    expect(await m.zekno("deploy")).toBe(1)
    expect(asking.asked.map(({ kind, question }) => [kind, question])).toEqual([
      ["choose", A7({ ignore: true })],
      ["ask", "Your name"],
      ["ask", "Where is the server?"],
    ])
    expect(existsSync(join(m.project, "zekno.app.json"))).toBe(true)
  }, 60_000)

  test("`Don't build`, Esc or Ctrl-C: nothing written, Nothing was done, exit status 1", async () => {
    for (const answer of [{ choose: ROWS.no }, "leave"] as const) {
      const m = await folderWith({ Dockerfile: WEB })
      const stand = server(m)
      answering(m, [answer])
      m.err.length = 0
      expect(await m.zekno("deploy")).toBe(1)
      expect(m.err).toEqual([NOTHING_DONE])
      nothingWritten(m)
      expect(stand.connections()).toBe(0)
    }
  }, 60_000)

  test("another port is asked with today's rule; a Dockerfile that names none is offered A9's rows", async () => {
    const m = await folderWith({ Dockerfile: WEB })
    server(m)
    const asking = answering(m, [
      { choose: ROWS.another },
      { type: "99999" },
      { type: "8080" },
      { type: "shop" },
      { yes: false },
    ])
    expect(await m.zekno("deploy")).toBe(0)
    expect(asking.refused.length).toBe(1)
    expect(settingsOf(m).services.web!.networking).toEqual({ port: 8080 })

    const worker = await folderWith({ Dockerfile: "FROM alpine:3.20\n" })
    server(worker)
    const asked = answering(worker, [
      { choose: ROWS.noneWithout },
      { type: "shop" },
      { yes: false },
    ])
    expect(await worker.zekno("deploy")).toBe(0)
    expect(asked.asked[0]!.rows).toEqual(Object.values(A9).map(row))
    // No port: no Networking row and no PORT line (board `BuildFirstDeploy`, A9).
    expect(block(asked).join("\n")).not.toContain("PORT=")
    expect(settingsOf(worker).services.web!.networking).toBeUndefined()
  }, 60_000)

  test("a .dockerignore there: none proposed, A7 in its form that writes zekno.app.json alone", async () => {
    const m = await folderWith({ Dockerfile: WEB, ".dockerignore": "dist\n" })
    server(m)
    const asking = answering(m, [
      { choose: ROWS.port },
      { type: "shop" },
      { yes: false },
    ])
    expect(await m.zekno("deploy")).toBe(0)
    expect(asking.asked[0]!.question).toBe(A7({ ignore: false }))
    expect(block(asking).at(-1)).toBe(
      "web is given PORT=3000, to match its port."
    )
    expect(readFileSync(join(m.project, ".dockerignore"), "utf8")).toBe(
      "dist\n"
    )
  }, 60_000)

  test("a 600 MB node_modules and no .dockerignore: the proposal leaves it out, and the deploy sends none of it", async () => {
    const m = await folderWith({ Dockerfile: WEB, "app.js": "1\n" })
    mkdirSync(join(m.project, "node_modules", "big"), { recursive: true })
    const big = join(m.project, "node_modules", "big", "blob.bin")
    writeFileSync(big, "")
    truncateSync(big, 600 * 1000 * 1000)
    const stand = server(m)
    answering(m, [{ choose: ROWS.port }, { type: "shop" }, { yes: false }])
    expect(await m.zekno("deploy")).toBe(0)
    expect(
      readFileSync(join(m.project, ".dockerignore"), "utf8").split("\n")
    ).toContain("**/node_modules")
    const signed = stand.inputs("deploy").at(-1) as { envelope: Envelope }
    const [build] = payloadOf(signed.envelope).builds as Build[]
    expect(build!.pack.size).toBeLessThan(64 * 1024)
  }, 60_000)
})

describe("several Dockerfiles (FR-004, plan item 19 (a))", () => {
  test("Dockerfile and Dockerfile.dev: A14 first, the choice written as build.dockerfile", async () => {
    const m = await folderWith({
      Dockerfile: WEB,
      "Dockerfile.dev": "FROM alpine:3.20\nEXPOSE 5173\n",
    })
    server(m)
    const asking = answering(m, [
      { choose: "Dockerfile.dev" },
      { choose: A8(5173).port.label },
      { type: "shop" },
      { yes: false },
    ])
    expect(await m.zekno("deploy")).toBe(0)
    expect(asking.asked[0]).toEqual({
      kind: "choose",
      question: A14.question,
      rows: ["Dockerfile\tnames port 3000", "Dockerfile.dev\tnames port 5173"],
    })
    expect(asking.asked[1]!.question).toBe(A7({ ignore: true }))
    expect(settingsOf(m).services.web).toEqual({
      build: { builder: "dockerfile", dockerfile: "Dockerfile.dev" },
      networking: { port: 5173 },
    })
  }, 60_000)

  test("a Dockerfile in a sub-folder that is sent is offered; one the ignore file leaves out is not", async () => {
    const m = await folderWith({ Dockerfile: WEB, "api/Dockerfile": WEB })
    server(m)
    const asking = answering(m, [
      { choose: "Dockerfile" },
      { choose: ROWS.port },
      { type: "shop" },
      { yes: false },
    ])
    expect(await m.zekno("deploy")).toBe(0)
    expect(asking.asked[0]!.rows).toEqual([
      "Dockerfile\tnames port 3000",
      "api/Dockerfile\tnames port 3000",
    ])

    const ignored = await folderWith({
      Dockerfile: WEB,
      "api/Dockerfile": WEB,
      ".dockerignore": "api\n",
    })
    server(ignored)
    const one = answering(ignored, [
      { choose: ROWS.port },
      { type: "shop" },
      { yes: false },
    ])
    expect(await ignored.zekno("deploy")).toBe(0)
    expect(one.asked[0]!.question).toBe(A7({ ignore: false }))
  }, 60_000)

  test("no file named exactly Dockerfile: the Dockerfile.* and *.Dockerfile files are listed, even one", async () => {
    const m = await folderWith({
      "Dockerfile.prod": WEB,
      "worker.Dockerfile": "FROM alpine:3.20\n",
    })
    server(m)
    const asking = answering(m, [
      { choose: "worker.Dockerfile" },
      { choose: ROWS.noneWithout },
      { type: "shop" },
      { yes: false },
    ])
    expect(await m.zekno("deploy")).toBe(0)
    expect(asking.asked[0]!.rows).toEqual([
      "Dockerfile.prod\tnames port 3000",
      "worker.Dockerfile",
    ])
    expect(settingsOf(m).services.web!.build).toEqual({
      builder: "dockerfile",
      dockerfile: "worker.Dockerfile",
    })

    const one = await folderWith({ "Dockerfile.prod": WEB })
    server(one)
    const asked = answering(one, [
      { choose: "Dockerfile.prod" },
      { choose: ROWS.port },
      { type: "shop" },
      { yes: false },
    ])
    expect(await one.zekno("deploy")).toBe(0)
    expect(asked.asked[0]!.rows).toEqual(["Dockerfile.prod\tnames port 3000"])
  }, 60_000)
})

describe("unchanged where CL6 does not apply", () => {
  test("with no terminal, or --json: today's sentence for a folder with no Compose file, nothing written", async () => {
    for (const json of [false, true]) {
      const m = await folderWith({ Dockerfile: WEB })
      const stand = server(m)
      m.err.length = 0
      const args = ["deploy", "--app", "shop", "--server", "dev"]
      expect(await m.zekno(...args, ...(json ? ["--json"] : []))).toBe(1)
      expect(m.err).toEqual([
        `No Compose file at ${join(m.project, "compose.yaml")}. Point to one with \`-f <file>\`.`,
      ])
      nothingWritten(m)
      expect(stand.connections()).toBe(0)
    }
  }, 60_000)

  test("a folder with both zekno.app.json and compose.yaml keeps today's question", async () => {
    const m = await ready()
    write(m.project, {
      Dockerfile: WEB,
      "zekno.app.json": `${JSON.stringify({ zekno: 1, services: { web: { source: { image: "nginx:1" } } } })}\n`,
    })
    const asking = answering(m, ["leave"])
    expect(await m.zekno("deploy")).toBe(1)
    expect(asking.asked.map(({ kind }) => kind)).toEqual(["choose"])
    expect(asking.asked[0]!.question).not.toBe(A7({ ignore: true }))
  }, 60_000)

  test("`-f` names the file: no first question", async () => {
    const m = await folderWith({ Dockerfile: WEB })
    const asking = answering(m, [])
    m.err.length = 0
    expect(await m.zekno("deploy", "-f", "compose.yaml")).toBe(1)
    expect(asking.asked).toEqual([])
    nothingWritten(m)
  }, 60_000)
})

describe("zekno settings init in a folder with a Dockerfile (A18, G25)", () => {
  test("the same question, `Run an image instead` last; a build asks today's service name and writes both files", async () => {
    const m = await folderWith({ Dockerfile: WEB })
    const asking = answering(m, [{ choose: ROWS.port }, { type: "api" }])
    expect(await m.zekno("settings", "init")).toBe(0)
    expect(asking.asked.map(({ question }) => question)).toEqual([
      A7({ ignore: true }),
      "Service name",
    ])
    expect(asking.asked[0]!.rows).toEqual([
      ...Object.values(A8(3000)).slice(0, 3).map(row),
      row(A18_IMAGE),
    ])
    expect(settingsOf(m).services.api).toEqual({
      build: { builder: "dockerfile", dockerfile: "Dockerfile" },
      networking: { port: 3000 },
    })
    expect(existsSync(join(m.project, ".dockerignore"))).toBe(true)
    // G25 (T152): IN3's form naming both files, in A12's words.
    expect(m.out).toContain(
      "Written zekno.app.json and .dockerignore  Run zekno deploy to use it."
    )
    // Before the question only A5's block: no A1, no block of what is sent, no settings file's block.
    expect(block(asking)).toEqual([
      "buildSummary",
      "Writes .dockerignore",
      "# Written by zekno deploy. What is listed here is not sent to the server.",
      "**/node_modules",
      "**/.venv",
    ])
    // `zekno settings init` is no deploy: the folder is asked about at its first deploy (B24).
    expect(existsSync(join(m.home, "agreed.json"))).toBe(false)
  }, 60_000)

  test("`Run an image instead` goes on to today's image and service name questions", async () => {
    const m = await folderWith({ Dockerfile: WEB })
    const asking = answering(m, [
      { choose: ROWS.image },
      { type: "nginx:1" },
      { type: "web" },
    ])
    expect(await m.zekno("settings", "init")).toBe(0)
    expect(asking.asked.map(({ question }) => question)).toEqual([
      A7({ ignore: true }),
      "Image",
      "Service name",
    ])
    expect(settingsOf(m).services.web).toEqual({ source: { image: "nginx:1" } })
    expect(existsSync(join(m.project, ".dockerignore"))).toBe(false)
  }, 60_000)

  test("Esc at the first question writes nothing", async () => {
    const m = await folderWith({ Dockerfile: WEB })
    answering(m, ["leave"])
    expect(await m.zekno("settings", "init")).toBe(1)
    nothingWritten(m)
  }, 60_000)
})
