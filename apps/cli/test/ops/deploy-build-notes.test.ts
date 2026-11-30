/**
 * The summary's facts of a deploy that builds, as the deploy gathers them
 * (specs/016-build-from-source, contracts/cli.md CL5; tasks T125): the notes
 * B8 and B20 said at the first deploy from a folder to the app and server on
 * this machine, and again when what they say changed, from the hash
 * `agreed.json` keeps once a deploy is signed and sent (decided 2026-11-28,
 * D4); and one group of facts for each folder sent (D5). Against a stand-in
 * server: this repository's runner with the stand-in Docker for `version`,
 * `status` and `records`, and `builder`, `builds` and `deploy` answered as
 * contracts/core.md CO12 gives them. A temporary `ZEKNO_HOME` and
 * `memoryKeyStore()`, never the real keychain or `~/.zekno`.
 */
import { describe, expect, test } from "bun:test"
import {
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"

import { openTeam } from "../../src/cli/context"
import {
  prepareDeploy,
  sendDeploy,
  type DeployPlan,
} from "../../src/ops/deploy"
import { agree, AGREED_FILE, readAgreed } from "../../src/profile/agreed"
import { lineText } from "../../src/shared/build-lines"
import {
  builderAnswer,
  buildsAnswer,
  standInSessions,
  started,
} from "../support/build-session"
import { ready } from "../support/helpers"

type Machine = Awaited<ReturnType<typeof ready>>

const DOCKERFILE = "FROM alpine:3.20\nCOPY . /app\n"

function write(folder: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), text)
  }
}

/** A ready machine whose folder holds `files` and a settings file of `services`, with no compose.yaml. */
async function folderWith(
  files: Record<string, string>,
  services: Record<string, unknown>
): Promise<Machine> {
  const m = await ready()
  rmSync(join(m.project, "compose.yaml"))
  write(m.project, {
    ...files,
    "zekno.app.json": `${JSON.stringify({ zekno: 1, services }, null, 2)}\n`,
  })
  return m
}

/** A built service whose plain variable the Dockerfile does not read: B20 names it. */
const web = (more: Record<string, unknown> = {}) => ({
  build: { builder: "dockerfile" },
  variables: { plain: { NODE_ENV: "production" } },
  ...more,
})

/** The stand-in: `builder` can build, unless `old`; `builds` reports none; `deploy` starts. */
function server(m: Machine, old = false) {
  return standInSessions(m.deps, {
    answer: {
      builder: () =>
        old
          ? builderAnswer({
              can: "docker_too_old",
              docker: {
                engine: "28.5.1",
                buildx: "0.29.1",
                buildkit: "0.25.1",
                driver: "docker",
              },
            })
          : builderAnswer(),
      builds: () => buildsAnswer("shop"),
      deploy: started,
    },
  })
}

const prepare = (m: Machine) =>
  prepareDeploy(m.deps, { app: "shop", server: "dev" })

/** The notes of a plan, every group's then the deploy's, by id. */
const notesOf = (plan: DeployPlan) => {
  const facts = plan.build!.facts
  return [...facts.folders.flatMap((group) => group.notes), ...facts.notes].map(
    (line) => line.id
  )
}

/** Prepares a deploy, sends it to the stand-in, and gives the notes its summary had. */
async function deployOnce(m: Machine): Promise<string[]> {
  const plan = await prepare(m)
  const notes = notesOf(plan)
  const result = await sendDeploy(m.deps, plan)
  expect(result.outcome).toBe("started")
  return notes
}

/** The notes of a deploy prepared now, its run folder then removed. */
async function notesNow(m: Machine): Promise<string[]> {
  const plan = await prepare(m)
  plan.build!.run.remove()
  return notesOf(plan)
}

describe('B8\'s advice names source.include whole, the paths already there first (lines.md, "Written on 2026-12-01")', () => {
  test("as the settings file holds them, cleaned; a change to that list says the note again, since its words changed", async () => {
    const m = await folderWith(
      {
        Dockerfile: DOCKERFILE,
        id_rsa: "k\n",
        "certs/client.key": "not a key\n",
        "certs/ca.pem": "not a key\n",
      },
      { web: web({ source: { include: ["certs/client.key"] } }) }
    )
    server(m)
    const plan = await prepare(m)
    const [b8] = plan.build!.facts.folders[0]!.notes
    expect(b8).toEqual({
      id: "B8",
      path: "id_rsa",
      service: "web",
      kind: "private_key",
      include: ["certs/client.key"],
    })
    expect(lineText(b8!)).toBe(
      "id_rsa was left out: it looks like a private key. To send it, run `zekno settings set web.include certs/client.key,id_rsa`."
    )
    expect(await sendDeploy(m.deps, plan)).toMatchObject({ outcome: "started" })
    expect(await notesNow(m)).toEqual([])
    write(m.project, {
      "zekno.app.json": `${JSON.stringify(
        {
          zekno: 1,
          services: {
            web: web({
              source: { include: ["certs/client.key", "certs/ca.pem"] },
            }),
          },
        },
        null,
        2
      )}\n`,
    })
    const again = await prepare(m)
    again.build!.run.remove()
    expect(again.build!.facts.folders[0]!.notes).toEqual([
      {
        id: "B8",
        path: "id_rsa",
        service: "web",
        kind: "private_key",
        include: ["certs/client.key", "certs/ca.pem"],
      },
    ])
  }, 60_000)
})

