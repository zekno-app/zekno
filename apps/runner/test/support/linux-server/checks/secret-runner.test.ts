/**
 * `secret-runner.ts` (specs/016-build-from-source, T205): the packs of L12,
 * L13 and L15 as the runner's deploys carry them, the reading step's words
 * among a deploy's build lines, and the printing step's (S2-2 (a)), L14's
 * deploy signed by hand with a
 * credential name, and L15's five deploys, the step each must use and the
 * salts. Pure: no process starts, Docker least of all.
 */
import { describe, expect, test } from "bun:test"
import {
  buildKey,
  buildSalt,
  builtImageName,
  createSigner,
  createTeam,
  generateMemberKeyPair,
  generateServerKeyPair,
  keyIdOf,
  proposeRoster,
  readDeployV2Payload,
  serverIdOf,
  syntaxLinesOf,
  type Build,
  type ListedSecret,
} from "@workspace/core"

import { dockerfileBuild, packOf, sealAll } from "../../code-packs"
import { buildDeployV2, payloadOf } from "../../deploy-v2"
import { inRegistry } from "../build-runs/registry"
import { DIFFERED, MATCHED, PRINTED } from "./secret-checks"
import { saltsShared, saltWords, type SaltSeen } from "./secret-salts"
import { KEEP_RUNNING } from "./reuse-runner"
import {
  CREDENTIAL,
  MARK,
  printedWords,
  printingFiles,
  readingFiles,
  readingSigned,
  SALT_DEPLOYS,
  SALT_ORIGINS,
  saltFiles,
  saltOf,
  SECRET,
  stepReadWords,
  syntaxFiles,
} from "./secret-runner"

const BASE = `busybox@sha256:${"ab".repeat(32)}`
const TOKEN = "0123456789abcdef0123456789abcdef"
const SHA = "cd".repeat(32)
const text = (data: Uint8Array) => new TextDecoder().decode(data)

/** A deploy of `check-x` with one build that reads `secrets` (none when left out), listing `values` as the app's secrets. */
async function deployListing(
  values: Record<string, string>,
  secrets: string[] = []
) {
  const signer = createSigner(generateMemberKeyPair().secretKey)
  const team = await createTeam({ founderName: "Ada", signer })
  const server = generateServerKeyPair()
  const added = await proposeRoster({
    trust: team.trust,
    servers: [{ name: "stand-in", publicKey: server.publicKey }],
    signer,
  })
  const pack = packOf([])
  const pieces = sealAll(pack.tar, server.publicKey)
  const { envelope } = await buildDeployV2({
    trust: added.trust,
    serverId: serverIdOf(server.publicKey),
    signer,
    previous: 0,
    app: "check-x",
    values,
    builds: [
      dockerfileBuild({ hash: pack.hash, size: pack.tar.length }, pieces, {
        secrets,
      }),
    ],
  })
  return { envelope, signer }
}

describe("the packs of L12 and L13", () => {
  test("L12: the step that reads NPM_TOKEN by its hash, kept running", () => {
    const [dockerfile, ...rest] = readingFiles(BASE, SHA, TOKEN)
    expect(rest).toEqual([])
    const lines = text(dockerfile!.data).split("\n")
    expect(lines[0]).toBe(`FROM ${BASE}`)
    expect(lines[1]).toStartWith(`RUN --mount=type=secret,id=${SECRET} `)
    expect(lines[1]).toContain(SHA)
    expect(lines[2]).toBe(KEEP_RUNNING)
  })

  test("L13: a first line # syntax= naming the registry's frontend, the line zekno's H20 rests on (core's syntaxLinesOf)", () => {
    const frontend = inRegistry("check/secret-frontend:1")
    const data = text(syntaxFiles(frontend, BASE, TOKEN)[0]!.data)
    expect(data.split("\n")[0]).toBe(`# syntax=${frontend}`)
    expect(syntaxLinesOf(data)).toEqual([1])
    expect(data).toContain(`--mount=type=secret,id=${SECRET}`)
    expect(data).toEndWith(`${KEEP_RUNNING}\n`)
  })
})

describe("L12's printing step, in the runner's plain form (S2-2 (a))", () => {
  const VALUE = "zekno-l12-0123456789abcdef"
  const name = `#6 [2/2] RUN --mount=type=secret,id=${SECRET} : x && echo "${PRINTED} $(cat /run/secrets/${SECRET})"`

  test("its pack: the step that prints the secret, kept running", () => {
    const [dockerfile, ...rest] = printingFiles(BASE, TOKEN)
    expect(rest).toEqual([])
    const lines = text(dockerfile!.data).split("\n")
    expect(lines[1]).toStartWith(`RUN --mount=type=secret,id=${SECRET} `)
    expect(lines[2]).toBe(KEEP_RUNNING)
  })

  test("the mark in the value's place, the value, or neither; the step's name line, which holds the word, is not read", () => {
    expect(MARK).toBe("[hidden NPM_TOKEN]")
    expect(
      printedWords([name, `#6 0.215 ${PRINTED} ${MARK}`, "#6 DONE 0.3s"], VALUE)
    ).toBe("the build lines held [hidden NPM_TOKEN] in its place")
    const leaked = printedWords([name, `#6 0.215 ${PRINTED} ${VALUE}`], VALUE)
    expect(leaked).toBe("the value reached the build lines")
    expect(leaked).not.toContain(VALUE)
    expect(printedWords([name, `#6 0.215 ${PRINTED} ***`], VALUE)).toBe(
      "the build lines held neither the value nor its mark"
    )
    expect(printedWords([name, "#6 DONE 0.3s"], VALUE)).toBe(
      "the printing step's output was not seen"
    )
  })
})

