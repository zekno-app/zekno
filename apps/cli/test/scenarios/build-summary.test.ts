/**
 * The summary before signing a deploy that builds (specs/016-build-from-source,
 * contracts/cli.md CL5; design/lines.md part B; board `BuildSummary`; tasks
 * T141; quickstart.md, US2's Mac tests). At a stand-in terminal 100 columns
 * wide, lines.md's example facts are drawn as the board draws them: the
 * block, the warnings with `!`, the notes dim and set in by two, and the
 * panel's `builds` and `sends` rows after `from`. With no terminal, and with
 * `--json`, each fact is one sentence on standard error before anything is
 * signed (B29), and standard output keeps only the result line or the one
 * JSON object. Lines are their words (pinned against lines.md in
 * test/pack/words.test.ts and test/shared/build-words.test.ts). A temporary
 * `ZEKNO_HOME` and `memoryKeyStore()`; the server is this repository's
 * runner with the stand-in Docker, `builder`, `builds` and `deploy` answered
 * as CO12 gives them (test/support/build-session.ts).
 */
import { describe, expect, test } from "bun:test"
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { factsOf, type FactsInput } from "../../src/pack/facts"
import { buildSummaryOf, panelRowsOf } from "../../src/shared/build-summary"
import {
  builderAnswer,
  buildsAnswer,
  standInSessions,
  started,
} from "../support/build-session"
import { example, MB, shopBuild, shopFolder } from "../support/facts-example"
import { answering, ready } from "../support/helpers"
import { shows, terminal } from "../support/terminal"

/** The board's first frame: lines.md's example with the left-out files it draws and `web`'s B20 alone. */
const BOARD_INPUT: FactsInput = {
  ...example,
  folders: [
    {
      ...shopFolder,
      walk: {
        ...shopFolder.walk,
        leftOut: shopFolder.walk.leftOut.slice(0, 5),
      },
    },
  ],
  builds: [{ ...shopBuild, onlyApp: shopBuild.onlyApp.slice(0, 1) }],
}

/**
 * The board `BuildSummary`, "the first deploy from this folder on this
 * machine", but B13, whose fact this example has not, and with B7 for
 * `.env.local` too: B7 is said for each `.env` or `.env.*` left out, where
 * the board draws the first.
 */
const BOARD = [
  "Sends this folder to prod-1  sealed, so only prod-1 can open it",
  "  files     1,204 files, 18 MB",
  "  largest   src 9 MB, public 6 MB, prisma 1 MB",
  "  left out  node_modules, .next (.dockerignore)",
  "            .git (zekno's own rule)",
  "            .env, .env.local (they look like they hold secrets)",
  "  builds    web and worker, one build with Dockerfile",
  "  reads     API_URL (a plain variable)",
  "! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.",
  "  To pin it, write node:22-slim@sha256:<digest> in its FROM line.",
  "  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret",
  "  import .env.",
  "  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno",
  "  secret import .env.local.",
  "  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.",
  "  NODE_ENV, PORT, DATABASE_URL and SESSION_KEY reach only the running app, not the build of web. A",
  "  build reads a plain variable only when the Dockerfile declares it with ARG.",
  "  This signature does not cover what the build downloads while it runs, such as base images named by",
  "  tag and packages.",
]

