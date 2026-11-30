/**
 * What each line of feature 016 says, as one text (specs/016-build-from-source,
 * design/lines.md; tasks T140 to T147, T152 to T154, and step 1b's T203
 * and T204): the words of its row, from the words file of its part, filled
 * in with the line's values. `lineText`
 * (build-lines.ts) says it, or the line's id for a row whose words are a
 * later task's (FR-092), so a logic test still finds which line is said.
 *
 * A refusal is its two parts as one text: a terminal draws the first sentence
 * bold and the rest dim, plain output prints it on one line. A row is its
 * label and value, as plain output would print them; the screens draw a row
 * from its parts (shared/build-summary.ts). A command keeps its backticks.
 */
import { LIMITS } from "@workspace/core"

import { UNSUPPORTED } from "../cli/errors"
import {
  B14,
  B15,
  C10,
  C11,
  C12,
  C13,
  C14,
  C15,
  C16,
  C18,
  H20,
  H3,
} from "../dockerfile/words"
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
  B3,
  B4,
  B5,
  B6,
  B7,
  B8,
  C1,
  C19,
  C1a,
  C2,
  C3,
  C4,
  C5,
  C6,
  C7,
  YOUR_SERVER,
} from "../pack/words"
import {
  A1,
  A10,
  A12,
  A14,
  A15_COLLAPSED,
  A4,
  A7,
  buildFault,
  C20,
  C21a,
  C21b,
  C31,
  F5,
  G16,
  G17,
  G18,
  G20,
  G22,
  G25,
  H14,
  sourceChange,
} from "../settings/build-words"
import {
  E15,
  E15a,
  E17,
  E4,
  E6,
  ERROR_LABEL,
  failedWords,
  leadText,
  panelRow,
  STEP_LABEL,
} from "./build-failed-words"
import type { BuildLine } from "./build-lines"
import {
  B11,
  B16,
  B17,
  B18,
  B19,
  B20,
  B21,
  B22,
  B23,
  B30,
  buildsRow,
  C17,
  C21,
  C21c,
  C8,
  C9,
  D13,
  D14,
  D15,
  D16,
  D19,
  D2,
  D20,
  D3,
  D5,
  D6,
  D9,
  F1,
  F3,
  F4,
  F4a,
  F4b,
  H10,
  H11,
  H12,
  H13,
  H4,
  H4a,
  H5,
  H7,
  H9,
  R11,
  R12,
  R12a,
  R12b,
  R13,
  R14,
  readsRows,
  sendsRow,
  type WordsRow,
} from "./build-words"
import {
  G28,
  G29,
  G30,
  G43,
  G44,
  G45,
  G46,
  G47,
  G48,
} from "./build-status-words"
import { stepTwoSentenceOf } from "./build-text-step2"
import { megabytes } from "./sizes"

/** A row as plain output would print it: the label, two spaces, the value and its reason. */
const rowText = (row: WordsRow): string =>
  [row.label, row.value, row.reason]
    .filter((part) => part !== undefined && part !== "")
    .join("  ")

/** A title and its dim words, as plain output would print them. */
const titleText = (title: { text: string; detail: string }): string =>
  `${title.text}  ${title.detail}`

