/**
 * `released-fr083.ts` (specs/016-build-from-source, T164; RB18): the
 * requests runner 0.1.1 is handed, a `version` after each, the reading of
 * its answers, and the order of the sessions, against a stand-in function
 * for the stand-in and runner 0.1.1. Nothing here runs Docker or a runner.
 */
import { describe, expect, test } from "bun:test"
import {
  createSigner,
  createTeam,
  generateMemberKeyPair,
  generateServerKeyPair,
  proposeRoster,
  type ServerPublicKey,
} from "@workspace/core"

import { payloadOf } from "../../deploy-v2"
import type { InStandIn } from "../build-runs/rb7"
import {
  answersOf,
  askedRequests,
  askedText,
  askReleased,
  BUILD_APP,
  buildOf,
  fr083Words,
  MALFORMED,
  OLDER_VERSION,
  UNREAD,
} from "./released-fr083"
import { RUNNER } from "./released-runner"

const server = generateServerKeyPair()

async function context() {
  const signer = createSigner(generateMemberKeyPair().secretKey)
  const team = await createTeam({ founderName: "Ada", signer })
  const added = await proposeRoster({
    trust: team.trust,
    servers: [
      { name: "stand-in", publicKey: server.publicKey as ServerPublicKey },
    ],
    signer,
  })
  return {
    trust: added.trust,
    signer,
    serverId: server.serverId,
    serverKey: server.publicKey,
    rosters: [team.envelope, added.envelope],
  }
}

describe("FR-083 for runner 0.1.1", () => {
  test("the requests: pack with the deploy's envelope and a sealed piece, builds and builder each bare and with input, a version after each", () => {
    const { pieces } = buildOf(server.publicKey)
    const envelope = { payload: "p" } as never
    const asked = askedRequests(envelope, pieces[0]!.sealed)
    expect(asked.map((each) => each.label)).toEqual([
      "pack",
      "builds",
      "builds with apps",
      "builder",
      "builder with usage",
    ])
    expect(asked[0]!.request).toMatchObject({
      command: "pack",
      input: { envelope },
    })
    expect(asked[2]!.request).toEqual({
      command: "builds",
      input: { apps: [BUILD_APP] },
    })
    const lines = askedText(asked).trim().split("\n")
    expect(lines.map((line) => JSON.parse(line).command)).toEqual([
      "pack",
      "version",
      "builds",
      "version",
      "builds",
      "version",
      "builder",
      "version",
      "builder",
      "version",
    ])
    expect(answersOf(asked.slice(0, 2), [UNREAD, OLDER_VERSION, 1])).toEqual([
      { label: "pack", result: UNREAD, version: OLDER_VERSION },
      { label: "builds", result: 1, version: undefined },
    ])
  })

  test("the record's words", () => {
    expect(
      fr083Words({
        deploy: { result: MALFORMED, events: [] },
        asked: [{ label: "pack", result: UNREAD, version: OLDER_VERSION }],
        number: "no number used",
      })
    ).toBe(
      "FR-083: runner 0.1.1 handed a signed deploy with a build entry: refused malformed, no number used; handed pack: refused invalid_request"
    )
  })

  test("askReleased: the deploy with its build alone on a session, then the requests on one more, then status", async () => {
    const texts: string[] = []
    const run: InStandIn = async (args, options) => {
      expect(args).toContain(RUNNER)
      const text =
        options?.stdin !== undefined && "text" in options.stdin
          ? options.stdin.text
          : ""
      texts.push(`${args.at(-1)}:${text}`)
      if (args.at(-1) === "status")
        return { code: 0, stdout: '{"lastSequence":{}}\n', stderr: "" }
      const lines = text.trim().split("\n")
      const results = lines.map((line) =>
        JSON.parse(line).command === "deploy"
          ? MALFORMED
          : JSON.parse(line).command === "version"
            ? OLDER_VERSION
            : UNREAD
      )
      return {
        code: 0,
        stdout: results.map((result) => JSON.stringify({ result })).join("\n"),
        stderr: "",
      }
    }
    const seen = await askReleased(run, await context())
    expect(seen.deploy).toEqual({ result: MALFORMED, events: [] })
    expect(seen.asked.map((each) => [each.result, each.version])).toEqual(
      Array.from({ length: 5 }, () => [UNREAD, OLDER_VERSION])
    )
    expect(seen.number).toBe("no number used")
    expect(texts.map((text) => text.split(":")[0])).toEqual([
      "session",
      "session",
      "status",
    ])
    const deploy = JSON.parse(texts[0]!.slice("session:".length)) as {
      input: { envelope: never }
    }
    const payload = payloadOf(deploy.input.envelope)
    expect(payload).toMatchObject({ app: BUILD_APP, previous: 0 })
    expect((payload.builds as unknown[]).length).toBe(1)
  })
})
