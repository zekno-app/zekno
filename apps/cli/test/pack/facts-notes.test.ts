/**
 * Which notes of the summary show again, and several folders sent
 * (specs/016-build-from-source, contracts/cli.md CL5; tasks T125). B8 and
 * B20 are said at the first deploy from a folder to the app and server on
 * this machine, and again when what they say changed: a SHA-256 over their
 * values for each folder, compared with the one `agreed.json` keeps (choice
 * B-a (b), decided 2026-11-28, D4). A deploy that sends several folders has
 * one group of facts for each, in the order of its builds' keys, then the
 * lines said once for the deploy (D5). lines.md's example is
 * `test/support/facts-example.ts`; each fact is checked by its id and
 * values, never its words.
 */
import { describe, expect, test } from "bun:test"

import {
  factsOf,
  type FactsBuild,
  type FactsFolder,
  type FactsInput,
} from "../../src/pack/facts"
import {
  after,
  example,
  flat,
  ids,
  keptAfter,
  MB,
  shopBuild,
  shopFolder,
  withFolder,
} from "../support/facts-example"

describe("which notes show again (choice B-a (b), D4)", () => {
  const first = factsOf(example)

  test("what agreed.json is to keep: one SHA-256 in hex for the folder sent, by its real path", () => {
    expect(first.said).toEqual([
      { folder: "/work/shop", hash: expect.stringMatching(/^[0-9a-f]{64}$/) },
    ])
  })

  test("at a second deploy with nothing changed: no B8, B20 or B21; B7 and B11 every time; rows and warnings as before", () => {
    const second = factsOf(after(first))
    expect(ids(flat(second).notes)).toEqual(["B7", "B7", "B11"])
    expect(flat(second).rows).toEqual(flat(first).rows)
    expect(flat(second).warnings).toEqual(flat(first).warnings)
    expect(second.panel).toEqual(first.panel)
    expect(second.said).toEqual(first.said)
  })

  test("a secret-looking file left out that the last deploy did not leave out: every B8 and B20 of the folder again", () => {
    const changed = withFolder({
      walk: {
        ...shopFolder.walk,
        leftOut: [
          ...shopFolder.walk.leftOut,
          {
            rule: "secret_looking",
            path: "id_rsa",
            kind: "private_key",
            named: null,
          },
        ],
      },
    })
    const second = factsOf(after(first, changed))
    expect(flat(second).notes.filter((line) => line.id === "B8")).toEqual([
      {
        id: "B8",
        path: "certs/server.key",
        service: "web",
        kind: "private_key",
        include: [],
      },
      {
        id: "B8",
        path: "id_rsa",
        service: "web",
        kind: "private_key",
        include: [],
      },
    ])
    expect(ids(flat(second).notes)).toEqual([
      ...["B7", "B7", "B8", "B8", "B11", "B20", "B20"],
    ])
    expect(second.said[0]!.hash).not.toBe(first.said[0]!.hash)
    // Kept once that deploy was sent, they are not said at the next.
    expect(ids(flat(factsOf(after(second, changed))).notes)).toEqual([
      ...["B7", "B7", "B11"],
    ])
  })

  test("the names that reach only the app changed: B8 and B20 again", () => {
    const changed: FactsInput = {
      ...example,
      builds: [
        {
          ...shopBuild,
          onlyApp: [
            shopBuild.onlyApp[0]!,
            { service: "worker", names: ["DATABASE_URL", "QUEUE_URL"] },
          ],
        },
      ],
    }
    const second = factsOf(after(first, changed))
    expect(ids(flat(second).notes)).toEqual([
      ...["B7", "B7", "B8", "B11", "B20", "B20"],
    ])
    expect(second.notes.filter((line) => line.id === "B20")).toContainEqual({
      id: "B20",
      service: "worker",
      names: ["DATABASE_URL", "QUEUE_URL"],
    })
  })

  test("no hash kept, a hash of another folder, or another hash: the notes are said again, B21 only while no entry holds the folder's key", () => {
    const cases: [Map<string, string>, string[]][] = [
      [new Map(), ["B21"]],
      [new Map([["/work/other", first.said[0]!.hash]]), ["B21"]],
      [new Map([["/work/shop", "0".repeat(64)]]), []],
    ]
    for (const [kept, b21] of cases) {
      const second = factsOf({ ...after(first), kept })
      expect(ids(flat(second).notes)).toEqual([
        ...["B7", "B7", "B8", "B11", "B20", "B20"],
        ...b21,
      ])
    }
  })

  test("B21 never changes its words: said while agreed.json holds no entry for the folder, server and app, never again once it does (CL5)", () => {
    expect(ids(first.notes)).toContain("B21")
    // The entry is what counts, not the app's history: a damaged file, or a folder not sent before, says it.
    expect(ids(factsOf({ ...after(first), kept: new Map() }).notes)).toContain(
      "B21"
    )
    expect(
      ids(factsOf({ ...example, kept: keptAfter(first) }).notes)
    ).not.toContain("B21")
  })

  test("a file named in source.include and not agreed to is the question's, not B7's or B8's", () => {
    const facts = factsOf(
      withFolder({
        walk: {
          ...shopFolder.walk,
          leftOut: [
            {
              rule: "secret_looking",
              path: ".env",
              kind: "secrets",
              named: ".env",
            },
          ],
        },
      })
    )
    expect(ids(flat(facts).notes)).toEqual(["B11", "B20", "B20", "B21"])
  })
})

