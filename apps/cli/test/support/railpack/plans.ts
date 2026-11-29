/**
 * The images the fixtures' Railpack plans name (specs/016-build-from-source,
 * T214): every text held by a key named `image`, at any depth, as Railpack's
 * plans name a step's image and the deploy's base. Which fields hold images
 * is settled by check R5 and core's strict schema of the plan (T225); until
 * then every `image` key counts, so the pin covers at least what a plan names.
 * The plans are files of this repository, read to a bound.
 */
import { readFileSync } from "node:fs"
import { join, relative } from "node:path"

import { cleaned, sizeWords, Stop } from "./fetching"
import { isResolvableTag } from "./registry"

/** A plan as a file of the repository holds it. */
export type PlanFile = { file: string; text: string }

/** Where the Linux checks keep their fixtures; a plan is `<fixture>/plan.<system>.json` there (T217). */
const FIXTURES = "apps/runner/test/support/linux-server/fixtures"

/** The fixtures' committed plans, by their path from the repository's root, in order. */
export function fixturePlans(root: string): PlanFile[] {
  const folder = join(root, FIXTURES)
  return [...new Bun.Glob("*/plan.*.json").scanSync({ cwd: folder })]
    .sort()
    .map((name) => {
      const path = join(folder, name)
      return { file: relative(root, path), text: readFileSync(path, "utf8") }
    })
}

/** Each text under an `image` key in `value`, at most 64 levels deep. */
function imagesIn(
  file: string,
  value: unknown,
  depth: number,
  found: string[]
) {
  if (depth > 64) throw new Stop(`${file}: it nests more than 64 levels`)
  if (Array.isArray(value)) {
    for (const item of value) imagesIn(file, item, depth + 1, found)
    return
  }
  if (value === null || typeof value !== "object") return
  for (const [key, item] of Object.entries(value)) {
    if (key === "image") {
      if (typeof item !== "string")
        throw new Stop(`${file}: an image field that is not text`)
      if (!isResolvableTag(item))
        throw new Stop(
          `${file}: the image ${cleaned(item)} is not a tag of ghcr.io or docker.io`
        )
      found.push(item)
    } else imagesIn(file, item, depth + 1, found)
  }
}

/** The images `plans` name, sorted, each once. Throws one line for a plan it cannot read. */
export function planImages(
  plans: readonly PlanFile[],
  limit: number
): string[] {
  const found: string[] = []
  for (const { file, text } of plans) {
    if (new TextEncoder().encode(text).length > limit)
      throw new Stop(`${file}: larger than ${sizeWords(limit)}`)
    let plan: unknown
    try {
      plan = JSON.parse(text)
    } catch {
      throw new Stop(`${file}: it is not JSON`)
    }
    imagesIn(file, plan, 0, found)
  }
  return [...new Set(found)].sort()
}
