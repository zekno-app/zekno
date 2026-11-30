/**
 * The forms the program said with a row's id, or with a sentence that was
 * not quite true, approved by the maintainer on 2026-11-30
 * (specs/016-build-from-source, design/lines.md, "Written on 2026-11-29"
 * part B, and "Written on 2026-11-28": G30 and G43): the words of
 * shared/build-words.ts, build-failed-words.ts and build-status-words.ts,
 * each written with lines.md's example values (`web` on `prod-1`, `shop`
 * running deploy 6, `NPM_TOKEN` and `SENTRY_AUTH_TOKEN`, the build plugin
 * 0.40.0) and pinned word for word against its row of that section
 * (test/support/build-rows-sections.ts); a part a row gives as an approved
 * row's ("then E11's line of what to do") against that row
 * (test/support/build-rows.ts). A stop's first sentence fits one line of
 * 100 columns beside its mark, and it ends the run with exit status 1.
 */
import { describe, expect, test } from "bun:test"

import {
  failedPlain,
  failedWords,
  leadText,
} from "../../src/shared/build-failed-words"
import {
  BuildStop,
  exitStatusOf,
  lineText,
  type LineOf,
} from "../../src/shared/build-lines"
import { G30, G43, G47 } from "../../src/shared/build-status-words"
import {
  B19,
  B20,
  buildsRow,
  F1,
  F4b,
  readsRows,
} from "../../src/shared/build-words"
import type { FailedLead } from "../../src/shared/deploy-build"
import { drawnRow, pins } from "../support/build-rows"
import {
  ON_28,
  ON_29,
  pinsIn,
  pinsRefusalIn,
} from "../support/build-rows-sections"
import { firstSentence, fitsOneLine } from "../support/line-rules"

/** A refusal's first sentence and its rest. */
const parts = (said: string): [string, string] => {
  const first = firstSentence(said)
  return [first, said.slice(first.length + 1)]
}

describe("G47: `pack_missing` to a rollback, or to a deploy that signed no build", () => {
  test("to a rollback: its two parts, word for word, exit status 1", () => {
    const line: LineOf<"G47"> = { id: "G47", server: "prod-1", to: "rollback" }
    const said = G47(line)
    pinsRefusalIn(ON_29, "G47", said)
    expect(said).toBe(
      "prod-1 asked for the code of a build, and a rollback sends no code. Nothing of this rollback ran. To go back to it, deploy that code again from a checkout."
    )
    expect(lineText(line)).toBe(said)
    expect(new BuildStop(line).message).toBe(said)
    fitsOneLine(said)
    expect(exitStatusOf("G47")).toBe(1)
  })

  test("to a deploy that signed no build", () => {
    const said = lineText({ id: "G47", server: "prod-1", to: "deploy" })
    pinsRefusalIn(ON_29, "G47", said)
    expect(said).toBe(
      "prod-1 asked for code to build, and this deploy builds nothing. Nothing of it ran. Run zekno status to compare its version with this zekno's."
    )
    fitsOneLine(said)
  })
})

describe("F4b (step 1b): the build plugin, and several build secrets", () => {
  const ENGINE: LineOf<"F4b"> = {
    id: "F4b",
    server: "prod-1",
    part: "engine",
    version: "29.12.0",
    service: "web",
    secrets: ["NPM_TOKEN"],
  }

  test("the build plugin newer than the runner was checked with: its own first sentence, F4b's second part", () => {
    const line: LineOf<"F4b"> = { ...ENGINE, part: "buildx", version: "0.40.0" }
    const said = lineText(line)
    pinsRefusalIn(ON_29, "F4b", said)
    expect(firstSentence(said)).toBe(
      "prod-1's build plugin 0.40.0 is newer than this runner was checked with for build secrets."
    )
    expect(F4b(line)).toBe(said)
    // 92 columns with its mark, as the row says.
    expect(`✖ ${firstSentence(said)}`.length).toBe(92)
    fitsOneLine(said)
  })

  test("two build secrets: the approved first sentence, then the names joined", () => {
    const said = F4b({ ...ENGINE, secrets: ["NPM_TOKEN", "SENTRY_AUTH_TOKEN"] })
    const [first, rest] = parts(said)
    pins("F4b", first)
    pinsIn(ON_29, "F4b", rest)
  })
})

