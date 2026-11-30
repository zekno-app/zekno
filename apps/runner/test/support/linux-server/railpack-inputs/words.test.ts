/**
 * `words.ts` and the words of `observe.ts` (specs/016-build-from-source,
 * T220): what the Railpack checks' record lines say of a prepare run, a
 * build, its vertexes and two plans. Pure.
 */
import { describe, expect, test } from "bun:test"

import { progressOf } from "../build-runs/build-progress"
import { comparedWords, planWords } from "./observe"
import {
  foundWord,
  outcomeWords,
  preparedWords,
  ranStep,
  vertexWords,
  yesNo,
} from "./words"

const encoder = new TextEncoder()

describe("a prepare run and a build", () => {
  test("preparedWords: the exit, the time and the plan's hash and size; or what it printed", () => {
    const plan = encoder.encode("{}")
    expect(preparedWords({ code: 0, seconds: 5.04, output: "", plan })).toBe(
      "exit 0 in 5.0 s, a plan 44136fa355b3… (2 bytes)"
    )
    expect(
      preparedWords({
        code: 1,
        seconds: 0.2,
        output: "  no start\n",
        plan: undefined,
      })
    ).toBe("exit 1 in 0.2 s, no plan; it printed: no start")
    expect(
      preparedWords({ code: -1, seconds: 120, output: "", plan: undefined })
    ).toBe(
      "stopped at its time limit after 120.0 s, no plan; it printed: nothing"
    )
  })

  test("outcomeWords: built, or not with the builder's first error", () => {
    expect(outcomeWords({ built: true, seconds: 42.06 })).toBe(
      "built in 42.1 s"
    )
    expect(
      outcomeWords({ built: false, seconds: 3, error: "failed to solve" })
    ).toBe("not built in 3.0 s: failed to solve")
  })

  test("vertexWords: how many, how many cached, which ran, and the first that failed", () => {
    const line = (vertexes: unknown[]) => JSON.stringify({ vertexes })
    const progress = progressOf(
      [
        line([
          {
            digest: "a",
            name: "[internal] load build definition",
            started: "t",
            completed: "t",
          },
          {
            digest: "b",
            name: "install mise packages: node",
            cached: true,
            started: "t",
            completed: "t",
          },
          { digest: "c", name: "npm run build", started: "t" },
          { digest: "d", name: "never started" },
        ]),
        line([{ digest: "c", error: "exit code: 1" }]),
      ].join("\n")
    )
    expect(vertexWords(progress)).toBe(
      "4 vertexes, 1 cached, 2 run ([internal] load build definition, npm run build); failed: npm run build"
    )
    expect(ranStep(progress, "npm run build")).toBe(true)
    expect(ranStep(progress, "install mise")).toBe(false)
    expect(vertexWords(progressOf(""))).toBe("no vertex read")
    const many = progressOf(
      line(
        Array.from({ length: 8 }, (_, at) => ({
          digest: `v${at}`,
          name: `${"x".repeat(70)}${at}`,
          started: "t",
        }))
      )
    )
    expect(vertexWords(many)).toBe(
      `8 vertexes, 0 cached, 8 run (${Array(6)
        .fill(`${"x".repeat(59)}…`)
        .join(", ")} and 2 more)`
    )
    expect([
      foundWord(true),
      foundWord(false),
      yesNo(true),
      yesNo(false),
    ]).toEqual(["found", "not found", "yes", "no"])
  })
})

describe("two plans", () => {
  test("comparedWords: the same bytes, the same JSON, or the first key that differs", () => {
    expect(comparedWords("{}", "{}", "a", "b")).toBe(
      "the two plans are the same bytes"
    )
    expect(comparedWords('{"a":1,"b":2}', '{"b":2,"a":1}', "a", "b")).toBe(
      "the two plans are the same JSON in other bytes"
    )
    expect(
      comparedWords(
        '{"steps":[]}',
        '{"steps":[],"secrets":["API_URL"]}',
        "the plan without it",
        "the plan with it"
      )
    ).toBe(
      'secrets differs: the plan without it has nothing, the plan with it ["API_URL"]'
    )
    expect(comparedWords(undefined, "{}", "a", "b")).toBe(
      "the two plans cannot be compared"
    )
    expect(comparedWords("{", "{}", "a", "b")).toBe(
      "one of the two plans is not JSON"
    )
  })

  test("planWords: the run, then why it cannot be built, and images the pin does not hold", () => {
    const prepared = {
      code: 0,
      seconds: 1,
      output: "",
      plan: encoder.encode("{}"),
      added: 0,
    }
    const base = {
      variables: [],
      prepared,
      raw: "{}",
      built: "{}",
      unpinned: [],
    }
    expect(planWords(base)).toBe(
      "exit 0 in 1.0 s, a plan 44136fa355b3… (2 bytes)"
    )
    expect(planWords({ ...base, unpinned: ["ghcr.io/railwayapp/x:1"] })).toBe(
      "exit 0 in 1.0 s, a plan 44136fa355b3… (2 bytes); images the pin does not hold, built by tag: ghcr.io/railwayapp/x:1"
    )
    expect(
      planWords({
        ...base,
        built: undefined,
        unreadable: "the plan is not a JSON object",
      })
    ).toBe(
      "exit 0 in 1.0 s, a plan 44136fa355b3… (2 bytes); it cannot be built: the plan is not a JSON object"
    )
  })
})
