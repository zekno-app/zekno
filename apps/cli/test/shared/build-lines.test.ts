/**
 * The lines of feature 016 by their id (specs/016-build-from-source,
 * contracts/cli.md CL11; plan.md step 1 item 3; FR-092; tasks T104): each
 * id's exit status as CL11's table gives it, a stop and a refused setting
 * holding one line, and its text: its row's words once phase 4 wrote them
 * (test/shared/build-text.test.ts pins them), else its id. No sentence is
 * checked here: only ids.
 */
import { describe, expect, test } from "bun:test"

import { CliError, WrongInput } from "../../src/cli/errors"
import {
  BuildStop,
  BuildValueRefused,
  exitStatusOf,
  lineText,
  type BuildLine,
  type BuildLineId,
} from "../../src/shared/build-lines"

/**
 * CL11's table, read row by row from contracts/cli.md, and the ids of
 * design/lines.md each row ends a run with.
 */
const STATUS_ONE = {
  // Every new stop before signing: C1 to C21, step 1's F1, F4 and F5, G43 and G44, item 23's new stops, and C1a (decided 2026-11-28, D9).
  "a stop before signing": [
    ...["C1", "C1a", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10"],
    ...["C11", "C12", "C13", "C14", "C15", "C16", "C17", "C18", "C19"],
    ...["C20", "C21", "C21a", "C21b", "C21c", "D20"],
    ...["F1", "F4", "F5", "G43", "G44"],
    // Item 11 (a), as check L2 settled it on 2026-11-28: B15's refusal of a `# syntax=` line, F4a for the build plugin.
    ...["B15", "F4a"],
    // Step 1b (T200 to T202): F3 and F4b, G45 and G46, H9, H10, H12, H13, and H20 for a `# syntax=` line.
    ...["F3", "F4b", "G45", "G46", "H9", "H10", "H12", "H13", "H20"],
    // Step 2 (contracts/cli.md CL10, CL11; T239): F2, H15, I23, I26, I27, I36, I37 and I39 (pick 7).
    ...["F2", "H15", "I23", "I26", "I27", "I36", "I37", "I39"],
    // `zekno settings plan` for a service with no Railpack build (CL11, T241).
    "G24",
  ],
  // design/lines.md part C: said when the file is read, "Exit status 1, as a fault in the settings"; C31 is step 1b's.
  "a fault of the settings file": [
    ...["C22", "C23", "C24", "C25", "C26", "C27", "C28", "C29", "C31"],
  ],
  // The lead of each reason (E1, E2, E7 to E13; E14 goes, item 23), and E20 for `reserved_image` (item 17, check L9).
  build_failed: [
    ...["E1", "E2", "E7", "E8", "E9", "E10", "E11", "E12", "E13", "E20"],
  ],
  // R11 to R14, R12a for the build plugin (item 11 (a)), F11 for `malformed` from a runner below protocol 6, and E15 or
  // E15a once the wait ran out.
  "a runner's refusal": [
    "R11",
    "R12",
    "R12a",
    "R13",
    "R14",
    "F11",
    "E15",
    "E15a",
    // Step 1b: `docker_unchecked` (plan item 12 (i)).
    "R12b",
    // `pack_missing` to a rollback that names no build it signed, or to a deploy that signed none (approved 2026-11-30).
    "G47",
    // Step 2: `no_containerd_store` (pick 7).
    "R12c",
  ],
  "zekno logs --build with nothing saved": ["E17"],
  // Decided on 2026-11-28: D14 (Ctrl-C or a dropped connection during the upload or the wait) and D16 (a drop during the
  // build), as today's dropped connection during a deploy. D15 is 130, by the signal, and holds no BuildStop.
  "D14 and D16": ["D14", "D16"],
} as const

/**
 * CL11's status 2: a value `zekno settings set` refuses (G20, and step 1b's
 * H11 and H14), and, made as today's refusals of `set` and `unset` are (CS5,
 * CS6 and CS15 are status 2 today, `ops/settings.ts`), an unset it refuses
 * (G16, G17) and a setting it does not know (G18, G19).
 */
const STATUS_TWO = [
  ...["G16", "G17", "G18", "G19", "G20", "H11", "H14"],
  // Step 2 (CL1, CL11): G21, G49, H16 and I38 (pick 3).
  ...["G21", "G49", "H16", "I38"],
] as const

/** Every other id the logic says: notes, warnings, rows, questions, live lines and the parts of a failed build's panel. No exit status of their own. */
const NO_STATUS = [
  ...["A1", "A2", "A3", "A4", "A5", "A5a", "A6", "A7", "A8", "A9", "A10"],
  ...["A12", "A14", "A15", "A18"],
  ...["B1", "B2", "B3", "B4", "B5", "B6", "B7", "B8", "B9", "B10", "B11"],
  ...["B12", "B13", "B14", "B16", "B17", "B18", "B20", "B21", "B22", "B23"],
  ...["B24", "B26", "B28", "B30"],
  ...["D2", "D3", "D4", "D5", "D6", "D9", "D12", "D13", "D15"],
  ...["D17", "D19"],
  ...["E3", "E4", "E6"],
  ...["G12", "G13", "G22", "G25", "G28", "G29", "G30", "G33", "G34", "G35"],
  ...["G34a", "G36", "G37", "G38", "G39", "G39a"],
  // A build of the app still under way, in `zekno status` (found beside the list, approved on 2026-12-01).
  "G48",
  // Step 1b: B19 in place of B18, H2 of B10, H3 of B14, the question H4 with H4a and H5, and the note H7.
  ...["B19", "H2", "H3", "H4", "H4a", "H5", "H7"],
  ...["J10", "J19"],
  // Step 2: I15's note and I16's warning, in a Railpack build's summary; doctor's G40 and G50 (T241).
  ...["I15", "I16", "G40", "G50"],
  // Step 2's first questions (T240): I1 or I2, I3 under it, and the second question I8.
  ...["I1", "I2", "I3", "I8"],
  // Step 2's summary of a Railpack build (T238): I9 and I10, the notes I12, I13 and I30, and the warning I14.
  ...["I9", "I10", "I12", "I13", "I14", "I30"],
] as const

const ALL = [
  ...Object.values(STATUS_ONE).flat(),
  ...STATUS_TWO,
  ...NO_STATUS,
] as const

/** True when two unions hold the same members. */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

/** Checked by the compiler: the lists above name every id of `BuildLine`, and only those. */
const listsEveryId: Same<(typeof ALL)[number], BuildLineId> = true

/**
 * Rows the union leaves out, each with why: step 2's drawn by the screens,
 * and Railpack's own run's (railpack/lines.ts; step 1b's are in since T200
 * to T202, step 2's stops since T239 to T241); rows of step 1b said as other
 * rows; rows removed on 2026-11-27; and rows kept as today's lines, said
 * where today's code says them. The rows checks L2 and L9
 * settled on 2026-11-28 are in the union since T139.
 */
const LEFT_OUT = {
  // Step 2's rows the screens draw, and Railpack's own run (railpack/lines.ts).
  "step 2": ["G23", "G31", "I24", "I25", "I32"],
  // H1 is the change line, H6 is B25's, H8 says nothing more, and H17 to H19 and H21 name other rows.
  "step 1b, said as other rows": ["H1", "H6", "H8", "H17", "H18", "H19", "H21"],
  removed: ["C30", "E14", "R15"],
  kept: ["A11", "A13", "A16", "A17", "B25", "B27", "D11", "D18", "E5"],
  "kept, of part F and G": ["F6", "F7", "F10", "F12", "F14", "G15", "G27"],
}

describe("CL11: the exit status of each id", () => {
  test("the lists name every id of the union, each once", () => {
    expect(listsEveryId).toBe(true)
    expect(new Set(ALL).size).toBe(ALL.length)
  })

  test.each(Object.entries(STATUS_ONE))("1: %s", (_, ids) => {
    for (const id of ids)
      expect({ id, status: exitStatusOf(id) }).toEqual({ id, status: 1 })
  })

  test("2: a setting `zekno settings set` or `unset` refuses", () => {
    for (const id of STATUS_TWO)
      expect({ id, status: exitStatusOf(id) }).toEqual({ id, status: 2 })
  })

  test("none: a line said while the run goes on, or under a stop", () => {
    for (const id of NO_STATUS)
      expect({ id, status: exitStatusOf(id) }).toEqual({
        id,
        status: undefined,
      })
  })

  test("rows of later steps, of a check not run, removed or kept are not ids of this union", () => {
    const ids = new Set<string>(ALL)
    for (const [why, rows] of Object.entries(LEFT_OUT))
      for (const row of rows)
        expect({ why, row, listed: ids.has(row) }).toEqual({
          why,
          row,
          listed: false,
        })
  })
})

describe("BuildStop and BuildValueRefused: one line each, its text as the message (FR-092)", () => {
  const c1: BuildLine = {
    id: "C1",
    bytes: 734_000_000,
    largest: [
      { folder: "node_modules", bytes: 612_000_000 },
      { folder: ".next", bytes: 98_000_000 },
    ],
  }

  test("BuildStop is a CliError, which `run` ends with exit status 1", () => {
    const stop = new BuildStop(c1)
    expect(stop).toBeInstanceOf(CliError)
    expect(stop).not.toBeInstanceOf(WrongInput)
    expect(stop.line).toBe(c1)
    expect(stop.message).toBe(lineText(c1))
  })

  test("F1 with and without the runner's version: its words (T143)", () => {
    for (const version of ["0.1.1", undefined]) {
      const stop = new BuildStop({ id: "F1", server: "prod-1", version })
      expect(stop.message).toBe(
        lineText({ id: "F1", server: "prod-1", version })
      )
      expect(stop.message).toStartWith("The runner on prod-1 is ")
      expect(stop.line).toEqual({ id: "F1", server: "prod-1", version })
    }
  })

  test("BuildValueRefused is a WrongInput, which `run` ends with exit status 2, without the help line", () => {
    const refused = new BuildValueRefused({ id: "G20", refused: "builder" })
    expect(refused).toBeInstanceOf(WrongInput)
    expect(refused).not.toBeInstanceOf(CliError)
    expect(refused.line).toEqual({ id: "G20", refused: "builder" })
    // Its row's words in step 2's builder rule (T146, T243).
    expect(refused.message).toBe(
      "That is not a builder. Use dockerfile or railpack."
    )
  })

  test("only a line of status 1 makes a BuildStop, and only one of status 2 a BuildValueRefused (checked by the compiler)", () => {
    const waiting = {
      id: "D19",
      server: "prod-1",
      app: "blog",
      seconds: 240,
      limit: 1800,
    } as const
    const made = [
      // @ts-expect-error: D19 is said while zekno waits, not to stop.
      () => new BuildStop(waiting),
      // @ts-expect-error: G20 is a refused value, status 2.
      () => new BuildStop({ id: "G20", refused: "stage" }),
      // @ts-expect-error: C1 is a stop, status 1.
      () => new BuildValueRefused(c1),
    ]
    expect(made).toHaveLength(3)
  })
})

describe("lineText: a row whose words are a later task's says its id", () => {
  test("its id, and none of its values", () => {
    // C1a and G22's form with no zekno.json say their words since the approval of 2026-11-30 (T152, T153;
    // test/pack/ignore-stops.test.ts, test/settings/build-compose-forms.test.ts). G30 has no line for a dropped
    // connection, which never ends a build (approved on 2026-12-01).
    const line: BuildLine = { id: "C1a", pieces: 76, bound: 64, folders: 3 }
    expect(lineText(line)).not.toBe("C1a")
    expect(lineText(line)).toStartWith("This deploy would send its code in 76")
    expect(
      lineText({
        id: "G22",
        service: "web",
        server: "prod-1",
        made: "no_zekno_json",
      })
    ).toBe(
      "web's image name takes the app's name at deploy, since no zekno.json here names the app."
    )
  })
})
