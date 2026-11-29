/**
 * The summary's facts of a deploy whose build reads named secrets
 * (specs/016-build-from-source, step 1b; contracts/cli.md CL5, "Facts" and
 * "Builds again because"; FR-042a, FR-072b, FR-072c; tasks T201): H2 in
 * place of B10, with each build's secrets by name; H3 in place of B14 for
 * that build only; H7 when a secret the build read at the app's latest
 * accepted deploy from this machine has another fingerprint now, and no
 * reason otherwise, as B23. From lines.md's example (test/support/
 * facts-example.ts); fingerprints only, never a value.
 */
import { describe, expect, test } from "bun:test"

import type { Build } from "@workspace/core"

import { factsOf, type FactsInput } from "../../src/pack/facts"
import type { HistoryBuild } from "../../src/shared/history"
import { example, flat, shopBuild } from "../support/facts-example"

const WITH_SECRET = { ...shopBuild, secrets: ["NPM_TOKEN"] }

/** The build of web and worker at the latest accepted deploy, reading `secrets`. */
const before = (secrets: string[]): HistoryBuild[] => [
  {
    build: { ...({} as Build), args: [...shopBuild.args], secrets },
    services: ["web", "worker"],
  },
]

const reading = (change: Partial<FactsInput> = {}): FactsInput => ({
  ...example,
  builds: [WITH_SECRET],
  ...change,
})

describe("H2 and H3", () => {
  test("H2 in place of B10: the plain variables and the build secrets of each build", () => {
    const { rows } = flat(factsOf(reading()))
    expect(rows.find((row) => row.id === "H2")).toEqual({
      id: "H2",
      reads: [{ service: "web", names: ["API_URL"], secrets: ["NPM_TOKEN"] }],
    })
    expect(rows.some((row) => row.id === "B10")).toBe(false)
  })

  test("a build that reads only a secret still has its row; a deploy whose builds read none keeps B10", () => {
    const only = factsOf(reading({ builds: [{ ...WITH_SECRET, args: [] }] }))
    expect(flat(only).rows.find((row) => row.id === "H2")).toEqual({
      id: "H2",
      reads: [{ service: "web", names: [], secrets: ["NPM_TOKEN"] }],
    })
    const none = flat(factsOf(example)).rows
    expect(none.some((row) => row.id === "H2")).toBe(false)
    expect(none.find((row) => row.id === "B10")).toEqual({
      id: "B10",
      reads: [{ service: "web", names: ["API_URL"] }],
    })
  })

  test("H3 in place of B14 for the build that reads a secret, B14 for one that does not", () => {
    const api = {
      ...shopBuild,
      services: ["api"],
      key: "c".repeat(64),
      unpinned: ["python:3.13"],
    }
    const { warnings } = flat(factsOf(reading({ builds: [WITH_SECRET, api] })))
    expect(
      warnings.filter((line) => line.id === "H3" || line.id === "B14")
    ).toEqual([
      {
        id: "H3",
        service: "web",
        image: "node:22-slim",
        secrets: ["NPM_TOKEN"],
      },
      { id: "B14", service: "api", image: "python:3.13" },
    ])
  })
})

describe("H7: builds again because a build secret was set again", () => {
  const listed = [{ name: "NPM_TOKEN", hash: "1".repeat(64) }]

  test("another fingerprint now than the one the latest accepted deploy listed: H7", () => {
    const { notes } = factsOf(
      reading({
        history: before(["NPM_TOKEN"]),
        listed,
        hashes: new Map([["NPM_TOKEN", "2".repeat(64)]]),
      })
    )
    expect(notes).toContainEqual({
      id: "H7",
      service: "web",
      secret: "NPM_TOKEN",
    })
  })

  test("no reason when it is the same, when that build did not read it, when this machine holds no fingerprint, or with no history", () => {
    for (const change of [
      {
        history: before(["NPM_TOKEN"]),
        listed,
        hashes: new Map([["NPM_TOKEN", "1".repeat(64)]]),
      },
      {
        history: before([]),
        listed,
        hashes: new Map([["NPM_TOKEN", "2".repeat(64)]]),
      },
      { history: before(["NPM_TOKEN"]), listed, hashes: new Map() },
      { history: undefined, listed, hashes: new Map() },
    ] satisfies Partial<FactsInput>[]) {
      const { notes } = factsOf(reading(change))
      expect(notes.some((line) => line.id === "H7")).toBe(false)
    }
  })
})
