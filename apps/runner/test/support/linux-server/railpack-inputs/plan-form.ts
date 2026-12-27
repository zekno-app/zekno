/**
 * A Railpack plan as the Railpack checks R4, R7 to R10 build it
 * (specs/016-build-from-source, T220; contracts/cli.md CL10, "The plan";
 * data-model.md, "The Railpack plan and pins"): each image tag the pin
 * holds rewritten to the tag and its pinned digest, and the plan written in
 * one form, keys sorted and no spaces, as zekno will sign it. And where in
 * a plan a name or a value stands, for a record. Pure.
 *
 *   const form = pinnedPlan(text, pin.images)   // { text, unpinned }
 *   placesOf(text, "API_URL")                   // ["secrets[0]"]
 *   withCacheNamed(text, "node-modules", "fix-node-modules")
 *
 * Which fields of a plan hold images is settled by check R5 and core's
 * strict schema (CO15); until then, as `support/railpack/plans.ts` reads
 * the fixtures' plans, every text under a key named `image` counts.
 */

/** A pinned image: its tag, and the digest the pin holds for it. */
export type PinnedImage = { readonly tag: string; readonly digest: string }

const DIGEST = /^sha256:[0-9a-f]{64}$/
const DEEPEST = 64

/** `value` with each object's keys sorted, at every depth. */
function sorted(value: unknown, depth = 0): unknown {
  if (depth > DEEPEST) throw new Error("the plan nests more than 64 levels")
  if (Array.isArray(value)) return value.map((item) => sorted(item, depth + 1))
  if (value === null || typeof value !== "object") return value
  const object = value as Record<string, unknown>
  return Object.fromEntries(
    Object.keys(object)
      .sort()
      .map((key) => [key, sorted(object[key], depth + 1)])
  )
}

/** Every text under a key named `image`, each replaced by `swap`. */
function swapImages(
  value: unknown,
  swap: (image: string) => string,
  depth = 0
): unknown {
  if (depth > DEEPEST) throw new Error("the plan nests more than 64 levels")
  if (Array.isArray(value))
    return value.map((item) => swapImages(item, swap, depth + 1))
  if (value === null || typeof value !== "object") return value
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      key === "image" && typeof item === "string"
        ? swap(item)
        : swapImages(item, swap, depth + 1),
    ])
  )
}

/**
 * The plan as a check builds it: every image tag the pin holds becomes
 * `<tag>@<digest>`; an image it does not hold is left as it is and listed
 * in `unpinned`, which a record names. Then one form. Text that is not a
 * JSON object throws.
 */
export function pinnedPlan(
  text: string,
  images: readonly PinnedImage[]
): { readonly text: string; readonly unpinned: readonly string[] } {
  for (const image of images)
    if (!DIGEST.test(image.digest))
      throw new Error(`the pin's digest of ${image.tag} is not sha256`)
  const value: unknown = JSON.parse(text)
  if (value === null || typeof value !== "object" || Array.isArray(value))
    throw new Error("the plan is not a JSON object")
  const digests = new Map(images.map((image) => [image.tag, image.digest]))
  const unpinned = new Set<string>()
  const swapped = swapImages(value, (image) => {
    const digest = digests.get(image)
    if (digest === undefined) {
      unpinned.add(image)
      return image
    }
    return `${image}@${digest}`
  })
  return {
    text: JSON.stringify(sorted(swapped)),
    unpinned: [...unpinned].sort(),
  }
}

/**
 * The plan `text` with its cache `from` named `to`, in the plan's list and
 * in each step that mounts it, in one form: for check R9's pair of apps of
 * which one's name starts the other's (security-review.md S3-4), where the
 * cache of app `x` named `y-<cache>` and the cache `<cache>` of app `x-y`
 * would be one if the frontend joined the key and the name with `-`.
 * Throws when the plan has no such cache, has `to` already, or no step
 * mounts it.
 */
export function withCacheNamed(text: string, from: string, to: string): string {
  const value: unknown = JSON.parse(text)
  if (value === null || typeof value !== "object" || Array.isArray(value))
    throw new Error("the plan is not a JSON object")
  const plan = value as { caches?: unknown; steps?: unknown }
  const caches =
    plan.caches !== null &&
    typeof plan.caches === "object" &&
    !Array.isArray(plan.caches)
      ? (plan.caches as Record<string, unknown>)
      : {}
  if (!Object.hasOwn(caches, from))
    throw new Error(`the plan has no cache named ${from}`)
  if (Object.hasOwn(caches, to))
    throw new Error(`the plan has a cache named ${to} already`)
  let mounted = 0
  const steps = (Array.isArray(plan.steps) ? plan.steps : []).map(
    (step: unknown) => {
      if (step === null || typeof step !== "object") return step
      const list = (step as { caches?: unknown }).caches
      if (!Array.isArray(list) || !list.includes(from)) return step
      mounted++
      return {
        ...step,
        caches: list.map((name: unknown) => (name === from ? to : name)),
      }
    }
  )
  if (mounted === 0)
    throw new Error(`no step of the plan mounts the cache ${from}`)
  const renamed = Object.fromEntries(
    Object.entries(caches).map(([name, cache]) => [
      name === from ? to : name,
      cache,
    ])
  )
  return JSON.stringify(sorted({ ...plan, caches: renamed, steps }))
}

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

function keyPath(path: string, key: string): string {
  if (!IDENTIFIER.test(key)) return `${path}[${JSON.stringify(key)}]`
  return path === "" ? key : `${path}.${key}`
}

/**
 * Where `needle` stands in the plan `text`: each key equal to it, and each
 * text that holds it, as a path from the top (`secrets[0]`,
 * `steps[2].variables.API_URL`), in the plan's order. None for text that is
 * not JSON.
 */
export function placesOf(text: string, needle: string): string[] {
  if (needle === "") throw new Error("a place is found for some text")
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return []
  }
  const found: string[] = []
  const walk = (item: unknown, path: string, depth: number) => {
    if (depth > DEEPEST) return
    if (typeof item === "string") {
      if (item.includes(needle)) found.push(path === "" ? "(the top)" : path)
      return
    }
    if (Array.isArray(item)) {
      item.forEach((each, at) => walk(each, `${path}[${at}]`, depth + 1))
      return
    }
    if (item === null || typeof item !== "object") return
    for (const [key, each] of Object.entries(item as Record<string, unknown>)) {
      const at = keyPath(path, key)
      if (key === needle || key.includes(needle)) found.push(`${at} (a key)`)
      walk(each, at, depth + 1)
    }
  }
  walk(value, "", 0)
  return found
}

/** `at secrets[0] and steps[2].variables.API_URL`, or `nowhere`. */
export function placesWords(places: readonly string[]): string {
  if (places.length === 0) return "nowhere"
  const shown = places.slice(0, 4)
  const more = places.length > 4 ? ` and ${places.length - 4} more` : ""
  return `at ${shown.join(", ")}${more}`
}