describe("at a stand-in terminal, 100 columns wide (board `BuildSummary`)", () => {
  test("lines.md's example: the block, the warning with `!` and its dim line, the notes set in by two", async () => {
    const t = terminal(100, 40)
    t.ui.buildSummary(buildSummaryOf(factsOf(BOARD_INPUT)))
    await shows(t, BOARD[0]!)
    await shows(t, BOARD.at(-1)!)
    expect(t.lines()).toEqual(BOARD)
    await t.ui.close()
  })

  test("B6's label makes the labels 11 wide, keeping two spaces before every value", async () => {
    const t = terminal(100, 40)
    const facts = factsOf({
      ...BOARD_INPUT,
      folders: [
        {
          ...BOARD_INPUT.folders[0]!,
          walk: {
            ...BOARD_INPUT.folders[0]!.walk,
            secretsSent: [
              {
                path: "certs/server.key",
                kind: "private_key",
                named: "certs/server.key",
              },
            ],
          },
        },
      ],
    })
    t.ui.buildSummary(buildSummaryOf(facts))
    await shows(
      t,
      "  also sent  certs/server.key (zekno.app.json names it, and you agreed on this machine)"
    )
    expect(t.lines()).toContain("  files      1,204 files, 18 MB")
    expect(t.lines()).toContain(
      "  builds     web and worker, one build with Dockerfile"
    )
    await t.ui.close()
  })

  test("two folders sent: one group for each, its B12 warning under it, then the rows said once", async () => {
    const t = terminal(100, 40)
    const api = {
      ...shopFolder,
      root: "/work/shop/api",
      walk: { ...shopFolder.walk, leftOut: [] },
      limits: { ...shopFolder.limits, bytes: 184 * MB, files: 20, largest: [] },
    }
    const facts = factsOf({
      ...BOARD_INPUT,
      folders: [BOARD_INPUT.folders[0]!, api],
      builds: [
        { ...BOARD_INPUT.builds[0]!, key: "a".repeat(64) },
        {
          ...shopBuild,
          services: ["api"],
          folder: 1,
          key: "c".repeat(64),
          onlyApp: [],
          unpinned: [],
          args: [],
        },
      ],
    })
    t.ui.buildSummary(buildSummaryOf(facts))
    await shows(
      t,
      "  builds    web and worker, one build with Dockerfile, api with Dockerfile"
    )
    const lines = t.lines()
    const titles = lines.filter((line) => line.startsWith("Sends this folder"))
    expect(titles).toHaveLength(2)
    const warning = lines.findIndex((line) =>
      line.startsWith("! This deploy sends 184 MB.")
    )
    expect(warning).toBeGreaterThan(lines.indexOf(titles[1]!))
    expect(warning).toBeLessThan(
      lines.indexOf(
        "  builds    web and worker, one build with Dockerfile, api with Dockerfile"
      )
    )
    await t.ui.close()
  })

  test("the panel's builds and sends rows come after `from` (B28), and a fresh build's row is D12's", () => {
    expect(panelRowsOf(factsOf(BOARD_INPUT))).toEqual([
      { label: "builds", value: "web and worker, one build with Dockerfile" },
      { label: "sends", value: "1,204 files, 18 MB" },
    ])
    expect(panelRowsOf(factsOf({ ...BOARD_INPUT, fresh: true }))[0]).toEqual({
      label: "builds",
      value: "web and worker, one fresh build with Dockerfile",
    })
  })
})

describe("B30, the server reports an older fresh build, or none (board `BuildNewLines`; T152)", () => {
  const older = factsOf({
    ...BOARD_INPUT,
    older: [
      { service: "web", reported: 3, signed: 5 },
      { service: "worker", reported: null, signed: 5 },
    ],
  })
  const OLDER =
    "prod-1 reports an older fresh build of web than this machine's history: deploy 3, not deploy 5. zekno signs the one from deploy 5."
  const NONE =
    "prod-1 reports no fresh build of worker, and this machine's history has one from deploy 5. zekno signs that one."

  test("at a terminal: each a warning with `!`, after B14's, its words wrapped under it set in by two", async () => {
    const t = terminal(100, 40)
    t.ui.buildSummary(buildSummaryOf(older))
    await shows(t, BOARD.at(-1)!)
    const lines = t.lines()
    const at = lines.findIndex((line) =>
      line.startsWith("! prod-1 reports an older fresh build of web")
    )
    expect(at).toBeGreaterThan(
      lines.findIndex((line) => line.startsWith("! The Dockerfile of web"))
    )
    expect(lines.slice(at, at + 4)).toEqual([
      "! prod-1 reports an older fresh build of web than this machine's history: deploy 3, not deploy 5.",
      "  zekno signs the one from deploy 5.",
      "! prod-1 reports no fresh build of worker, and this machine's history has one from deploy 5. zekno",
      "  signs that one.",
    ])
    await t.ui.close()
  })

  test("with no terminal: each its sentence, after the other warnings and before the notes", () => {
    const plain = buildSummaryOf(older).plain
    const at = plain.indexOf(OLDER)
    expect(plain.slice(at, at + 2)).toEqual([OLDER, NONE])
    expect(plain[at - 1]).toBe(
      "To pin it, write node:22-slim@sha256:<digest> in its FROM line."
    )
  })
})

