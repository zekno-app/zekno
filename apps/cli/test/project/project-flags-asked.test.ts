/**
 * zekno.json, the file that links a folder to an app and a server: finding it,
 * reading it, what a command takes from it, and writing it; split by subject.
 * This file: a signed file that is asked about once, a changed one, and
 * commands that never read the file. Flags over the file, and a file not
 * signed, are in project-flags.test.ts; the rest in project.test.ts,
 * project-compose.test.ts and project-link.test.ts.
 */
import { describe, expect, spyOn, test } from "bun:test"
import {
  createLink,
  createSigner,
  createTeam,
  generateMemberKeyPair,
  generateServerKeyPair,
  proposeRoster,
  type Signer,
  type TeamTrust,
} from "@workspace/core"
import { readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { accept, acceptedLinks } from "../../src/project/accepted"
import { CliError, UsageError } from "../../src/cli/errors"
import { findProject, objectKeys } from "../../src/project/file"
import {
  notUsedHere,
  withProject,
  type Details,
} from "../../src/project/project"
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

  test("a file signed by the team and not used here before is asked about once: with no terminal it stops (S2); no does nothing; yes records it", async () => {
    const t = tree()
    const team = await signingTeam()
    const profile = tempDir("profile")
    writeFileSync(join(t.project, "zekno.json"), json(await team.signed(LINK)))
    const link = findProject(t.project, t.home)!
    const s2 =
      `Ada linked ${t.project} to demo on dev, and it has not been used in this folder on this machine. ` +
      "To use it, run `zekno link` there once and answer its question, or `zekno link --yes` from a script. To leave it aside, give --app and --server."
    expect(notUsedHere("Ada", link)).toBe(s2)
    // Asked from a folder below the file's, the question names the file's folder and its Compose file; in its own folder, "this folder".
    const question = `Ada linked ${t.project} to demo on dev, with ${t.project}/compose.yaml. Use it here?`

    const none = judge(team.trust)
    expect(
      await rejected(() =>
        withProject(t.sub, {}, ["app", "server"], {
          profile,
          home: t.home,
          ...none,
        })
      )
    ).toEqual({ status: 2, message: s2 })
    expect(
      await rejected(() =>
        withProject(t.project, {}, ["app", "server"], {
          profile,
          home: t.home,
          ...none,
        })
      )
    ).toEqual({ status: 2, message: s2 })
    expect(none.asked).toEqual([
      { question, refusal: s2 },
      {
        question: "Ada linked this folder to demo on dev. Use it here?",
        refusal: s2,
      },
    ])
    expect(acceptedLinks(profile)).toEqual([])

    const no = judge(team.trust, false)
    expect(
      await rejected(() =>
        withProject(t.sub, {}, ["app", "server"], {
          profile,
          home: t.home,
          ...no,
        })
      )
    ).toEqual({ status: 1, message: "Nothing was done." })
    expect(acceptedLinks(profile)).toEqual([])

    // Given both names it is never asked about, and its Compose file is not taken while it is not in use here.
    const both = judge(team.trust, true)
    expect(
      await withProject<Details>(
        t.sub,
        { app: "demo", server: "dev" },
        ["app", "server", "file"],
        { profile, home: t.home, ...both }
      )
    ).toEqual({ app: "demo", server: "dev" })
    expect(both.asked).toEqual([])

    const yes = judge(team.trust, true)
    const places = { profile, home: t.home, ...yes }
    expect(
      await withProject<Details>(t.sub, {}, ["app", "server", "file"], places)
    ).toMatchObject({ app: "demo", server: "dev", project: link })
    expect(acceptedLinks(profile)).toEqual([
      { path: link.path, sha256: link.sha256 },
    ])
    expect(
      await withProject<Details>(t.sub, {}, ["app", "server"], places)
    ).toMatchObject({ app: "demo", server: "dev" })
    expect(yes.asked).toEqual([{ question, refusal: s2 }])
    expect(
      await withProject<Details>(
        t.sub,
        { app: "demo", server: "dev" },
        ["app", "server", "file"],
        places
      )
    ).toMatchObject({ project: link })
  })

  test("a flag that sends the command elsewhere than the file names: the question says both; a flag for a detail the command does not take changes nothing", async () => {
    const t = tree()
    const team = await signingTeam()
    writeFileSync(join(t.project, "zekno.json"), json(await team.signed(LINK)))
    const no = judge(team.trust, false)
    const places = { profile: tempDir("profile"), home: t.home, ...no }
    const asks: [string, Details, (keyof Details)[], string][] = [
      [
        t.project,
        { server: "prod" },
        ["app", "server", "file"],
        "Ada linked this folder to demo on dev. This command uses demo on prod. Use it here?",
      ],
      [
        t.project,
        { app: "web" },
        ["app", "server", "file"],
        "Ada linked this folder to demo on dev. This command uses web on dev. Use it here?",
      ],
      [
        t.project,
        { server: "dev" },
        ["app", "server", "file"],
        "Ada linked this folder to demo on dev. Use it here?",
      ],
      [
        t.project,
        { app: "web" },
        ["server"],
        "Ada linked this folder to demo on dev. Use it here?",
      ],
      [
        t.sub,
        { server: "prod" },
        ["app", "server"],
        `Ada linked ${t.project} to demo on dev, with ${t.project}/compose.yaml. This command uses demo on prod. Use it here?`,
      ],
    ]
    for (const [cwd, given, wanted, question] of asks) {
      no.asked.length = 0
      expect(
        await rejected(() => withProject(cwd, given, wanted, places))
      ).toEqual({ status: 1, message: "Nothing was done." })
      expect({
        given,
        wanted,
        asked: no.asked.map((entry) => entry.question),
      }).toEqual({ given, wanted, asked: [question] })
    }
    expect(acceptedLinks(places.profile)).toEqual([])
  })

  test("any change to its bytes makes it new here again: signed still, it is asked about; edited, it is not signed", async () => {
    const t = await usedTree()
    expect(
      await withProject<Details>(t.sub, {}, ["app", "server"], t.places)
    ).toMatchObject({ app: "demo" })
    // A byte more, still signed: not used here before.
    const text = readFileSync(join(t.project, "zekno.json"), "utf8")
    writeFileSync(join(t.project, "zekno.json"), `${text}\n`)
    expect(
      (
        await rejected(() =>
          withProject(t.sub, {}, ["app", "server"], t.places)
        )
      )?.message
    ).toStartWith("Ada linked ")
    // Signed again for another app, as a teammate's `zekno link --force` and a `git pull` bring it.
    writeFileSync(
      join(t.project, "zekno.json"),
      json(await t.team.signed({ ...LINK, app: "evil" }))
    )
    expect(
      (
        await rejected(() =>
          withProject(t.sub, {}, ["app", "server"], t.places)
        )
      )?.message
    ).toStartWith(`Ada linked ${t.project} to evil on dev,`)
    // Edited by hand: not signed.
    writeFileSync(
      join(t.project, "zekno.json"),
      json({ ...JSON.parse(text), app: "evil" })
    )
    expect(
      (
        await rejected(() =>
          withProject(t.sub, {}, ["app", "server"], t.places)
        )
      )?.message
    ).toStartWith(`zekno.json in ${t.project} is not signed by your team`)
    // The same bytes in another folder are another file.
    writeFileSync(join(t.project, "zekno.json"), text)
    writeFileSync(join(t.home, "zekno.json"), text)
    expect(
      await withProject<Details>(t.sub, {}, ["app", "server"], t.places)
    ).toMatchObject({ app: "demo" })
    expect(
      (
        await rejected(() =>
          withProject(t.home, {}, ["app", "server"], t.places)
        )
      )?.status
    ).toBe(2)
  })

  test("a command given every detail never reads the file, nor the team list, so a broken one does not get in its way", async () => {
    const t = tree()
    writeFileSync(join(t.project, "zekno.json"), "{ broken")
    const given = { app: "demo", server: "dev", file: "c.yaml", json: true }
    const judged = judge((await signingTeam()).trust, true)
    const places = { profile: tempDir("profile"), home: t.home, ...judged }
    expect(
      await withProject(t.project, given, ["app", "server", "file"], places)
    ).toBe(given)
    expect(
      (
        await rejected(() =>
          withProject(t.project, { app: "demo" }, ["app", "server"], places)
        )
      )?.message
    ).toContain("is not valid JSON.")
    expect(judged.reads()).toBe(0)
  })

  test("given --app and --server, a file that cannot be read is no file: here or above, a link, bad JSON or another user's", async () => {
    const t = tree()
    const places = {
      profile: tempDir("profile"),
      home: t.home,
      ...judge((await signingTeam()).trust, true),
    }
    const both = { app: "demo", server: "dev" }
    const broken: [string, () => void][] = [
      [
        "bad JSON here",
        () => writeFileSync(join(t.sub, "zekno.json"), "{ broken"),
      ],
      [
        "bad JSON above",
        () => writeFileSync(join(t.project, "zekno.json"), "{ broken"),
      ],
      ["a link", () => symlinkSync("/etc/hosts", join(t.sub, "zekno.json"))],
    ]
    for (const [what, plant] of broken) {
      rmSync(join(t.sub, "zekno.json"), { force: true })
      rmSync(join(t.project, "zekno.json"), { force: true })
      plant()
      expect({
        what,
        details: await withProject<Details>(
          t.sub,
          both,
          ["app", "server", "file"],
          places
        ),
      }).toEqual({ what, details: both })
      // A command that needs a name from it is still stopped, and says why.
      expect({
        what,
        problem: (
          await rejected(() =>
            withProject(
              t.sub,
              { app: "demo" },
              ["app", "server", "file"],
              places
            )
          )
        )?.status,
      }).toEqual({ what, problem: 1 })
    }
    // Another user's: where there are user ids, a file that is not this user's is refused the same way.
    const getuid = spyOn(process, "getuid").mockReturnValue(
      (process.getuid?.() ?? 0) + 1
    )
    try {
      rmSync(join(t.sub, "zekno.json"), { force: true })
      writeFileSync(join(t.sub, "zekno.json"), json(LINK))
      expect(
        await withProject<Details>(
          t.sub,
          both,
          ["app", "server", "file"],
          places
        )
      ).toEqual(both)
      expect(
        (
          await rejected(() =>
            withProject(t.sub, {}, ["app", "server"], places)
          )
        )?.message
      ).toContain("belongs to another user")
    } finally {
      getuid.mockRestore()
    }
  })

  test("with no file, what was given is passed on as it is, and the team list is not read", async () => {
    const t = tree()
    const judged = judge((await signingTeam()).trust, true)
    expect(
      await withProject(t.sub, { app: "demo" }, ["app", "server"], {
        profile: tempDir("profile"),
        home: t.home,
        ...judged,
      })
    ).toEqual({ app: "demo" })
    expect(judged.reads()).toBe(0)
  })

  test("a duplicate field is noticed however it is written, inside `signed` too; other shapes are not read", () => {
    expect(objectKeys('{"app":"a","server":"s"}')).toEqual(["app", "server"])
    expect(objectKeys(' { "app" : "a" , "\\u0061pp" : "b" } ')).toEqual([
      "app",
      "app",
    ])
    expect(objectKeys('{"a":"x\\"y"}')).toEqual(["a"])
    expect(objectKeys("{}")).toEqual([])
    for (const text of [
      '["a"]',
      '{"a":1}',
      '{"a":"b"',
      '{"a" "b"}',
      '{"a":"b",}',
    ])
      expect(objectKeys(text)).toBeUndefined()
    // Objects inside: their keys are checked, and only the outer ones are returned.
    expect(
      objectKeys(
        '{"app":"a","signed":{"payload":"p","signature":{"keyId":"k","sig":"s"}}}'
      )
    ).toEqual(["app", "signed"])
    expect(
      objectKeys('{"signed":{"payload":"p","payload":"q"}}')
    ).toBeUndefined()
    expect(
      objectKeys('{"signed":{"signature":{"sig":"s","\\u0073ig":"t"}}}')
    ).toBeUndefined()
    expect(objectKeys('{"a":{"b":{"c":{"d":"too deep"}}}}')).toBeUndefined()
    expect(
      objectKeys(`${'{"a":'.repeat(2000)}"x"${"}".repeat(2000)}`)
    ).toBeUndefined()
    expect(objectKeys('{"a":"b"} {"c":"d"}')).toBeUndefined()
  })
})
