/**
 * What R7, R8 and R9 read of a build through the runner (T246): the step's
 * tagged line among the runner's build lines, the value it read compared by
 * its salted hash, and the cache it listed.
 */
import { describe, expect, test } from "bun:test"

import { saltedHash, SEEN_TAG } from "../railpack-inputs/inputs-app"
import { appPack, cacheWords, readFaults, seenInLines } from "./inputs"

const TOKEN = "a".repeat(32)
const SALT = "zekno-check-r8-0123/"

const seenText = (reads: Record<string, string | null>, cache?: string[]) =>
  JSON.stringify({
    token: TOKEN,
    reads: Object.fromEntries(
      Object.entries(reads).map(([name, value]) => [
        name,
        { env: value === null ? null : saltedHash(SALT, value), file: null },
      ])
    ),
    ...(cache === undefined ? {} : { cache }),
  })

describe("the inputs app through the runner", () => {
  test("its files as a pack's, sorted by path, each a file", () => {
    const pack = appPack({ token: TOKEN, salt: SALT, reads: ["API_URL"] })
    expect(pack.map((one) => `${one.kind} ${one.name}`)).toEqual([
      "file build.js",
      "file package-lock.json",
      "file package.json",
      "file server.js",
      "file zekno-check.json",
    ])
  })

  test("the step's tagged line: the last among the build lines, read strictly", () => {
    const lines = [
      "#12 [build 1/1] npm run build",
      `#12 0.21 ${SEEN_TAG}${seenText({ API_URL: "one" })}`,
      `#14 0.30 ${SEEN_TAG}${seenText({ API_URL: "two" })}`,
      "#14 DONE 0.3s",
    ]
    expect(seenInLines(lines)!.reads.API_URL!.env).toBe(saltedHash(SALT, "two"))
    expect(seenInLines(["#1 DONE"])).toBeUndefined()
    expect(seenInLines([`#2 ${SEEN_TAG}not json`])).toBeUndefined()
  })

  test("a value read is compared by its salted hash; another says which it was", () => {
    const known = [
      { value: "one", words: "value 1" },
      { value: "given", words: "the value given to railpack prepare" },
    ]
    const read = (value: string | null) =>
      seenInLines([`${SEEN_TAG}${seenText({ API_URL: value })}`])
    expect(readFaults(read("two"), "API_URL", SALT, "two", known)).toEqual([])
    expect(readFaults(read("given"), "API_URL", SALT, "two", known)).toEqual([
      "API_URL in the build step's environment: the value given to railpack prepare",
    ])
    expect(readFaults(read("zzz"), "API_URL", SALT, "two", known)).toEqual([
      "API_URL in the build step's environment: another value",
    ])
    expect(readFaults(read(null), "API_URL", SALT, "two", known)).toEqual([
      "API_URL in the build step's environment: nothing",
    ])
    expect(readFaults(undefined, "API_URL", SALT, "two", known)).toEqual([
      "the build step said nothing of API_URL",
    ])
  })

  test("the cache the step listed", () => {
    const seen = (cache?: string[]) =>
      seenInLines([`${SEEN_TAG}${seenText({}, cache)}`])
    expect(cacheWords(seen(["a1"]))).toBe("a1")
    expect(cacheWords(seen([]))).toBe("nothing")
    expect(cacheWords(seen())).toBe("the build step said nothing")
    expect(cacheWords(undefined)).toBe("the build step said nothing")
  })
})
