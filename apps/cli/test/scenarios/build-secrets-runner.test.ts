/**
 * A deploy whose build reads a named secret, carried out by this
 * repository's runner (specs/016-build-from-source, step 1b; FR-037 to
 * FR-037f, FR-064a, FR-072c; SC-021 and SC-022 on this machine; quickstart.md
 * US12; tasks T201 to T204): the runner on this machine, with the runner's
 * stand-in for Docker, builds what zekno signed (test/support/build-machine.ts).
 *
 * - The build is handed `--secret id=NPM_TOKEN,env=ZEKNO_BUILD_SECRET_0` and
 *   `--add-host zekno-<salt>:127.0.0.1`, the salt core's `buildSalt` of what
 *   zekno signed; its environment holds the value under
 *   ZEKNO_BUILD_SECRET_0 and never under NPM_TOKEN. The value, a marker made
 *   for each test, is in no argument, in nothing zekno said and in no file
 *   under zekno's folder, the runner's own among it.
 * - The same deploy again reuses the build; NPM_TOKEN set again says H7, and
 *   the build is made again with another salt.
 * - A rollback to the deploy built with the earlier NPM_TOKEN stops with G45
 *   before anything is signed.
 * - A server whose Docker is newer than the runner was checked with says
 *   F4b before signing, as `builder` tells zekno the versions (item 12 (i)).
 *
 * A temporary `ZEKNO_HOME` and `memoryKeyStore()`; no terminal, so the yes
 * H4 keeps is written into `agreed.json` first, as zekno writes it after a
 * yes (the proof's seam, never an option).
 */
import { describe, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  buildSalt,
  type Build,
  type Envelope,
  type ListedSecret,
} from "@workspace/core"

import { agree } from "../../src/profile/agreed"
import { lineText } from "../../src/shared/build-lines"
import { startedSentence } from "../../src/shared/deploy"
import {
  APP,
  buildingMachine,
  type BuildingMachine,
  WHERE,
} from "../support/build-machine"
import { payloadOf } from "../support/build-session"
import { serverIdOf } from "../support/helpers"

const marker = () => `marker-${randomUUID()}`

/** `web` built from its Dockerfile, its build reading NPM_TOKEN; `version` changes its code. */
function project(m: BuildingMachine, version = 1): void {
  const files: Record<string, string> = {
    Dockerfile:
      "FROM alpine:3.20\nRUN --mount=type=secret,id=NPM_TOKEN true\nCOPY . /app\n",
    "version.txt": `${version}\n`,
    "zekno.app.json": `${JSON.stringify(
      {
        zekno: 1,
        services: {
          web: { build: { builder: "dockerfile", secrets: ["NPM_TOKEN"] } },
        },
      },
      null,
      2
    )}\n`,
  }
  for (const [name, text] of Object.entries(files))
    writeFileSync(join(m.project, name), text)
}

async function setSecret(m: BuildingMachine, value: string): Promise<void> {
  m.typing(value)
  expect(await m.zekno("secret", "set", "NPM_TOKEN", ...WHERE)).toBe(0)
}

/** A machine whose runner builds, the project in place, NPM_TOKEN set to `value` and H4's yes kept. */
async function reading(value: string): Promise<BuildingMachine> {
  const m = await buildingMachine()
  project(m)
  await setSecret(m, value)
  agree(m.home, "secrets", {
    server: serverIdOf(m),
    app: APP,
    service: "web",
    name: "NPM_TOKEN",
  })
  return m
}

/** The deploys zekno signed, as payloads. */
const signed = (m: BuildingMachine) =>
  m.stand
    .inputs("deploy")
    .map((input) => payloadOf((input as { envelope: Envelope }).envelope))

/** The builds the stand-in for Docker was asked for. */
const builds = (m: BuildingMachine) => m.docker.model().builds

/** Every file under `folder`, as text. */
function filesUnder(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: "utf8" }).flatMap(
    (name) => {
      const path = join(folder, name)
      return statSync(path).isFile() ? [readFileSync(path, "latin1")] : []
    }
  )
}

