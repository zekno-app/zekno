/**
 * Step 1b, a deploy whose build reads named secrets, against the real
 * runner program in a session and the stand-in for Docker, which records
 * each build client's list and environment (specs/016-build-from-source,
 * T198; quickstart.md US12, the runner's bullet; contracts/runner.md RB3
 * K14b, K14d, K16, RB5 last bullet, RB7, RB10; FR-037 to FR-037h; SC-021):
 *
 * - the client gets each value under `ZEKNO_BUILD_SECRET_<i>`, in the
 *   signed order, and never under the secret's own name, not even when the
 *   runner's own environment holds that name; its list has `--secret
 *   id=<NAME>,env=ZEKNO_BUILD_SECRET_<i>` and `--add-host
 *   zekno-<salt>:127.0.0.1`, the salt core's `buildSalt`; a build without
 *   secrets has neither;
 * - before the number, in build-secrets-refused.test.ts beside it: a
 *   `# syntax=` line (`unsupported_version`), a Docker newer than
 *   `COVERED` (`docker_unchecked`, item 12 (i)) and a build secret that
 *   does not open (`secrets_mismatch`);
 * - after it: a fresh build with secrets that shows a cached step
 *   (`cache_used`), and a `sync` during the build that removes the member
 *   who set the build's secret (`team_changed`);
 * - the value, a marker made for each test, is in no file under `<home>`
 *   or the work folders, no event, no answer and nothing the runner wrote
 *   on standard error (SC-021, the runner's side).
 */
import { afterEach, describe, expect, test } from "bun:test"
import {
  buildSalt,
  builtImageName,
  createSecret,
  type ListedSecret,
  type ServerPublicKey,
} from "@workspace/core"
import { randomBytes } from "node:crypto"

import { stagedDeployOf } from "../../src/pack/open"
import { stagePiece } from "../../src/pack/stage"
import {
  answerOf,
  APP,
  ready,
  stateOf,
  type Ready,
} from "../support/build-checks"
import {
  deployWith,
  holding,
  sendThrough,
  statesOf,
} from "../support/build-deploys"
import {
  dockerfileBuild,
  packOf,
  project,
  sealAll,
} from "../support/code-packs"
import { buildDeployV2, GREETING, payloadOf } from "../support/deploy-v2"
import { runner, session, waitFor } from "../support/helpers"
import {
  buildUnderWay,
  cleanUp,
  startDeploy,
  teamWorld,
  withoutMember,
} from "../support/team-locks"

afterEach(cleanUp)

/** A deploy, a build and the runner's steps around it, on a loaded machine. */
const TEST_MS = 60_000
const SECRET = "NPM_TOKEN"
const SALT = /^[0-9a-f]{32}$/

/** A value made for one test: it must reach the client's environment and nothing else. */
const marker = (label: string) =>
  `zekno-t198-${label}-${randomBytes(12).toString("hex")}`

/** The values that follow each `flag` in a client's list, in order. */
const after = (args: readonly string[], flag: string) =>
  args.flatMap((arg, at) => (arg === flag ? [args[at + 1]!] : []))

/** The names of the client's environment whose values hold `value`. */
const namesHolding = (env: Record<string, string>, value: string) =>
  Object.entries(env)
    .filter(([, each]) => each.includes(value))
    .map(([name]) => name)

const buildSecretNames = (env: Record<string, string>) =>
  Object.keys(env)
    .filter((name) => name.startsWith("ZEKNO_BUILD_SECRET_"))
    .sort()

/** What the deploy signed lists of its secrets: each name and fingerprint, never a value. */
const listedOf = (envelope: Parameters<typeof payloadOf>[0]) =>
  payloadOf(envelope).secrets as ListedSecret[]

/** Sends a deploy on a session of its own with the runner's environment given `env` too; gives everything a relay and the runner's log could read. */
async function sendWith(w: Ready, input: unknown, env: Record<string, string>) {
  const s = session(w.home, w.docker.path, {
    ZEKNO_RUNNER_UNPACKED: w.unpacked,
    ...env,
  })
  const { events, result } = await s.request({ command: "deploy", input })
  const output = s.output()
  const closed = await s.close()
  expect(closed.code).toBe(0)
  return { events, result, output, stderr: closed.stderr }
}

/** SC-021, the runner's side: `value` under no file of `<home>` or the work folders. */
function inNoFile(w: Ready, value: string) {
  expect(holding(w.home, value)).toEqual([])
  expect(holding(w.unpacked, value)).toEqual([])
}

