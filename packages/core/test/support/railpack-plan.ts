/**
 * The Railpack plans the tests of `railpackPlanImages` read
 * (specs/016-build-from-source, T225; contracts/core.md CO15), kept in
 * `test/fixtures/railpack/`:
 *
 * - `plan.macos.json`: the committed plan of the fixture `node-railpack`,
 *   byte for byte (`apps/runner/test/support/linux-server/fixtures/
 *   node-railpack/plan.macos.json`, made by Railpack 0.44.0 on the Mac on
 *   2026-12-01; its `plan.macos.md` says how). Its two images are tags.
 * - `plan.pinned.json`: the same plan as zekno signs it (contracts/cli.md
 *   CL10, "The plan"): each of its two image tags rewritten to
 *   `<tag>@<digest>` with the pin's digests
 *   (`apps/cli/src/railpack/railpack-release.json`), keys sorted at every
 *   depth, no spaces.
 * - `plan.r5-fields.json` and `plan.r5-unknown.json`: check R5's two plans
 *   in their digest form, as `apps/runner/test/support/linux-server/
 *   railpack-frontend/plans.ts` makes them from the pinned plan: one with an
 *   image in each of the four fields (a step's input and a copy command of
 *   the step `build`, the deploy's base and a deploy input), one with the
 *   unknown key `zeknoCheckUnknown` at the top holding an image. Each image
 *   is in a repository of its own on `127.0.0.1:5000`, as R5's were; the
 *   digests are made here (the SHA-256 of the repository's name), since the
 *   record does not keep the ones R5 pushed.
 *
 * Pure but for reading those files.
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { railpackPlanImages } from "../../src/deploy/railpack-plan"

export const FIXTURES = join(import.meta.dir, "..", "fixtures", "railpack")

/** A fixture's bytes. */
export const fixtureBytes = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(join(FIXTURES, name)))

/** A fixture read as JSON, a new copy each time. */
export const fixture = (name: string): Json =>
  JSON.parse(readFileSync(join(FIXTURES, name), "utf8")) as Json

export type Json =
  null | boolean | number | string | Json[] | { [key: string]: Json }
export type JsonObject = { [key: string]: Json }

/** The pinned plan as an object, a new copy each time. */
export const pinned = (): JsonObject =>
  fixture("plan.pinned.json") as JsonObject

/** The pin's two images of Railpack 0.44.0, by digest, sorted. */
export const PINNED_IMAGES = [
  "ghcr.io/railwayapp/railpack-builder:mise-2026.11.12@sha256:30c9216b884dc2f92aa5a9f864b83fbbaf974c1c93e1a3c462547111a644af54",
  "ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12@sha256:62ff669fb66a0d830adef1a99009716aa6af45c1f59d78526d184dbb680cb882",
]

/** A reference by digest in a repository of its own, `n` making each other. */
export const ref = (name: string, n = 1): string =>
  `registry.example/${name}@sha256:${n.toString(16).padStart(64, "0")}`

/** `railpackPlanImages` of a value written as JSON text, as zekno writes it (no spaces). */
export const imagesOf = (
  value: unknown
): ReturnType<typeof railpackPlanImages> =>
  railpackPlanImages(new TextEncoder().encode(JSON.stringify(value)))

/** `railpackPlanImages` of text as it is. */
export const imagesOfText = (
  text: string
): ReturnType<typeof railpackPlanImages> =>
  railpackPlanImages(new TextEncoder().encode(text))

/** The step of the pinned plan with this name. */
export function stepNamed(plan: JsonObject, name: string): JsonObject {
  const steps = plan.steps as JsonObject[]
  const step = steps.find((each) => each.name === name)
  if (step === undefined) throw new Error(`the plan has no step ${name}`)
  return step
}

/** The pinned plan's `deploy`. */
export const deployOf = (plan: JsonObject): JsonObject =>
  plan.deploy as JsonObject

/** An image hidden where the format has no image field. */
export const HIDDEN = ref("hidden", 7)

/** The pinned plan changed by `change`, then read. */
export function changed(
  change: (plan: JsonObject) => void
): ReturnType<typeof railpackPlanImages> {
  const plan = pinned()
  change(plan)
  return imagesOf(plan)
}

/** The inputs of the pinned plan's step with this name. */
export const layersOf = (plan: JsonObject, step: string): JsonObject[] =>
  stepNamed(plan, step).inputs as JsonObject[]

/** The commands of the pinned plan's step with this name. */
export const commandsOf = (plan: JsonObject, step: string): JsonObject[] =>
  stepNamed(plan, step).commands as JsonObject[]
