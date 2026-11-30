/**
 * What each line of step 2 says, as one text (specs/016-build-from-source,
 * design/lines.md part I and its section "Written on 2026-12-01, step 2";
 * tasks T243 to T245), split from build-text.ts, which is near its 500
 * lines and hands every id it does not know here. The words are
 * build-words-step2.ts's, settings/build-words.ts's for the refusals of
 * `zekno settings set`, and ops/doctor-words.ts's for the doctor's rows,
 * which the doctor says as its own rows (ops/doctor-builds.ts).
 */
import { LIMITS } from "@workspace/core"

import { G21, G49, H16, I38 } from "../settings/build-words"
import type { BuildLine } from "./build-lines"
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
  R12c,
} from "./build-words-step2"
import { I10, I12, I13, I14, I30, I9Plain } from "./railpack-summary-words"

/** The words of a line of step 2, or undefined for an id that is not one of them. */
export function stepTwoSentenceOf(line: BuildLine): string | undefined {
  switch (line.id) {
    case "I1":
      return I1(line)
    case "I2":
      return I2
    case "I3":
      return I3
    case "I8":
      return I8(line)
    case "F2":
      return F2(line)
    case "G21":
      return G21(line)
    case "G24":
      return G24(line)
    case "G49":
      return G49(line)
    case "H15":
      return H15(line)
    case "H16":
      return H16(line)
    case "I15":
      return I15
    case "I16":
      return I16(line)
    case "I23":
      return I23(line)
    case "I26":
      return I26(line)
    case "I27":
      return I27(line, LIMITS.argsPerBuild)
    case "I36":
      return I36(line)
    case "I37":
      return I37(line)
    case "I38":
      return I38(line)
    case "I39":
      return I39(line)
    case "R12c":
      return R12c
    // The summary's facts of a Railpack build (T238): I9 as its sentence with no terminal, I10 under it, and the notes
    // and warning of why it builds again.
    case "I9":
      return I9Plain(line)
    case "I10":
      return I10
    case "I12":
      return I12(line)
    case "I13":
      return I13(line)
    case "I14":
      return I14(line)
    case "I30":
      return I30(line)
    default:
      return undefined
  }
}
