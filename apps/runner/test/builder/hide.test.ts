/**
 * A build's secrets kept out of the builder's output the runner passes on
 * (specs/016-build-from-source, security review S2-2 part (a), decided on
 * 2026-11-30; lines.md K38 (b)): each value printed whole in a line becomes
 * `[hidden <NAME>]`; a value under 8 characters is left as it is; a value
 * of several lines is caught by each of its lines of 8 characters or more;
 * the longer of two values that overlap or hold one another first; the
 * same value under two names takes the first name in the signed order; and
 * where a line cut short can be said up to. The values are markers made
 * for the test. Nothing here runs Docker.
 */
import { describe, expect, test } from "bun:test"

import {
  markOf,
  newHider,
  NO_SECRETS,
  SHORTEST_HIDDEN,
} from "../../src/builder/hide"

const TOKEN = "npm_9f3c2a7b1e5d4c8a"
const SENTRY = "sntrys_0a1b2c3d4e5f6a7b8c9d"

describe("the mark and the length", () => {
  test("the mark is [hidden <NAME>]; the maintainer set 8 characters", () => {
    expect(markOf("NPM_TOKEN")).toBe("[hidden NPM_TOKEN]")
    expect(SHORTEST_HIDDEN).toBe(8)
  })

  test("a value of 7 characters is left as it is; one of 8 is replaced", () => {
    const hider = newHider([
      ["SHORT", "abc1234"],
      ["EIGHT", "abcd1234"],
    ])
    expect(hider.hide("abc1234 then abcd1234")).toBe(
      "abc1234 then [hidden EIGHT]"
    )
    expect(newHider([["SHORT", "abc1234"]]).longest).toBe(0)
  })
})

describe("hide", () => {
  const hider = newHider([
    ["NPM_TOKEN", TOKEN],
    ["SENTRY_AUTH_TOKEN", SENTRY],
  ])

  test("a plain print", () => {
    expect(hider.hide(`#9 0.215 the token is ${TOKEN}`)).toBe(
      "#9 0.215 the token is [hidden NPM_TOKEN]"
    )
  })

  test("a value twice in a line, and twice with nothing between", () => {
    expect(hider.hide(`${TOKEN} and ${TOKEN}`)).toBe(
      "[hidden NPM_TOKEN] and [hidden NPM_TOKEN]"
    )
    expect(hider.hide(`${TOKEN}${TOKEN}`)).toBe(
      "[hidden NPM_TOKEN][hidden NPM_TOKEN]"
    )
  })

  test("two secrets in a line", () => {
    expect(hider.hide(`npm ${TOKEN}, sentry ${SENTRY}.`)).toBe(
      "npm [hidden NPM_TOKEN], sentry [hidden SENTRY_AUTH_TOKEN]."
    )
  })

  test("a line with no value is given as it came", () => {
    const line = "#9 0.215 added 42 packages in 3s"
    expect(hider.hide(line)).toBe(line)
  })

  test("a value changed or encoded is not caught", () => {
    expect(hider.hide(TOKEN.toUpperCase())).toBe(TOKEN.toUpperCase())
    const encoded = Buffer.from(TOKEN).toString("base64")
    expect(hider.hide(encoded)).toBe(encoded)
    expect(hider.hide(TOKEN.slice(0, -1))).toBe(TOKEN.slice(0, -1))
  })

  test("one value that holds another: the longer is replaced", () => {
    const password = "s3cr3t-pa55word"
    const url = `postgres://app:${password}@db:5432/app`
    const held = newHider([
      ["DB_PASSWORD", password],
      ["DATABASE_URL", url],
    ])
    expect(held.hide(`connecting to ${url}`)).toBe(
      "connecting to [hidden DATABASE_URL]"
    )
    expect(held.hide(`password ${password}`)).toBe(
      "password [hidden DB_PASSWORD]"
    )
  })

  test("two values that overlap: the longer first, and the text they share replaced once, with both marks", () => {
    const overlapping = newHider([
      ["SHORT_ONE", "abcdefgh"],
      ["LONG_ONE", "efghijklmn"],
    ])
    // The longer starts later: its mark follows the shorter's.
    expect(overlapping.hide("[abcdefghijklmn]")).toBe(
      "[[hidden SHORT_ONE][hidden LONG_ONE]]"
    )
    // A value that overlaps itself is one mark.
    const repeated = newHider([["REPEATED", "aaaaaaaa"]])
    expect(repeated.hide("x aaaaaaaaaaa y")).toBe("x [hidden REPEATED] y")
  })

  test("the same value under two names takes the first name in the signed order", () => {
    const both = newHider([
      ["API_KEY", TOKEN],
      ["NPM_TOKEN", TOKEN],
    ])
    expect(both.hide(`key ${TOKEN}`)).toBe("key [hidden API_KEY]")
    const other = newHider([
      ["NPM_TOKEN", TOKEN],
      ["API_KEY", TOKEN],
    ])
    expect(other.hide(`key ${TOKEN}`)).toBe("key [hidden NPM_TOKEN]")
  })

  test("a value of several lines: each line of 8 characters or more where it stands whole; a shorter line left; the whole value where line feeds are kept", () => {
    const key = [
      "-----BEGIN KEY-----",
      "MIIEvQIBADANBgkqhkiG9w0B",
      "abc",
      "-----END KEY-----",
      "",
    ].join("\n")
    const pem = newHider([["DEPLOY_KEY", key]])
    expect(pem.hide("#9 0.1 MIIEvQIBADANBgkqhkiG9w0B")).toBe(
      "#9 0.1 [hidden DEPLOY_KEY]"
    )
    expect(pem.hide("#9 0.1 -----END KEY-----")).toBe(
      "#9 0.1 [hidden DEPLOY_KEY]"
    )
    expect(pem.hide("#9 0.1 abc")).toBe("#9 0.1 abc")
    expect(pem.hide(`error: ${key}`)).toBe("error: [hidden DEPLOY_KEY]")
    // Lines ended with a carriage return too.
    const crlf = newHider([["CRLF", "first-line-xx\r\nsecond-line-yy\r\n"]])
    expect(crlf.hide("first-line-xx\r")).toBe("[hidden CRLF]\r")
    expect(crlf.hide("> second-line-yy")).toBe("> [hidden CRLF]")
  })

  test("a value with a line feed at its end, as a file read into a secret often has", () => {
    const fromFile = newHider([["NPM_TOKEN", `${TOKEN}\n`]])
    expect(fromFile.hide(`token ${TOKEN}`)).toBe("token [hidden NPM_TOKEN]")
  })

  test("a mark in the text is never taken for a value", () => {
    const named = newHider([
      ["NPM_TOKEN", TOKEN],
      ["OTHER", "NPM_TOKEN]"],
    ])
    expect(named.hide(TOKEN)).toBe("[hidden NPM_TOKEN]")
  })
})

