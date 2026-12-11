/**
 * The check for a newer release (specs/006-cli-small-features,
 * contracts/version.md, "The check"; FR-033 to FR-035; the address and the
 * answer's form as specs/008-cli-decisions changed them). Every answer here
 * comes from a stand-in `fetch` handed in as `deps.fetch`: no test reaches
 * the network. Each case is awaited without `try`, because `checkNewest`
 * never rejects.
 *
 * This file: redirects, failures and the time limit. The request and the
 * answer are in newest.test.ts.
 */
import { describe, expect, test } from "bun:test"

import { checkNewest, RELEASE_FILE } from "../../src/version/newest"
import {
  standIn,
  file,
  release,
  named,
  given,
  NOT_CHECKED,
  streamed,
} from "./newest-stand-in"

describe("redirects", () => {
  const moved = (status: number, location?: string) =>
    new Response(null, {
      status,
      headers: location === undefined ? {} : { location },
    })
  const ELSEWHERE =
    "https://raw.githubusercontent.com/zekno-app/zekno/refs/heads/release/apps/cli/src/version/runner-release.json"

  test("a redirect to https on raw.githubusercontent.com is followed, with the same headers", async () => {
    for (const status of [301, 302, 307, 308]) {
      const { fetch, calls } = standIn((_call, index) =>
        index === 0 ? moved(status, ELSEWHERE) : named("0.2.0")
      )
      expect(await checkNewest({ fetch }, "0.1.0")).toEqual({
        state: "newer",
        version: "0.2.0",
      })
      expect(calls.map((call) => call.url)).toEqual([RELEASE_FILE, ELSEWHERE])
      expect([...new Headers(calls[1]!.init.headers).entries()]).toEqual([
        ...new Headers(calls[0]!.init.headers).entries(),
      ])
      expect(calls[1]!.init.redirect).toBe("manual")
    }
  })

  test("a redirect anywhere else, or with no Location, is not followed: another host, http, a port, a user name", async () => {
    for (const location of [
      "http://raw.githubusercontent.com/zekno-app/zekno/refs/heads/main/apps/cli/src/version/runner-release.json",
      "https://evil.example/zekno-app/zekno/refs/heads/main/apps/cli/src/version/runner-release.json",
      "https://raw.githubusercontent.com.evil.example/x",
      "https://api.github.com/repos/zekno-app/zekno/releases/latest",
      "https://github.com/zekno-app/zekno/raw/main/apps/cli/src/version/runner-release.json",
      "https://raw.githubusercontent.com:8443/x",
      "https://user:pass@raw.githubusercontent.com/x",
      "https://user@raw.githubusercontent.com/x",
      "//evil.example/x",
      "file:///etc/passwd",
      "https://[::1]/x",
      undefined,
    ]) {
      const { fetch, calls } = standIn(() => moved(302, location))
      expect({
        location,
        latest: await checkNewest({ fetch }, "0.1.0"),
      }).toEqual({ location, latest: NOT_CHECKED })
      expect(calls).toHaveLength(1)
    }
  })

  test("at most three redirects in a row are followed: a fourth is not", async () => {
    const hop = (n: number) => `https://raw.githubusercontent.com/hop/${n}`
    const { fetch, calls } = standIn((_call, index) =>
      moved(302, hop(index + 1))
    )
    expect(await checkNewest({ fetch }, "0.1.0")).toEqual(NOT_CHECKED)
    expect(calls.map((call) => call.url)).toEqual([
      RELEASE_FILE,
      hop(1),
      hop(2),
      hop(3),
    ])
    const three = standIn((_call, index) =>
      index < 3 ? moved(301, hop(index + 1)) : named("0.2.0")
    )
    expect(await checkNewest({ fetch: three.fetch }, "0.1.0")).toEqual({
      state: "newer",
      version: "0.2.0",
    })
    expect(three.calls).toHaveLength(4)
  })
})

describe("failures and the time limit", () => {
  test("a fetch that rejects or throws is not checked", async () => {
    expect(
      await checkNewest(
        { fetch: () => Promise.reject(new TypeError("fetch failed")) },
        "0.1.0"
      )
    ).toEqual(NOT_CHECKED)
    expect(
      await checkNewest(
        {
          fetch: () => {
            throw new Error("no")
          },
        },
        "0.1.0"
      )
    ).toEqual(NOT_CHECKED)
  })

  test("a fetch that never answers ends at the limit", async () => {
    const started = Date.now()
    expect(
      await checkNewest(
        { fetch: () => new Promise<Response>(() => {}) },
        "0.1.0",
        { limitMs: 100 }
      )
    ).toEqual(NOT_CHECKED)
    expect(Date.now() - started).toBeLessThan(1000)
  })

  test("a body that sends half and stops ends at the limit, and its reading is cancelled", async () => {
    const half = streamed(
      new TextEncoder().encode(JSON.stringify(file("0.2.0"))),
      { stopAt: 20 }
    )
    const started = Date.now()
    expect(await given(() => half.response, "0.1.0", 100)).toEqual(NOT_CHECKED)
    expect(Date.now() - started).toBeLessThan(1000)
    expect(half.cancelled()).toBe(true)
  })

  test("the limit covers redirects too: a slow second answer ends at the limit", async () => {
    const started = Date.now()
    const { fetch } = standIn((_call, index) =>
      index === 0
        ? new Response(null, {
            status: 301,
            headers: { location: "https://raw.githubusercontent.com/x" },
          })
        : new Promise<Response>(() => {})
    )
    expect(await checkNewest({ fetch }, "0.1.0", { limitMs: 100 })).toEqual(
      NOT_CHECKED
    )
    expect(Date.now() - started).toBeLessThan(1000)
  })

  test("a carried version that is not one cannot be compared, and is not checked", async () => {
    expect(await given(() => named("0.2.0"), "zero")).toEqual(NOT_CHECKED)
    expect(
      await given(() => release(file("0.2.0", null, null)), "zero")
    ).toEqual(NOT_CHECKED)
  })
})