describe("with no terminal: the facts as sentences (B29)", () => {
  test("lines.md's example, one sentence a line, then each warning and note with its backticks", () => {
    expect(buildSummaryOf(factsOf(BOARD_INPUT)).plain).toEqual([
      "Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.",
      "Left out by .dockerignore: node_modules, .next.",
      "Left out by zekno: .git; .env and .env.local, which look like they hold secrets.",
      "web and worker are built once, with Dockerfile.",
      "The build of web reads API_URL.",
      "The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.",
      "To pin it, write node:22-slim@sha256:<digest> in its FROM line.",
      ".env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret import .env`.",
      ".env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret import .env.local`.",
      "web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.",
      "NODE_ENV, PORT, DATABASE_URL and SESSION_KEY reach only the running app, not the build of web. A build reads a plain variable only when the Dockerfile declares it with ARG.",
      "This signature does not cover what the build downloads while it runs, such as base images named by tag and packages.",
    ])
  })
})

/** A ready machine whose folder holds a Dockerfile, a source file, a `.env` and a settings file with one built service. */
async function builtFolder() {
  const m = await ready()
  rmSync(join(m.project, "compose.yaml"))
  const files: Record<string, string> = {
    Dockerfile: "FROM alpine:3.20\nCOPY . /app\n",
    "src/app.js": "console.log(1)\n",
    ".env": "KEY=1\n",
    "zekno.app.json": `${JSON.stringify({ zekno: 1, services: { web: { build: { builder: "dockerfile" } } } })}\n`,
  }
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(m.project, name)), { recursive: true })
    writeFileSync(join(m.project, name), text)
  }
  const stand = standInSessions(m.deps, {
    answer: {
      builder: () => builderAnswer(),
      builds: () => buildsAnswer("shop"),
      deploy: started,
    },
  })
  return { m, stand }
}

const WHERE = ["deploy", "--app", "shop", "--server", "dev"]

describe("zekno deploy with no terminal, and with --json (US2 sc8)", () => {
  test("the facts on standard error before anything is signed; standard output keeps today's result line", async () => {
    const { m } = await builtFolder()
    m.err.length = 0
    m.out.length = 0
    expect(await m.zekno(...WHERE)).toBe(0)
    // The settings file is zekno's own: never sent, and left out by zekno's own rule with .git's kind.
    expect(m.err.slice(0, 6)).toEqual([
      "Sends 2 files, 1 MB to dev. Largest: src 1 MB.",
      "Left out by zekno: zekno.app.json; .env, which look like they hold secrets.",
      // B29 for a build of one service, approved on 2026-11-30: no `once`, which B9 means for services that share a build.
      "web is built with Dockerfile.",
      "The Dockerfile of web starts from alpine:3.20, a tag that can point to another image at any time.",
      "To pin it, write alpine:3.20@sha256:<digest> in its FROM line.",
      ".env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret import .env`.",
    ])
    expect(m.out).toEqual([
      "Deploy 1 of shop is running on dev with no secrets.",
    ])
  }, 60_000)

  test("--json: the same sentences on standard error, and the one JSON object on standard output", async () => {
    const { m } = await builtFolder()
    m.err.length = 0
    m.out.length = 0
    expect(await m.zekno(...WHERE, "--json")).toBe(0)
    expect(m.err[0]).toBe("Sends 2 files, 1 MB to dev. Largest: src 1 MB.")
    expect(m.out).toHaveLength(1)
    expect(JSON.parse(m.out[0]!)).toMatchObject({ outcome: "started" })
  }, 60_000)
})

describe("zekno deploy at a terminal (US2 sc5)", () => {
  test("the block before B24, and nothing of it on standard error", async () => {
    const { m } = await builtFolder()
    const asking = answering(m, [{ yes: true }])
    m.err.length = 0
    expect(await m.zekno(...WHERE)).toBe(0)
    const summary = asking.lines.find(([kind]) => kind === "buildSummary")!
    expect(summary.slice(0, 3)).toEqual([
      "buildSummary",
      "Sends this folder to dev",
      "files\t2 files, 1 MB",
    ])
    expect(asking.asked.map(({ kind }) => kind)).toEqual(["confirm"])
    expect(m.err).toEqual([])
  }, 60_000)
})