describe("a build that reads named secrets (RB7, FR-037, item 12 (a))", () => {
  test(
    "the value only under ZEKNO_BUILD_SECRET_0, never NPM_TOKEN; --secret and the salt host in its list; in no file under <home>, no event, no answer, no log",
    async () => {
      const w = await ready()
      const value = marker("value")
      const own = marker("runner-own")
      const sent = await deployWith(w, {
        values: { GREETING, [SECRET]: value },
        builds: [{ secrets: [SECRET] }],
      })
      const [key] = sent.keys as [string]
      // The runner's own environment holds a variable of the secret's name: it never reaches the client.
      const seen = await sendWith(w, sent.input, { [SECRET]: own })
      expect(seen.result).toEqual({ outcome: "started", app: APP, sequence: 2 })
      expect(statesOf(seen.events)).toEqual([
        { event: "build", key, state: "building" },
        { event: "build", key, state: "built" },
      ])

      const [build] = w.docker.model().builds
      expect(build!.env.ZEKNO_BUILD_SECRET_0).toBe(value)
      expect(build!.env[SECRET]).toBeUndefined()
      expect(namesHolding(build!.env, value)).toEqual(["ZEKNO_BUILD_SECRET_0"])
      expect(namesHolding(build!.env, own)).toEqual([])
      expect(buildSecretNames(build!.env)).toEqual(["ZEKNO_BUILD_SECRET_0"])
      expect(build!.env.BUILDKIT_SYNTAX).toBeUndefined()

      const salt = buildSalt(
        APP,
        { secrets: [SECRET] },
        listedOf(sent.envelope)
      )
      expect(salt).toMatch(SALT)
      expect(after(build!.args, "--secret")).toEqual([
        "id=NPM_TOKEN,env=ZEKNO_BUILD_SECRET_0",
      ])
      expect(after(build!.args, "--add-host")).toEqual([
        `zekno-${salt}:127.0.0.1`,
      ])
      // RB7's places: after the signed arguments, before what ends the list.
      const at = (arg: string) => build!.args.indexOf(arg)
      expect(at("--secret")).toBeGreaterThan(
        build!.args.lastIndexOf("--build-arg")
      )
      expect(at("--add-host")).toBeGreaterThan(at("--secret"))
      expect(at("--provenance=false")).toBeGreaterThan(at("--add-host"))
      expect(build!.args.some((arg) => arg.includes(value))).toBe(false)
      expect(build!.args.some((arg) => arg.includes("src="))).toBe(false)
      // No other Docker call gets a build secret's variable.
      for (const call of w.docker.calls())
        if (!call.args.startsWith("buildx build --builder "))
          expect(buildSecretNames(call.env)).toEqual([])

      inNoFile(w, value)
      expect(JSON.stringify(seen.events)).not.toContain(value)
      expect(JSON.stringify(seen.result)).not.toContain(value)
      expect(seen.output).not.toContain(value)
      expect(seen.stderr).not.toContain(value)
      expect(JSON.stringify(sent.envelope)).not.toContain(value)
    },
    TEST_MS
  )

  test(
    "two builds of one deploy: the one that reads two secrets gets each in their signed order, sorted, with its salt; the one that reads none gets no secret and no salt",
    async () => {
      const w = await ready()
      const npm = marker("npm")
      const greeting = marker("greeting")
      const sent = await deployWith(w, {
        values: { GREETING: greeting, [SECRET]: npm },
        builds: [{ secrets: ["GREETING", SECRET] }, {}],
      })
      // The keys come in their signed order, by key: each build is found by what it reads.
      const signed = payloadOf(sent.envelope).builds as {
        key: string
        secrets: string[]
      }[]
      const reads = signed.find((each) => each.secrets.length > 0)!.key
      const none = signed.find((each) => each.secrets.length === 0)!.key
      const { result } = await sendThrough(w, w.docker.path, sent.input)
      expect(result).toEqual({ outcome: "started", app: APP, sequence: 2 })

      const builds = w.docker.model().builds
      expect(builds).toHaveLength(2)
      const of = (key: string) =>
        builds.find((each) => each.args.includes(builtImageName(APP, key)))!
      const reading = of(reads)
      expect(reading.env.ZEKNO_BUILD_SECRET_0).toBe(greeting)
      expect(reading.env.ZEKNO_BUILD_SECRET_1).toBe(npm)
      expect(buildSecretNames(reading.env)).toEqual([
        "ZEKNO_BUILD_SECRET_0",
        "ZEKNO_BUILD_SECRET_1",
      ])
      expect(after(reading.args, "--secret")).toEqual([
        "id=GREETING,env=ZEKNO_BUILD_SECRET_0",
        "id=NPM_TOKEN,env=ZEKNO_BUILD_SECRET_1",
      ])
      const salt = buildSalt(
        APP,
        { secrets: ["GREETING", SECRET] },
        listedOf(sent.envelope)
      )
      expect(after(reading.args, "--add-host")).toEqual([
        `zekno-${salt}:127.0.0.1`,
      ])

      const plain = of(none)
      expect(after(plain.args, "--secret")).toEqual([])
      expect(after(plain.args, "--add-host")).toEqual([])
      expect(buildSecretNames(plain.env)).toEqual([])
      expect(namesHolding(plain.env, npm)).toEqual([])
      expect(namesHolding(plain.env, greeting)).toEqual([])
      inNoFile(w, npm)
      inNoFile(w, greeting)
    },
    TEST_MS
  )
})

