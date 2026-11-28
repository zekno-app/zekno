/**
 * The summary's facts of lines.md's example deploy, for the tests of
 * `pack/facts.ts` (specs/016-build-from-source, contracts/cli.md CL5; tasks
 * T125): the app `shop` on `prod-1`, `web` and `worker` built from one
 * Dockerfile in `/work/shop`, 1,204 files and 18 MB sent, at the first
 * deploy from the folder on this machine. And the ways the tests read the
 * facts: `flat` gives every group's lines then the deploy's, today's lists
 * with one folder sent (decided 2026-11-28, D5); `after` the next deploy,
 * once this one was signed and sent and its notes kept (D4).
 */
import type {
  Facts,
  FactsBuild,
  FactsFolder,
  FactsInput,
} from "../../src/pack/facts"

export const MB = 1000 * 1000

/** The build of `web` and `worker` in lines.md's example. */
export const shopBuild: FactsBuild = {
  services: ["web", "worker"],
  folder: 0,
  key: "b".repeat(64),
  dockerfile: "Dockerfile",
  network: "internet",
  args: [{ name: "API_URL", value: "https://api.shop.example.com" }],
  notGiven: [],
  onlyApp: [
    {
      service: "web",
      names: ["NODE_ENV", "PORT", "DATABASE_URL", "SESSION_KEY"],
    },
    { service: "worker", names: ["DATABASE_URL"] },
  ],
  unpinned: ["node:22-slim"],
}

/** The folder sent in lines.md's example. */
export const shopFolder: FactsFolder = {
  root: "/work/shop",
  above: null,
  walk: {
    ignoreFile: ".dockerignore",
    leftOut: [
      { rule: "ignore_file", path: "node_modules", folder: true },
      { rule: "ignore_file", path: ".next", folder: true },
      { rule: "zekno", path: ".git", why: "git" },
      { rule: "secret_looking", path: ".env", kind: "secrets", named: null },
      {
        rule: "secret_looking",
        path: ".env.local",
        kind: "secrets",
        named: null,
      },
      { rule: "link", path: "assets/shared", out: true },
      {
        rule: "secret_looking",
        path: "certs/server.key",
        kind: "private_key",
        named: null,
      },
    ],
    secretsSent: [],
  },
  limits: {
    bytes: 18 * MB,
    entries: 1_290,
    files: 1_204,
    largest: [
      { folder: "src", bytes: 9 * MB },
      { folder: "public", bytes: 6 * MB },
      { folder: "prisma", bytes: 1 * MB },
    ],
    mostEntries: [],
  },
}

/** lines.md's example deploy, at the first deploy from the folder on this machine. */
export const example: FactsInput = {
  server: "prod-1",
  app: "shop",
  file: "zekno.app.json",
  folders: [shopFolder],
  builds: [shopBuild],
  port: [{ service: "web", port: 3000 }],
  uncommitted: false,
  fresh: false,
  history: undefined,
  kept: new Map(),
}

/** The example with the one folder sent changed. */
export const withFolder = (change: Partial<FactsFolder>): FactsInput => ({
  ...example,
  folders: [{ ...shopFolder, ...change }],
})

/** What `agreed.json` holds once a deploy with these facts was signed and sent. */
export const keptAfter = (facts: Facts): Map<string, string> =>
  new Map(facts.said.map(({ folder, hash }) => [folder, hash]))

/** The next deploy, after one with these facts was sent: the notes were kept. */
export const after = (
  facts: Facts,
  input: FactsInput = example
): FactsInput => ({
  ...input,
  kept: keptAfter(facts),
})

/** The rows, warnings and notes as one list each: every group's, then the deploy's. */
export const flat = (facts: Facts) => ({
  rows: [...facts.folders.flatMap((each) => each.rows), ...facts.rows],
  warnings: [
    ...facts.folders.flatMap((each) => each.warnings),
    ...facts.warnings,
  ],
  notes: [...facts.folders.flatMap((each) => each.notes), ...facts.notes],
})

export const ids = (lines: readonly { id: string }[]) =>
  lines.map((line) => line.id)
