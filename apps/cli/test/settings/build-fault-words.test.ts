/**
 * The words of the faults of a build's settings that had no row until
 * 2026-11-30 (specs/016-build-from-source, design/lines.md, "Written on
 * 2026-11-29" part A: C39 to C45, F5a, H22 and H23; tasks T156). Read from
 * the file, each is in today's form (`<file> could not be read as settings.`
 * then `<place>: <rule>`), F5a in F5's pattern, exit status 1; refused by
 * `zekno settings set`, in CS7's form, CS17's or C39's own, exit status 2.
 * Each form is written with lines.md's example values (`zekno.app.json`,
 * `web`) and pinned word for word against its row
 * (test/support/build-rows.ts). The same through the reader, `settings set`
 * and the commands is test/settings/build-fault-stops.test.ts.
 */
import { describe, expect, test } from "bun:test"

import { LIMITS } from "@workspace/core"

import { CliError, WrongInput } from "../../src/cli/errors"
import {
  type BuildSettingName,
  buildStop,
  OwnBuildRefused,
  OwnBuildStop,
} from "../../src/settings/build-faults"
import {
  F5a,
  ownFaultText,
  ownRefusedText,
  readBackText,
} from "../../src/settings/build-fault-words"
import { MAX_BUILD_SECRETS, MAX_INCLUDE } from "../../src/settings/build-shape"
import { pins, pinsRefusal, spanWith } from "../support/build-rows"
import {
  firstSentence,
  fitsOneLine,
  keepsTheHabits,
} from "../support/line-rules"

const FILE = "zekno.app.json"
const SERVICE = "web"

/** A fault read from the file, as the reader makes it. */
const read = (
  id: Parameters<typeof ownFaultText>[0]["id"],
  setting?: BuildSettingName
): string =>
  ownFaultText({
    id,
    service: SERVICE,
    file: FILE,
    ...(setting === undefined ? {} : { setting }),
  })

/** Today's first sentence of a fault of form. */
const NOT_SETTINGS = `${FILE} could not be read as settings. `

describe("read from the file: today's form, exit status 1", () => {
  test("C39: source.root or source.include on a service with no build (needs_build)", () => {
    const root = read("needs_build", "root")
    pins("C39", root)
    const include = read("needs_build", "include")
    // The row writes the include form after `…`, for the same start.
    expect(include).toStartWith(NOT_SETTINGS)
    pins("C39", `… ${include.slice(NOT_SETTINGS.length)}`)
  })

  test("C40, C41, C42: source.include not a list of relative paths, more than 64, a path twice", () => {
    for (const [id, own] of [
      ["C40", "include_form"],
      ["C41", "include_too_many"],
      ["C42", "include_twice"],
    ] as const)
      expect({ id, said: read(own) }).toEqual({
        id,
        said: spanWith(id, "could not be read as settings"),
      })
    expect(MAX_INCLUDE).toBe(64)
  })

  test("H22 and H23: build.secrets not a list of secret names, a name twice", () => {
    expect(read("secrets_form")).toBe(
      spanWith("H22", "could not be read as settings")
    )
    expect(read("secrets_twice")).toBe(
      spanWith("H23", "could not be read as settings")
    )
    // The rule says the secret-name rule core holds a build's secrets to.
    expect(LIMITS.secretNameLength).toBe(128)
  })

  test("C43, C44, C45: no builder, source.root not a relative path, build.stage breaking its pattern", () => {
    for (const [id, own] of [
      ["C43", "builder_missing"],
      ["C44", "root_form"],
      ["C45", "stage_form"],
    ] as const) {
      const said = read(own)
      pins(id, said)
      keepsTheHabits(said)
    }
  })

  test("F5a: a builder this zekno does not know other than railpack, in F5's pattern, never the value read", () => {
    const said = read("builder_unknown")
    pinsRefusal("F5a", said)
    fitsOneLine(said)
    keepsTheHabits(said)
    expect(said).toBe(
      "zekno.app.json builds web with a builder this version of zekno does not know. Use dockerfile, or update zekno to use another."
    )
    expect(F5a({ file: FILE, service: SERVICE })).toBe(said)
  })

  test("buildStop: an OwnBuildStop, a CliError of exit status 1, its words as its message, its line kept", () => {
    for (const id of [
      "needs_build",
      "include_form",
      "include_too_many",
      "include_twice",
      "builder_unknown",
      "builder_missing",
      "root_form",
      "stage_form",
      "secrets_form",
      "secrets_twice",
    ] as const) {
      const fault =
        id === "needs_build"
          ? { id, service: SERVICE, setting: "root" as const }
          : { id, service: SERVICE }
      const stop = buildStop(fault, FILE)
      expect(stop).toBeInstanceOf(OwnBuildStop)
      expect(stop).toBeInstanceOf(CliError)
      expect((stop as OwnBuildStop).line).toEqual({ ...fault, file: FILE })
      expect(stop.message).toBe(ownFaultText({ ...fault, file: FILE }))
      expect(stop.message).not.toBe(id)
    }
  })

  test("the first sentence of each, the one a terminal draws bold, is today's or F5a's", () => {
    for (const own of ["include_form", "secrets_form", "stage_form"] as const)
      expect(firstSentence(read(own))).toBe(NOT_SETTINGS.trimEnd())
    expect(firstSentence(read("builder_unknown"))).toBe(
      "zekno.app.json builds web with a builder this version of zekno does not know."
    )
  })
})