describe("B19 (step 1b): a secret the build already reads, and a list that names others", () => {
  test("the Dockerfile declares with ARG a secret build.secrets already gives the build", () => {
    const line: LineOf<"B19"> = {
      id: "B19",
      service: "web",
      name: "NPM_TOKEN",
      app: "shop",
      secrets: ["NPM_TOKEN"],
    }
    const said = B19(line)
    pinsIn(ON_29, "B19", `! ${said}`)
    expect(lineText(line)).toBe(said)
    expect(exitStatusOf("B19")).toBeUndefined()
  })

  test("build.secrets names others: the advice sets the whole list, the names already there first", () => {
    const said = B19({
      id: "B19",
      service: "web",
      name: "SESSION_KEY",
      app: "shop",
      secrets: ["NPM_TOKEN"],
    })
    pinsIn(ON_29, "B19", `! ${said}`)
    expect(said).toContain(
      "`zekno settings set web.build-secrets NPM_TOKEN,SESSION_KEY`"
    )
  })

  test("with no build secret, as approved", () => {
    const said = B19({
      id: "B19",
      service: "web",
      name: "SESSION_KEY",
      app: "shop",
      secrets: [],
    })
    expect(said).toContain(
      "run `zekno settings set web.build-secrets SESSION_KEY`, and read it"
    )
  })
})

describe("the summary's rows and notes: H2 with several builds, B20 for one name, D12 for one service", () => {
  test("H2: a row for each build's plain variables, then one for each of its build secrets", () => {
    const rows = readsRows({
      id: "H2",
      reads: [
        { service: "web", names: ["API_URL"], secrets: ["NPM_TOKEN"] },
        { service: "worker", names: [], secrets: ["NPM_TOKEN"] },
      ],
    })
    pinsIn(ON_29, "H2", drawnRow(rows[0]!))
    for (const row of rows.slice(1)) {
      expect(row.label).toBe("")
      pinsIn(ON_29, "H2", `${row.value} ${row.reason!}`)
    }
    expect(rows).toHaveLength(3)
  })

  test("B20 for one name", () => {
    const line: LineOf<"B20"> = {
      id: "B20",
      service: "web",
      names: ["SESSION_KEY"],
    }
    pinsIn(ON_29, "B20", B20(line))
    expect(lineText(line)).toBe(B20(line))
  })

  test("D12 for a build of one service keeps the word fresh; for several, as approved", () => {
    const one = buildsRow(
      [{ services: ["web"], dockerfile: "Dockerfile" }],
      true
    )
    pinsIn(ON_29, "D12", drawnRow(one))
    expect(
      lineText({
        id: "D12",
        builds: [{ services: ["web"], dockerfile: "Dockerfile" }],
      })
    ).toBe("builds  web, a fresh build with Dockerfile")
    const two = buildsRow(
      [{ services: ["web", "worker"], dockerfile: "Dockerfile" }],
      true
    )
    pins("D12", drawnRow(two))
    // Not fresh, B9 as approved: a build of one service names no build.
    pins(
      "B9",
      buildsRow([
        { services: ["web"], dockerfile: "Dockerfile" },
        { services: ["worker"], dockerfile: "docker/worker.Dockerfile" },
      ]).value
    )
  })
})

describe("F1 for a runner that reports no version", () => {
  test("the version left out, then F1's second part", () => {
    const said = F1({ id: "F1", server: "prod-1", version: undefined })
    const [first, rest] = parts(said)
    pinsIn(ON_29, "F1", first)
    pins("F1", rest)
  })
})

const FAILED = { service: "web", server: "prod-1", app: "shop", running: 6 }

/** A failed build's lead and its line of what to do, as part E draws them. */
const said = (lead: FailedLead) => {
  const words = failedWords(lead)
  return { lead: `✖ ${leadText(words)}`, next: words.next }
}

