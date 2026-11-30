/**
 * Fetching one file of Railpack's release, or of mise's
 * (specs/016-build-from-source, contracts/cli.md CL10, "The fetch"; FR-052;
 * tasks T236; research/step2-decisions.md, pick 1): one GET of the address
 * the pin makes, through `deps.fetch`, which only main.ts sets, so no test
 * and no other path reaches the network by mistake. With no fetch, nothing
 * is requested and the fetch fails.
 *
 * The request carries a fixed client name and nothing else: no credentials,
 * nothing about this machine or the project. Each redirect is followed by
 * hand, only to an `https:` address on one of the pin's hosts, with no port,
 * user name or password (R16 saw the downloads go to `github.com` and
 * `release-assets.githubusercontent.com`, the two the pin holds); at most
 * five. The body is read to at most the pinned size, and the whole fetch,
 * redirects and body, is held to its time limit: 120 seconds for Railpack,
 * 300 for mise, whose archive is larger (Railpack's own downloader gives it
 * 5 minutes, read in its source). What comes back is untrusted until
 * kept.ts has checked it against the pin; this file never writes it.
 */
import type { Deps } from "../cli/context"

/** How long fetching Railpack's archive may take, every redirect and the body. */
export const RAILPACK_FETCH_MS = 120_000
/** How long fetching mise's archive may take. */
export const MISE_FETCH_MS = 300_000

/** The only header the request carries: the application's name, as version/newest.ts sends it. */
const HEADERS = { "User-Agent": "zekno" } as const

/** How many redirects in a row are followed. */
const REDIRECTS = 5
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

/** One file to fetch: its address, the hosts it and each redirect may be on, the pin's size, and the time limit. */
export type FetchRequest = {
  readonly url: string
  readonly hosts: readonly string[]
  readonly size: number
  readonly limitMs: number
}

/**
 * What came back: the bytes, at most the pinned size; or why not.
 * `too_large`: the answer said, or gave, more than the pinned size, so it is
 * not the pinned file (I20). `failed`: no answer, a status other than 200, a
 * redirect not allowed, or the time limit (I21).
 */
export type Fetched =
  | { readonly ok: true; readonly bytes: Uint8Array }
  | { readonly ok: false; readonly why: "failed" | "too_large" }

const FAILED: Fetched = { ok: false, why: "failed" }
const TOO_LARGE: Fetched = { ok: false, why: "too_large" }

/** Rejects once `signal` fires, so a request or a read that does not heed it still ends then. */
function whenAborted(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    if (signal.aborted) reject(signal.reason)
    else
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      })
  })
}

/** Lets go of a body that is not read. */
function drop(response: Response): void {
  try {
    void response.body?.cancel().catch(() => {})
  } catch {
    // Nothing more to let go of.
  }
}

/** The address when it is one the fetch may go to: `https:`, on a listed host, with no port, user name or password. */
function allowed(
  address: string,
  base: string | undefined,
  hosts: readonly string[]
): string | undefined {
  let url: URL
  try {
    url = base === undefined ? new URL(address) : new URL(address, base)
  } catch {
    return undefined
  }
  if (
    url.protocol !== "https:" ||
    !hosts.includes(url.hostname) ||
    url.port !== "" ||
    url.username !== "" ||
    url.password !== ""
  )
    return undefined
  return url.href
}

/** The body, read from its stream: at most `size` bytes, or `too_large` past them. */
async function bodyOf(
  response: Response,
  size: number,
  stop: Promise<never>
): Promise<Fetched> {
  const said = Number(response.headers.get("content-length") ?? "")
  if (Number.isFinite(said) && said > size) {
    drop(response)
    return TOO_LARGE
  }
  const body = response.body
  if (!body) return { ok: true, bytes: new Uint8Array(0) }
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let read = 0
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), stop])
      if (done) break
      read += value.byteLength
      if (read > size) return TOO_LARGE
      chunks.push(value)
    }
  } finally {
    reader.cancel().catch(() => {})
  }
  const bytes = new Uint8Array(read)
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.byteLength
  }
  return { ok: true, bytes }
}

/** The request and its redirects. Throws on a failure of the request itself or its time limit. */
async function ask(
  fetch: NonNullable<Deps["fetch"]>,
  request: FetchRequest,
  signal: AbortSignal,
  stop: Promise<never>
): Promise<Fetched> {
  let address = allowed(request.url, undefined, request.hosts)
  for (let followed = 0; address !== undefined; followed++) {
    const response = await Promise.race([
      fetch(address, {
        method: "GET",
        headers: HEADERS,
        redirect: "manual",
        signal,
      }),
      stop,
    ])
    if (REDIRECT_STATUSES.has(response.status)) {
      drop(response)
      const location = response.headers.get("location")
      address =
        followed < REDIRECTS && location !== null
          ? allowed(location, address, request.hosts)
          : undefined
      continue
    }
    if (response.status !== 200) {
      drop(response)
      return FAILED
    }
    return await bodyOf(response, request.size, stop)
  }
  return FAILED
}

/**
 * Fetches one file of a release as the pin names it. Resolves within
 * `limitMs` and never rejects: any failure is `failed`, and more than the
 * pinned size is `too_large`.
 */
export async function fetchFile(
  deps: Pick<Deps, "fetch">,
  request: FetchRequest
): Promise<Fetched> {
  const fetch = deps.fetch
  if (fetch === undefined) return FAILED
  try {
    const signal = AbortSignal.timeout(request.limitMs)
    const stop = whenAborted(signal)
    // Nothing waits for it once the fetch is over; its rejection is not a failure of anything.
    stop.catch(() => {})
    return await ask(fetch, request, signal, stop)
  } catch {
    return FAILED
  }
}
