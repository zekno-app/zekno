/**
 * zekno.json, the file that links a folder to an app and a server: finding it,
 * reading it, what a command takes from it, and writing it; split by subject.
 * This file: flags win over the file, and a file not signed by the team. A
 * signed file that is asked about, and a file that is never read, are in
 * project-flags-asked.test.ts; the rest in project.test.ts,
 * project-compose.test.ts and project-link.test.ts.
 */
import { describe, expect, test } from "bun:test"
import {
  createDeploy,
  createLink,
  createSecret,
  createSigner,
  createTeam,
  generateMemberKeyPair,
  generateServerKeyPair,
  proposeRoster,
  type Signer,
  type TeamTrust,
} from "@workspace/core"
import { existsSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { accept, isAccepted, LINKS_FILE } from "../../src/project/accepted"
import { CliError, UsageError } from "../../src/cli/errors"
import { findProject } from "../../src/project/file"
import { withProject, type Details } from "../../src/project/project"
import { notSigned, notSignedHere, signerOf } from "../../src/project/signed"
import { LINK, json, tree } from "./project-helpers"

/**
 * A team of one admin with two servers, dev and prod, made with the core
 * library as `zekno init` and `zekno server add` make it, and a way to sign
 * a zekno.json for it as `zekno link` does.
 */
async function signingTeam(name = "Ada") {
  const pair = generateMemberKeyPair()
  const signer = createSigner(pair.secretKey)
  const founded = await createTeam({ founderName: name, signer })
  const servers = {
    dev: generateServerKeyPair(),
    prod: generateServerKeyPair(),
  }
  const { trust } = await proposeRoster({
    trust: founded.trust,
    servers: Object.entries(servers).map(([server, keys]) => ({
      name: server,
      publicKey: keys.publicKey,
    })),
    signer,
  })
  /** The file's content, signed for the server `as` (its own by default) by `by` (the founder by default). */
  const signed = async (
    link: { app: string; server: string; compose?: string },
    options: { as?: "dev" | "prod"; by?: Signer; trust?: TeamTrust } = {}
  ) => ({
    ...link,
    signed: await createLink({
      trust: options.trust ?? trust,
      serverId: servers[options.as ?? (link.server as "dev" | "prod")].serverId,
      app: link.app,
      compose: link.compose ?? "compose.yaml",
      signer: options.by ?? signer,
    }),
  })
  return { trust, signer, servers, signed }
}

/**
 * How a command judges a file in these tests: the team list given, and a
 * terminal that answers `answer`, or none at all when it is undefined. Each
 * question and each read of the team list is counted.
 */
function judge(trust: TeamTrust, answer?: boolean) {
  const asked: { question: string; refusal: string }[] = []
  let reads = 0
  return {
    asked,
    reads: () => reads,
    trust: async () => (reads++, trust),
    confirm: async (question: string, refusal: string) => {
      asked.push({ question, refusal })
      if (answer === undefined) throw new CliError(refusal)
      return answer
    },
  }
}

/** The sentence a promise rejects with, and whether it is the person's to fix (1) or wrong usage (2). */
async function rejected(
  work: () => Promise<unknown>
): Promise<{ status: 1 | 2; message: string } | undefined> {
  try {
    await work()
  } catch (error) {
    if (error instanceof UsageError)
      return { status: 2, message: error.message }
    if (error instanceof CliError) return { status: 1, message: error.message }
    throw error
  }
  return undefined
}

describe("flags win over the file, and only a file signed by the team and in use here is used", () => {
  /** A tree whose zekno.json is signed by the team and was used here, as recorded in a profile folder of its own. */
  async function usedTree(
    content: { app: string; server: string; compose?: string } = LINK
  ) {
    const t = tree()
    const team = await signingTeam()
    const profile = tempDir("profile")
    writeFileSync(
      join(t.project, "zekno.json"),
      json(await team.signed(content))
    )
    writeFileSync(join(t.project, "compose.yaml"), "services: {}\n")
    accept(profile, findProject(t.project, t.home)!)
    const judged = judge(team.trust)
    return {
      ...t,
      team,
      profile,
      judged,
      places: { profile, home: t.home, ...judged },
    }
  }

  test("each detail not given comes from a file in use here; the server's source is named for its sentence; nothing is asked", async () => {
    const t = await usedTree()
    const link = findProject(t.project, t.home)!
    expect(
      await withProject<Details>(t.sub, {}, ["app", "server", "file"], t.places)
    ).toEqual({
      app: "demo",
      server: "dev",
      serverFrom: join(t.project, "zekno.json"),
      project: link,
    })
    expect(
      await withProject<Details>(
        t.sub,
        { server: "prod" },
        ["app", "server"],
        t.places
      )
    ).toEqual({ app: "demo", server: "prod" })
    expect(t.judged.asked).toEqual([])
  })

  test("its Compose file goes with its app: another --app gets -f or the current folder's compose.yaml, the same app gets the file's", async () => {
    const t = await usedTree()
    expect(
      await withProject<Details>(
        t.sub,
        { app: "other" },
        ["app", "server", "file"],
        t.places
      )
    ).toEqual({
      app: "other",
      server: "dev",
      serverFrom: join(t.project, "zekno.json"),
    })
    expect(
      await withProject<Details>(
        t.sub,
        { app: "other", server: "dev" },
        ["app", "server", "file"],
        t.places
      )
    ).toEqual({ app: "other", server: "dev" })
    expect(
      await withProject<Details>(
        t.sub,
        { app: "demo", server: "dev" },
        ["app", "server", "file"],
        t.places
      )
    ).toMatchObject({ project: { app: "demo" } })
    expect(
      await withProject<Details>(
        t.sub,
        { file: "x.yaml" },
        ["app", "server", "file"],
        t.places
      )
    ).toEqual({
      app: "demo",
      server: "dev",
      serverFrom: join(t.project, "zekno.json"),
      file: "x.yaml",
    })
  })

  test("a file not signed by the team stops a command that needs a name from it (S1), and is never asked about; given --app and --server it is left aside", async () => {
    const t = tree()
    const team = await signingTeam()
    const judged = judge(team.trust, true)
    const places = { profile: tempDir("profile"), home: t.home, ...judged }
    writeFileSync(join(t.project, "zekno.json"), json(LINK))
    const link = findProject(t.project, t.home)!
    const sentence =
      `zekno.json in ${t.project} is not signed by your team, so zekno does not use it. It names demo on dev. ` +
      "To link this folder yourself, run `zekno link --app <name> --server <name> --force`. To leave the file aside, give --app and --server."
    expect(notSigned(link)).toBe(sentence)
    for (const given of [{}, { app: "demo" }, { server: "dev" }] as Details[]) {
      expect(
        await rejected(() =>
          withProject(t.sub, given, ["app", "server", "file"], places)
        )
      ).toEqual({ status: 2, message: sentence })
    }
    expect(
      await rejected(() => withProject(t.sub, {}, ["server"], places))
    ).toEqual({ status: 2, message: sentence })
    // Recorded here, as the zekno before signed links accepted a file, it is still not used.
    accept(places.profile, link)
    expect(
      await rejected(() => withProject(t.sub, {}, ["app", "server"], places))
    ).toEqual({ status: 2, message: sentence })
    expect(judged.asked).toEqual([])
    // Its Compose file is not taken either.
    expect(
      await withProject<Details>(
        t.sub,
        { app: "demo", server: "dev" },
        ["app", "server", "file"],
        places
      )
    ).toEqual({ app: "demo", server: "dev" })
  })

  test("at a terminal, a file not signed by the team is left aside with the app's sentence: told once, what was given comes back, nothing is accepted (research R6)", async () => {
    const t = tree()
    const team = await signingTeam()
    const judged = judge(team.trust, true)
    const profile = tempDir("profile")
    const told: string[] = []
    const places = {
      profile,
      home: t.home,
      ...judged,
      leaveAside: (sentence: string) => void told.push(sentence),
    }
    writeFileSync(join(t.project, "zekno.json"), json(LINK))
    const link = findProject(t.project, t.home)!
    for (const [folder, given] of [
      [t.sub, {}],
      [t.sub, { app: "demo" }],
      [t.sub, { server: "dev" }],
      [t.project, {}],
    ] as [string, Details][]) {
      told.length = 0
      expect(
        await withProject<Details>(
          folder,
          given,
          ["app", "server", "file"],
          places
        )
      ).toEqual(given)
      expect(told).toEqual([notSignedHere(link, folder)])
    }
    expect(told).toEqual([
      "zekno.json here is not signed by your team, so zekno does not use it. It names demo on dev.",
    ])
    expect(judged.asked).toEqual([])
    expect(isAccepted(profile, link)).toBe(false)
    expect(existsSync(join(profile, LINKS_FILE))).toBe(false)
    // Given both names it is left aside without a word, as before.
    told.length = 0
    expect(
      await withProject<Details>(
        t.sub,
        { app: "demo", server: "dev" },
        ["app", "server", "file"],
        places
      )
    ).toEqual({ app: "demo", server: "dev" })
    expect(told).toEqual([])
    // Without leaveAside, as in a script: S1 and status 2, as before.
    expect(
      await rejected(() =>
        withProject(t.sub, {}, ["app", "server"], {
          profile,
          home: t.home,
          ...judged,
        })
      )
    ).toEqual({ status: 2, message: notSigned(link) })
  })

  test("not signed by the team: another team's, a removed member's, a plain field edited after signing, another server's, another kind of message", async () => {
    const t = tree()
    const team = await signingTeam()
    const other = await signingTeam("Mallory")
    const grace = createSigner(generateMemberKeyPair().secretKey)
    const withGrace = await proposeRoster({
      trust: team.trust,
      members: [
        ...team.trust.members,
        { name: "Grace", publicKey: grace.publicKey, role: "deployer" },
      ],
      signer: team.signer,
    })
    const without = await proposeRoster({
      trust: withGrace.trust,
      members: team.trust.members,
      signer: team.signer,
    })
    const genuine = await team.signed(LINK)
    const deploy = await createDeploy({
      trust: team.trust,
      serverId: team.servers.dev.serverId,
      app: "demo",
      sequence: 1,
      compose: "services: {}\n",
      secrets: [],
      signer: team.signer,
    })
    const secret = await createSecret({
      trust: team.trust,
      serverId: team.servers.dev.serverId,
      app: "demo",
      name: "API_KEY",
      value: "demo-value",
      version: 1,
      signer: team.signer,
    })
    const cases: [string, unknown, TeamTrust][] = [
      ["another team's", await other.signed(LINK), team.trust],
      [
        "a removed member's",
        await team.signed(LINK, { by: grace, trust: withGrace.trust }),
        without.trust,
      ],
      ["the app edited after signing", { ...genuine, app: "web" }, team.trust],
      [
        "the server edited after signing",
        { ...genuine, server: "prod" },
        team.trust,
      ],
      [
        "the Compose file edited after signing",
        { ...genuine, compose: "other.yaml" },
        team.trust,
      ],
      [
        "the Compose file left out, signed for another",
        {
          app: "demo",
          server: "dev",
          signed: (await team.signed({ ...LINK, compose: "other.yaml" }))
            .signed,
        },
        team.trust,
      ],
      [
        "signed for a server of another name",
        await team.signed(LINK, { as: "prod" }),
        team.trust,
      ],
      [
        "a deploy of this team",
        { ...LINK, signed: deploy.envelope },
        team.trust,
      ],
      [
        "a secret of this team",
        { ...LINK, signed: secret.envelope },
        team.trust,
      ],
    ]
    // The removed member's link counted while she was in the team.
    writeFileSync(join(t.project, "zekno.json"), json(cases[1]![1]))
    expect(
      signerOf(findProject(t.project, t.home)!, withGrace.trust)?.name
    ).toBe("Grace")
    for (const [what, content, trust] of cases) {
      writeFileSync(join(t.project, "zekno.json"), json(content))
      const link = findProject(t.project, t.home)!
      expect({ what, signer: signerOf(link, trust) }).toEqual({
        what,
        signer: undefined,
      })
      const places = {
        profile: tempDir("profile"),
        home: t.home,
        ...judge(trust, true),
      }
      accept(places.profile, link)
      expect({
        what,
        refused: (
          await rejected(() =>
            withProject(t.sub, {}, ["app", "server"], places)
          )
        )?.message,
      }).toEqual({ what, refused: notSigned(link) })
    }
    // And the genuine one is signed by Ada.
    writeFileSync(join(t.project, "zekno.json"), json(genuine))
    expect(signerOf(findProject(t.project, t.home)!, team.trust)).toMatchObject(
      { name: "Ada", role: "admin" }
    )
  })
})
