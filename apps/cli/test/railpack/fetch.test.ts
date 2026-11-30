/**
 * Fetching one file of Railpack's release or mise's (specs/016-build-from-source,
 * contracts/cli.md CL10, "The fetch"; FR-052; tasks T236), with a stand-in
 * fetch that answers from a table: nothing reaches the network. The request
 * carries a fixed client name and no credentials; redirects are followed by
 * hand only to the pin's hosts over HTTPS; the body is held to the pinned
 * size and the whole fetch to its time limit; with no fetch, nothing is asked.
 */
import { describe, expect, test } from "bun:test"

import type { Fetch } from "../../src/version/newest"
import { fetchFile, type FetchRequest } from "../../src/railpack/fetch"

const HOSTS = ["github.com", "release-assets.githubusercontent.com"]
const START =
  "https://github.com/railwayapp/railpack/releases/download/v1.2.3/railpack-v1.2.3-x86_64-unknown-linux-musl.tar.gz"
const ASSET =
  "https://release-assets.githubusercontent.com/github-production-release-asset/1/railpack.tar.gz?sp=r"
const BYTES = new TextEncoder().encode("the archive\n".repeat(100))

const request = (change: Partial<FetchRequest> = {}): FetchRequest => ({
  url: START,
  hosts: HOSTS,
  size: BYTES.length,
  limitMs: 5000,
  ...change,
})

type Asked = { url: string; init: RequestInit }

/** A fetch that answers each address from `answers`, and records what was asked. */
function standIn(answers: Record<string, () => Response | Promise<Response>>): {
  fetch: Fetch
  asked: Asked[]
} {
  const asked: Asked[] = []
  return {
    asked,
    fetch: async (url, init) => {
      asked.push({ url, init })
      const answer = answers[url]
      return answer ? answer() : new Response("not found", { status: 404 })
    },
  }
}

const redirect =
  (to: string, status = 302) =>
  () =>
    new Response(null, { status, headers: { location: to } })

describe("fetchFile", () => {
  test("follows GitHub's redirect to its download host and reads the file, with a fixed client name and no credentials", async () => {
    const { fetch, asked } = standIn({
      [START]: redirect(ASSET),
      [ASSET]: () => new Response(BYTES),
    })
    expect(await fetchFile({ fetch }, request())).toEqual({
      ok: true,
      bytes: BYTES,
    })
    expect(asked.map(({ url }) => url)).toEqual([START, ASSET])
    for (const { init } of asked) {
      expect(init.redirect).toBe("manual")
      expect(init.method).toBe("GET")
      expect(new Headers(init.headers).get("authorization")).toBeNull()
      expect([...new Headers(init.headers).keys()]).toEqual(["user-agent"])
      expect(new Headers(init.headers).get("user-agent")).toBe("zekno")
    }
  })

  test("a redirect to another host, to plain HTTP, to a port or with a user name is a failed fetch, and is not followed", async () => {
    for (const to of [
      "https://evil.example.com/railpack.tar.gz",
      "http://release-assets.githubusercontent.com/railpack.tar.gz",
      "https://release-assets.githubusercontent.com:8443/railpack.tar.gz",
      "https://user:pass@release-assets.githubusercontent.com/railpack.tar.gz",
    ]) {
      const { fetch, asked } = standIn({
        [START]: redirect(to),
        [to]: () => new Response(BYTES),
      })
      expect({ to, got: await fetchFile({ fetch }, request()) }).toEqual({
        to,
        got: { ok: false, why: "failed" },
      })
      expect(asked.map(({ url }) => url)).toEqual([START])
    }
  })

  test("a first address off the pin's hosts is never asked", async () => {
    const { fetch, asked } = standIn({})
    expect(
      await fetchFile({ fetch }, request({ url: "https://example.com/a" }))
    ).toEqual({ ok: false, why: "failed" })
    expect(asked).toEqual([])
  })

  test("more than five redirects is a failed fetch", async () => {
    const hops = Array.from(
      { length: 7 },
      (_, i) => `https://github.com/hop/${i}`
    )
    const answers: Record<string, () => Response> = {
      [START]: redirect(hops[0]!),
    }
    hops.forEach((hop, i) => {
      answers[hop] =
        i + 1 < hops.length ? redirect(hops[i + 1]!) : () => new Response(BYTES)
    })
    const { fetch, asked } = standIn(answers)
    expect(await fetchFile({ fetch }, request())).toEqual({
      ok: false,
      why: "failed",
    })
    expect(asked.length).toBe(6)
  })

  test("an answer larger than the pinned size is too_large, by its length header or by what it gives", async () => {
    const said = standIn({
      [START]: () =>
        new Response(BYTES, {
          headers: { "content-length": String(BYTES.length + 1) },
        }),
    })
    expect(await fetchFile({ fetch: said.fetch }, request())).toEqual({
      ok: false,
      why: "too_large",
    })
    const longer = new Uint8Array(BYTES.length + 1)
    const given = standIn({
      [START]: () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(longer.subarray(0, 600))
              controller.enqueue(longer.subarray(600))
              controller.close()
            },
          })
        ),
    })
    expect(await fetchFile({ fetch: given.fetch }, request())).toEqual({
      ok: false,
      why: "too_large",
    })
  })

  test("a status other than 200, a fetch that throws, and no fetch at all are each a failed fetch", async () => {
    const missing = standIn({})
    expect(await fetchFile({ fetch: missing.fetch }, request())).toEqual({
      ok: false,
      why: "failed",
    })
    const throwing: Fetch = async () => {
      throw new Error("no network")
    }
    expect(await fetchFile({ fetch: throwing }, request())).toEqual({
      ok: false,
      why: "failed",
    })
    expect(await fetchFile({}, request())).toEqual({
      ok: false,
      why: "failed",
    })
  })

  test("its time limit holds even when the fetch heeds no signal, and while the body trickles", async () => {
    const never: Fetch = () => new Promise(() => {})
    const started = Date.now()
    expect(
      await fetchFile({ fetch: never }, request({ limitMs: 200 }))
    ).toEqual({ ok: false, why: "failed" })
    const slow = standIn({
      [START]: () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(BYTES.subarray(0, 10))
            },
          })
        ),
    })
    expect(
      await fetchFile({ fetch: slow.fetch }, request({ limitMs: 200 }))
    ).toEqual({ ok: false, why: "failed" })
    expect(Date.now() - started).toBeLessThan(3000)
  })
})
