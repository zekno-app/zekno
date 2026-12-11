import { describe, expect, test } from "bun:test"

import { signEnvelope } from "../../src/crypto/envelope"
import {
  applyRosterUpdate,
  createLink,
  createSecretRemoval,
  LIMITS,
  PAYLOAD_TYPES,
  readSignedDeploy,
  teamConfirmationCode,
  trustFoundingRoster,
  verifyDeploy,
  verifyLink,
  verifySecret,
  verifySecretRemoval,
  type Envelope,
} from "../../src/index"
import { propose, publish, setSecret, setup } from "../support/helpers"

const code = (result: { ok: boolean; error?: { code: string } }) =>
  result.ok ? "accepted" : result.error!.code

const bytes = (text: string) => new TextEncoder().encode(text)
const decoded = (envelope: Envelope) =>
  JSON.parse(
    Buffer.from(envelope.payload, "base64url").toString("utf8")
  ) as Record<string, unknown>
/** A team with one admin, one server, and a link the admin signed for web on that server. */
async function linked() {
  const first = await setup()
  const link = await createLink({
    trust: first.trust,
    serverId: first.server.serverId,
    app: "web",
    compose: "deploy/compose.yaml",
    signer: first.founder.signer,
  })
  return { ...first, link }
}

describe("a link: a member's signed statement that a folder deploys one app to one server", () => {
  test("no other kind of signed message is taken as a link, and a link is taken as none of them", async () => {
    const { founder, team, relay, server, trust, link } = await linked()
    const deploy = await publish({
      relay,
      trust,
      server,
      signer: founder.signer,
      sequence: 1,
    })
    const record = await setSecret({
      relay,
      trust,
      server,
      signer: founder.signer,
      name: "DATABASE_URL",
      value: "postgres://demo@db.example/app",
      version: 2,
    })
    const removal = await createSecretRemoval({
      trust,
      serverId: server.serverId,
      app: "web",
      name: "PAYMENTS_KEY",
      version: 2,
      signer: founder.signer,
    })
    const roster = await propose({ trust, signer: founder.signer })
    const genuine: [string, Envelope][] = [
      ["deploy", deploy.envelope],
      ["founding team list", team.envelope],
      ["team list", relay.rosters.at(-1)!],
      ["proposed team list", roster],
      ["secret", record.envelope],
      ["secret removal", removal],
    ]
    // Each, as it is, is refused for its kind; relabelled as a link, its signature no longer matches.
    for (const [kind, envelope] of genuine) {
      expect({ kind, as: code(verifyLink(trust, envelope)) }).toEqual({
        kind,
        as: "wrong_payload_type",
      })
      expect({
        kind,
        relabelled: code(
          verifyLink(trust, { ...envelope, payloadType: PAYLOAD_TYPES.link })
        ),
      }).toEqual({ kind, relabelled: "bad_signature" })
    }

    // A link handed to every other check: refused for its kind, and relabelled, for its signature (or, for a founding list, its code).
    const as = (type: string): Envelope => ({ ...link, payloadType: type })
    const checks: [
      string,
      (envelope: Envelope) => { ok: boolean; error?: { code: string } },
      string,
    ][] = [
      [
        "deploy (runner)",
        (envelope) =>
          verifyDeploy({ envelope, secrets: [], state: server.state }),
        PAYLOAD_TYPES.deploy,
      ],
      [
        "deploy (history)",
        (envelope) => readSignedDeploy({ envelope, trust }),
        PAYLOAD_TYPES.deploy,
      ],
      [
        "team list",
        (envelope) => applyRosterUpdate(trust, envelope),
        PAYLOAD_TYPES.roster,
      ],
      [
        "founding team list",
        (envelope) =>
          trustFoundingRoster(envelope, teamConfirmationCode(trust)),
        PAYLOAD_TYPES.roster,
      ],
      [
        "secret",
        (envelope) =>
          verifySecret({
            record: { envelope, sealed: record.sealed },
            trust,
            serverId: server.serverId,
            app: "web",
          }),
        PAYLOAD_TYPES.secret,
      ],
      [
        "secret removal",
        (envelope) =>
          verifySecretRemoval({
            removal: envelope,
            trust,
            serverId: server.serverId,
            app: "web",
          }),
        PAYLOAD_TYPES.secretRemoval,
      ],
    ]
    for (const [kind, check, type] of checks) {
      expect({ kind, as: code(check(link)) }).toEqual({
        kind,
        as: "wrong_payload_type",
      })
      const relabelled = code(check(as(type)))
      expect({ kind, relabelled }).toEqual({
        kind,
        relabelled:
          kind === "founding team list" ? "code_mismatch" : "bad_signature",
      })
    }

    // A member's signature over one kind's content, made as the other kind, is refused by its content.
    const deployAsLink = await signEnvelope(
      PAYLOAD_TYPES.link,
      Buffer.from(deploy.envelope.payload, "base64url"),
      founder.signer
    )
    expect(code(verifyLink(trust, deployAsLink))).toBe("malformed")
    const linkAsDeploy = await signEnvelope(
      PAYLOAD_TYPES.deploy,
      Buffer.from(link.payload, "base64url"),
      founder.signer
    )
    expect(
      code(
        verifyDeploy({
          envelope: linkAsDeploy,
          secrets: [],
          state: server.state,
        })
      )
    ).toBe("malformed")
    expect(code(readSignedDeploy({ envelope: linkAsDeploy, trust }))).toBe(
      "malformed"
    )
  })

  test("an oversized or malformed envelope is refused without throwing", async () => {
    const { founder, server, trust, link } = await linked()
    const sign = (text: string | Uint8Array) =>
      signEnvelope(
        PAYLOAD_TYPES.link,
        typeof text === "string" ? bytes(text) : text,
        founder.signer
      )
    const content = decoded(link)
    const inputs: [string, unknown, string][] = [
      ["null", null, "malformed"],
      ["undefined", undefined, "malformed"],
      ["a number", 1, "malformed"],
      ["text", "zekno.link.v1", "malformed"],
      ["an array", [link], "malformed"],
      ["an empty object", {}, "malformed"],
      ["a field more", { ...link, note: "hello" }, "malformed"],
      [
        "a signature with a field more",
        { ...link, signature: { ...link.signature, extra: true } },
        "malformed",
      ],
      [
        "a payload that is not base64url",
        { ...link, payload: "not base64url!" },
        "malformed",
      ],
      [
        "a payload past the limit",
        { ...link, payload: "A".repeat(LIMITS.payloadBytes * 2) },
        "too_large",
      ],
      [
        "a payload past the limit, in an envelope of the wrong shape",
        { payload: "A".repeat(LIMITS.payloadBytes * 2) },
        "too_large",
      ],
      ["not JSON", await sign("{not json"), "malformed"],
      [
        "not UTF-8",
        await sign(new Uint8Array([0xff, 0xfe, 0xfd])),
        "malformed",
      ],
      [
        "another version",
        await sign(JSON.stringify({ ...content, v: 2 })),
        "unsupported_version",
      ],
      [
        "a field more, signed",
        await sign(JSON.stringify({ ...content, folder: "/home/ada/shop" })),
        "malformed",
      ],
      [
        "a field missing",
        await sign(JSON.stringify({ ...content, compose: undefined })),
        "malformed",
      ],
      [
        "an app outside the pattern",
        await sign(JSON.stringify({ ...content, app: "../etc" })),
        "malformed",
      ],
      [
        "a Compose path with a control character",
        await sign(JSON.stringify({ ...content, compose: "compose\n.yaml" })),
        "malformed",
      ],
      [
        "a Compose path with a direction override",
        await sign(
          JSON.stringify({ ...content, compose: "\u202elmay.esopmoc" })
        ),
        "malformed",
      ],
      [
        "a Compose path with a lone surrogate",
        await sign(JSON.stringify({ ...content, compose: "\ud800.yaml" })),
        "malformed",
      ],
      [
        "a Compose path of 256 characters",
        await sign(JSON.stringify({ ...content, compose: "c".repeat(256) })),
        "malformed",
      ],
      [
        "an empty Compose path",
        await sign(JSON.stringify({ ...content, compose: "" })),
        "malformed",
      ],
      [
        "a prototype field",
        await sign(
          `{"v":1,"teamId":"${trust.teamId}","serverId":"${server.serverId}","app":"web","compose":"c","__proto__":{"x":1}}`
        ),
        "malformed",
      ],
    ]
    for (const [what, input, expected] of inputs) {
      let result
      expect(() => (result = verifyLink(trust, input))).not.toThrow()
      expect({ what, result: code(result!) }).toEqual({
        what,
        result: expected,
      })
    }
    // The longest Compose path allowed is taken.
    const longest = await sign(
      JSON.stringify({
        ...content,
        compose: "c".repeat(LIMITS.linkComposeLength),
      })
    )
    expect(code(verifyLink(trust, longest))).toBe("accepted")
  })
})
