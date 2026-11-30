/**
 * The words of what a deploy sends (specs/016-build-from-source,
 * design/lines.md parts A, B and C; tasks T140, T141, T142, T152): each sentence
 * written with lines.md's example values (`prod-1`, the folder of 1,204
 * files and 18 MB, `src` 9 MB, `public` 6 MB, `prisma` 1 MB, `.env` and
 * `certs/server.key`) and pinned word for word against its row, read from
 * lines.md itself (test/support/build-rows.ts). A row is pinned as the board
 * draws it, its label padded to the panel's 10 columns. Each stop's first
 * sentence fits one line of 100 columns beside its mark.
 */
import { describe, expect, test } from "bun:test"

import {
  A5,
  A5a,
  A6,
  B1,
  B12,
  B13,
  B2,
  B24,
  B26,
  B29Folder,
  B3,
  B4,
  B5,
  B6,
  B7,
  B8,
  C1,
  C19,
  C2,
  C3,
  C4,
  C5,
  C6,
  C7,
  shortened,
  YOUR_SERVER,
} from "../../src/pack/words"
import {
  exitStatusOf,
  lineText,
  type LineOf,
} from "../../src/shared/build-lines"
import { drawnRow, pins, pinsRefusal } from "../support/build-rows"
import {
  firstSentence,
  fitsOneLine,
  keepsTheHabits,
} from "../support/line-rules"

const SERVER = "prod-1"
const LARGEST = [
  { folder: "src", bytes: 9_000_000 },
  { folder: "public", bytes: 6_000_000 },
  { folder: "prisma", bytes: 1_000_000 },
]
const LEFT_OUT: LineOf<"B5"> = {
  id: "B5",
  ignoreFile: ".dockerignore",
  groups: [
    { rule: "ignore_file", paths: ["node_modules", ".next"] },
    { rule: "zekno", paths: [".git"] },
    { rule: "secret_looking", paths: [".env", ".env.local"] },
    { rule: "link", paths: ["assets/shared"] },
  ],
}

describe("A2 and A6: the first deploy (T140)", () => {
  test("A2 is B1's title with `your server`", () => {
    const title = B1({ id: "B1", server: YOUR_SERVER })
    pins("A2", title.text)
    expect(title.detail).toBe("sealed, so only your server can open it")
    expect(lineText({ id: "A2" })).toBe(`${title.text}  ${title.detail}`)
  })

  test("A6, the first line of the proposed .dockerignore", () => {
    pins("A6", A6)
    expect(lineText({ id: "A6" })).toBe(A6)
  })
})

describe("B. the summary before signing (T141)", () => {
  test("B1 and B2: the title and its dim words", () => {
    const b1 = B1({ id: "B1", server: SERVER })
    pins("B1", b1.text)
    pins("B1", b1.detail)
    const b2 = B2({ id: "B2", server: SERVER, root: "../..", top: true })
    pins("B2", b2.text)
    pins("B2", b2.detail)
  })

  test("B3 and B4: the size row and the largest folders", () => {
    pins("B3", drawnRow(B3({ id: "B3", files: 1204, bytes: 18_000_000 })))
    pins("B4", drawnRow(B4({ id: "B4", largest: LARGEST })))
  })

  test("B5: one rule a row, the rule dim in brackets, the rows after the first under its value", () => {
    const rows = B5(LEFT_OUT)
    pins("B5", drawnRow(rows[0]!))
    for (const row of rows.slice(1)) {
      expect(row.label).toBe("")
      pins("B5", `${row.value} ${row.reason!}`)
    }
  })

  test("B6: a file the settings name and this machine agreed to; its label makes the column 11 wide", () => {
    pins(
      "B6",
      drawnRow(
        B6({ id: "B6", file: "zekno.app.json", paths: ["certs/server.key"] })
      )
    )
  })

  test("B7 and B8, the notes of files left out", () => {
    pins("B7", B7({ id: "B7", path: ".env" }))
    pins(
      "B8",
      B8({
        id: "B8",
        path: "certs/server.key",
        service: "web",
        kind: "private_key",
        include: [],
      })
    )
  })

  test("B12 and B13, the warnings", () => {
    pins(
      "B12",
      `! ${B12({
        id: "B12",
        bytes: 184_000_000,
        largest: [
          { folder: "public", bytes: 120_000_000 },
          { folder: "data", bytes: 40_000_000 },
        ],
      })}`
    )
    pins("B13", `! ${B13}`)
  })

  test("B24 and B26: the questions, bold first, then what they mean, then (y/N)", () => {
    pins("B24", `? ${B24({ id: "B24", server: SERVER })} (y/N)`)
    const key = B26({
      id: "B26",
      server: SERVER,
      file: "zekno.app.json",
      path: "certs/server.key",
      kind: "private_key",
    })
    pins("B26", `? ${key} (y/N)`)
    const env = B26({
      id: "B26",
      server: SERVER,
      file: "zekno.app.json",
      path: ".env",
      kind: "secrets",
    })
    // For a `.env` the second sentence starts as the row gives it.
    pins("B26", "It looks like it holds secrets")
    expect(env).toBe(
      "Send .env to prod-1? It looks like it holds secrets, and zekno.app.json names it."
    )
    // B26's form for `.git`, asked once per entry (T152, plan item 23).
    const git = lineText({
      id: "B26",
      server: SERVER,
      file: "zekno.app.json",
      path: ".git",
      kind: "git",
    })
    pins("B26", `? ${git} (y/N)`)
    expect(git).toBe(
      "Send .git to prod-1? It carries the repository's history and configuration, and zekno.app.json names it."
    )
  })

  test("B29: the facts as sentences with no terminal, B2 and B6 among them", () => {
    const said = B29Folder({
      title: { id: "B2", server: SERVER, root: "../..", top: true },
      size: { id: "B3", files: 1204, bytes: 18_000_000 },
      largest: { id: "B4", largest: LARGEST },
      leftOut: LEFT_OUT,
      sent: { id: "B6", file: "zekno.app.json", paths: ["certs/server.key"] },
    })
    for (const sentence of said) pins("B29", sentence)
    expect(said).toHaveLength(5)
    const plain = B29Folder({
      title: { id: "B1", server: SERVER },
      size: { id: "B3", files: 1204, bytes: 18_000_000 },
    })
    expect(plain).toEqual(["Sends 1,204 files, 18 MB to prod-1."])
  })
})

