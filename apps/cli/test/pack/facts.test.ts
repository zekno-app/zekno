/**
 * The summary's facts, from one pure function (specs/016-build-from-source,
 * contracts/cli.md CL5, "Facts" and "Builds again because"; FR-017, FR-072
 * to FR-072c; tasks T125). The values are lines.md's examples
 * (`test/support/facts-example.ts`): the app `shop` on `prod-1`, `web` and
 * `worker` built from one Dockerfile, 1,204 files and 18 MB sent. No
 * sentence is checked: each fact is checked by its id and values. With one
 * folder sent, the facts are today's, read through `flat` (decided
 * 2026-11-28, D5). Which notes show again, and several folders sent, are in
 * `facts-notes.test.ts`.
 */
import { describe, expect, test } from "bun:test"

import type { Build } from "@workspace/core"

import { factsOf, type FactsInput } from "../../src/pack/facts"
import type { HistoryBuild } from "../../src/shared/history"
import {
  after,
  example,
  flat,
  ids,
  MB,
  shopBuild,
  shopFolder,
  withFolder,
} from "../support/facts-example"

describe("lines.md's example (CL5)", () => {
  const facts = factsOf(example)

  test("the block's rows: B1, B3 with 1,204 files and 18 MB, B4, B5's four groups, B9 with one build for web and worker, B10 with API_URL", () => {
    expect(flat(facts).rows).toEqual([
      { id: "B1", server: "prod-1" },
      { id: "B3", files: 1_204, bytes: 18 * MB },
      {
        id: "B4",
        largest: [
          { folder: "src", bytes: 9 * MB },
          { folder: "public", bytes: 6 * MB },
          { folder: "prisma", bytes: 1 * MB },
        ],
      },
      {
        id: "B5",
        ignoreFile: ".dockerignore",
        groups: [
          { rule: "ignore_file", paths: ["node_modules", ".next"] },
          { rule: "zekno", paths: [".git"] },
          {
            rule: "secret_looking",
            paths: [".env", ".env.local", "certs/server.key"],
          },
          { rule: "link", paths: ["assets/shared"] },
        ],
      },
      {
        id: "B9",
        builds: [{ services: ["web", "worker"], dockerfile: "Dockerfile" }],
      },
      { id: "B10", reads: [{ service: "web", names: ["API_URL"] }] },
    ])
  })

  test("the warnings, every time: B14 for a base image without a digest", () => {
    expect(flat(facts).warnings).toEqual([
      { id: "B14", service: "web", image: "node:22-slim" },
    ])
  })

  test("the notes at a first deploy: B7 for each .env, B8, B11, B20 for each service, B21", () => {
    expect(flat(facts).notes).toEqual([
      { id: "B7", path: ".env" },
      { id: "B7", path: ".env.local" },
      {
        id: "B8",
        path: "certs/server.key",
        service: "web",
        kind: "private_key",
        include: [],
      },
      { id: "B11", service: "web", port: 3000 },
      {
        id: "B20",
        service: "web",
        names: ["NODE_ENV", "PORT", "DATABASE_URL", "SESSION_KEY"],
      },
      { id: "B20", service: "worker", names: ["DATABASE_URL"] },
      { id: "B21" },
    ])
  })

  test("the panel's two rows: builds and sends (B28)", () => {
    expect(facts.panel).toEqual([
      {
        id: "B28",
        builds: [{ services: ["web", "worker"], dockerfile: "Dockerfile" }],
        files: 1_204,
        bytes: 18 * MB,
      },
    ])
  })

  test("one folder sent: one group of B1 to B8, then the rows, warnings and notes said once for the deploy (D5)", () => {
    expect(facts.folders).toHaveLength(1)
    expect(ids(facts.folders[0]!.rows)).toEqual(["B1", "B3", "B4", "B5"])
    expect(facts.folders[0]!.warnings).toEqual([])
    expect(ids(facts.folders[0]!.notes)).toEqual(["B7", "B7", "B8"])
    expect(ids(facts.rows)).toEqual(["B9", "B10"])
    expect(ids(facts.warnings)).toEqual(["B14"])
    expect(ids(facts.notes)).toEqual(["B11", "B20", "B20", "B21"])
  })
})

