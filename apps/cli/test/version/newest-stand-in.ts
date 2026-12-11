/**
 * What newest.test.ts and newest-failures.test.ts share: the stand-in for
 * `fetch`, the answers it gives and the two results every case compares with.
 */
import { checkNewest, type Latest } from "../../src/version/newest"

export type Call = { url: string; init: RequestInit }

/** A stand-in for `fetch` that writes down each call and answers from `script`. */
export function standIn(
  script: (call: Call, index: number) => Response | Promise<Response>
) {
  const calls: Call[] = []
  const fetch = (url: string, init: RequestInit): Promise<Response> => {
    const call = { url, init }
    calls.push(call)
    return Promise.resolve().then(() => script(call, calls.length - 1))
  }
  return { fetch, calls }
}

/** Two checksums in the form the release file holds them: 64 lowercase hex characters. */
export const X64 = "0123456789abcdef".repeat(4)
export const ARM64 = "fedcba9876543210".repeat(4)

/** The release file's form: a version, and the checksum of each file, or null before its second build. */
export const file = (
  version: unknown,
  x64: unknown = X64,
  arm64: unknown = ARM64
) => ({
  version,
  files: { "linux-x64": { sha256: x64 }, "linux-arm64": { sha256: arm64 } },
})

export const answer = (
  body: string | Uint8Array | null,
  status = 200,
  headers: Record<string, string> = {}
) => new Response(body, { status, headers })
export const release = (fields: unknown) => answer(JSON.stringify(fields))
/** A file that names `version` with both checksums: a published release. */
export const named = (version: unknown) => release(file(version))

/** What one answer gives, for a zekno that carries `carried`. */
export async function given(
  response: () => Response | Promise<Response>,
  carried = "0.1.0",
  limitMs?: number
): Promise<Latest> {
  const { fetch } = standIn(response)
  return checkNewest(
    { fetch },
    carried,
    limitMs === undefined ? {} : { limitMs }
  )
}

export const NOT_CHECKED: Latest = { state: "not_checked" }
export const NEWEST: Latest = { state: "newest" }
export const LIMIT = 16_384

/**
 * A body sent in chunks of `chunk` bytes from `bytes`, read only as it is
 * asked for (no read ahead), that notes how much was taken and whether the
 * reading was cancelled. `stopAt` sends that many bytes and then nothing,
 * never ending.
 */
export function streamed(
  bytes: Uint8Array,
  options: { chunk?: number; stopAt?: number } = {}
) {
  const chunk = options.chunk ?? 1024
  let pulled = 0
  let cancelled = false
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (options.stopAt !== undefined && pulled >= options.stopAt)
          return new Promise<void>(() => {})
        if (pulled >= bytes.length) return controller.close()
        const end = Math.min(
          pulled + chunk,
          bytes.length,
          options.stopAt ?? Infinity
        )
        controller.enqueue(bytes.slice(pulled, end))
        pulled = end
      },
      cancel() {
        cancelled = true
      },
    },
    { highWaterMark: 0 }
  )
  const response = {
    status: 200,
    headers: new Headers(),
    body,
  } as unknown as Response
  return { response, pulled: () => pulled, cancelled: () => cancelled }
}