describe("a failed build's forms (E7, E8, E11, E15, E20)", () => {
  test("E8 when the app has no deploy running: the lead says so, the line of what to do shorter", () => {
    const { lead, next } = said({ id: "E8", ...FAILED, running: null })
    pinsIn(ON_29, "E8", lead)
    pinsIn(ON_29, "E8", next!)
    // With a deploy running, as approved.
    const running = said({ id: "E8", ...FAILED })
    pins("E8", running.lead)
    pins("E8", running.next!)
  })

  test("E7 for a file that looks like a private key: B8's advice", () => {
    const lead: FailedLead = {
      id: "E7",
      ...FAILED,
      path: "certs/server.key",
      kind: "private_key",
      include: [],
    }
    const { lead: first, next } = said(lead)
    pinsIn(ON_29, "E7", first)
    pinsIn(ON_29, "E7", next!)
    expect(failedPlain(lead)).toBe(`${first.slice(2)} ${next!}`)
  })

  test("E11 when the runner reports a processor as other: the image's, the server's, or both", () => {
    const forms: [LineOf<"E11">["image"], LineOf<"E11">["host"]][] = [
      ["other", "amd64"],
      ["arm64", "other"],
      ["other", "other"],
    ]
    for (const [image, host] of forms) {
      const { lead, next } = said({ id: "E11", ...FAILED, image, host })
      pinsIn(ON_29, "E11", lead)
      pins("E11", next!)
      fitsOneLine(lead.slice(2))
    }
    // Both known, as approved.
    pins(
      "E11",
      said({ id: "E11", ...FAILED, image: "arm64", host: "amd64" }).lead
    )
  })

  test("E20 when the app has no deploy running: E2's sentence on which deploy runs", () => {
    const { lead, next } = said({ id: "E20", ...FAILED, running: null })
    pinsIn(ON_29, "E20", lead)
    pins("E20", next!)
  })

  test("E15 when the other app's build started under a minute ago: in seconds", () => {
    const text = lineText({
      id: "E15",
      server: "prod-1",
      app: "blog",
      seconds: 40,
      limit: 1800,
    })
    const [first, rest] = parts(text)
    pinsIn(ON_29, "E15", first)
    pins("E15", rest)
  })
})

describe("G30: the words for each reason a build failed, in zekno status", () => {
  test.each([
    ["step_failed", "a step failed"],
    ["out_of_disk", "out of disk"],
    ["time_limit", "the time limit"],
    ["wrong_processor", "built for another processor"],
    ["cache_used", "a fresh build used the cache"],
    ["team_changed", "the team list changed"],
    ["reserved_image", "it named an image built for another app"],
  ] as const)("%s: %s", (ended, words) => {
    const line: LineOf<"G30"> = { id: "G30", deploy: 8, ended }
    pinsIn(ON_28, "G30", `  ${G30(line)}`)
    expect(lineText(line)).toBe(`deploy 8  ✖ build failed: ${words}`)
  })

  test("the two approved, as they were; a dropped connection is no reason (approved on 2026-12-01)", () => {
    pins("G30", `  ${G30({ id: "G30", deploy: 8, ended: "out_of_memory" })}`)
    pins("G30", `  ${G30({ id: "G30", deploy: 8, ended: "runner_restarted" })}`)
    // @ts-expect-error: a dropped connection never ends a build, so no line carries it.
    const dropped: LineOf<"G30"> = { id: "G30", deploy: 8, ended: "dropped" }
    expect(dropped.id).toBe("G30")
  })
})

describe("G43: a rollback to a deploy whose build failed, found before signing", () => {
  test("its two parts, word for word; a build no longer kept as approved", () => {
    const line: LineOf<"G43"> = {
      id: "G43",
      server: "prod-1",
      deploy: 2,
      found: "before_signing",
      failed: true,
    }
    const text = G43(line)
    pinsRefusalIn(ON_28, "G43", text)
    expect(lineText(line)).toBe(text)
    fitsOneLine(text)
    expect(G43({ ...line, failed: false })).toBe(
      "prod-1 no longer keeps the build of deploy 2. To go back to it, deploy that code again from a checkout. Nothing was signed."
    )
  })
})
