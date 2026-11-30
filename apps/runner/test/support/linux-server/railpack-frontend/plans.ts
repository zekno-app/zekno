/**
 * The plans checks R1, R2 and R5 build (specs/016-build-from-source, T219;
 * contracts/runner.md RB8; contracts/cli.md CL10, "The plan"; contracts/
 * core.md CO15). Pure but for reading the committed files:
 *
 * - the pin, `apps/cli/src/railpack/railpack-release.json` (T216): the
 *   frontend and each image the fixtures' plans name, by digest;
 * - the fixture `node-railpack` (T217): its app, every file but `plan.*`,
 *   and `plan.macos.json`, the plan made on the Mac, byte for byte;
 * - `pinnedPlan`: that plan as zekno will sign it (CL10): each image tag
 *   rewritten to `<tag>@sha256:<digest>` from the pin, written in one form
 *   (`JSON.stringify`, no spaces); an image the pin does not hold throws;
 * - R5's plans: one with an image in each field Railpack's plan format lets
 *   hold one, each in a repository of its own, and one with one unknown key
 *   that holds an image. Which fields those are is not from Railpack's
 *   documentation: the committed plan holds images in its steps' inputs,
 *   and the darwin program of 0.44.0 holds the tag `json:"image,omitempty"`
 *   twice, described as "The image to use as input" (a layer: a step's
 *   input, the deploy's base and its inputs, as the committed plan uses
 *   them) and "Optional source image to copy from" (a copy command), read
 *   with `strings` on 2026-12-01. Which layer fields hold a layer is from
 *   memory, unverified; the record says what the frontend did with each.
 */
import { isImageRef } from "@workspace/core"
import { lstatSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { REGISTRY } from "../build-runs/registry"
import type { TreeFile } from "./rb8"

/** The pin T216 wrote; the CLI reads it with its strict reader, this file only what the checks need. */
export const PIN_FILE = join(
  import.meta.dir,
  "../../../../../cli/src/railpack/railpack-release.json"
)
/** The fixture whose plan the checks build (T217). */
export const FIXTURE = join(import.meta.dir, "../fixtures/node-railpack")
export const PLAN_FILE = join(FIXTURE, "plan.macos.json")

export type Pin = {
  readonly version: string
  /** The frontend, `<tag>@sha256:<digest>`. */
  readonly frontend: string
  /** Each image tag the pin holds, and the same image by digest. */
  readonly images: ReadonlyMap<string, string>
}

const TAG =
  /^[a-z0-9.-]+(?::[0-9]+)?\/[a-z0-9._/-]+:[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/
const DIGEST = /^sha256:[0-9a-f]{64}$/

function refOf(value: unknown, what: string): [tag: string, ref: string] {
  const { tag, digest } = (value ?? {}) as { tag?: unknown; digest?: unknown }
  if (typeof tag !== "string" || !TAG.test(tag))
    throw new Error(`the pin's ${what} has no tag the checks read`)
  if (typeof digest !== "string" || !DIGEST.test(digest))
    throw new Error(`the pin's ${what} has no sha256 digest`)
  const ref = `${tag}@${digest}`
  if (!isImageRef(ref))
    throw new Error(`the pin's ${what} is not a reference CO3 reads`)
  return [tag, ref]
}

/** The pin's version, frontend and images; anything else of it is not read here. */
export function readPin(value: unknown): Pin {
  const pin = (value ?? {}) as {
    version?: unknown
    frontend?: unknown
    images?: unknown
  }
  if (typeof pin.version !== "string" || !/^\d+\.\d+\.\d+$/.test(pin.version))
    throw new Error("the pin has no version")
  if (!Array.isArray(pin.images) || pin.images.length === 0)
    throw new Error("the pin holds no image")
  return {
    version: pin.version,
    frontend: refOf(pin.frontend, "frontend")[1],
    images: new Map(pin.images.map((image, at) => refOf(image, `image ${at}`))),
  }
}

export function loadPin(file: string = PIN_FILE): Pin {
  return readPin(JSON.parse(readFileSync(file, "utf8")))
}

/** The fixture's app: every file of its folder but its `plan.*` files, by `/`-separated path, sorted. */
export function fixtureCode(folder: string = FIXTURE): TreeFile[] {
  const files: TreeFile[] = []
  const walk = (relative: string) => {
    for (const entry of readdirSync(join(folder, relative)).sort()) {
      const path = relative === "" ? entry : `${relative}/${entry}`
      const info = lstatSync(join(folder, path))
      if (info.isDirectory()) walk(path)
      else if (!info.isFile())
        throw new Error(`${path} is neither a file nor a folder`)
      else if (relative !== "" || !entry.startsWith("plan."))
        files.push({
          path,
          data: new Uint8Array(readFileSync(join(folder, path))),
        })
    }
  }
  walk("")
  return files
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

/** `value` with each text under an `image` key given to `change`, at any depth. */
function mapImages(value: Json, change: (image: string) => string): Json {
  if (Array.isArray(value)) return value.map((item) => mapImages(item, change))
  if (value === null || typeof value !== "object") return value
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      key === "image" && typeof item === "string"
        ? change(item)
        : mapImages(item, change),
    ])
  )
}

