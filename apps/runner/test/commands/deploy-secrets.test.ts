/**
 * A deploy whose build reads named secrets, in this process (specs/016-
 * build-from-source, T194, T196, T197; contracts/runner.md RB3 K14b, K16,
 * B1, RB5 last bullet, RB7; core.md CO10 `docker_unchecked`; FR-037,
 * FR-037d). The deploy runs as a session runs it, against the stand-in for
 * Docker, which records each build client's list and environment. K14b
 * refuses a build with secrets on a Docker newer than `COVERED` before the
 * number (item 12 (i)); a build without secrets on that Docker builds. On a
 * covered Docker the secrets K16 opened reach the client under the runner's
 * names, with the salt host of item 12 (a), and the value is in no file
 * under `<home>`, no event and no answer. The scenarios against the runner
 * program are T198's. The values are markers made for the test.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { buildSalt, parseMessage, RunnerReportSchema } from "@workspace/core"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import { COVERED } from "../../src/builder/covered"
import {
  APP,
  buildingFolder,
  FACTS_AND_DISK,
  stateOf,
} from "../support/build-checks"
import { deployOf, keepEnv, send, world } from "../support/build-in-process"
import { payloadOf } from "../support/deploy-v2"

afterEach(keepEnv())
const saved = process.env.NPM_TOKEN
afterEach(() => {
  if (saved === undefined) delete process.env.NPM_TOKEN
  else process.env.NPM_TOKEN = saved
})

const marker = (label: string) =>
  `${label}-${Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("hex")}`

/** Every file under `dir` whose bytes hold `text`. */
function holding(dir: string, text: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .map((name) => join(dir, name))
    .filter((path) => statSync(path).isFile())
    .filter((path) => readFileSync(path).includes(Buffer.from(text)))
}

/** A Docker one patch past what the check covered: the engine, or buildx. */
const NEWER = [
  { engine: "29.10.2", buildx: "v0.39.1", shown: "0.39.1" },
  { engine: "29.10.1", buildx: "v0.39.2", shown: "0.39.2" },
]

describe("K14b for a build with secrets (item 12 (i))", () => {
  test("an engine or buildx one patch newer than COVERED: docker_unchecked with both versions, no number used, no build started", async () => {
    expect(COVERED).toEqual({ engine: "29.10.1", buildx: "0.39.1" })
    for (const { engine, buildx, shown } of NEWER) {
      const w = await world()
      w.docker.script({ docker: { engine, buildx } })
      const { input } = await deployOf(w, [{ secrets: ["GREETING"] }])
      const before = stateOf(w.home)
      const { answer, made } = await send(w, input)
      expect(answer).toEqual({
        outcome: "refused",
        reason: "docker_unchecked",
        docker: { engine, buildx: shown },
      })
      expect(parseMessage(RunnerReportSchema, answer).ok).toBe(true)
      // Docker's facts were read, and nothing after them: no disk, no build.
      expect(made).toEqual(FACTS_AND_DISK.slice(0, -1))
      const after = stateOf(w.home)
      expect(after.lastSequence).toEqual(before.lastSequence)
      expect(after.building).toBeNull()
      expect(existsSync(buildingFolder(w))).toBe(false)
      expect(w.docker.model().builds).toEqual([])
    }
  }, 60_000)

  test("the same Docker builds a deploy whose build reads no secret", async () => {
    const w = await world()
    w.docker.script({ docker: { engine: "29.10.2", buildx: "v0.39.2" } })
    const { input } = await deployOf(w)
    const { answer } = await send(w, input)
    expect(answer).toMatchObject({ outcome: "started", sequence: 2 })
    expect(w.docker.model().builds).toHaveLength(1)
  }, 30_000)
})

describe("B1 for a build that reads a named secret (T194, T197)", () => {
  test("at COVERED: the client gets --secret and the salt host, the value under ZEKNO_BUILD_SECRET_0, and the value is in no file under <home>, no event and no answer", async () => {
    const w = await world()
    w.docker.script({ docker: { engine: "29.10.1", buildx: "v0.39.1" } })
    const value = marker("npm")
    const { input } = await deployOf(w, [{ secrets: ["NPM_TOKEN"] }], {
      values: { GREETING: "hello", NPM_TOKEN: value },
    })
    process.env.NPM_TOKEN = marker("runner-own")
    const { answer, events } = await send(w, input)
    expect(answer).toMatchObject({ outcome: "started", app: APP, sequence: 2 })

    const [run] = w.docker.model().builds
    const listed = (
      payloadOf(JSON.parse(input).envelope).secrets as {
        name: string
        hash: string
      }[]
    ).map(({ name, hash }) => ({ name, hash }))
    const salt = buildSalt(APP, { secrets: ["NPM_TOKEN"] }, listed)
    const at = run!.args.indexOf("--secret")
    expect(run!.args.slice(at, at + 4)).toEqual([
      ...["--secret", "id=NPM_TOKEN,env=ZEKNO_BUILD_SECRET_0"],
      ...["--add-host", `zekno-${salt}:127.0.0.1`],
    ])
    expect(run!.env.ZEKNO_BUILD_SECRET_0).toBe(value)
    expect(run!.env).not.toHaveProperty("NPM_TOKEN")
    expect(run!.env).not.toHaveProperty("GREETING")
    expect(run!.args.some((word) => word.includes(value))).toBe(false)

    expect(holding(w.home, value)).toEqual([])
    expect(JSON.stringify(events)).not.toContain(value)
    expect(JSON.stringify(answer)).not.toContain(value)
  }, 30_000)
})
