/**
 * The words of step 2's lines that a deploy, `zekno settings` and the first
 * questions say (specs/016-build-from-source, design/lines.md part I, F2,
 * G20, G21, G24, H15, H16, R12c, and the section "Written on 2026-12-01,
 * step 2"; tasks T243 to T245): each sentence written with lines.md's example
 * values and pinned word for word against its row, read from lines.md
 * itself; a stop's first sentence fits one line of 100 columns beside its
 * mark, and ends `Nothing was signed.`; every id says its words, never its
 * id, through `lineText`, whatever the place: a terminal, no terminal and
 * the app say the same text.
 */
import { describe, expect, test } from "bun:test"

import { LIMITS } from "@workspace/core"

import {
  BUILD_SETTING_WORDS,
  builderShown,
  G20,
  G21,
  G22,
  G49,
  H16,
  I38,
  sourceChange,
} from "../../src/settings/build-words"
import {
  BuildStop,
  BuildValueRefused,
  exitStatusOf,
  lineText,
  type BuildLine,
  type LineOf,
} from "../../src/shared/build-lines"
import {
  F2,
  G24,
  H15,
  I1,
  I15,
  I16,
  I2,
  I23,
  I26,
  I27,
  I3,
  I36,
  I37,
  I39,
  I8,
  I8_DEFAULT_PORT,
  R12c,
} from "../../src/shared/build-words-step2"
import { buildSummaryOf } from "../../src/shared/build-summary"
import { B20, buildsRow } from "../../src/shared/build-words"
import { pins, pinsRefusal, spanFrom } from "../support/build-rows"
import { pinsIn, pinsRefusalIn } from "../support/build-rows-sections"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"

/** lines.md's section of step 2's rows, approved as written on 2026-12-01. */
const STEP_2 = "## Written on 2026-12-01, step 2"

/** A yes-or-no question as the boards draw it. */
const asked = (question: string) => `? ${question} (y/N)`

describe("the first questions in a folder with no Dockerfile (T243)", () => {
  test("I1 naming both programs, or the one missing, with their size together", () => {
    pinsIn(
      STEP_2,
      "I1",
      asked(I1({ id: "I1", programs: ["railpack", "mise"], bytes: 62_000_000 }))
    )
    pinsIn(
      STEP_2,
      "I1",
      asked(I1({ id: "I1", programs: ["mise"], bytes: 38_000_000 }))
    )
    // Only Railpack missing: the approved I1's words.
    pins(
      "I1",
      asked(I1({ id: "I1", programs: ["railpack"], bytes: 24_000_000 }))
    )
  })

  test("I2, I3 in its form of 2026-12-01, and I8 in A7's two endings with its first answer's detail", () => {
    pins("I2", asked(I2))
    pinsIn(STEP_2, "I3", I3)
    pins("I8", `? ${I8({ ignore: true })}`)
    pins("I8", `? ${I8({ ignore: false })}`)
    pins("I8", I8_DEFAULT_PORT)
  })
})

