/**
 * The words of check R16's record lines (traced-words.ts;
 * specs/016-build-from-source, T218): the programs, the names changed
 * outside the run's folders, the names asked and the addresses reached.
 */
import { describe, expect, test } from "bun:test"

import {
  changeWords,
  clipped,
  contactWords,
  counted,
  listed,
  programWords,
  type Seen,
  shortener,
} from "./traced-words"

const RUN = "/tmp/zekno-check-railpack-0a1b2c3d"
const shorten = shortener([
  [RUN, "<run>"],
  ["0a1b2c3d", "<id>"],
])
const none: Seen = { programs: [], changes: [], contacts: [], questions: [] }

describe("the small words", () => {
  test("the longest text is replaced first; each item once with how many times; a list cut with how many more", () => {
    expect(shorten(`${RUN}/x and 0a1b2c3d`)).toBe("<run>/x and <id>")
    expect(counted(["a", "b", "a", "a"])).toEqual(["a ×3", "b"])
    expect(listed(["a", "b", "c"], 2)).toBe("a, b and 1 more")
    expect(listed([], 2)).toBe("none")
    expect(clipped("abcdef", 3)).toBe("abc...")
    expect(clipped("abc", 3)).toBe("abc")
  })
})

describe("programs", () => {
  test("started, each command once with how many times, then those whose result was not seen, then those that did not start", () => {
    const seen: Seen = {
      ...none,
      programs: [
        {
          path: `${RUN}/program/railpack`,
          argv: ["railpack", "prepare"],
          result: "0",
        },
        {
          path: "/tmp/railpack/mise/mise",
          argv: ["mise", "--version"],
          result: "0",
        },
        {
          path: "/tmp/railpack/mise/mise",
          argv: ["mise", "--version"],
          result: "0",
        },
        { path: "/bin/sh", argv: ["sh"], result: "?" },
        { path: "/usr/local/bin/x", argv: ["x"], result: "ENOENT" },
      ],
    }
    expect(programWords(seen, shorten)).toBe(
      "programs started: <run>/program/railpack prepare, /tmp/railpack/mise/mise --version ×2; started, its result not in the trace: /bin/sh; tried, not started: /usr/local/bin/x (ENOENT)"
    )
    expect(programWords(none, shorten)).toBe("programs started: none")
  })
})

describe("names changed", () => {
  test("only outside the run's folders; a folder the run made is followed by what changed under it", () => {
    const seen: Seen = {
      ...none,
      changes: [
        { call: "mkdirat", path: "/tmp/railpack", made: true },
        { call: "mkdirat", path: "/tmp/railpack/mise", made: true },
        { call: "openat", path: "/tmp/railpack/mise/mise", made: false },
        { call: "fchmodat", path: "/tmp/railpack/mise/mise", made: false },
        { call: "openat", path: `${RUN}/railpack/plan.json`, made: false },
        {
          call: "openat",
          path: `/private${RUN}/railpack/info.json`,
          made: false,
        },
        {
          call: "openat",
          path: "/tmp/zekno-check-r16-0a1b2c3d-exec",
          made: false,
        },
        { call: "openat", path: "/tmp/railpack-other", made: false },
      ],
    }
    expect(changeWords(seen, [RUN, `/private${RUN}`], shorten)).toBe(
      "names changed outside the run's folders: /tmp/railpack [mkdirat] with 2 under it: mise [mkdirat], mise/mise [fchmodat, openat], /tmp/railpack-other [openat], /tmp/zekno-check-r16-<id>-exec [openat]"
    )
    expect(changeWords(none, [RUN], shorten)).toBe(
      "names changed outside the run's folders: none"
    )
  })
})

describe("hosts", () => {
  test("the names asked with their types, then each address with its socket and any failure", () => {
    const seen: Seen = {
      ...none,
      questions: [
        { name: "github.com", type: "A" },
        { name: "github.com", type: "AAAA" },
        { name: "mise.jdx.dev", type: "A" },
      ],
      contacts: [
        { transport: "UDP", address: "127.0.0.11:53", result: "0" },
        { transport: "UDP", address: "127.0.0.11:53", result: "0" },
        { transport: "TCP", address: "140.82.121.4:443", result: "0" },
        {
          transport: "UNIX",
          address: "unix:/var/run/nscd/socket",
          result: "ENOENT",
        },
      ],
    }
    expect(contactWords(seen, shorten)).toBe(
      "names asked: github.com (A, AAAA) ×2, mise.jdx.dev (A); addresses: 127.0.0.11:53 (UDP) ×2, 140.82.121.4:443 (TCP), unix:/var/run/nscd/socket (UNIX, ENOENT)"
    )
    expect(contactWords(none, shorten, false)).toBe(
      "names asked: not seen by this tool; addresses: none"
    )
  })
})