describe("several folders sent (D5)", () => {
  /** A second folder, `/work/api`, holding a key file and over 100 MB. */
  const apiFolder: FactsFolder = {
    root: "/work/api",
    above: { root: "../api", top: false },
    walk: {
      ignoreFile: null,
      leftOut: [
        {
          rule: "secret_looking",
          path: "deploy.pem",
          kind: "private_key",
          named: null,
        },
      ],
      secretsSent: [],
    },
    limits: {
      bytes: 120 * MB,
      entries: 40,
      files: 30,
      largest: [{ folder: "data", bytes: 119 * MB }],
      mostEntries: [],
    },
  }
  const apiBuild: FactsBuild = {
    ...shopBuild,
    services: ["api"],
    folder: 1,
    // Before the example's key: its group comes first.
    key: "a".repeat(64),
    args: [],
    onlyApp: [{ service: "api", names: ["DATABASE_URL"] }],
    unpinned: [],
  }
  const two: FactsInput = {
    ...example,
    folders: [shopFolder, apiFolder],
    builds: [shopBuild, apiBuild],
  }
  const first = factsOf(two)

  test("one group for each folder, in the order of its builds' keys: B1 or B2, B3 to B8 and its B12; then the rows said once, as today", () => {
    expect(first.folders).toEqual([
      {
        rows: [
          { id: "B2", server: "prod-1", root: "../api", top: false },
          { id: "B3", files: 30, bytes: 120 * MB },
          { id: "B4", largest: [{ folder: "data", bytes: 119 * MB }] },
          {
            id: "B5",
            ignoreFile: null,
            groups: [{ rule: "secret_looking", paths: ["deploy.pem"] }],
          },
        ],
        warnings: [
          {
            id: "B12",
            bytes: 120 * MB,
            largest: [{ folder: "data", bytes: 119 * MB }],
          },
        ],
        notes: [
          {
            id: "B8",
            path: "deploy.pem",
            service: "api",
            kind: "private_key",
            include: [],
          },
        ],
      },
      factsOf(example).folders[0]!,
    ])
    expect(first.rows).toEqual([
      {
        id: "B9",
        builds: [
          { services: ["web", "worker"], dockerfile: "Dockerfile" },
          { services: ["api"], dockerfile: "Dockerfile" },
        ],
      },
      { id: "B10", reads: [{ service: "web", names: ["API_URL"] }] },
    ])
    expect(ids(first.notes)).toEqual(["B11", "B20", "B20", "B20", "B21"])
  })

  test("the panel counts the files and bytes of every folder sent", () => {
    expect(first.panel.at(-1)).toMatchObject({
      id: "B28",
      files: 1_204 + 30,
      bytes: 18 * MB + 120 * MB,
    })
  })

  test("the notes are kept for each folder: a change in one says that folder's B8 and B20 alone", () => {
    expect(first.said.map(({ folder }) => folder)).toEqual([
      "/work/api",
      "/work/shop",
    ])
    const changed: FactsInput = {
      ...two,
      builds: [
        shopBuild,
        {
          ...apiBuild,
          onlyApp: [{ service: "api", names: ["DATABASE_URL", "REDIS_URL"] }],
        },
      ],
    }
    const second = factsOf(after(first, changed))
    expect(ids(second.folders[0]!.notes)).toEqual(["B8"])
    expect(ids(second.folders[1]!.notes)).toEqual(["B7", "B7"])
    expect(second.notes.filter((line) => line.id === "B20")).toEqual([
      { id: "B20", service: "api", names: ["DATABASE_URL", "REDIS_URL"] },
    ])
    expect(second.said[1]).toEqual(first.said[1]!)
  })

  test("B21 while any folder sent has no entry kept: a second folder sent to the app says it", () => {
    const shopOnly = keptAfter(factsOf(example))
    // Shop's notes were kept: only api's B20 is said, and B21.
    expect(
      ids(factsOf({ ...after(first, two), kept: shopOnly }).notes)
    ).toEqual(["B11", "B20", "B21"])
    expect(ids(factsOf(after(first, two)).notes)).not.toContain("B21")
  })

  test("two packs of one real path: a group each, one hash kept for both", () => {
    const input: FactsInput = {
      ...example,
      folders: [shopFolder, { ...shopFolder, limits: apiFolder.limits }],
      builds: [shopBuild, apiBuild],
    }
    const facts = factsOf(input)
    expect(facts.folders).toHaveLength(2)
    expect(facts.said.map(({ folder }) => folder)).toEqual(["/work/shop"])
    expect(ids(flat(facts).notes)).toEqual([
      ...["B7", "B7", "B8", "B7", "B7", "B8"],
      ...["B11", "B20", "B20", "B20", "B21"],
    ])
    const second = factsOf(after(facts, input))
    expect(ids(flat(second).notes)).toEqual(["B7", "B7", "B7", "B7", "B11"])
  })
})