describe("the summary's lines of a Railpack build (T243)", () => {
  test("B9's Railpack row: the build named with Railpack's version, alone and beside a Dockerfile build", () => {
    const railpack = { services: ["web"], railpack: "0.43.1" }
    expect(buildsRow([railpack]).value).toBe("web with Railpack 0.43.1")
    pins("B9", buildsRow([railpack]).value)
    // With no terminal the row is B29's sentence, in its two forms of 2026-12-01.
    const plainOf = (services: string[]) =>
      buildSummaryOf({
        folders: [],
        rows: [{ id: "B9", builds: [{ services, railpack: "0.43.1" }] }],
        warnings: [],
        notes: [],
        panel: [],
        said: [],
      }).plain
    expect(plainOf(["web"])).toEqual(["web is built with Railpack 0.43.1."])
    expect(plainOf(["web", "worker"])).toEqual([
      "web and worker are built once, with Railpack 0.43.1.",
    ])
    for (const services of [["web"], ["web", "worker"]])
      pinsIn(STEP_2, "B29", plainOf(services)[0]!)
    // Beside a Dockerfile build, each build in B9's own form, in the order given.
    expect(
      buildsRow([railpack, { services: ["worker"], dockerfile: "Dockerfile" }])
        .value
    ).toBe("web with Railpack 0.43.1, worker with Dockerfile")
  })

  test("B20's Railpack form: the row's first sentence alone, since a Railpack build reads every plain variable", () => {
    const names = ["NODE_ENV", "PORT", "DATABASE_URL", "SESSION_KEY"]
    const whole = spanFrom("B20", "NODE_ENV, PORT, DATABASE_URL")
    const first = whole.slice(0, whole.indexOf(". ") + 1)
    expect(first).toBe(
      "NODE_ENV, PORT, DATABASE_URL and SESSION_KEY reach only the running app, not the build of web."
    )
    const line: LineOf<"B20"> = {
      id: "B20",
      service: "web",
      names,
      railpack: true,
    }
    expect(B20(line)).toBe(first)
    expect(lineText(line)).toBe(first)
    // The Dockerfile form is the row whole, its second sentence about ARG with it.
    expect(B20({ ...line, railpack: undefined })).toBe(whole)
    // One name: `reaches`, and still no second sentence.
    expect(B20({ ...line, names: ["SESSION_KEY"] })).toBe(
      "SESSION_KEY reaches only the running app, not the build of web."
    )
  })

  test("I15, a note, and I16, a warning after its mark", () => {
    pins("I15", I15)
    pins(
      "I16",
      `! ${I16({ id: "I16", service: "web", name: "GIT_AUTH_TOKEN" })}`
    )
  })
})

describe("the stops before signing (T243, T245)", () => {
  test("F2, H15, I23, I26 and I27 in their approved words", () => {
    pinsRefusal(
      "F2",
      F2({ id: "F2", server: "prod-1", version: "0.1.2-dev.1" })
    )
    pinsRefusal("H15", H15({ id: "H15", service: "web", secret: "NPM_TOKEN" }))
    pinsRefusal("I23", I23({ id: "I23", platform: "linux", arch: "arm64" }))
    pinsRefusal("I26", I26({ id: "I26", service: "web" }))
    pinsRefusal(
      "I27",
      I27({ id: "I27", service: "web", count: 33 }, LIMITS.argsPerBuild)
    )
  })

  test("I36 for no network, a Dockerfile and a stage", () => {
    for (const setting of ["network", "dockerfile", "stage"] as const)
      pinsRefusalIn(
        STEP_2,
        "I36",
        I36({ id: "I36", file: "zekno.app.json", service: "web", setting })
      )
  })

  test("I37 and I39 (picks 3 and 7)", () => {
    pinsRefusalIn(
      STEP_2,
      "I37",
      I37({ id: "I37", service: "web", name: "RAILPACK_BUILD_CMD" })
    )
    pinsRefusalIn(
      STEP_2,
      "I39",
      I39({ id: "I39", server: "prod-1", service: "web" })
    )
  })

  test("G24 for a Dockerfile build and for a service that runs an image", () => {
    pins("G24", G24({ id: "G24", service: "web" }))
    pinsIn(STEP_2, "G24", G24({ id: "G24", service: "web", image: true }))
  })

  test("R12c, the runner's no_containerd_store", () => {
    pinsIn(STEP_2, "R12c", R12c)
  })
})

describe("G22's note for a Railpack build (T244)", () => {
  test("its row's words, word for word, said by its id wherever it is said", () => {
    const line: LineOf<"G22"> = {
      id: "G22",
      service: "web",
      server: "prod-1",
      made: "railpack",
    }
    expect(G22(line)).toBe(
      "web's image name is made at deploy, from Railpack's plan."
    )
    pins("G22", G22(line))
    expect(lineText(line)).toBe(G22(line))
    // The server is not in its words: a folder with no zekno.json says the same.
    expect(G22({ ...line, server: "" })).toBe(G22(line))
  })
})

