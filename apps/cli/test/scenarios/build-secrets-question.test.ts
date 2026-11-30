/**
 * The question for a build secret (specs/016-build-from-source, step 1b;
 * contracts/cli.md CL5, "The questions" and "Kept answers"; data-model.md,
 * `agreed.json`'s kind `secrets`; FR-037f; tasks T202): H4, once for each
 * secret, service, app and server, asked after the summary and before the
 * session opens, its line holding the base images of that build named
 * without a digest (H4a); a yes kept in `agreed.json` as its own kind; No,
 * Esc or Ctrl-C B25's forms (H6); with no terminal and no earlier yes H9,
 * exit status 1, nothing signed; `--yes` never writes it; in the app, the
 * question after B24 and B26, its yes kept as at a terminal (J12).
 *
 * H4 is asked in its words with its block under it, H4a for each image and
 * H5 dim (T203; test/ui/ink/build-secrets-question.test.tsx draws it at a
 * terminal). Against this repository's runner with the stand-in Docker,
 * `builder`, `builds` and `deploy` answered as CO12 gives them. A temporary
 * `ZEKNO_HOME` and `memoryKeyStore()`, never the real keychain.
 */
import { describe, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { agreeTo, nextBuildQuestion } from "../../src/app/effects/deploy-build"
import { secretQuestion } from "../../src/asking/build-yes"
import { NOTHING_DONE } from "../../src/cli/errors"
import { prepareDeploy } from "../../src/ops/deploy"
import { agree, readAgreed } from "../../src/profile/agreed"
import { exitStatusOf, lineText } from "../../src/shared/build-lines"
import {
  answer,
  built,
  folderWith,
  type Machine,
  server,
  WHERE,
} from "../support/build-events"
import { answering, serverIdOf } from "../support/helpers"

/** A pinned base image: no H4a for it. */
const PINNED = `alpine:3.20@sha256:${"a".repeat(64)}`

async function setSecret(m: Machine, name: string) {
  m.typing(`marker-${randomUUID()}`)
  expect(await m.zekno("secret", "set", name, ...WHERE)).toBe(0)
}

/** A folder whose settings file came with it, building the services named, each reading `secrets`. */
async function reading(
  services: string[] = ["web"],
  dockerfile = "FROM node:22-slim\nCOPY . /app\n",
  secrets = ["NPM_TOKEN"]
): Promise<Machine> {
  const m = await folderWith(
    Object.fromEntries(services.map((name) => [name, built({ secrets })])),
    { Dockerfile: dockerfile }
  )
  for (const name of secrets) await setSecret(m, name)
  return m
}

/** The stand-in: it can build, keeps nothing, starts each deploy, and reports the last as the app's number. */
function stand(m: Machine) {
  let last = 0
  return server(
    m,
    (signed) => {
      last = signed.sequence
      return [answer(signed, { outcome: "started" })]
    },
    { number: () => last }
  )
}

/** H4 as said for `service` and NPM_TOKEN, the build starting from node:22-slim by tag. */
const asking = (service: string, images = ["node:22-slim"]) =>
  lineText(secretQuestion({ service, secret: "NPM_TOKEN", images, taken: [] }))

/** The entry a yes keeps (data-model.md, kind `secrets`). */
const entry = (m: Machine, service: string, name = "NPM_TOKEN") => ({
  server: serverIdOf(m),
  app: "shop",
  service,
  name,
})

const agreedFile = (m: Machine) => join(m.home, "agreed.json")

describe("at a terminal", () => {
  test("H4 after B24, once for the secret, service, app and server; its yes kept, and not asked again", async () => {
    const m = await reading()
    const s = stand(m)
    const first = answering(m, [{ yes: true }, { yes: true }])
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    expect(first.asked.map(({ question }) => question)).toEqual([
      first.asked[0]!.question,
      asking("web"),
    ])
    // H4 in its words, its block under it: H4a for the base image named by tag, then H5 dim (board `BuildSecrets`).
    expect(first.asked[1]).toEqual({
      kind: "confirm",
      question:
        "Give NPM_TOKEN to the build of web? A build that reads a secret and reaches the internet can send it anywhere, and no signature prevents it.",
      under: [
        "It starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN during the build.",
        "(dim) zekno asks once on this machine for each secret, service, app and server.",
      ],
    })
    expect(first.asked[0]!.under).toBeUndefined()
    expect(readAgreed(m.home).secrets).toEqual([entry(m, "web")])
    expect(s.inputs("deploy")).toHaveLength(1)

    const second = answering(m, [])
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    expect(second.asked).toEqual([])
    expect(s.inputs("deploy")).toHaveLength(2)
    expect(readAgreed(m.home).secrets).toEqual([entry(m, "web")])
  }, 90_000)

  test("H4's line names each base image of that build named without a digest (H4a), and none that is pinned", async () => {
    const m = await reading(
      ["web"],
      `FROM node:22-slim AS deps\nFROM ${PINNED}\nCOPY --from=deps /x /x\n`
    )
    const plan = await prepareDeploy(m.deps, { app: "shop", server: "dev" })
    expect(plan.build!.secrets).toEqual([
      {
        service: "web",
        secret: "NPM_TOKEN",
        images: ["node:22-slim"],
        taken: [],
      },
    ])
    plan.build!.run.remove()
    const pinned = await reading(["web"], `FROM ${PINNED}\nCOPY . /app\n`)
    const none = await prepareDeploy(pinned.deps, {
      app: "shop",
      server: "dev",
    })
    expect(none.build!.secrets[0]!.images).toEqual([])
    none.build!.run.remove()
  }, 60_000)

  test("S2-1: the review's probe, a base by digest and two images taken in by tag; both reach H4's block and H3 (a)", async () => {
    const m = await reading(
      ["web"],
      `FROM ${PINNED}\nCOPY --from=docker.io/acme/tools:1.0 /bin/install /usr/local/bin/install\nRUN --mount=from=docker.io/acme/helper:latest,target=/h --mount=type=secret,id=NPM_TOKEN /h/run.sh && install\n`
    )
    const plan = await prepareDeploy(m.deps, { app: "shop", server: "dev" })
    const taken = [
      { image: "docker.io/acme/tools:1.0", use: "copy" as const },
      { image: "docker.io/acme/helper:latest", use: "mount" as const },
    ]
    expect(plan.build!.secrets).toEqual([
      { service: "web", secret: "NPM_TOKEN", images: [], taken },
    ])
    expect(secretQuestion(plan.build!.secrets[0]!).taken).toEqual(taken)
    expect(
      plan.build!.facts.warnings.filter((line) => line.id === "H3")
    ).toEqual(
      taken.map((each) => ({
        id: "H3",
        service: "web",
        secrets: ["NPM_TOKEN"],
        ...each,
      }))
    )
    plan.build!.run.remove()
  }, 60_000)

  test("asked again for another service, even one that shares the build, and for each secret", async () => {
    const m = await reading(["web", "worker"], undefined, [
      "NPM_TOKEN",
      "SENTRY_AUTH",
    ])
    agree(m.home, "secrets", entry(m, "web"))
    // A yes of another app, or of another server, is not this one's.
    agree(m.home, "secrets", { ...entry(m, "web", "SENTRY_AUTH"), app: "blog" })
    agree(m.home, "secrets", {
      ...entry(m, "worker"),
      server: `srv_${"0".repeat(32)}`,
    })
    stand(m)
    const said = answering(m, [
      { yes: true },
      { yes: true },
      { yes: true },
      { yes: true },
    ])
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    const question = (service: string, secret: string) =>
      lineText(
        secretQuestion({ service, secret, images: ["node:22-slim"], taken: [] })
      )
    expect(said.asked.slice(1).map(({ question: q }) => q)).toEqual([
      question("web", "SENTRY_AUTH"),
      question("worker", "NPM_TOKEN"),
      question("worker", "SENTRY_AUTH"),
    ])
    const kept = readAgreed(m.home).secrets.filter(
      (each) => each.app === "shop" && each.server === serverIdOf(m)
    )
    expect(kept).toHaveLength(4)
  }, 90_000)

  test("H6: No, or Esc, leaves with B25's form before any connection; nothing kept, nothing signed", async () => {
    for (const no of [{ yes: false }, "leave"] as const) {
      const m = await reading()
      const s = stand(m)
      answering(m, [{ yes: true }, no])
      m.err.length = 0
      expect(await m.zekno("deploy", ...WHERE)).toBe(1)
      expect(m.err).toEqual([NOTHING_DONE])
      expect(s.asked).toEqual([])
      expect(readAgreed(m.home).secrets).toEqual([])
    }
  }, 90_000)
})

describe("with no terminal", () => {
  test("H9 with no earlier yes, exit status 1, before any connection; nothing written", async () => {
    const m = await reading()
    const s = stand(m)
    m.err.length = 0
    expect(await m.zekno("deploy", ...WHERE)).toBe(1)
    expect(m.err.at(-1)).toBe(
      lineText({ id: "H9", service: "web", secret: "NPM_TOKEN" })
    )
    // On one line of standard error, its command in backticks (board `BuildSecrets`).
    expect(m.err.at(-1)).toBe(
      "The build of web reads NPM_TOKEN, and no one said yes to that on this machine. Run `zekno deploy` once at a terminal to answer. Nothing was signed."
    )
    expect(s.asked).toEqual([])
    expect(existsSync(agreedFile(m))).toBe(false)
    expect(exitStatusOf("H9")).toBe(1)
  }, 60_000)

  test("a yes given at a terminal holds with no terminal", async () => {
    const m = await reading()
    const s = stand(m)
    answering(m, [{ yes: true }, { yes: true }])
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    m.deps.ui = { ...m.deps.ui, asks: false }
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    expect(s.inputs("deploy")).toHaveLength(2)
  }, 90_000)

  test("--yes writes nothing: H9 still, and agreed.json as it was", async () => {
    const m = await reading()
    stand(m)
    expect(await m.zekno("deploy", ...WHERE, "--yes")).toBe(1)
    expect(m.lastErr()).toBe(
      lineText({ id: "H9", service: "web", secret: "NPM_TOKEN" })
    )
    expect(existsSync(agreedFile(m))).toBe(false)
    agree(m.home, "secrets", { ...entry(m, "web"), app: "blog" })
    const before = readFileSync(agreedFile(m))
    expect(await m.zekno("deploy", ...WHERE, "--yes")).toBe(1)
    expect(readFileSync(agreedFile(m))).toEqual(before)
  }, 60_000)

  test("a damaged agreed.json counts as empty: H9 again", async () => {
    const m = await reading()
    agree(m.home, "secrets", entry(m, "web"))
    writeFileSync(agreedFile(m), "{ not json")
    stand(m)
    expect(await m.zekno("deploy", ...WHERE)).toBe(1)
    expect(m.lastErr()).toBe(
      lineText({ id: "H9", service: "web", secret: "NPM_TOKEN" })
    )
  }, 60_000)
})

describe("in the app (J12)", () => {
  test("H4 is the next question once B24 is kept; its yes kept as at a terminal, then none is left", async () => {
    const m = await reading()
    const plan = () => prepareDeploy(m.deps, { app: "shop", server: "dev" })
    let planned = await plan()
    const folder = nextBuildQuestion(planned)!
    expect(folder.line.id).toBe("B24")
    agreeTo(m.home, folder)
    planned.build!.run.remove()
    planned = await plan()
    const secret = nextBuildQuestion(planned)!
    expect(secret).toEqual({
      line: secretQuestion(planned.build!.secrets[0]!),
      agreed: { kind: "secrets", entry: entry(m, "web") },
    })
    agreeTo(m.home, secret)
    expect(readAgreed(m.home).secrets).toEqual([entry(m, "web")])
    planned.build!.run.remove()
    planned = await plan()
    expect(nextBuildQuestion(planned)).toBeUndefined()
    planned.build!.run.remove()
  }, 60_000)
})
