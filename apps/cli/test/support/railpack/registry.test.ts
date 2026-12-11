/**
 * The registry part of pin.ts (specs/016-build-from-source, T214): an image
 * tag to its multi-processor index digest with the registry's anonymous
 * token, and each refusal, against the registry of release-stand-in.ts.
 * Nothing here reaches the network.
 */
import { afterAll, beforeEach, describe, expect, test } from "bun:test"

import { indexDigest, indexStillServed, isResolvableTag } from "./registry"
import {
  BUILDER,
  FRONTEND,
  indexOf,
  newWorld,
  OCI_INDEX,
  sha256,
  standIn,
  TOKEN,
  type World,
} from "./release-stand-in"

let world: World
const server = standIn(await newWorld())
afterAll(() => server.stop())
beforeEach(async () => {
  world = await newWorld()
  server.use(world)
})

const LIMITS = { manifest: 1024 * 1024, token: 64 * 1024 }
const index = (body: Uint8Array, headers: Record<string, string> = {}) =>
  new Response(body, {
    headers: {
      "content-type": OCI_INDEX,
      "docker-content-digest": `sha256:${sha256(body)}`,
      ...headers,
    },
  })

/** Answers the manifest of `ghcr.io/railwayapp/x:1` with `answer`, with no token asked. */
const x = (answer: () => Response) =>
  world.routes.set("ghcr.io/v2/railwayapp/x/manifests/1", answer)

/** The one line `indexDigest` refuses `tag` with. */
async function refusal(tag = "ghcr.io/railwayapp/x:1"): Promise<string> {
  try {
    await indexDigest(tag, server.fetch, LIMITS)
  } catch (error) {
    const line = (error as Error).message
    expect(line).not.toContain("\n")
    return line
  }
  throw new Error(`${tag} was accepted`)
}

describe("registry.ts (T214)", () => {
  test("the index digest, with the registry's anonymous token for pull only", async () => {
    const body = world.indexes.get(FRONTEND.slice("ghcr.io/".length))!
    expect(await indexDigest(FRONTEND, server.fetch, LIMITS)).toBe(
      `sha256:${sha256(body)}`
    )
    expect(server.asked.map((ask) => ask.url)).toEqual([
      "https://ghcr.io/v2/railwayapp/railpack-frontend/manifests/v1.2.3",
      "https://ghcr.io/token?service=ghcr.io&scope=repository%3Arailwayapp%2Frailpack-frontend%3Apull",
      "https://ghcr.io/v2/railwayapp/railpack-frontend/manifests/v1.2.3",
    ])
    expect(server.asked.map((ask) => ask.authorization)).toEqual([
      null,
      null,
      `Bearer ${TOKEN}`,
    ])
  })

  test("Docker Hub: its API and its token service, library/ for an official image", async () => {
    const body = indexOf("library/node")
    world.routes.set(
      "registry-1.docker.io/v2/library/node/manifests/22",
      (r) =>
        r.headers.get("authorization") === "Bearer hub-token"
          ? index(body)
          : new Response("", {
              status: 401,
              headers: {
                "www-authenticate":
                  'Bearer realm="https://auth.docker.io/token",service="registry.docker.io"',
              },
            })
    )
    world.routes.set("auth.docker.io/token", () =>
      Response.json({ token: "hub-token" })
    )
    expect(await indexDigest("docker.io/node:22", server.fetch, LIMITS)).toBe(
      `sha256:${sha256(body)}`
    )
  })

  test("the tags it resolves: ghcr.io or docker.io, a path and a tag", () => {
    for (const tag of [
      FRONTEND,
      "docker.io/library/node:22",
      "ghcr.io/a/b/c:x_1.2-3",
    ])
      expect({ tag, ok: isResolvableTag(tag) }).toEqual({ tag, ok: true })
    for (const tag of [
      "node:22",
      "quay.io/a/b:1",
      "ghcr.io/a/b",
      `ghcr.io/a/b:1@sha256:${"a".repeat(64)}`,
      "ghcr.io/A/b:1",
      "ghcr.io:443/a/b:1",
    ])
      expect({ tag, ok: isResolvableTag(tag) }).toEqual({ tag, ok: false })
  })

  const refused: [string, () => void, string][] = [
    [
      "an index with one processor only",
      () => x(() => index(indexOf("x", ["linux/amd64", "unknown/unknown"]))),
      "the registry's index names no linux/arm64",
    ],
    [
      "an index without linux/amd64",
      () => x(() => index(indexOf("x", ["linux/arm64", "linux/s390x"]))),
      "the registry's index names no linux/amd64",
    ],
    [
      "a manifest for one processor",
      () =>
        x(() =>
          index(new TextEncoder().encode("{}"), {
            "content-type": "application/vnd.oci.image.manifest.v1+json",
          })
        ),
      "the registry gave application/vnd.oci.image.manifest.v1+json, not an index",
    ],
    [
      "a body whose digest is not the one the registry names",
      () =>
        x(() =>
          index(indexOf("x"), {
            "docker-content-digest": `sha256:${"0".repeat(64)}`,
          })
        ),
      "not the docker-content-digest",
    ],
    [
      "an index that is not JSON",
      () => x(() => index(new TextEncoder().encode("not json"))),
      "the index is not JSON",
    ],
    [
      "a redirect to another host",
      () =>
        x(() =>
          Response.redirect(
            "https://pkg-containers.githubusercontent.com/x",
            307
          )
        ),
      "a redirect to pkg-containers.githubusercontent.com, which is not one of the listed hosts: ghcr.io",
    ],
    [
      "an index past 1 MiB",
      () => x(() => index(new Uint8Array(1024 * 1024 + 1))),
      "larger than 1 MiB",
    ],
    [
      "a tag the registry does not have",
      () => x(() => new Response("unknown", { status: 404 })),
      "the registry answered 404",
    ],
    [
      "a sign-in other than an anonymous token",
      () =>
        x(
          () =>
            new Response("", {
              status: 401,
              headers: { "www-authenticate": 'Basic realm="x"' },
            })
        ),
      "a sign-in other than an anonymous token",
    ],
    [
      "a token service on another host",
      () =>
        x(
          () =>
            new Response("", {
              status: 401,
              headers: {
                "www-authenticate":
                  'Bearer realm="https://auth.example.com/token"',
              },
            })
        ),
      "(token): the address auth.example.com, which is not one of the listed hosts: ghcr.io",
    ],
    [
      "a token service over plain HTTP",
      () =>
        x(
          () =>
            new Response("", {
              status: 401,
              headers: {
                "www-authenticate": 'Bearer realm="http://ghcr.io/token"',
              },
            })
        ),
      "(token): the address http://ghcr.io, which is not HTTPS",
    ],
    [
      "a challenge with no token service",
      () =>
        x(
          () =>
            new Response("", {
              status: 401,
              headers: { "www-authenticate": 'Bearer service="x"' },
            })
        ),
      "the registry's challenge names no token service",
    ],
  ]
  for (const [what, arrange, part] of refused)
    test(`refuses ${what}`, async () => {
      arrange()
      const line = await refusal()
      expect(line).toStartWith("ghcr.io/railwayapp/x:1")
      expect(line).toContain(part)
    })

  test("refuses a token service that gives no token, and sends that service no token of its own", async () => {
    world.routes.set("ghcr.io/token", () => Response.json({ expires_in: 300 }))
    world.indexes.set("railwayapp/x:1", indexOf("x"))
    expect(await refusal()).toBe(
      "ghcr.io/railwayapp/x:1: the registry's token service gave no token"
    )
  })
})

