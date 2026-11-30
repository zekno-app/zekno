/**
 * A step's own lines (specs/016-build-from-source, contracts/runner.md RB9;
 * security review S2-2 part (a)): held until they end; a line cut short by
 * another said at once with no secret, and with secrets only up to where
 * its end may start a value, the rest going on with the step's next line,
 * also after the step ended, or said when the output ends; a line kept to
 * its bound and the longest value more. The values are markers made for the
 * test. Nothing here runs Docker.
 */
import { describe, expect, test } from "bun:test"
import { LIMITS } from "@workspace/core"

import { newHider, NO_SECRETS, type Hider } from "../../src/builder/hide"
import { cut, newStepLines } from "../../src/builder/step-lines"

const TOKEN = "npm_9f3c2a7b1e5d4c8a"
const LINE = LIMITS.buildLineCharacters

/** The step lines of `hider`, and every line they said, cut as the reader cuts it. */
function stepLines(hider: Hider) {
  const said: string[] = []
  const steps = newStepLines(hider, async (line) => {
    said.push(cut(line, LINE))
  })
  return { steps, said }
}

const a = { step: "a" }
const b = { step: "b" }

describe("cut", () => {
  test("to the limit, never between the two halves of one character", () => {
    expect(cut("abcdef", 4)).toBe("abcd")
    expect(cut("abc😀", 4)).toBe("abc")
    expect(cut("ab", 4)).toBe("ab")
  })
})

describe("with no secret: as before", () => {
  test("a line cut short by another step's is said at once, and its rest goes on as a line of its own", async () => {
    const { steps, said } = stepLines(NO_SECRETS)
    await steps.printed(a, "#1 0.1 ", "first")
    await steps.printed(b, "#2 0.2 ", "other\n")
    await steps.printed(a, "#1 0.3 ", " rest\n")
    await steps.cutShort()
    await steps.end()
    expect(said).toEqual(["#1 0.1 first", "#2 0.2 other", "#1 0.3  rest"])
  })

  test("a blank line is not said; a carriage return at a line's end is dropped", async () => {
    const { steps, said } = stepLines(NO_SECRETS)
    await steps.printed(a, "#1 0.1 ", "  \nplain\r\n\r\n")
    expect(said).toEqual(["#1 0.1 plain"])
  })
})

describe("with secrets", () => {
  const hider = newHider([["NPM_TOKEN", TOKEN]])

  test("a line cut short: said up to where its end may start a value, the rest going on with the step's next line", async () => {
    const { steps, said } = stepLines(hider)
    await steps.printed(a, "#1 0.1 ", `${"w".repeat(30)} ${TOKEN.slice(0, 6)}`)
    await steps.cutShort()
    await steps.printed(a, "#1 0.3 ", `${TOKEN.slice(6)} end\n`)
    expect(said).toEqual([
      `#1 0.1 ${"w".repeat(30)} `,
      "#1 0.3 [hidden NPM_TOKEN] end",
    ])
  })

  test("a line cut short whose end starts no value is said whole at once, a value whole in it replaced", async () => {
    const { steps, said } = stepLines(hider)
    await steps.printed(a, "#1 0.1 ", `got ${TOKEN}`)
    await steps.printed(b, "#2 0.2 ", "other\n")
    await steps.printed(a, "#1 0.3 ", "a left")
    await steps.cutShort()
    await steps.end()
    expect(said).toEqual([
      "#1 0.1 got [hidden NPM_TOKEN]",
      "#2 0.2 other",
      "#1 0.3 a left",
    ])
  })

  test("what is held back of lines cut short is said when the output ends, in the order it was held", async () => {
    const { steps, said } = stepLines(hider)
    await steps.printed(a, "#1 0.1 ", "a npm_9f")
    await steps.printed(b, "#2 0.2 ", "b n")
    await steps.cutShort()
    await steps.end()
    expect(said).toEqual([
      "#1 0.1 a ",
      "#2 0.2 b ",
      "#1 0.1 npm_9f",
      "#2 0.2 n",
    ])
  })

  test("a line kept to its bound and the longest value more", async () => {
    const { steps, said } = stepLines(hider)
    const before = "x".repeat(LINE - 7 - 3)
    await steps.printed(a, "#1 0.1 ", `${before}${TOKEN}\n`)
    expect(said).toEqual([`#1 0.1 ${before}[hi`])
  })
})