describe("the other rows, warnings and notes (CL5)", () => {
  test("B2 when the folder sent is above the settings file", () => {
    const facts = factsOf(withFolder({ above: { root: "../..", top: true } }))
    expect(flat(facts).rows[0]).toEqual({
      id: "B2",
      server: "prod-1",
      root: "../..",
      top: true,
    })
  })

  test("B6 for the secret-looking files sent once agreed; no B4 or B5 with nothing to name", () => {
    const facts = factsOf(
      withFolder({
        walk: {
          ignoreFile: null,
          leftOut: [],
          secretsSent: [
            {
              path: "certs/server.key",
              kind: "private_key",
              named: "certs/server.key",
            },
            { path: ".git", kind: "git", named: ".git" },
          ],
        },
        limits: { ...shopFolder.limits, largest: [] },
      })
    )
    expect(ids(flat(facts).rows)).toEqual(["B1", "B3", "B6", "B9", "B10"])
    expect(flat(facts).rows[2]).toEqual({
      id: "B6",
      file: "zekno.app.json",
      paths: ["certs/server.key", ".git"],
    })
  })

  test("B9 and B10 with two recipes: one row a build", () => {
    const facts = factsOf({
      ...example,
      builds: [
        { ...shopBuild, services: ["web"] },
        {
          ...shopBuild,
          services: ["worker"],
          dockerfile: "docker/worker.Dockerfile",
          args: [],
          onlyApp: [],
        },
      ],
    })
    expect(facts.rows.find((line) => line.id === "B9")).toEqual({
      id: "B9",
      builds: [
        { services: ["web"], dockerfile: "Dockerfile" },
        { services: ["worker"], dockerfile: "docker/worker.Dockerfile" },
      ],
    })
    expect(facts.rows.find((line) => line.id === "B10")).toEqual({
      id: "B10",
      reads: [{ service: "web", names: ["API_URL"] }],
    })
  })

  test("no B10 when no build reads a plain variable", () => {
    const facts = factsOf({ ...example, builds: [{ ...shopBuild, args: [] }] })
    expect(ids(facts.rows)).not.toContain("B10")
  })

  test("the warnings B12, B13, B14, B16, B17, B19 (B18 was step 1's) and B30, in that order", () => {
    const facts = factsOf({
      ...withFolder({ limits: { ...shopFolder.limits, bytes: 184 * MB } }),
      uncommitted: true,
      builds: [
        {
          ...shopBuild,
          notGiven: [
            { name: "HTTP_PROXY", why: "builder" },
            { name: "DOCKER_HOST", why: "reserved" },
            { name: "SESSION_KEY", why: "secret" },
          ],
        },
      ],
      older: [{ service: "web", reported: 3, signed: 5 }],
    })
    expect(flat(facts).warnings).toEqual([
      {
        id: "B12",
        bytes: 184 * MB,
        largest: [...shopFolder.limits.largest],
      },
      { id: "B13" },
      { id: "B14", service: "web", image: "node:22-slim" },
      { id: "B16", service: "web", name: "HTTP_PROXY" },
      { id: "B17", service: "web", name: "DOCKER_HOST" },
      {
        id: "B19",
        service: "web",
        name: "SESSION_KEY",
        app: "shop",
        secrets: [],
      },
      {
        id: "B30",
        server: "prod-1",
        service: "web",
        reported: 3,
        signed: 5,
      },
    ])
  })

  test("B22 for a build with no network, every time", () => {
    const input: FactsInput = {
      ...example,
      builds: [{ ...shopBuild, network: "none" }],
    }
    const first = factsOf(input)
    expect(first.notes).toContainEqual({ id: "B22", service: "web" })
    const second = factsOf(after(first, input))
    expect(ids(flat(second).notes)).toEqual(["B7", "B7", "B11", "B22"])
  })

  test("--fresh: D13 a build in the notes, D12 in the panel", () => {
    const facts = factsOf({ ...example, fresh: true })
    expect(facts.notes.at(-1)).toEqual({ id: "D13", service: "web" })
    expect(ids(facts.panel)).toEqual(["D12", "B28"])
    expect(facts.panel[0]).toEqual({
      id: "D12",
      builds: [{ services: ["web", "worker"], dockerfile: "Dockerfile" }],
    })
  })
})

describe("builds again because (B23; FR-072c)", () => {
  const signed = (args: Build["args"]): HistoryBuild => ({
    services: ["web", "worker"],
    build: {
      key: "a".repeat(64),
      pack: { hash: "b".repeat(64), size: 2048, chunks: ["c".repeat(64)] },
      builder: { name: "dockerfile", dockerfile: "Dockerfile", target: null },
      args,
      secrets: [],
      network: "default",
      timeout: 1800,
      fresh: null,
    },
  })

  test("a plain variable the build reads changed since the last deploy from this machine", () => {
    const facts = factsOf({
      ...example,
      history: [
        signed([{ name: "API_URL", value: "https://old.example.com" }]),
      ],
    })
    expect(facts.notes).toContainEqual({
      id: "B23",
      service: "web",
      name: "API_URL",
    })
  })

  test("a plain variable the build was not given before gives no reason: the variable or the Dockerfile may have changed, and zekno does not guess", () => {
    const facts = factsOf({ ...example, history: [signed([])] })
    expect(ids(facts.notes)).not.toContain("B23")
  })

  test("nothing changed, no reason; without that history, the reason is left out", () => {
    const same = factsOf({
      ...example,
      history: [
        signed([{ name: "API_URL", value: "https://api.shop.example.com" }]),
      ],
    })
    expect(ids(same.notes)).not.toContain("B23")
    expect(ids(factsOf(example).notes)).not.toContain("B23")
    // An earlier deploy that built nothing for these services gives no reason either.
    const none = factsOf({ ...example, history: [] })
    expect(ids(none.notes)).not.toContain("B23")
  })
})

describe("one pure function", () => {
  test("the same input gives the same facts, and the input is not changed", () => {
    const input = structuredClone(example)
    expect(factsOf(input)).toEqual(factsOf(example))
    expect(input).toEqual(example)
  })
})
