/**
 * The summary's facts of a deploy's Railpack builds
 * (specs/016-build-from-source, contracts/cli.md CL5 and CL10; design/lines.md
 * I9 to I14 and I30, and their rows of 2026-12-01, step 2, group C; tasks
 * T238), from the one pure function: I9 and I10 for each build, its start
 * command from the settings or the plan; one reason a build is sent again,
 * I30 before I12 before I13, none with no history; I14 for npm with no
 * lockfile at the top of the folder sent, once.
 */
import { describe, expect, test } from "bun:test"

import type { Build } from "@workspace/core"

import type { SentEntry } from "../../src/pack/entries"
import {
  hasNodeLockfile,
  NODE_LOCKFILES,
  planStart,
  railpackFacts,
  type RailpackBuildFacts,
  type RailpackFactsInput,
} from "../../src/railpack/facts"
import type { HistoryBuild } from "../../src/shared/history"

const hex = (c: string) => c.repeat(64)
const IMAGES = [
  `ghcr.io/railwayapp/railpack-builder:mise-2026.11.12@sha256:${hex("1")}`,
  `ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12@sha256:${hex("2")}`,
]
const plan = (start?: string) =>
  new TextEncoder().encode(
    JSON.stringify({
      deploy: start === undefined ? {} : { startCommand: start },
      steps: [],
    })
  )

const BUILD: RailpackBuildFacts = {
  services: ["web"],
  plan: { hash: hex("a"), bytes: plan("npm run start"), images: IMAGES },
  info: { language: "node", version: "22.23.6", tool: "npm" },
  start: null,
  lockfile: true,
}

/** The history's build of `web`, a Railpack build signed with `version` and the plan `hash`. */
const history = (
  hash: string,
  version = "0.43.1"
): RailpackFactsInput["history"] => ({
  deploy: 6,
  builds: [
    {
      services: ["web"],
      build: {
        builder: {
          name: "railpack",
          version,
          frontend: `ghcr.io/railwayapp/railpack-frontend:v1@sha256:${hex("3")}`,
          images: IMAGES,
          plan: { hash, size: 10, piece: hex("4") },
        },
      } as unknown as Build,
    } satisfies HistoryBuild,
  ],
})

const input = (
  change: Partial<RailpackFactsInput> = {}
): RailpackFactsInput => ({
  server: "prod-1",
  version: "0.43.1",
  builds: [BUILD],
  history: undefined,
  kept: new Map(),
  ...change,
})

describe("I9 and I10 (T238)", () => {
  test("one I9 a build, its values from the info file, the plan's start command and its images, then I10", () => {
    expect(railpackFacts(input()).rows).toEqual([
      {
        id: "I9",
        services: ["web"],
        node: { version: "22.23.6", tool: "npm" },
        start: "npm run start",
        images: IMAGES,
      },
      { id: "I10" },
    ])
  })

  test("the settings' start command wins, cleaned; with neither, none; no Node version, no language", () => {
    const [made] = railpackFacts(
      input({
        builds: [
          {
            ...BUILD,
            start: "bun run \u001b[31mstart\u001b[0m",
            info: { language: "node", tool: "npm" },
          },
        ],
      })
    ).rows
    expect(made).toMatchObject({ node: null, start: "bun run start" })
    const [bare] = railpackFacts(
      input({ builds: [{ ...BUILD, plan: { ...BUILD.plan, bytes: plan() } }] })
    ).rows
    expect(bare).toMatchObject({ start: null })
  })

  test("planStart reads deploy.startCommand only, and nothing else", () => {
    expect(planStart(plan("npm run start"))).toBe("npm run start")
    expect(planStart(plan())).toBeNull()
    expect(planStart(new TextEncoder().encode("[]"))).toBeNull()
  })
})

describe("why it builds again: I30, then I12, then I13 (T238)", () => {
  test("no history: no reason (CL5)", () => {
    expect(railpackFacts(input()).notes).toEqual([])
  })

  test("the same plan as the history signed: no reason", () => {
    expect(railpackFacts(input({ history: history(hex("a")) })).notes).toEqual(
      []
    )
  })

  test("another Railpack pinned: I30, before any other", () => {
    expect(
      railpackFacts(input({ version: "0.44.0", history: history(hex("b")) }))
        .notes
    ).toEqual([{ id: "I30", service: "web", now: "0.44.0", was: "0.43.1" }])
  })

  test("the plan changed and the kept plan names another Node version: I12", () => {
    const kept = new Map([
      ["web", { hash: hex("b"), node: "22.23.5", plan: "{}" }],
    ])
    expect(
      railpackFacts(input({ history: history(hex("b")), kept })).notes
    ).toEqual([{ id: "I12", service: "web", now: "22.23.6", was: "22.23.5" }])
  })

  test("the plan changed, the reason not known: I13 naming the history's deploy", () => {
    const same = new Map([
      ["web", { hash: hex("b"), node: "22.23.6", plan: "{}" }],
    ])
    const other = new Map([
      ["web", { hash: hex("c"), node: "22.23.5", plan: "{}" }],
    ])
    for (const kept of [new Map(), same, other])
      expect(
        railpackFacts(input({ history: history(hex("b")), kept })).notes
      ).toEqual([{ id: "I13", service: "web", deploy: 6 }])
  })

  test("a history whose build of the service was a Dockerfile build: no reason", () => {
    const dockerfile: RailpackFactsInput["history"] = {
      deploy: 6,
      builds: [
        {
          services: ["web"],
          build: { builder: { name: "dockerfile" } } as unknown as Build,
        },
      ],
    }
    expect(railpackFacts(input({ history: dockerfile })).notes).toEqual([])
  })
})

describe("I14, no lockfile (T238)", () => {
  test("npm with no lockfile at the top of the folder sent: I14, once for the deploy", () => {
    const bare = { ...BUILD, lockfile: false }
    expect(
      railpackFacts(
        input({ builds: [bare, { ...bare, services: ["worker"] }] })
      ).warnings
    ).toEqual([{ id: "I14", server: "prod-1" }])
  })

  test("a lockfile, another tool, or no Node app: none", () => {
    for (const build of [
      BUILD,
      { ...BUILD, lockfile: false, info: { language: "node", tool: "pnpm" } },
      { ...BUILD, lockfile: false, info: { language: null } },
    ] as RailpackBuildFacts[])
      expect(railpackFacts(input({ builds: [build] })).warnings).toEqual([])
  })

  test("hasNodeLockfile: each Node tool's lockfile at the top, never one deeper or a folder of the name", () => {
    const file = (name: string) =>
      ({ name, kind: "file", mode: 0o644, size: 1 }) as unknown as SentEntry
    for (const name of NODE_LOCKFILES)
      expect(hasNodeLockfile([file(name)])).toBe(true)
    expect(hasNodeLockfile([file("app/package-lock.json")])).toBe(false)
    expect(
      hasNodeLockfile([
        { name: "yarn.lock", kind: "folder", mode: 0o755, size: 0 },
      ])
    ).toBe(false)
  })
})