describe("the refusals of zekno settings set for a Railpack build (T243, T245)", () => {
  test("G20's step-2 builder rule, G21, G49 for a Dockerfile and a stage, H16 and I38", () => {
    pinsRefusal("G20", G20({ id: "G20", refused: "builder" })!)
    pins("G21", G21({ id: "G21", service: "web" }))
    pinsIn(
      STEP_2,
      "G49",
      G49({ id: "G49", service: "web", setting: "dockerfile" })
    )
    pinsIn(STEP_2, "G49", G49({ id: "G49", service: "web", setting: "stage" }))
    pins("H16", H16({ id: "H16", service: "web" }))
    pinsRefusalIn(
      STEP_2,
      "I38",
      I38({ id: "I38", service: "web", name: "RAILPACK_BUILD_CMD" })
    )
  })
})

describe("the change lines of a Railpack build (G12 to G14 of 2026-12-01)", () => {
  test("G12 and G13 name Railpack as G10 reads it, with no version; G14 the builder both ways", () => {
    const image = "ghcr.io/example/shop-web:1.4.2"
    const railpack = builderShown("railpack")
    pinsIn(
      STEP_2,
      "G12",
      sourceChange({ id: "G12", service: "web", image, dockerfile: railpack })
    )
    pinsIn(
      STEP_2,
      "G13",
      sourceChange({ id: "G13", service: "web", dockerfile: railpack, image })
    )
    const label = BUILD_SETTING_WORDS.builder.label
    const dockerfile = builderShown("dockerfile")
    pinsIn(STEP_2, "G14", `web · ${label}  ${dockerfile} → ${railpack}`)
    pinsIn(STEP_2, "G14", `web · ${label}  ${railpack} → ${dockerfile}`)
  })
})

describe("every line of step 2 through lineText", () => {
  const stops: BuildLine[] = [
    { id: "F2", server: "prod-1", version: "0.1.2-dev.1" },
    { id: "H15", service: "web", secret: "NPM_TOKEN" },
    { id: "I23", platform: "linux", arch: "arm64" },
    { id: "I26", service: "web" },
    { id: "I27", service: "web", count: 33 },
    { id: "I36", file: "zekno.app.json", service: "web", setting: "stage" },
    { id: "I37", service: "web", name: "RAILPACK_BUILD_CMD" },
    { id: "I39", server: "prod-1", service: "web" },
  ]
  const others: BuildLine[] = [
    { id: "I1", programs: ["railpack", "mise"], bytes: 62_000_000 },
    { id: "I2" },
    { id: "I3" },
    { id: "I8", ignore: true },
    { id: "I15" },
    { id: "I16", service: "web", name: "GIT_AUTH_TOKEN" },
    { id: "R12c" },
    { id: "G24", service: "web" },
    { id: "G21", service: "web" },
    { id: "G49", service: "web", setting: "dockerfile" },
    { id: "H16", service: "web" },
    { id: "I38", service: "web", name: "RAILPACK_BUILD_CMD" },
  ]

  test("says its words, never its id, and keeps the habits", () => {
    for (const line of [...stops, ...others]) {
      const text = lineText(line)
      expect({ id: line.id, text }).not.toEqual({ id: line.id, text: line.id })
      keepsTheHabits(text)
    }
  })

  test("a stop before signing: its first sentence fits 100 columns with its mark, and it ends `Nothing was signed.`", () => {
    for (const line of stops) {
      const text = lineText(line)
      fitsOneLine(text)
      expect(text).toEndWith("Nothing was signed.")
      expect(exitStatusOf(line.id)).toBe(1)
    }
  })

  test("a refusal of set is exit status 2, its message its words", () => {
    const refused = new BuildValueRefused({ id: "G21", service: "web" })
    expect(refused.message).toBe(G21({ id: "G21", service: "web" }))
    for (const id of ["G21", "G49", "H16", "I38"] as const)
      expect(exitStatusOf(id)).toBe(2)
    const stop = new BuildStop({ id: "I26", service: "web" })
    expect(stop.message).toBe(I26({ id: "I26", service: "web" }))
  })

  test("I23 names a system the rows do not, as Node names it", () => {
    expect(
      lineText({ id: "I23", platform: "freebsd", arch: "riscv64" })
    ).toStartWith("This zekno has no Railpack for freebsd on riscv64,")
    expect(
      lineText({ id: "I23", platform: "darwin", arch: "x64" })
    ).toStartWith("This zekno has no Railpack for macOS on x86-64,")
  })
})
