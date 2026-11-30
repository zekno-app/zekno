/**
 * The first key at which two JSON values differ (difference.ts), as R6's
 * step and check R3 name it (specs/016-build-from-source, T216 and T217).
 */
import { describe, expect, test } from "bun:test"

import { differenceWords, firstDifference, shown } from "./difference"

describe("firstDifference", () => {
  test("equal values, whatever the order of their keys, have none", () => {
    expect(
      firstDifference(
        { a: 1, b: [{ c: "x", d: null }] },
        { b: [{ d: null, c: "x" }], a: 1 }
      )
    ).toBeUndefined()
  })

  test("a changed value deep in arrays and objects is named by its path", () => {
    const plan = { steps: [{ name: "a" }, { commands: [{ cmd: "npm ci" }] }] }
    const other = {
      steps: [{ name: "a" }, { commands: [{ cmd: "npm install" }] }],
    }
    expect(firstDifference(plan, other)).toEqual({
      path: "steps[1].commands[0].cmd",
      left: "npm ci",
      right: "npm install",
    })
  })

  test("a key on one side only, a longer array, another kind, and a key that is no identifier", () => {
    expect(firstDifference({ a: 1 }, { a: 1, b: 2 })).toEqual({
      path: "b",
      left: undefined,
      right: 2,
    })
    expect(firstDifference({ a: 1, b: 2 }, { a: 1 })).toEqual({
      path: "b",
      left: 2,
      right: undefined,
    })
    expect(firstDifference({ x: [1] }, { x: [1, 2] })).toEqual({
      path: "x[1]",
      left: undefined,
      right: 2,
    })
    expect(firstDifference({ x: [] }, { x: {} })).toEqual({
      path: "x",
      left: [],
      right: {},
    })
    expect(
      firstDifference(
        { files: { "linux-x64": { size: 1 } } },
        { files: { "linux-x64": { size: 2 } } }
      )?.path
    ).toBe('files["linux-x64"].size')
    expect(firstDifference({ $schema: "a" }, { $schema: "b" })?.path).toBe(
      "$schema"
    )
  })

  test("values that differ at the top", () => {
    expect(firstDifference(1, "1")).toEqual({
      path: "(the top)",
      left: 1,
      right: "1",
    })
    expect(firstDifference([1], [2])?.path).toBe("[0]")
  })
})

describe("the words of a difference", () => {
  test("each value as JSON on one line, cut, and nothing for an absent one", () => {
    expect(shown(undefined)).toBe("nothing")
    expect(shown("a\nb")).toBe('"a\\nb"')
    expect(shown("é")).toBe('"?"')
    expect(shown("x".repeat(200), 10)).toBe(`"${"x".repeat(9)}...`)
    expect(
      differenceWords(
        { path: "images[0].digest", left: "a", right: undefined },
        "the committed plan",
        "this one"
      )
    ).toBe(
      'images[0].digest differs: the committed plan has "a", this one nothing'
    )
  })
})
