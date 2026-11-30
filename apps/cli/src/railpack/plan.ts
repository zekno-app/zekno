/**
 * Railpack's plan, made ready to sign (specs/016-build-from-source,
 * contracts/cli.md CL10, "The plan"; core.md CO15; data-model.md, "The
 * Railpack plan and pins"; FR-059, FR-060; tasks T238; pick 4), in this
 * order, each fault a stop before signing by I25's form for it:
 *
 * 1. at most 1 MiB of what Railpack wrote is read (over it, the form for a
 *    plan larger than zekno signs); it must be UTF-8 JSON (else the form
 *    for a plan zekno cannot read whole);
 * 2. each string in one of CO15's four image fields
 *    (`steps[i].inputs[j].image`, `steps[i].commands[j].image`,
 *    `deploy.base.image`, `deploy.inputs[j].image`) must equal, character
 *    for character, the tag of one of the pin's images (else I25, naming
 *    it, cleaned), and is rewritten to `<tag>@<digest>`;
 * 3. the plan is written in one form: keys sorted at every depth, by `<`
 *    on their text, no spaces, at most `LIMITS.planBytes` (256 KiB); a form
 *    that holds a character a terminal would not draw (`holdsHidden`: what
 *    JSON leaves unescaped, such as a format character or U+2028) is the
 *    form for a plan zekno cannot read whole, since what is signed is also
 *    shown (`zekno settings plan`; 010 S2; security review S3-7);
 * 4. core's `railpackPlanImages` reads those bytes strictly: `"unreadable"`
 *    is the form for a plan zekno cannot read whole, and its list is the
 *    build's signed `images`. A plan that names no image cannot be signed (a
 *    build entry carries one at least): I25's form for it (2026-12-01).
 *
 * So an image the pin lacks is said before the plan's other faults, and an
 * `image` key anywhere else, which zekno does not rewrite, makes the plan
 * `"unreadable"`. The bytes signed, sealed and built are this one form, so
 * what Railpack wrote twice in one object, or in another order, never
 * reaches the server. The plan's fingerprint is core's `planHash`; it
 * travels as its own sealed piece (`sealPlan`).
 */
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  type ImageRef,
  LIMITS,
  planHash,
  railpackPlanImages,
  sealPiece,
} from "@workspace/core"

import type { SealedPiece, Sealing } from "../pack/chunks"
import { holdsHidden, sanitize } from "../server/sanitize"
import { RailpackStop } from "./lines"
import type { RailpackRelease } from "./release"

/** The most of the plan Railpack wrote that is read. */
export const PLAN_READ_LIMIT = 1024 * 1024

/** The longest image name I25 shows; a longer one is cut. */
const SHOWN = 200

/** A plan ready to sign: its one form, fingerprint and size, and the images core read from it. */
export type RailpackPlan = {
  /** The plan in zekno's one form, each image tag rewritten to the pin's digest. */
  readonly bytes: Uint8Array
  /** `hash("zekno/v1/plan", bytes)` in hex (core's `planHash`). */
  readonly hash: string
  readonly size: number
  /** `railpackPlanImages(bytes)`: the build's `images`, sorted, each once, at least one. */
  readonly images: readonly ImageRef[]
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The objects of an own list `key` of `holder`, none when it is not one. */
const objectsIn = (holder: unknown, key: string): Record<string, unknown>[] =>
  isObject(holder) && Object.hasOwn(holder, key) && Array.isArray(holder[key])
    ? holder[key].filter(isObject)
    : []

/** An own object `key` of `holder`. */
const objectAt = (
  holder: unknown,
  key: string
): Record<string, unknown> | undefined =>
  isObject(holder) && Object.hasOwn(holder, key) && isObject(holder[key])
    ? holder[key]
    : undefined

/** Every object of the plan that holds one of CO15's four image fields. */
function imageHolders(plan: unknown): Record<string, unknown>[] {
  const holders: Record<string, unknown>[] = []
  for (const step of objectsIn(plan, "steps"))
    holders.push(...objectsIn(step, "inputs"), ...objectsIn(step, "commands"))
  const deploy = objectAt(plan, "deploy")
  const base = objectAt(deploy, "base")
  if (base !== undefined) holders.push(base)
  holders.push(...objectsIn(deploy, "inputs"))
  return holders.filter((holder) => Object.hasOwn(holder, "image"))
}

/**
 * Rewrites each image tag of the four fields to the pin's reference by
 * digest, or stops with I25 naming the first that is not one of the pin's
 * tags. A field that holds no text is left for core to refuse.
 */
function rewriteImages(
  plan: unknown,
  pin: RailpackRelease,
  service: string | null
): void {
  const digests = new Map(pin.images.map(({ tag, digest }) => [tag, digest]))
  for (const holder of imageHolders(plan)) {
    const tag = holder.image
    if (typeof tag !== "string") continue
    const digest = digests.get(tag)
    if (digest === undefined) {
      const shown = sanitize(tag)
      throw new RailpackStop({
        id: "I25",
        service,
        form: "image",
        image: shown.length > SHOWN ? `${shown.slice(0, SHOWN)}...` : shown,
      })
    }
    holder.image = `${tag}@${digest}`
  }
}

/** The one form of a JSON value: keys sorted at every depth by `<`, no spaces. */
export function oneForm(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(oneForm).join(",")}]`
  if (isObject(value)) {
    const keys = Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${keys.map((key) => `${JSON.stringify(key)}:${oneForm(value[key])}`).join(",")}}`
  }
  return JSON.stringify(value)
}

/**
 * Railpack's plan as written, made ready to sign (CL10, "The plan"), or a
 * stop with I25's form for its fault. `service` names the build, null at a
 * first deploy, where I25 says `this folder` (2026-12-01).
 */
export function readPlan(
  written: Uint8Array,
  pin: RailpackRelease,
  service: string | null
): RailpackPlan {
  const stop = (form: "unreadable" | "size" | "none") =>
    new RailpackStop({ id: "I25", service, form })
  if (written.length > PLAN_READ_LIMIT) throw stop("size")
  let plan: unknown
  try {
    plan = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(written))
  } catch {
    // Not UTF-8, not JSON, or nested past what the parser holds.
    throw stop("unreadable")
  }
  rewriteImages(plan, pin, service)
  let text: string
  try {
    text = oneForm(plan)
  } catch {
    // Nested past what the writer holds.
    throw stop("unreadable")
  }
  const bytes = new TextEncoder().encode(text)
  if (bytes.length > LIMITS.planBytes) throw stop("size")
  if (holdsHidden(text)) throw stop("unreadable")
  const images = railpackPlanImages(bytes)
  if (images === "unreadable") throw stop("unreadable")
  if (images.length === 0) throw stop("none")
  return { bytes, hash: planHash(bytes), size: bytes.length, images }
}

/**
 * Seals the plan as its own piece for the server's key, and writes it once
 * into this run's own folder under its fingerprint, mode 600, as
 * pack/chunks.ts writes a piece of code (CL7 step 11; the build's
 * `plan.piece`).
 */
export function sealPlan(plan: RailpackPlan, seal: Sealing): SealedPiece {
  const { sealed, fingerprint } = sealPiece(plan.bytes, seal.serverKey)
  const file = join(seal.folder, fingerprint)
  // `wx`: written once, never over a file already there.
  writeFileSync(file, sealed, { mode: 0o600, flag: "wx" })
  return { fingerprint, file, length: plan.size }
}
