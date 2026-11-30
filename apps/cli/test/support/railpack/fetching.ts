/**
 * The one way pin.ts reads anything from the network
 * (specs/016-build-from-source, T214): a GET over HTTPS to a listed host,
 * with no credentials of this machine, each redirect followed by hand and
 * held to the same rules, and the body read to a bound. Whatever it gives is
 * untrusted until the caller has checked it.
 */

/** How pin.ts fetches: Bun's fetch, or a test's stand-in. */
export type Fetch = (url: URL, init: RequestInit) => Promise<Response>

/** Why pin.ts stopped, as the one line it prints: status 1 when a check failed, 3 when it could not finish. */
export class Stop extends Error {
  constructor(
    line: string,
    readonly status: 1 | 3 = 1
  ) {
    super(line)
  }
}

/** Text from a server, made safe for one line: printable ASCII only, at most `max` characters. */
export function cleaned(text: string, max = 100): string {
  const plain = text.replace(/[^\x20-\x7e]/g, "?")
  return plain.length > max ? `${plain.slice(0, max)}...` : plain
}

/** A bound in words: `64 KiB`, `256 MiB`, or bytes. */
export function sizeWords(bytes: number): string {
  if (bytes % (1024 * 1024) === 0) return `${bytes / (1024 * 1024)} MiB`
  if (bytes % 1024 === 0) return `${bytes / 1024} KiB`
  return `${bytes} bytes`
}

const MAX_REDIRECTS = 5
const TIMEOUT_MS = 5 * 60 * 1000

export type GetOptions = {
  fetch: Fetch
  /** The hosts it may be sent to, the first address's among them. */
  hosts: readonly string[]
  /** The most bytes it reads of a body. */
  limit: number
  headers?: Record<string, string>
  /** Collects each host it was sent to. */
  seen?: Set<string>
  /** False: a redirect is given back, not followed. */
  follow?: boolean
}

export type Got = {
  status: number
  headers: Headers
  bytes: Uint8Array
  /** The address that answered. */
  url: URL
}

/** Refuses an address it may not be sent to. `how` says whether it was the first address or a redirect. */
function checkAddress(
  what: string,
  url: URL,
  how: string,
  hosts: readonly string[]
) {
  if (url.username !== "" || url.password !== "")
    throw new Stop(`${what}: ${how} an address with a user name or a password`)
  if (url.protocol !== "https:")
    throw new Stop(
      `${what}: ${how} ${cleaned(`${url.protocol}//${url.host}`)}, which is not HTTPS`
    )
  if (!hosts.includes(url.host))
    throw new Stop(
      `${what}: ${how} ${cleaned(url.host)}, which is not one of the listed hosts: ${hosts.join(", ")}`
    )
}

/** The body of `response`, at most `limit` bytes; past it, it stops reading, whatever length the server said. */
async function bounded(
  what: string,
  response: Response,
  limit: number
): Promise<Uint8Array> {
  if (!response.body) return new Uint8Array()
  const chunks: Uint8Array[] = []
  let size = 0
  const reader = response.body.getReader()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > limit) {
        await reader.cancel()
        throw new Stop(`${what}: larger than ${sizeWords(limit)}`)
      }
      chunks.push(value)
    }
  } catch (error) {
    if (error instanceof Stop) throw error
    throw new Stop(`${what}: ${cleaned(String((error as Error).message))}`, 3)
  }
  return new Uint8Array(Buffer.concat(chunks))
}

/**
 * GET `start` as `what` (the name its lines start with): HTTPS only, to the
 * listed hosts only, no user name or password in an address, at most five
 * redirects, each held to the same rules, and at most `limit` bytes of the
 * body that answers. Any status but a redirect is given back for the caller
 * to judge.
 */
export async function get(
  what: string,
  start: URL,
  options: GetOptions
): Promise<Got> {
  let url = start
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    checkAddress(
      what,
      url,
      hop === 0 ? "the address" : "a redirect to",
      options.hosts
    )
    options.seen?.add(url.host)
    let response: Response
    try {
      response = await options.fetch(url, {
        method: "GET",
        headers: { "user-agent": "zekno-railpack-pin", ...options.headers },
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch (error) {
      throw new Stop(`${what}: ${cleaned(String((error as Error).message))}`, 3)
    }
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel()
      const location = response.headers.get("location")
      if (location === null || location === "")
        throw new Stop(`${what}: a redirect with no address`)
      if (!URL.canParse(location, url.href))
        throw new Stop(`${what}: a redirect to an address that cannot be read`)
      const next = new URL(location, url)
      if (options.follow === false)
        return {
          status: response.status,
          headers: response.headers,
          bytes: new Uint8Array(),
          url: next,
        }
      url = next
      continue
    }
    const bytes = await bounded(what, response, options.limit)
    return { status: response.status, headers: response.headers, bytes, url }
  }
  throw new Stop(`${what}: more than ${MAX_REDIRECTS} redirects`)
}
