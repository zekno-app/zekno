/**
 * An image tag resolved to its multi-processor index digest with the
 * registry's anonymous token, over HTTPS, with no Docker and no credentials
 * (specs/016-build-from-source, T214; plan item 1), as
 * apps/runner/test/support/linux-server/digests.ts does for the stand-in's
 * pins. Only ghcr.io, where Railpack publishes its frontend and images, and
 * Docker Hub are known; each request stays on its registry's own hosts.
 */
import { cleaned, get, Stop, type Fetch } from "./fetching"

const OCI_INDEX = "application/vnd.oci.image.index.v1+json"
const DOCKER_LIST = "application/vnd.docker.distribution.manifest.list.v2+json"
/** The processors a server runs a build on: x86-64 and ARM64. */
const NEEDED = ["linux/amd64", "linux/arm64"]

/** Where each known registry answers, and where its tokens come from. */
const REGISTRIES: Record<string, { api: string; tokens: string }> = {
  "ghcr.io": { api: "ghcr.io", tokens: "ghcr.io" },
  "docker.io": { api: "registry-1.docker.io", tokens: "auth.docker.io" },
}

const PART = "[a-z0-9]+(?:[._-][a-z0-9]+)*"
/** `<registry>/<path>:<tag>`, the registry named, no digest. */
const TAG = new RegExp(
  `^(ghcr\\.io|docker\\.io)/(${PART}(?:/${PART})*):([A-Za-z0-9_][A-Za-z0-9_.-]{0,127})$`
)

export type Limits = { manifest: number; token: number }

/** True when `tag` names a registry this tool resolves, a path and a tag. */
export function isResolvableTag(tag: string): boolean {
  return TAG.test(tag)
}

/** The registry's anonymous token, from the challenge of its 401. */
async function anonymousToken(
  tag: string,
  challenge: string,
  repository: string,
  tokens: string,
  fetcher: Fetch,
  limit: number
): Promise<string> {
  if (!challenge.startsWith("Bearer "))
    throw new Stop(
      `${tag}: the registry asks for a sign-in other than an anonymous token`
    )
  const params = Object.fromEntries(
    [...challenge.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1]!, m[2]!])
  )
  if (params.realm === undefined || !URL.canParse(params.realm))
    throw new Stop(`${tag}: the registry's challenge names no token service`)
  const realm = new URL(params.realm)
  realm.searchParams.set("service", params.service ?? "")
  realm.searchParams.set("scope", `repository:${repository}:pull`)
  const got = await get(`${tag} (token)`, realm, {
    fetch: fetcher,
    hosts: [tokens],
    limit,
    headers: { accept: "application/json" },
  })
  if (got.status !== 200)
    throw new Stop(
      `${tag}: the registry's token service answered ${got.status}`
    )
  let body: { token?: unknown; access_token?: unknown }
  try {
    body = JSON.parse(new TextDecoder().decode(got.bytes))
  } catch {
    throw new Stop(`${tag}: the registry's token service gave no JSON`)
  }
  const token = body?.token ?? body?.access_token
  if (typeof token !== "string" || token === "" || /[^\x21-\x7e]/.test(token))
    throw new Stop(`${tag}: the registry's token service gave no token`)
  return token
}

/** The processors an index names, attestations (`unknown/unknown`) left out. */
function platformsOf(tag: string, bytes: Uint8Array): Set<string> {
  let index: { manifests?: unknown }
  try {
    index = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    throw new Stop(`${tag}: the index is not JSON`)
  }
  if (!Array.isArray(index?.manifests))
    throw new Stop(`${tag}: the index lists no manifests`)
  const platforms = new Set<string>()
  for (const entry of index.manifests as {
    platform?: { os?: unknown; architecture?: unknown }
  }[]) {
    const { os, architecture } = entry?.platform ?? {}
    if (typeof os === "string" && os !== "unknown")
      platforms.add(`${os}/${String(architecture)}`)
  }
  return platforms
}

/**
 * The index digest of `tag` (`<registry>/<path>:<tag>`), as
 * `sha256:<64 hex>`: the SHA-256 of the index's own bytes, which must equal
 * the `docker-content-digest` the registry names, and an index that names
 * linux/amd64 and linux/arm64. Throws one line that starts with the tag.
 */
export async function indexDigest(
  tag: string,
  fetcher: Fetch,
  limits: Limits
): Promise<string> {
  const parts = tag.match(TAG)
  if (!parts)
    throw new Stop(`${cleaned(tag)}: not a tag of ghcr.io or docker.io`)
  const [, registry, path, version] = parts as unknown as [
    string,
    string,
    string,
    string,
  ]
  const { api, tokens } = REGISTRIES[registry]!
  const repository =
    registry === "docker.io" && !path.includes("/") ? `library/${path}` : path
  const manifest = new URL(
    `https://${api}/v2/${repository}/manifests/${version}`
  )
  const accept = { accept: `${OCI_INDEX}, ${DOCKER_LIST}` }
  const options = { fetch: fetcher, hosts: [api], limit: limits.manifest }

  let got = await get(tag, manifest, { ...options, headers: accept })
  if (got.status === 401) {
    const challenge = got.headers.get("www-authenticate") ?? ""
    const token = await anonymousToken(
      tag,
      challenge,
      repository,
      tokens,
      fetcher,
      limits.token
    )
    got = await get(tag, manifest, {
      ...options,
      headers: { ...accept, authorization: `Bearer ${token}` },
    })
  }
  if (got.status !== 200)
    throw new Stop(`${tag}: the registry answered ${got.status}`)
  const type = (got.headers.get("content-type") ?? "").split(";")[0]!.trim()
  if (type !== OCI_INDEX && type !== DOCKER_LIST)
    throw new Stop(
      `${tag}: the registry gave ${cleaned(type) || "no type"}, not an index`
    )
  const digest = `sha256:${new Bun.CryptoHasher("sha256").update(got.bytes).digest("hex")}`
  const named = got.headers.get("docker-content-digest")
  if (named !== null && named !== digest)
    throw new Stop(
      `${tag}: the index's digest is ${digest}, not the docker-content-digest ${cleaned(named)}`
    )
  const platforms = platformsOf(tag, got.bytes)
  for (const needed of NEEDED)
    if (!platforms.has(needed))
      throw new Stop(`${tag}: the registry's index names no ${needed}`)
  return digest
}
