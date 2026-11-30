/**
 * The words of a build's settings file (specs/016-build-from-source,
 * design/lines.md parts A, C, F and G; tasks T140, T142, T146, T152): each sentence written
 * with lines.md's example values (the app `shop`, its service `web` on port
 * 3000, the folder `~/code/shop`, `zekno.app.json`) and pinned word for word
 * against its row, read from lines.md itself (test/support/build-rows.ts).
 * Each stop's first sentence fits one line of 100 columns beside its mark;
 * no em dash; the runner is never called an agent.
 */
import { describe, expect, test } from "bun:test"

import {
  A1,
  A10,
  A12,
  A14,
  A15_COLLAPSED,
  A18_IMAGE,
  A3,
  A4,
  A7,
  A8,
  A9,
  buildFault,
  C20,
  C21a,
  C21b,
  F5,
  G25,
} from "../../src/settings/build-words"
import { notSettings, SV7 } from "../../src/settings/fault-words"
import { settingWords } from "../../src/settings/setting-words"
import { IN3 } from "../../src/settings/words"
import { exitStatusOf, lineText } from "../../src/shared/build-lines"
import { pins, pinsRefusal, spansOf } from "../support/build-rows"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"

const FILE = "zekno.app.json"

describe("A. the first deploy in a folder with a Dockerfile (T140)", () => {
  test("A1, the note before the block", () => {
    pins("A1", A1)
    expect(lineText({ id: "A1" })).toBe(A1)
  })

  test("A3: the block of the settings file, its rows as zekno settings shows them; no Networking row with no port", () => {
    const block = A3("web", "Dockerfile", 3000)
    pins("A3", block.title)
    pins("A3", block.service)
    for (const row of block.rows)
      pins(
        "A3",
        row.section === ""
          ? `${row.label}  ${row.value}`
          : `${row.section}  ${row.label}  ${row.value}`
      )
    expect(block.rows.map((row) => row.section)).toEqual([
      "Source",
      "Build",
      "",
      "Networking",
    ])
    expect(A3("web", "Dockerfile", null).rows.map((row) => row.label)).toEqual([
      "root",
      "builder",
      "dockerfile",
    ])
    expect(A3("web", "Dockerfile.dev", 5173).rows.at(-2)!.value).toBe(
      "Dockerfile.dev"
    )
  })

  test("A4, the PORT note", () => {
    pins("A4", A4({ id: "A4", service: "web", port: 3000 }))
  })

  test("A7 in both forms, and A18 asks it word for word", () => {
    pins("A7", `? ${A7({ ignore: true })}`)
    pins("A7", `? ${A7({ ignore: false })}`)
    expect(lineText({ id: "A18", ignore: true })).toBe(A7({ ignore: true }))
    expect(lineText({ id: "A7", ignore: false })).toBe(A7({ ignore: false }))
  })

  test("A8 and A9: each answer's label and dim detail", () => {
    for (const answer of Object.values(A8(3000))) {
      pins("A8", answer.label)
      if ("detail" in answer) pins("A8", answer.detail)
    }
    for (const answer of Object.values(A9)) {
      pins("A9", answer.label)
      if ("detail" in answer) pins("A9", answer.detail)
    }
    expect(Object.keys(A8(3000))).toEqual(["port", "another", "none", "no"])
    expect(Object.keys(A9)).toEqual(["port", "none", "no"])
  })

  test("A10: what the answer leaves, for a port named, another and none", () => {
    for (const port of [3000, 8080, null]) {
      const { collapsed, label } = A10({ id: "A10", port })
      pins("A10", `✔ ${collapsed}  ${label}`)
    }
  })

  test("A11: the port asked and its rule are today's words", () => {
    const port = settingWords("port")
    expect(port.question).toBe("Port")
    pins("A11", `? ${port.question} ›`)
    pins("A11", port.notA)
    pins("A11", port.rule)
  })

  test("A12 in both forms", () => {
    pins("A12", `✔ ${A12({ id: "A12", ignore: true })}`)
    pins("A12", `✔ ${A12({ id: "A12", ignore: false })}`)
  })

  test("A14 and A15: which Dockerfile, a row's detail only when it names a port, and what it leaves", () => {
    pins("A14", `? ${A14.question}`)
    pins("A14", A14.detail(3000)!)
    pins("A14", A14.detail(5173)!)
    expect(A14.detail(null)).toBeUndefined()
    pins("A15", `✔ ${A15_COLLAPSED}  Dockerfile.dev`)
    expect(lineText({ id: "A15", dockerfile: "Dockerfile.dev" })).toBe(
      "Dockerfile  Dockerfile.dev"
    )
  })

  test("A18's last row, `Run an image instead` `asks for its name`", () => {
    pins("A18", A18_IMAGE.label)
    pins("A18", A18_IMAGE.detail!)
  })

  test("G25: `zekno settings init` that also wrote a .dockerignore, in IN3's pattern (T152)", () => {
    const both = G25({ id: "G25", ignore: true })
    pins("G25", `✔ ${both.text}  ${both.detail}`)
    const one = G25({ id: "G25", ignore: false })
    pins("G25", `✔ ${one.text}  ${one.detail}`)
    expect(one).toEqual({ text: IN3.text, detail: IN3.detail })
    expect(lineText({ id: "G25", ignore: true })).toBe(
      `${both.text}  ${both.detail}`
    )
  })
})