/** Every text under an `image` key, at any depth, in order. */
export function imagesIn(plan: unknown): string[] {
  const found: string[] = []
  mapImages(plan as Json, (image) => {
    found.push(image)
    return image
  })
  return found
}

/** The plan with each image tag rewritten to the pin's reference by digest; an image the pin does not hold throws. */
export function pinnedPlan(plan: unknown, pin: Pin): Json {
  return mapImages(plan as Json, (image) => {
    const ref = pin.images.get(image)
    if (ref === undefined)
      throw new Error(`the plan names ${image}, which the pin does not hold`)
    return ref
  })
}

/** A plan as the checks write it for a build: one form, no spaces. */
export const planText = (plan: unknown): string => JSON.stringify(plan)

/** The fields R5 puts an image in, each its own repository of the check's registry. */
export const FIELDS = [
  "step input",
  "copy",
  "deploy base",
  "deploy input",
] as const
export type Field = (typeof FIELDS)[number]

/** R5's unknown key, at the top of the plan; it holds an image as a layer would. */
export const UNKNOWN_KEY = "zeknoCheckUnknown"

/** The check's registry's repository for each field, and for the unknown key. */
export const REPOSITORIES: Readonly<Record<Field | "unknown key", string>> = {
  "step input": "check/railpack-step-input",
  copy: "check/railpack-copy",
  "deploy base": "check/railpack-deploy-base",
  "deploy input": "check/railpack-deploy-input",
  "unknown key": "check/railpack-unknown-key",
}

/** The two forms R5 builds each plan in: its images by tag, and every image by digest (as zekno signs them). */
export const FORMS = ["by-tag", "by-digest"] as const
export type Form = (typeof FORMS)[number]

/** `127.0.0.1:5000/<repository>:<form>`, and `@<digest>` after it for the digest form. */
export function markerRef(
  repository: string,
  form: Form,
  digest?: string
): string {
  const name = `${REGISTRY}/${repository}:${form}`
  if (form === "by-tag") return name
  if (digest === undefined || !DIGEST.test(digest))
    throw new Error(`the digest form of ${repository} needs its pushed digest`)
  return `${name}@${digest}`
}

/** A file each marker image holds, which the fields copy. */
const MARKER_FILE = "/bin/busybox"

type PlanShape = {
  steps?: { name?: unknown; inputs?: unknown; commands?: unknown }[]
  deploy?: { base?: unknown; inputs?: unknown }
}

/**
 * The plan with an image in each field: an input of its `build` step, a
 * copy command of that step, the deploy's base, and an input of the
 * deploy. Each names `images[field]`; the copies take `/bin/busybox`, which
 * each marker holds. A plan with no `build` step or no deploy inputs throws.
 */
export function withImageFields(
  plan: unknown,
  images: Readonly<Record<Field, string>>
): Json {
  const copy = structuredClone(plan) as PlanShape
  const build = copy.steps?.find((step) => step.name === "build")
  if (build === undefined || !Array.isArray(build.inputs))
    throw new Error("the plan has no build step with inputs")
  const deploy = copy.deploy
  if (deploy === undefined || !Array.isArray(deploy.inputs))
    throw new Error("the plan has no deploy inputs")
  build.inputs = [
    ...build.inputs,
    { image: images["step input"], include: [MARKER_FILE] },
  ]
  build.commands = [
    ...(Array.isArray(build.commands) ? build.commands : []),
    { image: images.copy, src: MARKER_FILE, dest: "/zekno-check-copied" },
  ]
  deploy.base = { image: images["deploy base"] }
  deploy.inputs = [
    ...deploy.inputs,
    { image: images["deploy input"], include: [MARKER_FILE] },
  ]
  return copy as Json
}

/** The plan with one key the format does not have, at its top, holding an image as a layer does. */
export function withUnknownKey(plan: unknown, image: string): Json {
  if (plan === null || typeof plan !== "object" || Array.isArray(plan))
    throw new Error("the plan is not an object")
  if (UNKNOWN_KEY in plan) throw new Error(`the plan has ${UNKNOWN_KEY}`)
  return { ...(plan as Record<string, Json>), [UNKNOWN_KEY]: { image } }
}
