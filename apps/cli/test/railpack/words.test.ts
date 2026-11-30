/**
 * What Railpack's lines on this machine say (specs/016-build-from-source,
 * design/lines.md part I and its section "Written on 2026-12-01, step 2";
 * contracts/cli.md CL10; tasks T236 to T238): each sentence written with
 * lines.md's example values (Railpack 0.43.1, a file of 24 MB; mise
 * 2026.11.12, 38 MB; the service web) and pinned word for word against its
 * row, read from lines.md itself; a refusal's first sentence fits one line
 * of 100 columns beside its mark; every stop is exit status 1, and a form
 * no row gives says its id.
 */
import { describe, expect, test } from "bun:test"

import {
  isRailpackStop,
  railpackLineText,
  RailpackStop,
  type RailpackLine,
} from "../../src/railpack/lines"
import {
  I17,
  I20,
  I21,
  I24,
  I25,
  I32,
  I33,
  I34,
  I35,
  I5,
  I6,
  I7_RUNNING,
} from "../../src/railpack/words"
import { pins, pinsRefusal } from "../support/build-rows"
import { pinsIn, pinsRefusalIn } from "../support/build-rows-sections"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"

/** lines.md's section of step 2's rows, approved as written on 2026-12-01. */
const STEP_2 = "## Written on 2026-12-01, step 2"

const RAILPACK = { program: "railpack", version: "0.43.1" } as const
const MISE = { program: "mise", version: "2026.11.12" } as const

describe("fetching and keeping Railpack and mise (T236)", () => {
  test("I5, the step's spinner, for each program", () => {
    pins("I5", I5({ id: "I5", ...RAILPACK }))
    pinsIn(STEP_2, "I5", I5({ id: "I5", ...MISE }))
  })

  test("I6, the fetch line after its mark, the size the pin's", () => {
    const railpack = I6({ id: "I6", ...RAILPACK, bytes: 24_000_000 })
    pins("I6", `✔ ${railpack.text}  ${railpack.detail}`)
    const mise = I6({ id: "I6", ...MISE, bytes: 38_000_000 })
    pinsIn(STEP_2, "I6", `✔ ${mise.text}  ${mise.detail}`)
    expect(mise).toEqual({
      text: "mise 2026.11.12 fetched",
      detail: "38 MB from mise's release on GitHub, checksum verified",
    })
  })

  test("I17, a warning after its mark, for each program", () => {
    pins("I17", `! ${I17({ id: "I17", program: "railpack" })}`)
    pinsIn(STEP_2, "I17", `! ${I17({ id: "I17", program: "mise" })}`)
  })

  test("I20 and I21, stops before signing, for each program", () => {
    pinsRefusal("I20", I20({ id: "I20", ...RAILPACK }))
    pinsRefusalIn(STEP_2, "I20", I20({ id: "I20", ...MISE }))
    pinsRefusal("I21", I21({ id: "I21", ...RAILPACK }))
    pinsRefusalIn(STEP_2, "I21", I21({ id: "I21", ...MISE }))
  })
})

describe("the run and mise's folder (T237)", () => {
  test("I7's spinner while Railpack runs", () => {
    pinsIn(STEP_2, "I7", I7_RUNNING)
  })

  test("I24 with Railpack's reason, with a service and at a first deploy", () => {
    const reason = "no start command was found"
    pinsRefusal("I24", I24({ id: "I24", service: "web", reason })!)
    pinsRefusal("I24", I24({ id: "I24", service: null, reason })!)
  })

  test("I32 in its three forms, each path as zekno fixes it", () => {
    pinsRefusalIn(
      STEP_2,
      "I32",
      I32({ id: "I32", path: "/tmp/railpack", fault: "another_user" })
    )
    pinsRefusalIn(
      STEP_2,
      "I32",
      I32({ id: "I32", path: "/tmp/railpack/mise", fault: "link" })
    )
    pinsRefusalIn(
      STEP_2,
      "I32",
      I32({ id: "I32", path: "/tmp/railpack", fault: "not_a_folder" })
    )
  })

  test("I33, changed and removed", () => {
    pinsRefusalIn(STEP_2, "I33", I33({ id: "I33", gone: false }))
    pinsRefusalIn(STEP_2, "I33", I33({ id: "I33", gone: true }))
  })

  test("I34, the live line and its one line with no terminal", () => {
    pinsIn(STEP_2, "I34", I34({ id: "I34", terminal: true }))
    pinsIn(STEP_2, "I34", I34({ id: "I34", terminal: false }))
  })

  test("I35 at 120 seconds, said as 2 minutes, with a service and at a first deploy", () => {
    pinsRefusalIn(
      STEP_2,
      "I35",
      I35({ id: "I35", service: "web", seconds: 120 })
    )
    pinsRefusalIn(
      STEP_2,
      "I35",
      I35({ id: "I35", service: null, seconds: 120 })
    )
  })
})

describe("the plan (T238)", () => {
  test("I25 for an image not pinned, a plan it cannot read whole, and one too large", () => {
    pinsRefusal(
      "I25",
      I25({
        id: "I25",
        service: "web",
        form: "image",
        image: "ghcr.io/acme/base:1",
      })!
    )
    pinsRefusal("I25", I25({ id: "I25", service: "web", form: "unreadable" })!)
    pinsRefusalIn(
      STEP_2,
      "I25",
      I25({ id: "I25", service: "web", form: "size" })!
    )
  })
})

describe("every line", () => {
  const lines: RailpackLine[] = [
    { id: "I5", ...RAILPACK },
    { id: "I6", ...MISE, bytes: 38_000_000 },
    { id: "I7" },
    { id: "I17", program: "mise" },
    { id: "I20", ...MISE },
    { id: "I21", ...RAILPACK },
    { id: "I24", service: "web", reason: "no start command was found" },
    { id: "I25", service: "web", form: "size" },
    { id: "I32", path: "/tmp/railpack", fault: "link" },
    { id: "I33", gone: true },
    { id: "I34", terminal: false },
    { id: "I35", service: null, seconds: 120 },
  ]

  test("keeps the habits, and a stop's first sentence fits one line of 100 columns", () => {
    for (const line of lines) {
      const text = railpackLineText(line)
      keepsTheHabits(text)
      expect(text).not.toBe(line.id)
      if (isRailpackStop(line.id)) {
        fitsOneLine(text)
        expect(text).toEndWith("Nothing was signed.")
      }
    }
  })

  test("the stops are exactly I20, I21, I24, I25, I32, I33 and I35", () => {
    expect(lines.map((line) => line.id).filter(isRailpackStop)).toEqual([
      "I20",
      "I21",
      "I24",
      "I25",
      "I32",
      "I33",
      "I35",
    ])
    const stop = new RailpackStop({ id: "I33", gone: false })
    expect(stop.message).toBe(I33({ id: "I33", gone: false }))
  })

  test("a form no row gives says its id: I24 with no reason, I25 at a first deploy or naming no image", () => {
    expect(railpackLineText({ id: "I24", service: "web", reason: "" })).toBe(
      "I24"
    )
    expect(
      railpackLineText({ id: "I25", service: null, form: "unreadable" })
    ).toBe("I25")
    expect(railpackLineText({ id: "I25", service: "web", form: "none" })).toBe(
      "I25"
    )
  })
})