describe("after the number (RB3 B1, B2, RB10)", () => {
  test(
    "a fresh build with secrets that shows a cached step: cache_used, its image removed, nothing recorded, the value nowhere",
    async () => {
      const w = await ready()
      const value = marker("fresh")
      const sent = await deployWith(w, {
        values: { GREETING, [SECRET]: value },
        builds: [{ secrets: [SECRET], fresh: 2 }],
      })
      const [key] = sent.keys as [string]
      w.docker.script({ nextBuilds: [{ cachedStep: true }] })
      const from = w.docker.calls().length
      const { result, events } = await sendThrough(w, w.docker.path, sent.input)
      expect(result).toEqual({
        outcome: "build_failed",
        app: APP,
        sequence: 2,
        build: { key, reason: "cache_used" },
      })
      expect(statesOf(events)).toEqual([
        { event: "build", key, state: "building" },
        { event: "build", key, state: "failed" },
      ])
      const [build] = w.docker.model().builds
      expect(build!.args).toContain("--no-cache")
      expect(after(build!.args, "--secret")).toEqual([
        "id=NPM_TOKEN,env=ZEKNO_BUILD_SECRET_0",
      ])
      expect(after(build!.args, "--add-host")).toHaveLength(1)
      expect(build!.env.ZEKNO_BUILD_SECRET_0).toBe(value)
      const made = w.docker
        .calls()
        .slice(from)
        .map((call) => call.args)
      expect(made).toContain(`image rm ${builtImageName(APP, key)}`)
      expect(made.some((args) => args.startsWith("compose "))).toBe(false)
      expect(
        (stateOf(w.home).builds as Record<string, unknown>)[APP]
      ).toMatchObject({
        images: [],
        deploys: [],
        last: { sequence: 2, outcome: "build_failed", reason: "cache_used" },
      })
      inNoFile(w, value)
      expect(JSON.stringify(events)).not.toContain(value)
    },
    TEST_MS
  )

  test("a sync during the build that removes the member who set the build's secret: the client stopped, team_changed with the team list's version, no up, the value nowhere", async () => {
    const w = await teamWorld()
    const value = marker("team")
    const pack = packOf(project())
    const pieces = sealAll(
      pack.tar,
      w.setup.json!.serverPublicKey as ServerPublicKey
    )
    // Ada signs; Bea set again the app's one live secret, which the build reads.
    const secret = await createSecret({
      trust: w.team.trust,
      serverId: w.serverId,
      app: APP,
      name: "GREETING",
      value,
      version: 2,
      signer: w.bea,
    })
    const { envelope } = await buildDeployV2({
      trust: w.team.trust,
      serverId: w.serverId,
      signer: w.signer,
      previous: 1,
      values: {},
      statements: [secret.envelope],
      builds: [
        dockerfileBuild({ hash: pack.hash, size: pack.tar.length }, pieces, {
          secrets: ["GREETING"],
        }),
      ],
    })
    const key = (payloadOf(envelope).builds as { key: string }[])[0]!.key
    const staged = stagedDeployOf(envelope, 1)
    for (const piece of pieces)
      stagePiece(w.home, APP, staged, piece.fingerprint, piece.sealed)
    w.docker.script({ build: { hang: true } })
    const calls = w.docker.calls().length
    const s = startDeploy(w, w.docker.path, {
      rosters: w.team.rosters,
      envelope,
      records: [secret],
    })
    await waitFor(() => buildUnderWay(w.docker), "the build", 30_000)
    expect(w.docker.model().builds[0]!.env.ZEKNO_BUILD_SECRET_0).toBe(value)

    const without = await withoutMember(w.team, w.signer, "Bea")
    const { json } = await runner(w.home, w.docker.path, "sync", {
      rosters: without.rosters,
    })
    expect(json).toEqual({ outcome: "ok" })
    await waitFor(
      () => w.docker.model().builds[0]!.ended === "stopped",
      "the client's stop",
      10_000
    )
    const { result, events } = await answerOf(s)
    expect((await s.close()).code).toBe(0)
    expect(result).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: {
        key,
        reason: "team_changed",
        team: { version: without.trust.version },
      },
    })
    expect(statesOf(events)).toEqual([
      { event: "build", key, state: "building" },
      { event: "build", key, state: "failed" },
    ])
    const state = stateOf(w.home)
    expect(state.building).toBeNull()
    expect((state.builds as Record<string, unknown>)[APP]).toMatchObject({
      images: [],
      last: { sequence: 2, outcome: "build_failed", reason: "team_changed" },
    })
    expect(
      w.docker
        .calls()
        .slice(calls)
        .some((call) => call.args.startsWith("compose "))
    ).toBe(false)
    expect(
      w.docker.model().images.filter((each) => each.tag.includes(key))
    ).toEqual([])
    expect(holding(w.home, value)).toEqual([])
    expect(holding(w.unpacked, value)).toEqual([])
    expect(JSON.stringify(events)).not.toContain(value)
  }, 90_000)
})