describe("B8 and B20 once, kept in agreed.json (D4)", () => {
  test("the first deploy says them; a second with nothing changed does not; a new secret-looking file left out says them again", async () => {
    const m = await folderWith(
      { Dockerfile: DOCKERFILE, id_rsa: "k\n" },
      {
        web: web(),
      }
    )
    server(m)
    expect(await deployOnce(m)).toEqual(["B8", "B20", "B21"])
    expect(await deployOnce(m)).toEqual([])
    writeFileSync(join(m.project, ".npmrc"), "//registry/:_authToken=1\n")
    expect(await deployOnce(m)).toEqual(["B8", "B8", "B20"])
    expect(await deployOnce(m)).toEqual([])
  }, 60_000)

  test("kept for the real path of the folder sent, the server and the app, only once the deploy was signed and sent", async () => {
    const m = await folderWith(
      { Dockerfile: DOCKERFILE, id_rsa: "k\n" },
      {
        web: web(),
      }
    )
    // A deploy that stops before signing (F4) keeps nothing: the notes are said again.
    const stand = server(m, true)
    m.err.length = 0
    expect(await m.zekno("deploy", "--app", "shop", "--server", "dev")).toBe(1)
    expect(m.err.at(-1)).toBe(
      lineText({ id: "F4", server: "dev", engine: "28.5.1" })
    )
    expect(stand.inputs("deploy")).toEqual([])
    expect(readAgreed(m.home).notes).toBeUndefined()
    expect(await notesNow(m)).toEqual(["B8", "B20", "B21"])

    server(m)
    await deployOnce(m)
    const team = await openTeam(m.deps)
    expect(readAgreed(m.home).notes).toEqual([
      {
        folder: realpathSync(m.project),
        server: team.profile.servers[0]!.serverId,
        app: "shop",
        hash: expect.stringMatching(/^[0-9a-f]{64}$/),
      },
    ])
    // Another app from the same folder has its own.
    const other = await prepareDeploy(m.deps, { app: "blog", server: "dev" })
    other.build!.run.remove()
    expect(notesOf(other)).toEqual(["B8", "B20", "B21"])
  }, 60_000)

  test("a damaged agreed.json says them again; the yes kinds beside the notes round-trip unchanged", async () => {
    const m = await folderWith(
      { Dockerfile: DOCKERFILE, id_rsa: "k\n" },
      {
        web: web(),
      }
    )
    server(m)
    const folder = {
      folder: realpathSync(m.project),
      settings: realpathSync(join(m.project, "zekno.app.json")),
    }
    agree(m.home, "folders", folder)
    await deployOnce(m)
    expect(readAgreed(m.home).folders).toEqual([folder])
    expect(readAgreed(m.home).files).toEqual([])
    expect(await notesNow(m)).toEqual([])

    writeFileSync(join(m.home, AGREED_FILE), "{")
    expect(await notesNow(m)).toEqual(["B8", "B20", "B21"])
    await deployOnce(m)
    expect(JSON.parse(readFileSync(join(m.home, AGREED_FILE), "utf8"))).toEqual(
      {
        folders: [],
        files: [],
        secrets: [],
        notes: [expect.objectContaining({ folder: folder.folder })],
      }
    )
  }, 60_000)

  test("B21 at the first deploy from the folder, B7 and B11 every time", async () => {
    const m = await folderWith(
      { Dockerfile: DOCKERFILE, ".env": "A=1\n" },
      {
        web: web({ networking: { port: 3000 } }),
      }
    )
    server(m)
    expect(await deployOnce(m)).toEqual(["B7", "B11", "B20", "B21"])
    expect(await deployOnce(m)).toEqual(["B7", "B11"])
  }, 60_000)
})

describe("several folders sent (D5)", () => {
  test("one group for each folder, in the order of its builds' keys, and the notes kept for each", async () => {
    const m = await folderWith(
      {
        "a/Dockerfile": DOCKERFILE,
        "a/app.js": "console.log(1)\n",
        "a/id_rsa": "k\n",
        "b/Dockerfile": "FROM alpine:3.20\nCOPY . /api\n",
      },
      {
        web: web({ source: { root: "a" } }),
        api: { build: { builder: "dockerfile" }, source: { root: "b" } },
      }
    )
    server(m)
    const plan = await prepare(m)
    const { builds, facts } = plan.build!
    expect(builds.map(({ services }) => services)).toEqual([["web"], ["api"]])
    // The groups come in the order of their builds' keys, whichever that is.
    const order = [...builds]
      .sort((x, y) => (x.base < y.base ? -1 : 1))
      .map(({ services }) => services[0]!)
    const isWeb = (service: string) => service === "web"
    expect(facts.folders.map(({ rows }) => rows.map(({ id }) => id))).toEqual(
      order.map((service) =>
        isWeb(service) ? ["B1", "B3", "B5"] : ["B1", "B3"]
      )
    )
    expect(facts.folders.map(({ rows }) => rows[1])).toEqual(
      order.map((service) => ({
        id: "B3",
        files: isWeb(service) ? 2 : 1,
        bytes: expect.any(Number),
      }))
    )
    expect(facts.folders.map(({ notes }) => notes)).toEqual(
      order.map((service) =>
        isWeb(service)
          ? [
              {
                id: "B8",
                path: "id_rsa",
                service: "web",
                kind: "private_key",
                include: [],
              },
            ]
          : []
      )
    )
    expect(facts.rows.map(({ id }) => id)).toEqual(["B9"])
    expect(facts.said.map(({ folder }) => folder)).toEqual(
      order.map((service) =>
        realpathSync(join(m.project, isWeb(service) ? "a" : "b"))
      )
    )
    await sendDeploy(m.deps, plan)
    expect(
      readAgreed(m.home)
        .notes?.map(({ folder }) => folder)
        .sort()
    ).toEqual([
      realpathSync(join(m.project, "a")),
      realpathSync(join(m.project, "b")),
    ])
    expect(await notesNow(m)).toEqual([])
  }, 60_000)
})