describe("at zekno settings set: CS7's form, CS17's, or C39's own, exit status 2", () => {
  test("C39: every key of the Build section but builder, each named by its place in the file", () => {
    const root = ownRefusedText({
      id: "needs_build",
      service: SERVICE,
      setting: "root",
    })
    pins("C39", root)
    for (const [setting, place] of [
      ["root", "source.root"],
      ["include", "source.include"],
      ["dockerfile", "build.dockerfile"],
      ["stage", "build.stage"],
      ["build-timeout", "build.timeout"],
      ["build-network", "build.network"],
      ["build-secrets", "build.secrets"],
    ] as const)
      expect({
        setting,
        said: ownRefusedText({ id: "needs_build", service: SERVICE, setting }),
      }).toEqual({ setting, said: root.replace("source.root", place) })
  })

  test("C40 and H22 in CS7's form; C41, C42 and H23 in CS17's", () => {
    for (const [id, own] of [
      ["C40", "include_form"],
      ["H22", "secrets_form"],
    ] as const) {
      const said = ownRefusedText({ id: own, service: SERVICE })
      expect(said).toStartWith("That is not a list of ")
      expect({ id, said }).toEqual({ id, said: spanWith(id, "That is not") })
    }
    for (const [id, own] of [
      ["C41", "include_too_many"],
      ["C42", "include_twice"],
      ["H23", "secrets_twice"],
    ] as const)
      expect({
        id,
        said: ownRefusedText({ id: own, service: SERVICE }),
      }).toEqual({ id, said: spanWith(id, "That change cannot be written") })
    expect(MAX_BUILD_SECRETS).toBe(32)
  })

  test("OwnBuildRefused: a WrongInput, exit status 2, its words as its message", () => {
    const refused = new OwnBuildRefused({
      id: "include_twice",
      service: SERVICE,
    })
    expect(refused).toBeInstanceOf(WrongInput)
    expect(refused).not.toBeInstanceOf(CliError)
    expect(refused.message).toBe(
      "That change cannot be written. web, source.include: a path is there twice."
    )
  })

  test("every sentence keeps the habits", () => {
    for (const own of [
      "include_form",
      "include_too_many",
      "include_twice",
      "secrets_form",
      "secrets_twice",
    ] as const)
      keepsTheHabits(ownRefusedText({ id: own, service: SERVICE }))
  })
})

describe("the file with a change, read back by `zekno settings set`, breaks a rule of a build's settings (review of 2026-11-30)", () => {
  test("CS17's form with the fault's place and rule, as part A says, never the fault's id", () => {
    expect(readBackText({ id: "C27", service: SERVICE }, FILE)).toBe(
      "That change cannot be written. web, build.timeout: use a number of seconds from 1 to 7200."
    )
    expect(readBackText({ id: "C31", service: SERVICE }, FILE)).toBe(
      "That change cannot be written. web, build.secrets: at most 32 names."
    )
    expect(
      readBackText({ id: "C22", service: SERVICE, repository: false }, FILE)
    ).toBe(
      "That change cannot be written. web, source.root: use the folder of zekno.app.json or one inside it."
    )
    expect(readBackText({ id: "stage_form", service: SERVICE }, FILE)).toBe(
      "That change cannot be written. web, build.stage: use the name after AS in a FROM line of the Dockerfile."
    )
    expect(
      readBackText(
        { id: "needs_build", service: SERVICE, setting: "include" },
        FILE
      )
    ).toBe(
      "That change cannot be written. web, source.include: only a service with build sends files. Leave it out, or replace source.image with build."
    )
  })

  test("F5 and F5a, whose rows are sentences of their own: their rows", () => {
    expect(
      readBackText({ id: "builder_unknown", service: SERVICE }, FILE)
    ).toBe(F5a({ file: FILE, service: SERVICE }))
    expect(readBackText({ id: "F5", service: SERVICE }, FILE)).toBe(
      buildStop({ id: "F5", service: SERVICE }, FILE).message
    )
  })
})
