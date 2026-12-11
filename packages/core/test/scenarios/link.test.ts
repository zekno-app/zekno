import { describe, expect, test } from "bun:test"

import { signEnvelope } from "../../src/crypto/envelope"
import {
  createLink,
  PAYLOAD_TYPES,
  verifyLink,
  type Envelope,
  type TeamTrust,
} from "../../src/index"
import {
  addServer,
  catchUp,
  changeTeam,
  overTheWire,
  person,
  setup,
} from "../support/helpers"

const code = (result: { ok: boolean; error?: { code: string } }) =>
  result.ok ? "accepted" : result.error!.code

const bytes = (text: string) => new TextEncoder().encode(text)
const decoded = (envelope: Envelope) =>
  JSON.parse(
    Buffer.from(envelope.payload, "base64url").toString("utf8")
  ) as Record<string, unknown>
const encoded = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url")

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
  test("a member's link verifies and names who signed it; a deployer's does too; the same content gives the same bytes", async () => {
    const { founder, relay, server, trust, link } = await linked()
    expect(link.payloadType).toBe("zekno.link.v1")
    expect(decoded(link)).toEqual({
      v: 1,
      teamId: trust.teamId,
      serverId: server.serverId,
      app: "web",
      compose: "deploy/compose.yaml",
    })
    const verified = verifyLink(trust, overTheWire(link))
    expect(verified).toEqual({
      ok: true,
      value: {
        serverId: server.serverId,
        app: "web",
        compose: "deploy/compose.yaml",
        signer: { name: "Ada", publicKey: founder.publicKey, role: "admin" },
      },
    })
    // Signed again, the same content gives the same envelope, byte for byte.
    expect(
      await createLink({
        trust,
        serverId: server.serverId,
        app: "web",
        compose: "deploy/compose.yaml",
        signer: founder.signer,
      })
    ).toEqual(link)

    const grace = person("Grace")
    const withGrace = await changeTeam({
      relay,
      trust,
      signer: founder.signer,
      members: [
        ...trust.members,
        { name: "Grace", publicKey: grace.publicKey, role: "deployer" },
      ],
    })
    const hers = await createLink({
      trust: withGrace,
      serverId: server.serverId,
      app: "api",
      compose: "compose.yaml",
      signer: grace.signer,
    })
    expect(verifyLink(withGrace, hers)).toMatchObject({
      ok: true,
      value: { app: "api", signer: { name: "Grace", role: "deployer" } },
    })
    // A later team list that keeps its signer and its server does not change it.
    const { trust: later } = await addServer({
      relay,
      trust: withGrace,
      admin: founder.signer,
      name: "prod-2",
    })
    expect(code(verifyLink(later, link))).toBe("accepted")
    expect(code(verifyLink(later, hers))).toBe("accepted")
  })

  test("another team's link is refused, also when it names our server", async () => {
    const ours = await linked()
    const theirs = await setup("Mallory")
    // Mallory lists our server in her own team and signs a link to it.
    const theirTrust = await changeTeam({
      relay: theirs.relay,
      trust: theirs.trust,
      signer: theirs.founder.signer,
      servers: [
        ...theirs.trust.servers,
        { name: "victim", publicKey: ours.server.publicKey },
      ],
    })
    const forged = await createLink({
      trust: theirTrust,
      serverId: ours.server.serverId,
      app: "web",
      compose: "compose.yaml",
      signer: theirs.founder.signer,
    })
    expect(code(verifyLink(ours.trust, forged))).toBe("unknown_signer")
    // Her link names her team's id: a team list of ours that counted her key would still not take it.
    // (A link is bound to its team by the team's id only: one she signed for our team, as a member of it, would count.)
    expect(
      code(verifyLink({ ...ours.trust, members: theirTrust.members }, forged))
    ).toBe("wrong_team")
    // And ours means nothing to her team.
    expect(code(verifyLink(theirTrust, ours.link))).toBe("unknown_signer")
  })

  test("a removed member's link stops counting, and so does a link to a server taken off the list", async () => {
    const { founder, relay, server, trust } = await setup()
    const grace = person("Grace")
    const withGrace = await changeTeam({
      relay,
      trust,
      signer: founder.signer,
      members: [
        ...trust.members,
        { name: "Grace", publicKey: grace.publicKey, role: "deployer" },
      ],
    })
    const hers = await createLink({
      trust: withGrace,
      serverId: server.serverId,
      app: "web",
      compose: "compose.yaml",
      signer: grace.signer,
    })
    expect(code(verifyLink(withGrace, hers))).toBe("accepted")
    const without = await changeTeam({
      relay,
      trust: withGrace,
      signer: founder.signer,
      members: trust.members,
    })
    expect(code(verifyLink(without, hers))).toBe("unknown_signer")

    const { server: second, trust: two } = await addServer({
      relay,
      trust: without,
      admin: founder.signer,
      name: "prod-2",
    })
    catchUp(server, relay)
    const toSecond = await createLink({
      trust: two,
      serverId: second.serverId,
      app: "web",
      compose: "compose.yaml",
      signer: founder.signer,
    })
    expect(code(verifyLink(two, toSecond))).toBe("accepted")
    const fewer = await changeTeam({
      relay,
      trust: two,
      signer: founder.signer,
      servers: two.servers.filter(
        (entry) => entry.serverId !== second.serverId
      ),
    })
    expect(code(verifyLink(fewer, toSecond))).toBe("unknown_server")
  })

  test("a changed payload, signature or signer is refused", async () => {
    const { relay, founder, trust, link } = await linked()
    const grace = person("Grace")
    const withGrace = await changeTeam({
      relay,
      trust,
      signer: founder.signer,
      members: [
        ...trust.members,
        { name: "Grace", publicKey: grace.publicKey, role: "admin" },
      ],
    })
    const graceKeyId = (
      await createLink({
        trust: withGrace,
        serverId: trust.servers[0]!.serverId,
        app: "web",
        compose: "compose.yaml",
        signer: grace.signer,
      })
    ).signature.keyId
    // Another last character: one the original does not end with.
    const otherEnd = (text: string) =>
      text.replace(/.$/, (last) => (last === "0" ? "1" : "0"))
    for (const field of ["app", "compose", "serverId", "teamId"] as const) {
      const changed = {
        ...decoded(link),
        [field]:
          field === "app"
            ? "api"
            : field === "compose"
              ? "other.yaml"
              : otherEnd(String(decoded(link)[field])),
      }
      expect({
        field,
        result: code(
          verifyLink(withGrace, { ...link, payload: encoded(changed) })
        ),
      }).toEqual({ field, result: "bad_signature" })
    }
    const sig = Buffer.from(link.signature.sig, "base64url")
    sig[10] = sig[10]! ^ 1
    expect(
      code(
        verifyLink(trust, {
          ...link,
          signature: { ...link.signature, sig: sig.toString("base64url") },
        })
      )
    ).toBe("bad_signature")
    // Ada's signature presented as Grace's.
    expect(
      code(
        verifyLink(withGrace, {
          ...link,
          signature: { ...link.signature, keyId: graceKeyId },
        })
      )
    ).toBe("bad_signature")
    expect(code(verifyLink(withGrace, link))).toBe("accepted")
  })

  test("a link is made only by a member, for a server of the team, with a valid app and Compose path", async () => {
    const { founder, server, trust } = await setup()
    const base = {
      trust,
      serverId: server.serverId,
      app: "web",
      compose: "compose.yaml",
      signer: founder.signer,
    }
    const stranger = person("Mallory")
    await expect(
      createLink({ ...base, signer: stranger.signer })
    ).rejects.toMatchObject({ code: "not_member" })
    await expect(
      createLink({ ...base, serverId: `srv_${"0".repeat(32)}` })
    ).rejects.toMatchObject({ code: "unknown_server" })
    for (const change of [
      { app: "Web App" },
      { app: "" },
      { compose: "" },
      { compose: "a\u0000b" },
      { compose: "\u202ecompose" },
      { compose: "c".repeat(256) },
    ]) {
      await expect(createLink({ ...base, ...change })).rejects.toMatchObject({
        code: "invalid_argument",
      })
    }
    await expect(
      createLink({ ...base, trust: { ...trust, teamId: "nope" } as TeamTrust })
    ).rejects.toMatchObject({ code: "invalid_argument" })
  })

  test("a Compose path that could leave the folder is neither made nor taken: absolute, a backslash, empty, a `.` or `..` part", async () => {
    const { founder, server, trust, link } = await linked()
    const base = {
      trust,
      serverId: server.serverId,
      app: "web",
      signer: founder.signer,
    }
    const sign = (compose: string) =>
      signEnvelope(
        PAYLOAD_TYPES.link,
        bytes(JSON.stringify({ ...decoded(link), compose })),
        founder.signer
      )
    const leaving = [
      "/etc/compose.yaml",
      "/",
      "../../etc/compose.yaml",
      "..",
      "deploy/../../compose.yaml",
      "deploy/..",
      "..\\x.yaml",
      "deploy\\compose.yaml",
      "",
      ".",
      "./compose.yaml",
      "deploy/./compose.yaml",
      "deploy/.",
    ]
    for (const compose of leaving) {
      await expect(createLink({ ...base, compose })).rejects.toMatchObject({
        code: "invalid_argument",
      })
      expect({
        compose,
        verified: code(verifyLink(trust, await sign(compose))),
      }).toEqual({ compose, verified: "malformed" })
    }
    // A name that only starts or ends with dots is a name, not a step up or a step in place.
    for (const compose of [
      "deploy/compose.yaml",
      ".compose.yaml",
      "..compose.yaml",
      "compose.yaml..",
      "deploy/.hidden/c.yaml",
      "a..b/c.yaml",
    ]) {
      expect({
        compose,
        made: code(verifyLink(trust, await createLink({ ...base, compose }))),
      }).toEqual({ compose, made: "accepted" })
      expect({
        compose,
        verified: code(verifyLink(trust, await sign(compose))),
      }).toEqual({ compose, verified: "accepted" })
    }
  })
})
