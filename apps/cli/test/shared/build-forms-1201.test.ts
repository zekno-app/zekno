/**
 * The program's rows of specs/016-build-from-source, design/lines.md,
 * "Written on 2026-12-01", part A, approved as written on 2026-12-01
 * ("Follow your picks"): B8 and E7 naming `source.include` whole, B19's
 * list in the file's order, G48 for a build still under way, and the forms
 * the program already says that the section records (B29, H20, H3, H4a,
 * B14, C47, E11). Each is written with the section's stand-in values and
 * pinned word for word against its row of that section
 * (test/support/build-rows-sections.ts), a part it gives as an approved
 * row's against that row. The stops of C11, C32 to C38 and C46 are pinned
 * beside their code (test/dockerfile, test/pack, test/templates); G48 and
 * B19 through `zekno status` and the reads in test/ops.
 */
import { describe, expect, test } from "bun:test"

import { H20 } from "../../src/dockerfile/words"
import { factsOf, type FactsBuild } from "../../src/pack/facts"
import { B8 } from "../../src/pack/words"
import { readBackText } from "../../src/settings/build-fault-words"
import { failedPlain, failedWords } from "../../src/shared/build-failed-words"
import { lineText, type LineOf } from "../../src/shared/build-lines"
import { G32Building, G48, G48Parts } from "../../src/shared/build-status-words"
import { buildSummaryOf } from "../../src/shared/build-summary"
import { H4a, secretBlock } from "../../src/shared/build-words"
import type { FailedLead } from "../../src/shared/deploy-build"
import { pins } from "../support/build-rows"
import { ON_1201, ON_29, pinsIn } from "../support/build-rows-sections"
import { example, flat, shopBuild } from "../support/facts-example"
import { firstSentence, fitsOneLine } from "../support/line-rules"

/** A refusal's first sentence and its rest. */
const parts = (said: string): [string, string] => {
  const first = firstSentence(said)
  return [first, said.slice(first.length + 1)]
}

const FAILED = { service: "web", server: "prod-1", app: "shop", running: 6 }

describe("B8 and E7: the advice names source.include whole, the paths already there first", () => {
  test("B8 with certs/client.key already in web's source.include", () => {
    const said = B8({
      id: "B8",
      path: "certs/server.key",
      service: "web",
      kind: "private_key",
      include: ["certs/client.key"],
    })
    pinsIn(ON_1201, "B8", said)
    // In the file's order, each kept as the file holds it.
    expect(
      B8({
        id: "B8",
        path: "id_rsa",
        service: "web",
        kind: "private_key",
        include: ["z.pem", "a.pem"],
      })
    ).toContain("`zekno settings set web.include z.pem,a.pem,id_rsa`")
  })

  test("B8 as the summary says it, from the facts", () => {
    const facts = factsOf({
      ...example,
      builds: [{ ...shopBuild, include: ["certs/client.key"] }],
    })
    const b8 = flat(facts).notes.find((line) => line.id === "B8")!
    expect(b8).toMatchObject({ include: ["certs/client.key"] })
    pinsIn(ON_1201, "B8", buildSummaryOf(facts).notes[2]!)
  })

  test("E7: its lead, then B8's whole list in its line of what to do; with no terminal one line", () => {
    const lead: FailedLead = {
      id: "E7",
      ...FAILED,
      path: "certs/server.key",
      kind: "private_key",
      include: ["certs/client.key"],
    }
    const { first, runs, next } = failedWords(lead)
    pinsIn(ON_1201, "E7", `✖ ${first} ${runs!}`)
    pinsIn(ON_1201, "E7", next!)
    expect(failedPlain(lead)).toBe(`${first} ${runs!} ${next!}`)
  })
})

describe("E11 for a server whose processor is other: kept as approved on 2026-11-29 (a recorded choice)", () => {
  test("its lead, 103 columns with its mark; its first sentence alone fits", () => {
    const { first, runs } = failedWords({
      id: "E11",
      ...FAILED,
      image: "arm64",
      host: "other",
    })
    const lead = `✖ ${first} ${runs!}`
    pinsIn(ON_1201, "E11", lead)
    expect(lead.length).toBe(103)
    fitsOneLine(lead.slice(2))
  })
})