describe("what the reading step printed, in the runner's plain form", () => {
  test("its own line says matched or differed; its name line, which holds both words, says neither", () => {
    const name = `#5 [2/2] RUN --mount=type=secret,id=${SECRET} : x && if a; then echo ${MATCHED}; else echo ${DIFFERED}; fi`
    expect(stepReadWords([name, `#5 0.215 ${MATCHED}`, "#5 DONE 0.3s"])).toBe(
      "a step read the secret, its value as given"
    )
    expect(stepReadWords([name, `#5 0.215 ${DIFFERED}`])).toBe(
      "a step ran and did not read the value given"
    )
    expect(stepReadWords([name, "#5 DONE 0.3s"])).toBe(
      "the step's output was not seen"
    )
  })
})

describe("L14's deploy signed by hand", () => {
  test("its build reads the name, its key made again with the listing, the Compose text naming it, signed by the member", async () => {
    const { envelope, signer } = await deployListing({ [CREDENTIAL]: "v" })
    const was = (payloadOf(envelope).builds as Build[])[0]!.key
    const signed = readingSigned(envelope, signer, CREDENTIAL)
    const payload = payloadOf(signed.envelope)
    const build = (payload.builds as Build[])[0]!
    expect(build.secrets).toEqual([CREDENTIAL])
    expect(build.key).toBe(signed.key)
    expect(signed.key).toBe(buildKey(build, payload.secrets as ListedSecret[]))
    expect(signed.key).not.toBe(was)
    expect(String(payload.compose)).toContain(
      builtImageName("check-x", signed.key)
    )
    expect(String(payload.compose)).not.toContain(was)
    expect(signed.envelope.signature.keyId).toBe(keyIdOf(signer.publicKey))
  })

  test("core reads it as malformed for the credential name alone: the same change with NPM_TOKEN reads", async () => {
    const credential = await deployListing({ [CREDENTIAL]: "v" })
    const changed = readingSigned(
      credential.envelope,
      credential.signer,
      CREDENTIAL
    )
    const read = readDeployV2Payload(payloadOf(changed.envelope))
    expect(read.ok ? "read" : read.error.code).toBe("malformed")

    const plain = await deployListing({ [SECRET]: "v" })
    const fine = readingSigned(plain.envelope, plain.signer, SECRET)
    expect(readDeployV2Payload(payloadOf(fine.envelope)).ok).toBe(true)
  })

  test("core, which zekno signs with, refuses to sign a build that reads it", async () => {
    await expect(
      deployListing({ [CREDENTIAL]: "v" }, [CREDENTIAL])
    ).rejects.toThrow()
    expect(
      (await deployListing({ [SECRET]: "v" }, [SECRET])).envelope
    ).toBeDefined()
  })

  test("a name the deploy does not list is refused before anything is signed", async () => {
    const { envelope, signer } = await deployListing({ GREETING: "v" })
    expect(() => readingSigned(envelope, signer, CREDENTIAL)).toThrow(
      `the deploy does not list ${CREDENTIAL}`
    )
  })
})

describe("L15's five deploys", () => {
  const uuid = (n: number) => `0000000${n}-0000-4000-8000-000000000000`
  const ran = (n: number, secret = true): SaltSeen => ({
    built: true,
    word: { id: uuid(n), secret },
  })

  test("in their order: set, the same record again, set again, none, another app", () => {
    expect(
      SALT_DEPLOYS.map((each) => [
        each.app,
        each.secret,
        each.value ?? "-",
        each.salt ?? "-",
      ])
    ).toEqual([
      ["a", "set", 1, "A"],
      ["a", "held", 1, "A"],
      ["a", "set", 2, "B"],
      ["a", "none", "-", "-"],
      ["b", "set", 1, "C"],
    ])
    expect(SALT_ORIGINS).toEqual([0, 0, 2, 3, 4])
  })

  test("the second reusing the first's step shares no salt; any other reuse does, and the record says so", () => {
    const expected = [ran(1), ran(1), ran(3), ran(4, false), ran(5)]
    expect(saltsShared(SALT_DEPLOYS, expected)).toBe(false)
    expect(saltWords(SALT_DEPLOYS, expected)).toContain(
      "2. app a, the same record listed again with other code, salt A: cached, the step of build 1"
    )
    for (const shared of [
      [ran(1), ran(1), ran(1), ran(4, false), ran(5)],
      [ran(1), ran(1), ran(3), ran(3), ran(5)],
      [ran(1), ran(1), ran(3), ran(4, false), ran(1)],
    ])
      expect(saltsShared(SALT_DEPLOYS, shared)).toBe(true)
  })

  test("the pack: the same Dockerfile, kept running, with a note that changes the pack and no step", () => {
    const one = saltFiles(BASE, TOKEN, "one")
    const two = saltFiles(BASE, TOKEN, "two")
    expect(one.map((each) => each.name)).toEqual(["Dockerfile", "note.txt"])
    expect(text(one[0]!.data)).toBe(text(two[0]!.data))
    expect(text(one[0]!.data)).toEndWith(`${KEEP_RUNNING}\n`)
    expect(packOf(one).hash).not.toBe(packOf(two).hash)
  })

  test("the salt: core's buildSalt of the app and the listing, none for a build that reads no secret", () => {
    const listed = [{ name: SECRET, hash: "e".repeat(64) }]
    expect(saltOf("check-salt-a", [], listed)).toBeUndefined()
    expect(saltOf("check-salt-a", [SECRET], listed)).toBe(
      buildSalt("check-salt-a", { secrets: [SECRET] }, listed)
    )
    expect(saltOf("check-salt-b", [SECRET], listed)).not.toBe(
      saltOf("check-salt-a", [SECRET], listed)
    )
  })
})