describe("no secret: everything as it came, byte for byte", () => {
  test("NO_SECRETS and a build with no value of 8 characters", () => {
    const line = `#9 0.215 ${TOKEN} \u001b]52;c;eA==\u0007 😀`
    for (const hider of [
      NO_SECRETS,
      newHider([]),
      newHider([["A", "short"]]),
    ]) {
      expect(hider.longest).toBe(0)
      expect(hider.hide(line)).toBe(line)
      expect(hider.safeEnd(line)).toBe(line.length)
    }
  })
})

describe("safeEnd: how much of a line cut short can be said", () => {
  const hider = newHider([
    ["NPM_TOKEN", TOKEN],
    ["SHORTER", "abcdefgh"],
  ])

  test("a text whose end starts no value can be said whole", () => {
    expect(hider.longest).toBe(TOKEN.length)
    expect(hider.safeEnd("x".repeat(100))).toBe(100)
    expect(hider.safeEnd("x".repeat(5))).toBe(5)
    expect(hider.safeEnd("")).toBe(0)
    // A value whole near the end is replaced where it stands...
    const whole = `${"x".repeat(80)}${TOKEN}.`
    expect(hider.safeEnd(whole)).toBe(whole.length)
    // ...unless its own end may start a value: TOKEN ends with "a", which may start "abcdefgh".
    expect(hider.safeEnd(`${"x".repeat(80)}${TOKEN}`)).toBe(80)
  })

  test("held back from where the end of the text starts a value, the longest such start first", () => {
    expect(hider.safeEnd(`${"x".repeat(80)}${TOKEN.slice(0, 12)}`)).toBe(80)
    expect(hider.safeEnd(`got n`)).toBe(4)
    // "abcd" at 3 is not "abcdefgh", since what follows it is not; "abcd" at 7 may go on as it.
    expect(hider.safeEnd("xx abcdabcd")).toBe(7)
    // Of two values the end may start, the one that starts first.
    expect(hider.safeEnd("xx abcnpm_")).toBe(6)
    expect(hider.safeEnd("xx npm_9f3c2a")).toBe(3)
    // Only the last characters, fewer than a value, can start one that goes on.
    expect(hider.safeEnd(`npm_ ${"x".repeat(30)}`)).toBe(35)
  })

  test("never inside a value whole in the line: it goes back to where that value starts", () => {
    const overlapping = newHider([
      ["SHORT_ONE", "abcdefgh"],
      ["LONG_ONE", "efghijklmn"],
    ])
    // "efghij" may go on as LONG_ONE; SHORT_ONE, whole, holds its start.
    const start = "xx abcdefghij"
    const end = overlapping.safeEnd(start)
    expect(end).toBe(3)
    expect(start.slice(0, end)).not.toContain("abcd")
  })

  test("a value cut off at the end of the text is never said in part", () => {
    for (const cutAt of [1, 5, 12, TOKEN.length - 1]) {
      const start = `${"x".repeat(80)} ${TOKEN.slice(0, cutAt)}`
      const said = hider.hide(start.slice(0, hider.safeEnd(start)))
      expect(said).toBe(`${"x".repeat(80)} `)
    }
  })
})
