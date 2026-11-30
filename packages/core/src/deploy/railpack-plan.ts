/**
 * Railpack's plan, read strictly, and the images it names
 * (specs/016-build-from-source, contracts/core.md CO15; FR-049a, FR-060;
 * plan item 23; pick 4 of 2026-12-01). The plan format of Railpack 0.44.0,
 * the version zekno pins (`apps/cli/src/railpack/railpack-release.json`).
 *
 * The keys this reading allows, at every depth, are the format's as three
 * sources show them, and no other:
 *
 * - the committed plan Railpack 0.44.0 made for the fixture `node-railpack`
 *   (`apps/runner/test/support/linux-server/fixtures/node-railpack/
 *   plan.macos.json`, the Mac, 2026-12-01);
 * - the JSON schema `railpack schema` printed on the Mac that night. It is
 *   the schema of `railpack.json`, whose `steps` is a map of step names
 *   where the plan's is a list of steps, each with its `name`; every key it
 *   gives, at the same place of a plan, is allowed here, with the type it
 *   gives;
 * - the plans of checks R5 and R7 (2026-12-01): R7 saw `railpack prepare`
 *   write the names it was given at a plan's top-level `secrets`.
 *
 * The image fields are exactly the four in which R5 saw the frontend pull a
 * named image (the floor, the containerd store): a step's input, a copy
 * command, the deploy's base and a deploy input. R5 saw no image pulled from
 * an unknown key; any key this reading does not know, `image` anywhere else
 * among them, makes the plan `"unreadable"`, so no field it does not look at
 * can name an image that zekno and the runner both miss.
 *
 * Stricter than the schema, in the safe direction, since what Railpack's
 * frontend does with them is not shown by a check: a key spelled twice in
 * one object (which value a reader takes is its own choice); and a step's
 * input, the deploy's base or inputs, or a command written as text, forms
 * the schema gives `railpack.json` but no plan seen holds. Each is
 * `"unreadable"`.
 *
 * zekno calls `railpackPlanImages` once it has rewritten each tag in the four
 * fields to the pin's digest (contracts/cli.md CL10); the runner calls it on
 * the signed plan before the number (contracts/runner.md RB4). A new pin
 * makes this reading again from that version's plans first.
 */
import { fromUtf8 } from "../crypto/encoding"
import { LIMITS } from "../protocol/limits"
import { isImageRef, type ImageRef } from "./image-ref"

/** The Railpack version whose plan format this file reads. */
export const PLAN_FORMAT_VERSION = "0.44.0"

/** True when a value holds what its place in the plan allows. */
type Rule = (value: unknown) => boolean

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const text: Rule = (value) => typeof value === "string"
const flag: Rule = (value) => typeof value === "boolean"
/** A file's mode: a whole number, never below 0. */
const mode: Rule = (value) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0
/** A reference by digest that CO3 reads: the only thing an image field holds. */
const image: Rule = (value) => typeof value === "string" && isImageRef(value)

const listOf =
  (rule: Rule): Rule =>
  (value) =>
    Array.isArray(value) && value.every(rule)
/** An object of any keys, each value keeping `rule` (`__proto__` among them, as JSON.parse keeps it). */
const mapOf =
  (rule: Rule): Rule =>
  (value) =>
    isObject(value) && Object.values(value).every(rule)
const oneOf =
  (...allowed: readonly string[]): Rule =>
  (value) =>
    typeof value === "string" && allowed.includes(value)

const texts = listOf(text)
const textMap = mapOf(text)

/** An object whose every key is one of `fields`, its value keeping that key's rule, and that holds every key of `required`. */
function object(
  fields: Readonly<Record<string, Rule>>,
  required: readonly string[] = []
): Rule {
  const known = new Map(Object.entries(fields))
  return (value) =>
    isObject(value) &&
    Object.keys(value).every((key) => known.get(key)?.(value[key]) === true) &&
    required.every((key) => Object.hasOwn(value, key))
}

/** Exactly one of the rules holds: the schema's `oneOf`. */
const exactlyOne =
  (...rules: readonly Rule[]): Rule =>
  (value) =>
    rules.filter((rule) => rule(value)).length === 1

/** What a layer and a deploy output take of their source. */
const FILTER = { include: texts, exclude: texts }

/** A step's input, the deploy's base or a deploy input: a step, an image or the local files, exactly one. */
const layer = exactlyOne(
  object({ step: text, ...FILTER }, ["step"]),
  object({ image, ...FILTER }, ["image"]),
  object({ local: flag, ...FILTER }, ["local"])
)

