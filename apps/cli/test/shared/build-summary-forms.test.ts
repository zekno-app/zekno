/**
 * The summary's forms approved by the maintainer on 2026-11-30
 * (specs/016-build-from-source, design/lines.md, "Written on 2026-11-29"
 * part B): with no terminal (B29), a build of one service, `web is built
 * with Dockerfile.`, where the sentence of a build two services share said
 * `once`; and (step 1b) a build that reads a build secret, B10's sentence
 * with the secrets after the plain variables, where the build secret was
 * not said at all. At a terminal, H2's `reads` row with several builds: a
 * row for each build's plain variables, then one for each of its build
 * secrets. Made from `pack/facts.ts`'s facts of lines.md's example deploy
 * (test/support/facts-example.ts), each pinned word for word against its
 * row of that section (test/support/build-rows-sections.ts).
 */
import { describe, expect, test } from "bun:test"

import { factsOf, type FactsBuild } from "../../src/pack/facts"
import { buildSummaryOf, panelRowsOf } from "../../src/shared/build-summary"
import { drawnRow, pins } from "../support/build-rows"
import { ON_29, pinsIn } from "../support/build-rows-sections"
import { example, shopBuild } from "../support/facts-example"

/** The summary of the example deploy with `builds` in place of its own. */
const summaryOf = (builds: FactsBuild[]) =>
  buildSummaryOf(factsOf({ ...example, builds }))

const web: FactsBuild = { ...shopBuild, services: ["web"] }

describe("B29 with no terminal: a build of one service", () => {
  test("`web is built with Dockerfile.`; a build two services share, as approved", () => {
    const one = summaryOf([web]).plain
    pinsIn(ON_29, "B29", "web is built with Dockerfile.")
    expect(one).toContain("web is built with Dockerfile.")
    expect(one.some((line) => line.includes("built once"))).toBe(false)
    const shared = summaryOf([shopBuild]).plain
    pins("B29", "web and worker are built once, with Dockerfile.")
    expect(shared).toContain("web and worker are built once, with Dockerfile.")
  })
})

describe("B29 with no terminal (step 1b): a build that reads a build secret", () => {
  test.each([
    [
      [{ name: "API_URL", value: "https://api.shop.example.com" }],
      ["NPM_TOKEN"],
      "The build of web reads API_URL and the build secret NPM_TOKEN.",
    ],
    [[], ["NPM_TOKEN"], "The build of web reads the build secret NPM_TOKEN."],
    [
      [{ name: "API_URL", value: "https://api.shop.example.com" }],
      ["NPM_TOKEN", "SENTRY_AUTH_TOKEN"],
      "The build of web reads API_URL and the build secrets NPM_TOKEN and SENTRY_AUTH_TOKEN.",
    ],
  ] as const)("%j and %j", (args, secrets, sentence) => {
    pinsIn(ON_29, "B29", sentence)
    const plain = summaryOf([{ ...web, args, secrets }]).plain
    expect(plain).toContain(sentence)
    expect(
      plain.filter((line) => line.startsWith("The build of web reads"))
    ).toEqual([sentence])
  })

  test("a build that reads only plain variables, as approved", () => {
    pins("B29", "The build of web reads API_URL.")
    expect(summaryOf([web]).plain).toContain("The build of web reads API_URL.")
  })
})

describe("D12: the panel's builds row of a fresh build of one service", () => {
  test("the row the terminal's panel and the app's (J1) draw after `from` keeps the word fresh", () => {
    const rows = panelRowsOf(
      factsOf({ ...example, builds: [web], fresh: true })
    )
    expect(rows[0]).toEqual({
      label: "builds",
      value: "web, a fresh build with Dockerfile",
    })
    pinsIn(ON_29, "D12", drawnRow(rows[0]!))
    // Not fresh, B28's row as approved.
    expect(panelRowsOf(factsOf({ ...example, builds: [web] }))[0]).toEqual({
      label: "builds",
      value: "web with Dockerfile",
    })
  })
})

describe("H2 at a terminal: the `reads` row with several builds (step 1b)", () => {
  test("web's plain variables, then web's build secret, then worker's", () => {
    const summary = summaryOf([
      { ...web, secrets: ["NPM_TOKEN"] },
      {
        ...shopBuild,
        services: ["worker"],
        key: "c".repeat(64),
        dockerfile: "docker/worker.Dockerfile",
        args: [],
        unpinned: [],
        secrets: ["NPM_TOKEN"],
      },
    ])
    const rows = summary.blocks
      .flatMap((block) => block.rows)
      .filter((row) => row.label === "reads" || row.value.includes(": "))
    expect(rows.map((row) => drawnRow(row))).toEqual([
      "reads     web: API_URL",
      "          web: NPM_TOKEN (a build secret)",
      "          worker: NPM_TOKEN (a build secret)",
    ])
    pinsIn(ON_29, "H2", drawnRow(rows[0]!))
    for (const row of rows.slice(1))
      pinsIn(ON_29, "H2", `${row.value} ${row.reason!}`)
  })
})
