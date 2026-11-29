/**
 * A rollback to a deploy whose build read a named secret
 * (specs/016-build-from-source, step 1b; contracts/cli.md CL7 step 10, CL8;
 * FR-064a; quickstart.md US12, "NPM_TOKEN set again, then … A rollback to a
 * deploy whose build read it: G45; after zekno secret rm: G46"; tasks T201):
 * the build's key took that secret's listed fingerprint, so once the
 * listing is made a secret set again since stops it with G45 and one
 * removed with G46, before anything is signed, exit status 1. With the
 * secret as it was, the rollback signs the build again as it was.
 *
 * Lines are checked by their id and values, and said in their rows' words
 * (T203; test/shared/build-secrets-words.test.ts pins them). Against this
 * repository's runner with the stand-in Docker; `builder`,
 * `builds` (with `check`, every key kept) and `deploy` answered as CO12
 * gives them. A temporary `ZEKNO_HOME` and `memoryKeyStore()`.
 */
import { describe, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"

import type { Envelope } from "@workspace/core"

import { agree } from "../../src/profile/agreed"
import { exitStatusOf, lineText } from "../../src/shared/build-lines"
import {
  answer,
  built,
  folderWith,
  keeps,
  type Machine,
  scriptedRunner,
  signedOf,
  WHERE,
} from "../support/build-events"
import {
  builderAnswer,
  payloadOf,
  standInSessions,
} from "../support/build-session"
import { serverIdOf } from "../support/helpers"

async function setSecret(m: Machine, name: string) {
  m.typing(`marker-${randomUUID()}`)
  expect(await m.zekno("secret", "set", name, ...WHERE)).toBe(0)
}

/**
 * The stand-in server: it can build, keeps every image a rollback asks
 * about, starts each deploy, and reports the last one as the app's number.
 */
function stand(m: Machine) {
  let last = 0
  const numbers = standInSessions(m.deps, {
    rewrite: {
      status: (result) => {
        const status = result as { lastSequence: Record<string, number> }
        return {
          ...status,
          lastSequence: { ...status.lastSequence, shop: last },
        }
      },
    },
  })
  const script = scriptedRunner(m.deps, {
    builder: () => [{ result: builderAnswer() }],
    builds: (input) => {
      const { check } = input as { check?: string[] }
      const app = keeps(last === 0 ? null : last).apps.shop!
      const kept = Object.fromEntries((check ?? []).map((key) => [key, "kept"]))
      return [
        {
          result: {
            apps: { shop: check === undefined ? app : { ...app, check: kept } },
          },
        },
      ]
    },
    deploy: (input) => {
      const signed = signedOf(input)
      last = signed.sequence
      return [answer(signed, { outcome: "started" })]
    },
  })
  return {
    deploys: () =>
      script
        .inputs("deploy")
        .map((each) => payloadOf((each as { envelope: Envelope }).envelope)),
    restore: () => {
      script.restore()
      numbers.restore()
    },
  }
}

/** Deploys 1 and 2 of `web`, whose build reads NPM_TOKEN, the second with another Dockerfile. */
async function twoDeploys() {
  const m = await folderWith({ web: built({ secrets: ["NPM_TOKEN"] }) })
  await setSecret(m, "NPM_TOKEN")
  agree(m.home, "secrets", {
    server: serverIdOf(m),
    app: "shop",
    service: "web",
    name: "NPM_TOKEN",
  })
  const s = stand(m)
  expect(await m.zekno("deploy", ...WHERE)).toBe(0)
  await Bun.write(`${m.project}/Dockerfile`, "FROM alpine:3.21\nCOPY . /app\n")
  expect(await m.zekno("deploy", ...WHERE)).toBe(0)
  expect(s.deploys().map((payload) => payload.previous)).toEqual([0, 1])
  return { m, s }
}

/** `zekno rollback --to 1`, with what it said on standard error. */
async function rollbackToOne(m: Machine) {
  m.err.length = 0
  const code = await m.zekno("rollback", "--to", "1", ...WHERE)
  return { code, err: [...m.err] }
}

describe("a rollback to a deploy whose build read a secret (FR-064a)", () => {
  test("the secret as it was: the build signed again as it was, the same key", async () => {
    const { m, s } = await twoDeploys()
    const done = await rollbackToOne(m)
    expect(done.code).toBe(0)
    const [first, , third] = s.deploys()
    expect(third!.builds).toEqual(first!.builds)
  }, 90_000)

  test("G45: set again since, found before signing; exit status 1, nothing signed", async () => {
    const { m, s } = await twoDeploys()
    await setSecret(m, "NPM_TOKEN")
    const done = await rollbackToOne(m)
    expect(done.code).toBe(1)
    expect(done.err.at(-1)).toBe(
      lineText({
        id: "G45",
        secret: "NPM_TOKEN",
        deploy: 1,
        app: "shop",
        server: "dev",
      })
    )
    expect(done.err.at(-1)).toBe(
      "NPM_TOKEN was set again after deploy 1 of shop was built, so dev cannot reuse that build. To go back to it, deploy that code again from a checkout. Nothing was signed."
    )
    expect(s.deploys()).toHaveLength(2)
    expect(exitStatusOf("G45")).toBe(1)
  }, 90_000)

  test("G46: removed since with zekno secret rm, found before signing; exit status 1, nothing signed", async () => {
    const { m, s } = await twoDeploys()
    expect(await m.zekno("secret", "rm", "NPM_TOKEN", ...WHERE)).toBe(0)
    const done = await rollbackToOne(m)
    expect(done.code).toBe(1)
    expect(done.err.at(-1)).toBe(
      lineText({
        id: "G46",
        secret: "NPM_TOKEN",
        deploy: 1,
        app: "shop",
        server: "dev",
      })
    )
    expect(done.err.at(-1)).toBe(
      "NPM_TOKEN was removed after deploy 1 of shop was built, so dev cannot reuse that build. To go back to it, deploy that code again from a checkout. Nothing was signed."
    )
    expect(s.deploys()).toHaveLength(2)
    expect(exitStatusOf("G46")).toBe(1)
  }, 90_000)

  test("a secret of the app the build does not read, set again since, does not stop it", async () => {
    const { m, s } = await twoDeploys()
    await setSecret(m, "DATABASE_URL")
    const done = await rollbackToOne(m)
    expect(done.code).toBe(0)
    expect(s.deploys()).toHaveLength(3)
  }, 90_000)
})