describe("C21a and C21b: the stops of a build's settings, written after the approval of 2026-11-27 (T152)", () => {
  test("C21a: no Dockerfile named, and the folder sent holds several", () => {
    const said = C21a({
      id: "C21a",
      file: FILE,
      service: "web",
      dockerfiles: ["Dockerfile", "Dockerfile.prod", "api/Dockerfile"],
    })
    pinsRefusal("C21a", said)
    fitsOneLine(said)
    keepsTheHabits(said)
    expect(exitStatusOf("C21a")).toBe(1)
  })

  test("C21b in its four forms: the home folder or zekno's own, is or holds", () => {
    const forms = [
      ["is", "home", "/Users/ada", "is your home folder, /Users/ada"],
      ["holds", "home", "/Users/ada", "holds your home folder, /Users/ada"],
      [
        "is",
        "zekno",
        "/Users/ada/.zekno",
        "is zekno's own folder, /Users/ada/.zekno",
      ],
      [
        "holds",
        "zekno",
        "/Users/ada/.zekno",
        "holds zekno's own folder, /Users/ada/.zekno",
      ],
    ] as const
    for (const [relation, whose, folder, form] of forms) {
      const said = C21b({ id: "C21b", service: "web", folder, relation, whose })
      // The row writes its first form whole, and the other three as the words that change.
      if (relation === "is" && whose === "home") pinsRefusal("C21b", said)
      else pins("C21b", form)
      expect(said).toStartWith(`The source.root of web ${form}. `)
      fitsOneLine(said)
      keepsTheHabits(said)
      expect(
        lineText({ id: "C21b", service: "web", folder, relation, whose })
      ).toBe(said)
    }
    expect(exitStatusOf("C21b")).toBe(1)
  })
})

describe("C. stops before signing and the faults of the settings file (T142)", () => {
  test("C20: the Dockerfile the settings name is not there", () => {
    const said = C20({
      id: "C20",
      file: FILE,
      service: "web",
      dockerfile: "Dockerfile.prod",
      folder: "~/code/shop",
    })
    pinsRefusal("C20", said)
    fitsOneLine(said)
  })

  test("C22 to C29 in today's form: `<file> could not be read as settings.` then `<place>: <rule>`", () => {
    const service = "web"
    const lines = [
      { id: "C22", file: FILE, service, repository: true },
      { id: "C22", file: FILE, service, repository: false },
      { id: "C23", file: FILE, service },
      { id: "C24", file: FILE, service },
      { id: "C25", file: FILE, service },
      { id: "C26", file: FILE, service },
      { id: "C27", file: FILE, service },
      { id: "C28", file: FILE, service },
      { id: "C29", file: FILE, service },
    ] as const
    for (const line of lines) {
      const said = buildFault(line)
      pins(line.id, said)
      expect(lineText(line)).toBe(said)
      expect(said.startsWith(`${FILE} could not be read as settings. `)).toBe(
        true
      )
    }
  })

  test("C26 is SV7, changed: said to apps that do not build too (plan item 21 (a))", () => {
    const { place, rule } = SV7("web")
    pins("C26", notSettings(FILE, place, rule))
  })

  test("C30 is removed: no sentence of it is said", () => {
    const [removed] = spansOf("C30")
    const said = [
      buildFault({ id: "C25", file: FILE, service: "web" }),
      F5({ id: "F5", file: FILE, service: "web" }),
    ].join(" ")
    expect(said).not.toContain(removed!)
  })

  test("F5: the Railpack builder named to a zekno of step 1", () => {
    const said = F5({ id: "F5", file: FILE, service: "web" })
    pinsRefusal("F5", said)
    fitsOneLine(said)
  })

  test("every sentence keeps the habits", () => {
    for (const said of [
      A1,
      A7({ ignore: true }),
      C20({
        id: "C20",
        file: FILE,
        service: "web",
        dockerfile: "Dockerfile.prod",
        folder: "~/code/shop",
      }),
      F5({ id: "F5", file: FILE, service: "web" }),
    ])
      keepsTheHabits(said)
  })
})