/** A step's command: a run, a path, a copy (from an image when it names one) or a file, exactly one. */
const command = exactlyOne(
  object({ cmd: text, customName: text }, ["cmd"]),
  object({ path: text }, ["path"]),
  object({ src: text, dest: text, image }, ["src", "dest"]),
  object({ path: text, name: text, mode, customName: text }, ["path", "name"])
)

const step = object(
  {
    name: text,
    inputs: listOf(layer),
    commands: listOf(command),
    secrets: texts,
    assets: textMap,
    variables: textMap,
    caches: texts,
    deployOutputs: listOf(object(FILTER)),
  },
  ["name"]
)

const deploy = object({
  aptPackages: texts,
  base: layer,
  inputs: listOf(layer),
  startCommand: text,
  variables: textMap,
  paths: texts,
})

const cache = object({
  directory: text,
  type: oneOf("shared", "locked"),
})

/** The providers `railpack schema` lists for Railpack 0.44.0. */
const PROVIDERS = [
  "php",
  "golang",
  "java",
  "rust",
  "ruby",
  "elixir",
  "python",
  "deno",
  "dotnet",
  "node",
  "gleam",
  "cpp",
  "staticfile",
  "shell",
] as const

/** The whole plan. */
const plan = object({
  $schema: text,
  provider: oneOf(...PROVIDERS),
  buildAptPackages: texts,
  steps: listOf(step),
  deploy,
  packages: textMap,
  caches: mapOf(cache),
  secrets: texts,
  exclude: texts,
})

/** The shape `plan` has let through, as far as the four image fields need it. */
type Holder = { readonly image?: string }
type ReadPlan = {
  readonly steps?: readonly {
    readonly inputs?: readonly Holder[]
    readonly commands?: readonly Holder[]
  }[]
  readonly deploy?: {
    readonly base?: Holder
    readonly inputs?: readonly Holder[]
  }
}

/** The images of the four fields, each once, sorted by their text. */
function imagesOf(read: ReadPlan): ImageRef[] {
  const found = new Set<ImageRef>()
  const add = (holder: Holder | undefined) => {
    if (holder?.image !== undefined) found.add(holder.image)
  }
  for (const each of read.steps ?? []) {
    for (const input of each.inputs ?? []) add(input)
    for (const copy of each.commands ?? []) add(copy)
  }
  add(read.deploy?.base)
  for (const input of read.deploy?.inputs ?? []) add(input)
  // References are ASCII (CO3), so this order is the one `<` gives, as `builder.images` is sorted.
  return [...found].sort()
}

/**
 * True when some object of the JSON text holds one key twice, however each
 * is written. `text` is JSON that `JSON.parse` read, so every string ends;
 * the walk keeps a stack, not the call stack, so no nesting exhausts it.
 */
function holdsAKeyTwice(text: string): boolean {
  // One entry per open object (its keys so far) or array (null).
  const open: (Set<string> | null)[] = []
  let atKey = false
  for (let at = 0; at < text.length; at++) {
    const char = text[at]
    if (char === '"') {
      let end = at + 1
      while (text[end] !== '"') end += text[end] === "\\" ? 2 : 1
      if (atKey) {
        const keys = open.at(-1)!
        const key = JSON.parse(text.slice(at, end + 1)) as string
        if (keys.has(key)) return true
        keys.add(key)
        atKey = false
      }
      at = end
    } else if (char === "{") {
      open.push(new Set())
      atKey = true
    } else if (char === "[") {
      open.push(null)
      atKey = false
    } else if (char === "}" || char === "]") {
      open.pop()
      atKey = false
    } else if (char === ",") {
      atKey = open.at(-1) instanceof Set
    }
  }
  return false
}

/**
 * Every image a Railpack plan names, by digest, sorted and each once, or
 * `"unreadable"` (CO15): more than `LIMITS.planBytes`, not UTF-8 (a byte
 * order mark is not taken away), not one JSON object, a key spelled twice in
 * one object, a key the format does not allow at its place or a value it
 * does not allow there, an image field that does not hold a reference by
 * digest `isImageRef` reads (so a tag without its digest), or more than
 * `LIMITS.railpackImages` distinct images. A plan that names none gives an
 * empty list. Never throws.
 */
export function railpackPlanImages(
  planBytes: Uint8Array
): ImageRef[] | "unreadable" {
  if (!(planBytes instanceof Uint8Array) || planBytes.length > LIMITS.planBytes)
    return "unreadable"
  const text = fromUtf8(planBytes)
  if (text === undefined) return "unreadable"
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    // Not JSON, or nested past what the parser holds.
    return "unreadable"
  }
  if (holdsAKeyTwice(text) || !plan(value)) return "unreadable"
  const images = imagesOf(value as ReadPlan)
  return images.length > LIMITS.railpackImages ? "unreadable" : images
}
