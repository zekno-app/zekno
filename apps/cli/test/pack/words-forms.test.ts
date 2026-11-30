/**
 * C1 and C2 with no folder to name, every byte or entry in files at the top
 * of the folder sent, approved by the maintainer on 2026-11-30
 * (specs/016-build-from-source, design/lines.md, "Written on 2026-11-29"
 * part B): until then their second part was `Nothing was signed.` alone.
 * Each written with lines.md's example values and pinned word for word
 * against its row of that section; the forms with folders, as approved.
 */
import { describe, expect, test } from "bun:test"

import { C1, C2 } from "../../src/pack/words"
import { exitStatusOf, lineText } from "../../src/shared/build-lines"
import { pinsRefusal } from "../support/build-rows"
import { ON_29, pinsRefusalIn } from "../support/build-rows-sections"
import { fitsOneLine } from "../support/line-rules"

describe("C1 and C2 with no folder to name", () => {
  test("C1: over the bytes, then what to list in .dockerignore", () => {
    const said = C1({ id: "C1", bytes: 734_000_000, largest: [] })
    pinsRefusalIn(ON_29, "C1", said)
    fitsOneLine(said)
    expect(lineText({ id: "C1", bytes: 734_000_000, largest: [] })).toBe(said)
    expect(exitStatusOf("C1")).toBe(1)
  })

  test("C2: over the entries, then what to list in .dockerignore", () => {
    const said = C2({ id: "C2", entries: 61_240, largest: [] })
    pinsRefusalIn(ON_29, "C2", said)
    fitsOneLine(said)
  })

  test("with folders to name, as approved", () => {
    pinsRefusal(
      "C1",
      C1({
        id: "C1",
        bytes: 734_000_000,
        largest: [
          { folder: "node_modules", bytes: 612_000_000 },
          { folder: ".next", bytes: 98_000_000 },
        ],
      })
    )
    pinsRefusal(
      "C2",
      C2({
        id: "C2",
        entries: 61_240,
        largest: [
          { folder: "node_modules", entries: 58_102 },
          { folder: ".venv", entries: 2_011 },
        ],
      })
    )
  })
})