/** The words of `line`, or undefined when its row's words are a later task's. */
export function sentenceOf(line: BuildLine): string | undefined {
  switch (line.id) {
    // A. The first deploy (T140, T152). A3 and A5 are blocks, drawn from their parts; as one text, A5 is its title and the box's lines.
    case "A1":
      return A1
    case "A2":
      return titleText(B1({ id: "B1", server: YOUR_SERVER }))
    case "A4":
      return A4(line)
    case "A5":
      return [titleText(A5), A6, ...line.lines].join("\n")
    case "A5a":
      return A5a(line)
    case "A6":
      return A6
    case "A7":
    case "A18":
      return A7(line)
    case "A10": {
      const { collapsed, label } = A10(line)
      return `${collapsed}  ${label}`
    }
    case "A12":
      return A12(line)
    case "A14":
      return A14.question
    case "A15":
      return `${A15_COLLAPSED}  ${line.dockerfile}`
    // B. The summary before signing (T141; B26's `.git` form and B30, T152). B19 is step 1b's, below.
    case "B1":
      return titleText(B1(line))
    case "B2":
      return titleText(B2(line))
    case "B3":
      return rowText(B3(line))
    case "B4":
      return rowText(B4(line))
    case "B5":
      return B5(line).map(rowText).join("\n")
    case "B6":
      return rowText(B6(line))
    case "B7":
      return B7(line)
    case "B8":
      return B8(line)
    case "B9":
      return rowText(buildsRow(line.builds))
    case "B10":
      return readsRows(line).map(rowText).join("\n")
    case "B11":
      return B11(line)
    case "B12":
      return B12(line)
    case "B13":
      return B13
    case "B14": {
      const { text, dim } = B14(line)
      return `${text} ${dim}`
    }
    case "B16":
      return B16(line)
    case "B17":
      return B17(line)
    case "B18":
      return B18(line)
    case "B20":
      return B20(line)
    case "B21":
      return B21
    case "B22":
      return B22(line)
    case "B23":
      return B23(line)
    case "B24":
      return B24(line)
    case "B26":
      return B26(line)
    case "B28":
      return [
        rowText(buildsRow(line.builds)),
        rowText(sendsRow(line.files, megabytes(line.bytes))),
      ].join("\n")
    case "B30":
      return B30(line)
    case "D12":
      return rowText(buildsRow(line.builds, true))
    case "D13":
      return D13(line)
    // D. The deploy while it runs (T144; D14, D19 and D20, T153). D4 and D17 are the builder's line itself, which a
    // terminal draws dim and set in by two and plain output after `remote:`; D19 is its form with no terminal.
    case "D2":
      return D2(line)
    case "D3":
      return D3(line)
    case "D4":
    case "D17":
      return line.line
    case "D5":
      return D5(line)
    case "D6":
      return D6(line)
    case "D9":
      return D9(line)
    case "D14":
      return D14
    case "D15":
      return D15(line)
    case "D16":
      return D16(line)
    case "D19":
      return D19(line)
    case "D20":
      return D20(line)
    // C. Stops before signing (T142; C7's form for a path too long and C21a to C21c, T152; C1a, approved on 2026-11-30).
    case "C1":
      return C1(line)
    case "C1a":
      return C1a(line)
    case "C2":
      return C2(line)
    case "C3":
      return C3
    case "C4":
      return C4
    case "C5":
      return C5(line)
    case "C6":
      return C6(line)
    case "C7":
      return C7(line)
    case "C8":
      return C8(line)
    case "C9":
      return C9(line)
    case "C10":
      return C10(line)
    case "C11":
      return C11(line)
    case "C12":
      return C12(line)
    case "C13":
      return C13(line)
    case "C14":
      return C14(line, LIMITS.argsPerBuild)
    case "C15":
      return C15(line, LIMITS.argValueBytes)
    case "C16":
      return C16(line, LIMITS.argBytesPerDeploy)
    case "C17":
      return C17(line, LIMITS.buildsPerDeploy)
    case "C18":
      return C18(line)
    case "C19":
      return C19(line)
    case "C20":
      return C20(line)
    case "C21":
      return C21(line)
    case "C21a":
      return C21a(line)
    case "C21b":
      return C21b(line)
    case "C21c":
      return C21c(line)
    case "C22":
    case "C23":
    case "C24":
    case "C25":
    case "C26":
    case "C27":
    case "C28":
    case "C29":
      return buildFault(line)
    case "F5":
      return F5(line)
    case "G25": {
      const { text, detail } = G25(line)
      return `${text}  ${detail}`
    }
    // G. The Build section's change lines and refusals (T146; G20's form for an image under zekno.invalid, T153), and the
    // notes of `zekno settings compose` (G22, T153; its forms with no zekno.json approved on 2026-11-30).
    case "G12":
    case "G13":
      return sourceChange(line)
    case "G16":
      return G16(line)
    case "G17":
      return G17(line)
    case "G18":
    case "G19":
      return G18
    case "G20":
      return G20(line)
    case "G22":
      return G22(line)
    // B15's refusal, the runner's refusals and what old and new programs say (T143, T154).
    case "B15":
      return B15(line)
    case "R11":
      return R11
    case "R12":
      return R12
    case "R12a":
      return R12a
    case "R13":
      return R13
    case "R14":
      return R14(line)
    case "F1":
      return F1(line)
    case "F4":
      return F4(line)
    case "F4a":
      return F4a(line)
    // F11 is 014's R7, kept, also said for `malformed` from a runner below protocol 6.
    case "F11":
      return UNSUPPORTED
    // E. A failed build (T145; E20, T154): each lead, the result line (J6), its line of what to do drawn dim last
    // (build-failed-words.ts, `failedWords`); the panel's rows and lines as plain output prints them after `remote:`.
    case "E1":
    case "E2":
    case "E7":
    case "E8":
    case "E9":
    case "E10":
    case "E11":
    case "E12":
    case "E13":
    case "E20":
      return leadText(failedWords(line))
    case "E3":
      return [
        panelRow(STEP_LABEL, line.step),
        panelRow(ERROR_LABEL, line.error),
        ...line.lines,
      ].join("\n")
    case "E4":
      return E4(line)
    case "E6":
      return E6
    case "E15":
      return E15(line)
    case "E15a":
      return E15a(line)
    case "E17":
      return E17(line)
    // Status and rollback (T147, T153; build-status-words.ts): G28 at this moment, G29, G30, G43 and G44 in both their
    // forms, G47 (approved on 2026-11-30), and G48 (2026-12-01). The doctor's rows are said by ops/doctor-words.ts.
    case "G28":
      return G28(line)
    case "G29":
      return G29(line)
    case "G30":
      return G30(line)
    case "G43":
      return G43(line)
    case "G44":
      return G44(line)
    case "G47":
      return G47(line)
    case "G48":
      return G48(line)
    // Step 1b (T203, T204): B19, H2 as B10's rows, H3 as B14 is, the question H4 alone (its block is `secretBlock`'s),
    // the stops, the refusals at `set`, the runner's `docker_unchecked`, and F3, which protocol 6 never says.
    case "B19":
      return B19(line)
    case "C31":
      return C31(line)
    case "H2":
      return readsRows(line).map(rowText).join("\n")
    case "H3": {
      const { text, dim } = H3(line)
      return `${text} ${dim}`
    }
    case "H4":
      return H4(line)
    case "H4a":
      return H4a(line)
    case "H5":
      return H5
    case "H7":
      return H7(line)
    case "H9":
      return H9(line)
    case "H10":
      return H10(line)
    case "H11":
      return H11(line)
    case "H12":
      return H12(line)
    case "H13":
      return H13(line)
    case "H14":
      return H14(line)
    case "H20":
      return H20(line)
    case "F3":
      return F3(line)
    case "F4b":
      return F4b(line)
    case "R12b":
      return R12b
    case "G45":
      return G45(line)
    case "G46":
      return G46(line)
    // Step 2's lines (T243 to T245, T238), in build-text-step2.ts.
    default:
      return stepTwoSentenceOf(line)
  }
}