describe("G48: a build of the app still under way, in zekno status", () => {
  const line = (phase: LineOf<"G48">["phase"]): LineOf<"G48"> => ({
    id: "G48",
    deploy: 7,
    seconds: 240,
    limit: 1800,
    phase,
  })

  test.each(["building", "stopping", "starting"] as const)(
    "%s: set in by two under the app's line",
    (phase) => {
      pinsIn(ON_1201, "G48", `  ${G48(line(phase))}`)
      expect(lineText(line(phase))).toBe(G48(line(phase)))
    }
  )

  test("its time as D19's live line words it: whole minutes of a limit in minutes, else seconds", () => {
    expect(G48Parts(line("building")).time).toBe("4 of 30 minutes")
    expect(G48Parts({ ...line("building"), limit: 90 }).time).toBe(
      "90 of 90 seconds"
    )
    expect(G48Parts(line("stopping")).time).toBeUndefined()
  })

  test("with no terminal: G32's line, tab-separated", () => {
    const plain = G32Building({
      app: "shop",
      service: "web",
      ...line("building"),
    })
    pinsIn(ON_1201, "G48", plain.replaceAll("\t", "<TAB>"))
  })
})

describe("recorded as the program already says them", () => {
  const web: FactsBuild = { ...shopBuild, services: ["web"] }

  test("B29: two plain variables and one build secret, then two", () => {
    const args = [
      { name: "API_URL", value: "https://api.shop.example.com" },
      { name: "NODE_ENV", value: "production" },
    ]
    for (const secrets of [["NPM_TOKEN"], ["NPM_TOKEN", "SENTRY_AUTH_TOKEN"]]) {
      const plain = buildSummaryOf(
        factsOf({ ...example, builds: [{ ...web, args, secrets }] })
      ).plain.filter((each) => each.startsWith("The build of web reads"))
      expect(plain).toHaveLength(1)
      pinsIn(ON_1201, "B29", plain[0]!)
    }
  })

  test("H20 for a build that reads two secrets: its // syntax= and JSON-object forms", () => {
    const of = (form: "//" | "json") =>
      parts(
        H20({
          id: "H20",
          service: "web",
          secrets: ["NPM_TOKEN", "SENTRY_AUTH_TOKEN"],
          line: 1,
          server: "prod-1",
          form,
        })
      )
    const [slashes, slashesRest] = of("//")
    pinsIn(ON_1201, "H20", slashes)
    pins("H20", slashesRest)
    const [json, jsonRest] = of("json")
    pinsIn(ON_1201, "H20", json)
    pinsIn(ON_1201, "H20", jsonRest)
    pinsIn(ON_29, "H20", jsonRest)
  })

  test("H3, H4a and B14: an image that is a base and copied from, one line for each place to pin", () => {
    const both: FactsBuild = {
      ...web,
      unpinned: ["node:22-slim"],
      taken: [{ image: "node:22-slim", use: "copy" }],
    }
    for (const secrets of [["NPM_TOKEN"], []]) {
      const id = secrets.length > 0 ? "H3" : "B14"
      const warnings = buildSummaryOf(
        factsOf({ ...example, builds: [{ ...both, secrets }] })
      ).warnings.filter((each) => each.text.includes("node:22-slim"))
      expect(warnings).toHaveLength(2)
      for (const { text, dim } of warnings) {
        pinsIn(ON_1201, id, `! ${text}`)
        pinsIn(ON_1201, id, dim!)
      }
    }
    const { under } = secretBlock({
      id: "H4",
      service: "web",
      secret: "NPM_TOKEN",
      images: ["node:22-slim"],
      taken: [{ image: "node:22-slim", use: "copy" }],
    })
    for (const { text } of under.slice(0, 2)) pinsIn(ON_1201, "H4a", text)
    expect(under[0]!.text).toBe(
      H4a({ id: "H4a", secret: "NPM_TOKEN", image: "node:22-slim" })
    )
  })

  test("C47: zekno settings set reading the changed file back says CS17's form with the fault's place and rule; F5 by its row", () => {
    pinsIn(
      ON_1201,
      "C47",
      readBackText({ id: "C27", service: "web" }, "zekno.app.json")
    )
    const [f5, rest] = parts(
      readBackText({ id: "F5", service: "web" }, "zekno.app.json")
    )
    pinsIn(ON_1201, "C47", f5)
    pinsIn(ON_1201, "C47", rest)
  })
})
