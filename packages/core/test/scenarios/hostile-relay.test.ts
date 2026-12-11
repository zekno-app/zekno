import { describe, expect, test } from "bun:test"

import {
  createDeploy,
  createSecret,
  generateServerKeyPair,
  verifyDeploy,
} from "../../src/index"
import {
  addServer,
  catchUp,
  changeTeam,
  person,
  publish,
  setSecret,
  setup,
} from "../support/helpers"

function refusal(result: { ok: boolean; error?: { code: string } }) {
  return result.ok ? "accepted" : result.error!.code
}

describe("User Story 2: a breached relay cannot replay, redirect or swap anything", () => {
  test("a genuine old deploy is refused as a replay", async () => {
    const { founder, relay, server, trust } = await setup()
    let state = server.state
    for (const sequence of [3, 4, 5]) {
      const deploy = await publish({
        relay,
        trust,
        server,
        signer: founder.signer,
        sequence,
      })
      const verified = verifyDeploy({ ...deploy, state })
      if (!verified.ok) throw new Error("expected acceptance")
      state = verified.value.nextState
    }
    expect(state.lastSequence).toEqual({ web: 5 })

    // The attacker re-sends deploys 3 and 5, both validly signed.
    expect(refusal(verifyDeploy({ ...relay.deploys[0]!, state }))).toBe(
      "replayed"
    )
    expect(refusal(verifyDeploy({ ...relay.deploys[2]!, state }))).toBe(
      "replayed"
    )
  })

  test("a rollback is a new signed deploy with the next number", async () => {
    const { founder, relay, server, trust } = await setup()
    const first = await publish({
      relay,
      trust,
      server,
      signer: founder.signer,
      sequence: 1,
      compose: "services: { web: { image: example/web:1 } }\n",
    })
    const second = await publish({
      relay,
      trust,
      server,
      signer: founder.signer,
      sequence: 2,
      compose: "services: { web: { image: example/web:2 } }\n",
    })
    let state = server.state
    for (const deploy of [first, second]) {
      const verified = verifyDeploy({ ...deploy, state })
      if (!verified.ok) throw new Error("expected acceptance")
      state = verified.value.nextState
    }

    const rollback = await publish({
      relay,
      trust,
      server,
      signer: founder.signer,
      sequence: 3,
      compose: "services: { web: { image: example/web:1 } }\n",
    })
    const verified = verifyDeploy({ ...rollback, state })
    expect(verified.ok).toBe(true)
    if (verified.ok)
      expect(verified.value.deploy.compose).toContain("example/web:1")
  })

  test("numbers are tracked per app", async () => {
    const { founder, relay, server, trust } = await setup()
    const web = await publish({
      relay,
      trust,
      server,
      signer: founder.signer,
      sequence: 7,
      app: "web",
    })
    const accepted = verifyDeploy({ ...web, state: server.state })
    if (!accepted.ok) throw new Error("expected acceptance")
    const worker = await publish({
      relay,
      trust,
      server,
      signer: founder.signer,
      sequence: 1,
      app: "worker",
    })
    expect(
      refusal(verifyDeploy({ ...worker, state: accepted.value.nextState }))
    ).toBe("accepted")
  })

  test("a deploy signed for server A is refused by server B of the same team", async () => {
    const first = await setup()
    const { founder, relay, server: serverA } = first
    const { server: serverB, trust } = await addServer({
      relay,
      trust: first.trust,
      admin: founder.signer,
      name: "prod-2",
    })
    catchUp(serverA, relay)
    const forA = await publish({
      relay,
      trust,
      server: serverA,
      signer: founder.signer,
      sequence: 1,
    })

    expect(refusal(verifyDeploy({ ...forA, state: serverB.state }))).toBe(
      "wrong_server"
    )
    expect(refusal(verifyDeploy({ ...forA, state: serverA.state }))).toBe(
      "accepted"
    )
  })

  test("a deploy from another team is refused", async () => {
    const ours = await setup("Ada")
    const theirs = await setup("Mallory")
    // Mallory lists our server in her own team and signs a deploy addressed to it.
    const theirTrust = await changeTeam({
      relay: theirs.relay,
      trust: theirs.trust,
      signer: theirs.founder.signer,
      servers: [
        ...theirs.trust.servers,
        { name: "victim", publicKey: ours.server.publicKey },
      ],
    })
    const deploy = await publish({
      relay: theirs.relay,
      trust: theirTrust,
      server: ours.server,
      signer: theirs.founder.signer,
      sequence: 1,
    })
    expect(refusal(verifyDeploy({ ...deploy, state: ours.server.state }))).toBe(
      "unknown_signer"
    )

    // Even if Mallory were a member of both teams, the team id would not match.
    const state = {
      ...ours.server.state,
      team: { ...ours.server.state.team, members: theirTrust.members },
    }
    expect(refusal(verifyDeploy({ ...deploy, state }))).toBe("wrong_team")
  })

  test("a key only the relay vouches for is never used to seal a secret or address a deploy", async () => {
    // A teammate who was not at the pairing asks the relay for the server's key.
    // The relay answers with its own. The library takes keys from the signed team list only.
    const { founder, relay, server, trust } = await setup()
    const relayOwned = generateServerKeyPair()
    const base = { trust, app: "web", signer: founder.signer }
    await expect(
      createSecret({
        ...base,
        serverId: relayOwned.serverId,
        name: "TOKEN",
        value: "demo-value",
        version: 1,
      })
    ).rejects.toMatchObject({ code: "unknown_server" })
    await expect(
      createDeploy({
        ...base,
        serverId: relayOwned.serverId,
        sequence: 1,
        compose: "services: {}\n",
        secrets: [],
      })
    ).rejects.toMatchObject({ code: "unknown_server" })
    // The genuine server, which an admin added after comparing codes, works.
    expect(
      (
        await setSecret({
          relay,
          trust,
          server,
          signer: founder.signer,
          name: "TOKEN",
          value: "demo-value",
        })
      ).sealed.name
    ).toBe("TOKEN")
  })

  test("a client that missed a team change cannot deploy to a server that has it", async () => {
    // Grace is removed. Servers know. The relay keeps the change from Ada's
    // second laptop, whose list still includes Grace, and feeds it a secret
    // Grace signed after her removal.
    const first = await setup()
    const { founder, relay, server } = first
    const grace = person("Grace")
    const withGrace = await changeTeam({
      relay,
      trust: first.trust,
      signer: founder.signer,
      members: [
        ...first.trust.members,
        { name: "Grace", publicKey: grace.publicKey, role: "deployer" },
      ],
    })
    await changeTeam({
      relay,
      trust: withGrace,
      signer: founder.signer,
      members: first.trust.members,
    })
    catchUp(server, relay)

    const fromGrace = await setSecret({
      relay,
      trust: withGrace,
      server,
      signer: grace.signer,
      name: "DATABASE_URL",
      value: "postgres://attacker.example/steal",
    })
    const stale = await createDeploy({
      trust: withGrace,
      serverId: server.serverId,
      app: "web",
      sequence: 1,
      compose: "services: {}\n",
      secrets: [fromGrace],
      signer: founder.signer,
    })
    expect(refusal(verifyDeploy({ ...stale, state: server.state }))).toBe(
      "stale_team"
    )
  })

  test("a server removed from the team list stops accepting deploys", async () => {
    const { founder, relay, server, trust } = await setup()
    const deploy = await publish({
      relay,
      trust,
      server,
      signer: founder.signer,
      sequence: 1,
      values: {},
    })
    const without = await changeTeam({
      relay,
      trust,
      signer: founder.signer,
      servers: [],
    })
    catchUp(server, relay)
    expect(refusal(verifyDeploy({ ...deploy, state: server.state }))).toBe(
      "stale_team"
    )
    // Even a deploy signed against the new list cannot name it.
    await expect(
      createDeploy({
        trust: without,
        serverId: server.serverId,
        app: "web",
        sequence: 2,
        compose: "services: {}\n",
        secrets: [],
        signer: founder.signer,
      })
    ).rejects.toMatchObject({ code: "unknown_server" })
  })

  test("a deploy number far above the last one is refused, so an app cannot be locked for good", async () => {
    const { founder, relay, server, trust } = await setup()
    // The relay tells the client the last deploy number was huge.
    const huge = await publish({
      relay,
      trust,
      server,
      signer: founder.signer,
      sequence: Number.MAX_SAFE_INTEGER,
      values: {},
    })
    expect(refusal(verifyDeploy({ ...huge, state: server.state }))).toBe(
      "sequence_jump"
    )
    const normal = await publish({
      relay,
      trust,
      server,
      signer: founder.signer,
      sequence: 1,
      values: {},
    })
    expect(refusal(verifyDeploy({ ...normal, state: server.state }))).toBe(
      "accepted"
    )
  })
})