/** The value an argument follows `flag` with, in a build's arguments. */
const after = (args: readonly string[], flag: string): string[] =>
  args.flatMap((arg, at) => (arg === flag ? [args[at + 1]!] : []))

describe("a build that reads a named secret, built by the runner", () => {
  test("handed by name under ZEKNO_BUILD_SECRET_0, with the salt of what was signed; the value nowhere zekno or the runner wrote", async () => {
    const value = marker()
    const m = await reading(value)
    m.err.length = 0
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    // Today's result line, NPM_TOKEN counted among the app's secrets, as the deploy lists it (the proof's T206 too).
    expect(m.out.at(-1)).toBe(
      startedSentence({ sequence: 1, app: APP, server: "dev", secrets: 1 })
    )
    const [run] = builds(m)
    expect(builds(m)).toHaveLength(1)
    expect(after(run!.args, "--secret")).toEqual([
      "id=NPM_TOKEN,env=ZEKNO_BUILD_SECRET_0",
    ])
    const [payload] = signed(m)
    const build = (payload as unknown as { builds: Build[] }).builds[0]!
    const listed = (payload as unknown as { secrets: ListedSecret[] }).secrets
    expect(build.secrets).toEqual(["NPM_TOKEN"])
    expect(after(run!.args, "--add-host")).toEqual([
      `zekno-${buildSalt(APP, build, listed)}:127.0.0.1`,
    ])
    expect(run!.env.ZEKNO_BUILD_SECRET_0).toBe(value)
    expect(run!.env.NPM_TOKEN).toBeUndefined()
    // The value: in no argument, nothing said, no file under zekno's folder (the runner's own among it), no deploy signed.
    const said = [...m.out, ...m.err].join("\n")
    for (const text of [
      run!.args.join(" "),
      said,
      JSON.stringify(payload),
      ...filesUnder(m.home),
    ])
      expect(text.includes(value)).toBe(false)
    // With no terminal: H3's sentence and its line, as the board draws them.
    expect(m.err).toContain(
      "The Dockerfile of web starts from alpine:3.20 by tag: whoever controls that tag can read NPM_TOKEN during the build."
    )
  }, 120_000)

  test("the same deploy again reuses the build; NPM_TOKEN set again says H7, and builds again with another salt", async () => {
    const m = await reading(marker())
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    expect(builds(m)).toHaveLength(1)
    await setSecret(m, marker())
    m.err.length = 0
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    expect(m.err).toContain(
      lineText({ id: "H7", service: "web", secret: "NPM_TOKEN" })
    )
    expect(m.err).toContain(
      "NPM_TOKEN was set again, and the build of web reads it, so web is sent and built again."
    )
    const [first, second] = builds(m)
    expect(builds(m)).toHaveLength(2)
    expect(after(second!.args, "--add-host")).not.toEqual(
      after(first!.args, "--add-host")
    )
  }, 180_000)

  test("a rollback to the deploy built with the earlier NPM_TOKEN: G45 before signing, exit status 1", async () => {
    const m = await reading(marker())
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    project(m, 2)
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    await setSecret(m, marker())
    const before = signed(m).length
    m.err.length = 0
    expect(await m.zekno("rollback", "--to", "1", ...WHERE)).toBe(1)
    expect(m.err.at(-1)).toBe(
      "NPM_TOKEN was set again after deploy 1 of shop was built, so dev cannot reuse that build. To go back to it, deploy that code again from a checkout. Nothing was signed."
    )
    expect(signed(m)).toHaveLength(before)
  }, 180_000)

  test("a Docker newer than the runner was checked with: F4b before signing, nothing built", async () => {
    const m = await reading(marker())
    m.docker.script({ docker: { engine: "99.0.0" } })
    m.err.length = 0
    expect(await m.zekno("deploy", ...WHERE)).toBe(1)
    expect(m.err.at(-1)).toBe(
      "dev runs Docker 99.0.0, newer than this runner was checked with for build secrets. A build that reads a secret waits for a runner checked with that version: run `zekno server update dev` once one is out, or take NPM_TOKEN off web's build secrets. Nothing was signed."
    )
    expect(signed(m)).toEqual([])
    expect(builds(m)).toEqual([])
  }, 120_000)
})