describe("registry.ts: an index asked for by its digest (R6, a tag that moved)", () => {
  const repository = BUILDER.slice("ghcr.io/".length, BUILDER.indexOf(":", 8))
  const older = indexOf(`${repository} as it was`)
  const digest = `sha256:${sha256(older)}`

  test("an index the registry still serves under its digest, though no tag names it: true, asked for by the digest", async () => {
    world.indexes.set(`${repository}@${digest}`, older)
    expect(await indexStillServed(BUILDER, digest, server.fetch, LIMITS)).toBe(
      true
    )
    expect(server.asked.at(-1)!.url).toBe(
      `https://ghcr.io/v2/${repository}/manifests/${digest}`
    )
  })

  test("a digest the registry answers 404 for: false", async () => {
    expect(await indexStillServed(BUILDER, digest, server.fetch, LIMITS)).toBe(
      false
    )
  })

  test("refuses bytes that are not that digest's, an index short of a processor, another status, and a digest of another form", async () => {
    const line = async (asked = digest) => {
      try {
        await indexStillServed(BUILDER, asked, server.fetch, LIMITS)
      } catch (error) {
        return (error as Error).message
      }
      throw new Error("it was accepted")
    }
    const at = `ghcr.io/v2/${repository}/manifests/${digest}`
    const other = indexOf("another index")
    world.routes.set(at, () =>
      index(other, { "docker-content-digest": digest })
    )
    expect(await line()).toBe(
      `${BUILDER}@${digest}: the index's digest is sha256:${sha256(other)}, not the docker-content-digest ${digest}`
    )
    world.routes.set(
      at,
      () => new Response(other, { headers: { "content-type": OCI_INDEX } })
    )
    expect(await line()).toBe(
      `${BUILDER}@${digest}: the registry gave the index sha256:${sha256(other)} for it`
    )
    const short = indexOf("short", ["linux/amd64"])
    const shortDigest = `sha256:${sha256(short)}`
    world.indexes.set(`${repository}@${shortDigest}`, short)
    expect(await line(shortDigest)).toBe(
      `${BUILDER}@${shortDigest}: the registry's index names no linux/arm64`
    )
    world.routes.set(at, () => new Response("busy", { status: 503 }))
    expect(await line()).toBe(`${BUILDER}@${digest}: the registry answered 503`)
    expect(await line("sha256:abc")).toBe(
      `${BUILDER}: "sha256:abc" is not a digest of the form sha256:<64 hex>`
    )
  })
})