describe("C. stops before signing (T142)", () => {
  const stops: [string, string][] = [
    [
      "C1",
      C1({
        id: "C1",
        bytes: 734_000_000,
        largest: [
          { folder: "node_modules", bytes: 612_000_000 },
          { folder: ".next", bytes: 98_000_000 },
        ],
      }),
    ],
    [
      "C2",
      C2({
        id: "C2",
        entries: 61_240,
        largest: [
          { folder: "node_modules", entries: 58_102 },
          { folder: ".venv", entries: 2011 },
        ],
      }),
    ],
    ["C3", C3],
    ["C4", C4],
    ["C5", C5({ id: "C5", path: "public/video.mp4" })],
    ["C6", C6({ id: "C6", path: "src/app.ts" })],
    ["C7", C7({ id: "C7", path: "src/caf?.txt", why: "not_utf8" })],
    [
      "C19",
      C19({ id: "C19", file: "zekno.app.json", path: "certs/server.key" }),
    ],
  ]

  test("each stop, word for word, its first sentence on one line, ending Nothing was signed.", () => {
    for (const [id, said] of stops) {
      pinsRefusal(id, said)
      fitsOneLine(said)
      keepsTheHabits(said)
      expect(said.endsWith("Nothing was signed.")).toBe(true)
    }
  })

  test("C7's form for a name holding a control character", () => {
    const said = C7({
      id: "C7",
      path: "src/caf?.txt",
      why: "control_character",
    })
    expect(said).toBe(
      "src/caf?.txt cannot be sent: its name holds a control character. Rename it, or list it in .dockerignore. Nothing was signed."
    )
    pins("C7", "its name holds a control character")
  })

  test("C7: a path too long for one line is shortened in its middle with …, whole folders first", () => {
    const path = `public/fonts/${"nested/".repeat(12)}inter-variable-latin-ext.woff2`
    const said = C7({ id: "C7", path, why: "not_utf8" })
    fitsOneLine(said)
    const first = firstSentence(said)
    expect(first.startsWith("public/fonts/")).toBe(true)
    expect(first).toContain("…/")
    expect(first).toContain(
      "/inter-variable-latin-ext.woff2 cannot be sent: its name is not valid UTF-8."
    )
    expect(shortened("a/b/c", 10)).toBe("a/b/c")
    const long = "x".repeat(200)
    const cut = shortened(long, 50)
    expect([...cut].length).toBe(50)
    expect(cut).toContain("…")
  })

  test("C7's form for a path the pack cannot hold (T152): word for word, shortened in its middle with …", () => {
    const path = `public/fonts/${"a".repeat(150)}/inter-variable-latin-ext.woff2`
    const said = C7({ id: "C7", path, why: "too_long" })
    pinsRefusal("C7", said)
    fitsOneLine(said)
    keepsTheHabits(said)
    expect(said).toBe(
      "public/fonts/…/inter-variable-latin-ext.woff2 cannot be sent: its path is too long. Rename it, or list it in .dockerignore. Nothing was signed."
    )
    expect(lineText({ id: "C7", path, why: "too_long" })).toBe(said)
  })

  test("C19's form for `.git` (T152)", () => {
    const said = C19({ id: "C19", file: "zekno.app.json", path: ".git" })
    pinsRefusal("C19", said)
    fitsOneLine(said)
    expect(said).toStartWith(
      "zekno.app.json names .git to send, and no one said yes to that on this machine."
    )
  })

  test("C1a, approved on 2026-11-30 (T152): its words, exit status 1", () => {
    const said = lineText({ id: "C1a", pieces: 76, bound: 64, folders: 3 })
    pinsRefusal("C1a", said)
    fitsOneLine(said)
    expect(said.endsWith("Nothing was signed.")).toBe(true)
    expect(exitStatusOf("C1a")).toBe(1)
  })
})

describe("A5 and A5a: the proposed .dockerignore (T152)", () => {
  test("A5's title and dim words, its box's lines as the proposal writes them, A6 first", () => {
    pins("A5", A5.text)
    pins("A5", A5.detail)
    for (const line of ["**/node_modules", ".next", "**/.venv"])
      pins("A5", line)
    expect(
      lineText({ id: "A5", lines: ["**/node_modules", ".next", "**/.venv"] })
    ).toBe(
      [
        "Writes .dockerignore  drawn from .gitignore, plus dependency folders",
        A6,
        "**/node_modules",
        ".next",
        "**/.venv",
      ].join("\n")
    )
  })

  test("A5a, the note for each line dropped", () => {
    const said = A5a({ id: "A5a", path: "dist" })
    pins("A5a", said)
    keepsTheHabits(said)
    expect(lineText({ id: "A5a", path: "dist" })).toBe(said)
  })
})
