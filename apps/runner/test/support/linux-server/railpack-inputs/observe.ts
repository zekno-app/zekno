/**
 * What checks R4, R7, R8, R9 and R10 do and what each records
 * (specs/016-build-from-source, T220; research/map-checks.md part 7;
 * FR-021a, FR-035, FR-036d, FR-037h). Each gives its record lines; the
 * check file hides every value it made in them, records them, and removes
 * what was made. Nothing here asserts: what the frontend did is what the
 * record says, whatever it was.
 *
 * - R4: the app built with network default, then the same code fresh
 *   (`--no-cache --pull`), then with `--network none` and the code changed
 *   so the build step runs again; whether each reaches Railpack's steps,
 *   which vertexes were cached, and whether the build step could open a
 *   connection to github.com:443.
 * - R7: `railpack prepare` without `API_URL` and with it given as `--env`;
 *   how the two plans differ; then three builds, each with code of its own
 *   so the build step runs: from the plan made with the name, the value as
 *   a build secret; from the plan made without it, as a build secret; and
 *   as a plain `--build-arg`. What the build step read, from its
 *   environment and from `/run/secrets/API_URL`.
 * - R8: one code, the plan made with `API_URL`'s name, three builds: value
 *   1, then value 2 with the `secrets-hash` of value 2, then value 3 with
 *   the `secrets-hash` left at value 2's; whether the build step ran again,
 *   and what the image holds.
 * - R9: two apps, so two `cache-key`s, whose build step lists and then
 *   marks a folder of the plan's cache `node-modules`; then a later build of
 *   the first app, which shows a mark is seen again under the same key.
 * - R10: `railpack prepare` given a secret's name with a stand-in; a build
 *   given the secret as a build secret, `secrets-hash` made from its name
 *   and a listed fingerprint only; what the build step read, and whether
 *   the value, its SHA-256, the stand-in, its SHA-256 or the
 *   `secrets-hash` given are in the image (`docker image save`), its
 *   history, its metadata, or the build's output.
 *
 * Assumed, not seen, and said by the records when wrong: that Railpack's
 * plan runs the package's `build` script in its step `build`, with the app
 * in `/app` (a record then says the build step ran: no, and the image holds
 * no `zekno-check-seen.json`); that the frontend mounts a build secret as
 * a variable or under `/run/secrets` (a record then says nothing was read).
 * With `--network none`, a step that needs the network failing shows the
 * frontend passed the setting on; the build step reaching github.com shows
 * it did not. Which of the two happens is what R4 records.
 */
import { secretsHash } from "@workspace/core"

import {
  differenceWords,
  firstDifference,
} from "../../../../../cli/test/support/railpack/difference"
import { logText } from "../build-runs/build-progress"
import { randomHex, sha256Hex } from "../build-runs/marker-search"
import { builtName } from "../build-runs/rb7"
import { firstLine } from "../host/host-lists"
import { readWords, type AppConfig, type Known } from "./inputs-app"
import { placesOf, placesWords } from "./plan-form"
import type { Variable } from "./prepare-vars"
import { foundInImage } from "./rb8"
import type { Read } from "./rb8-args"
import {
  foundWord,
  outcomeWords,
  preparedWords,
  vertexWords,
  yesNo,
} from "./words"
import {
  buildApp,
  plainSecretsHash,
  planOf,
  railpackWords,
  ROOT,
  seenAfter,
  type Made,
  type MadePlan,
  type World,
} from "./world"

/** The plain variable of R7 and R8, as quickstart.md's US11 names it. */
export const VARIABLE = "API_URL"
/** R10's secret. */
export const SECRET = "CHECK_TOKEN"
/** What R4's build step tries to reach. */
export const PROBE = { host: "github.com", port: 443 } as const

/** The values a run makes, each a marker; the check hides every one of them. */
export type Values = {
  /** R7, R8: what `railpack prepare` is given for API_URL. */
  readonly given: string
  /** R7: what the build is given for API_URL. */
  readonly r7: string
  /** R8: the three values of API_URL. */
  readonly r8: readonly [string, string, string]
  /** R10: the stand-in `railpack prepare` is given, and the secret's value. */
  readonly standIn: string
  readonly secret: string
}

const salted = (id: string) => `zekno-check-${id}-${randomHex(8)}/`

/** `exit 0 in 5.1 s, a plan …`, and what kept it from being built. */
export function planWords(plan: MadePlan): string {
  const parts = [preparedWords(plan.prepared)]
  if (plan.unreadable !== undefined)
    parts.push(`it cannot be built: ${plan.unreadable}`)
  if (plan.unpinned.length > 0)
    parts.push(
      `images the pin does not hold, built by tag: ${plan.unpinned.join(", ")}`
    )
  return parts.join("; ")
}

/** The frontend's tag and the start of its digest. */
const frontendWords = (world: World) =>
  `${world.pin.frontend.tag}@${world.pin.frontend.digest.slice(0, 19)}…`

/** How two plans Railpack wrote differ, by the first key. */
export function comparedWords(
  left: string | undefined,
  right: string | undefined,
  leftName: string,
  rightName: string
): string {
  if (left === undefined || right === undefined)
    return "the two plans cannot be compared"
  if (left === right) return "the two plans are the same bytes"
  try {
    const found = firstDifference(JSON.parse(left), JSON.parse(right))
    return found === undefined
      ? "the two plans are the same JSON in other bytes"
      : differenceWords(found, leftName, rightName)
  } catch {
    return "one of the two plans is not JSON"
  }
}

type Done = Awaited<ReturnType<typeof buildApp>>

/** A build's outcome, its vertexes, whether the build step ran, and its connection when it tried one. */
async function stepWords(world: World, done: Done): Promise<string> {
  const seen = await seenAfter(world, done)
  const parts = [
    outcomeWords(done.built),
    vertexWords(done.built.progress),
    `the build step ran: ${yesNo(seen.ran !== undefined)}`,
  ]
  const network = seen.ran?.network ?? seen.held?.network
  if (network !== undefined)
    parts.push(
      `its connection to ${PROBE.host}:${PROBE.port}: ${network}${seen.ran ? "" : " (as the image holds it)"}`
    )
  return parts.join("; ")
}

const noPlan = (plan: MadePlan) =>
  `no plan to build (${planWords(plan)}); nothing built`

/** R4: no network and a fresh build. */
export async function observeR4(world: World, made: Made): Promise<string[]> {
  const plan = await planOf(world, [])
  const lines = [
    `${railpackWords(world)} made the plan of a Node app with a build step, run as CL10 runs it: ${planWords(plan)}`,
  ]
  if (plan.built === undefined) return [...lines, noPlan(plan)]
  const code: AppConfig = {
    token: randomHex(),
    salt: salted("r4"),
    probe: PROBE,
  }
  const base = { app: "check-rp-network", plan: plan.built, code }
  const warm = await buildApp(world, made, { ...base, key: "warm" })
  lines.push(
    `built by the frontend ${frontendWords(world)} with RB8's list (${world.buildx}), network default: ${await stepWords(world, warm)}`
  )
  const fresh = await buildApp(world, made, {
    ...base,
    key: "fresh",
    fresh: true,
  })
  lines.push(
    `the same code fresh (--no-cache --pull): ${await stepWords(world, fresh)}`
  )
  const none = await buildApp(world, made, {
    ...base,
    key: "none",
    code: { ...code, token: randomHex() },
    network: "none",
  })
  lines.push(
    `--network none, the code changed so the build step runs again: ${await stepWords(world, none)}`
  )
  return lines
}

/** One of R7's builds: the plan, and how the value reaches the build. */
type Form = {
  readonly key: string
  readonly plan: MadePlan
  readonly words: string
  readonly reads: readonly Read[]
  readonly values: readonly string[]
  readonly buildArgs: readonly Variable[]
}

/** R7: whether planning needs the plain variables, and how the frontend receives them. */
export async function observeR7(
  world: World,
  made: Made,
  values: Values
): Promise<string[]> {
  const without = await planOf(world, [])
  const named = await planOf(world, [[VARIABLE, values.given]])
  const lines = [
    `railpack prepare, ${railpackWords(world)}, without ${VARIABLE}: ${planWords(without)}; with --env ${VARIABLE}=<a value made in the run>: ${planWords(named)}; ${comparedWords(without.raw, named.raw, "the plan without it", "the plan with it")}`,
    `the plan made with it holds the name ${placesWords(placesOf(named.raw ?? "", VARIABLE))}, and the value given ${placesWords(placesOf(named.raw ?? "", values.given))}`,
  ]
  const salt = salted("r7")
  const known: Known[] = [
    { value: values.r7, words: "the value given to the build" },
    { value: values.given, words: "the value given to railpack prepare" },
  ]
  const asSecret: Pick<Form, "reads" | "values" | "buildArgs"> = {
    reads: [{ name: VARIABLE, kind: "var" }],
    values: [values.r7],
    buildArgs: [],
  }
  const forms: Form[] = [
    {
      key: "secret-named",
      plan: named,
      words: `from the plan made with it, as a build secret (--secret id=${VARIABLE},env=ZEKNO_BUILD_VAR_0)`,
      ...asSecret,
    },
    {
      key: "secret-unnamed",
      plan: without,
      words: "from the plan made without it, as a build secret",
      ...asSecret,
    },
    {
      key: "build-arg",
      plan: without,
      words: `from the plan made without it, as --build-arg ${VARIABLE}=<the value>`,
      reads: [],
      values: [],
      buildArgs: [[VARIABLE, values.r7]],
    },
  ]
  for (const form of forms) {
    if (form.plan.built === undefined) {
      lines.push(`${form.words}: ${noPlan(form.plan)}`)
      continue
    }
    const done = await buildApp(world, made, {
      app: "check-rp-vars",
      key: form.key,
      plan: form.plan.built,
      code: { token: randomHex(), salt, reads: [VARIABLE] },
      reads: form.reads,
      values: form.values,
      buildArgs: form.buildArgs,
      secretsHash: plainSecretsHash([[VARIABLE, values.r7]]),
    })
    const seen = await seenAfter(world, done)
    lines.push(
      `${form.words}: ${outcomeWords(done.built)}; the build step read ${readWords(seen.ran ?? seen.held, VARIABLE, salt, known)}`
    )
  }
  return lines
}

/** R8: whether a changed plain variable runs the steps again through `secrets-hash`. */
export async function observeR8(
  world: World,
  made: Made,
  values: Values
): Promise<string[]> {
  const plan = await planOf(world, [[VARIABLE, values.given]])
  if (plan.built === undefined) return [noPlan(plan)]
  const [one, two, three] = values.r8
  const known: Known[] = values.r8.map((value, at) => ({
    value,
    words: `value ${at + 1}`,
  }))
  const code: AppConfig = {
    token: randomHex(),
    salt: salted("r8"),
    reads: [VARIABLE],
  }
  const lines = [
    `one code, from the plan made with --env ${VARIABLE}=<a stand-in made in the run> (${planWords(plan)}); ${VARIABLE} as a build secret; secrets-hash core's secretsHash of the build's plain variables`,
  ]
  const builds = [
    { key: "first", value: one, of: one, words: "value 1, its secrets-hash" },
    { key: "second", value: two, of: two, words: "value 2, its secrets-hash" },
    {
      key: "third",
      value: three,
      of: two,
      words: "value 3, the secrets-hash left at value 2's",
    },
  ]
  for (const build of builds) {
    const done = await buildApp(world, made, {
      app: "check-rp-rerun",
      key: build.key,
      plan: plan.built,
      code,
      reads: [{ name: VARIABLE, kind: "var" }],
      values: [build.value],
      secretsHash: plainSecretsHash([[VARIABLE, build.of]]),
    })
    const seen = await seenAfter(world, done)
    lines.push(
      `${build.words}: ${outcomeWords(done.built)}; the build step ran: ${yesNo(seen.ran !== undefined)}; the image holds what it read: ${readWords(seen.held, VARIABLE, code.salt, known)}; ${vertexWords(done.built.progress)}`
    )
  }
  return lines
}

const MARKS: Readonly<Record<string, string>> = {
  a1: "the mark of check-rp-cache-a's first build",
  b1: "the mark of check-rp-cache-b's build",
  a2: "the mark of check-rp-cache-a's second build",
}

function cacheWords(found: readonly string[] | undefined): string {
  if (found === undefined) return "the build step said nothing"
  if (found.length === 0) return "nothing"
  return found.map((mark) => MARKS[mark] ?? "another mark").join(", ")
}

/** R9: whether `cache-key` keeps one app's cache folders from another's. */
export async function observeR9(world: World, made: Made): Promise<string[]> {
  const plan = await planOf(world, [])
  if (plan.built === undefined) return [noPlan(plan)]
  const salt = salted("r9")
  const builds = [
    {
      app: "check-rp-cache-a",
      key: "first",
      mark: "a1",
      words: "its first build",
    },
    { app: "check-rp-cache-b", key: "first", mark: "b1", words: "its build" },
    {
      app: "check-rp-cache-a",
      key: "second",
      mark: "a2",
      words: "a later build, other code",
    },
  ]
  const lines: string[] = []
  const found: (readonly string[] | undefined)[] = []
  for (const build of builds) {
    const done = await buildApp(world, made, {
      app: build.app,
      key: build.key,
      plan: plan.built,
      code: { token: randomHex(), salt, cache: build.mark },
    })
    const seen = await seenAfter(world, done)
    const list = seen.ran?.cache ?? seen.held?.cache
    found.push(list)
    lines.push(
      `${build.app} (cache-key=zekno-${build.app}_), ${build.words}: ${outcomeWords(done.built)}; its build step found in /app/node_modules/.cache/zekno-check (the plan's cache node-modules): ${cacheWords(list)}`
    )
  }
  const saw = (at: number, mark: string) =>
    found[at] === undefined ? "not said" : yesNo(found[at]!.includes(mark))
  lines.push(
    `check-rp-cache-b read check-rp-cache-a's cache folder: ${saw(1, "a1")}; check-rp-cache-a's later build read its own: ${saw(2, "a1")}`
  )
  return lines
}

/** R10: how the frontend would receive a secret, and where its value lands. */
export async function observeR10(
  world: World,
  made: Made,
  values: Values
): Promise<string[]> {
  const plan = await planOf(world, [[SECRET, values.standIn]])
  const lines = [
    `railpack prepare with --env ${SECRET}=<a stand-in made in the run>: ${planWords(plan)}; the plan holds the name ${placesWords(placesOf(plan.raw ?? "", SECRET))}, and the stand-in ${placesWords(placesOf(plan.raw ?? "", values.standIn))}`,
  ]
  if (plan.built === undefined) return [...lines, noPlan(plan)]
  // Stands in for the fingerprint of the secret's sealed value, which the deploy lists.
  const listed = randomHex(32)
  const hash = secretsHash({ args: [], secrets: [SECRET] }, [
    { name: SECRET, hash: listed },
  ])
  const salt = salted("r10")
  const done = await buildApp(world, made, {
    app: "check-rp-secret",
    key: "secret",
    plan: plan.built,
    code: { token: randomHex(), salt, reads: [SECRET] },
    reads: [{ name: SECRET, kind: "secret" }],
    values: [values.secret],
    secretsHash: hash,
  })
  const seen = await seenAfter(world, done)
  const known: Known[] = [
    { value: values.secret, words: "the value given to the build" },
    { value: values.standIn, words: "the stand-in given to railpack prepare" },
  ]
  lines.push(
    `built with ${SECRET} as a build secret (--secret id=${SECRET},env=ZEKNO_BUILD_SECRET_0), secrets-hash made from its name and a listed fingerprint only: ${outcomeWords(done.built)}; the build step read ${readWords(seen.ran ?? seen.held, SECRET, salt, known)}`
  )
  if (!done.built.built) return lines
  const image = builtName(done.options)
  const searched: (readonly [string, string])[] = [
    ["the value", values.secret],
    ["the value's SHA-256", sha256Hex(values.secret)],
    ["the stand-in", values.standIn],
    ["the stand-in's SHA-256", sha256Hex(values.standIn)],
    ["the secrets-hash given", hash],
  ]
  const saved = await foundInImage(
    world.run,
    image,
    searched.map(([, value]) => value),
    ROOT
  )
  const read = async (args: string[]) => {
    const answer = await world.run(args)
    if (answer.code !== 0)
      throw new Error(
        `${args.slice(0, 3).join(" ")} failed: ${firstLine(answer)}`
      )
    return answer.stdout
  }
  const history = await read([
    ...["docker", "history", "--no-trunc", "--format", "{{json .}}"],
    image,
  ])
  const inspect = await read(["docker", "image", "inspect", image])
  const meta = JSON.stringify(done.built.metadata ?? {})
  const output = `${done.built.answer.stdout}\n${done.built.answer.stderr}\n${logText(done.built.progress)}`
  searched.forEach(([words, value], at) =>
    lines.push(
      `${words}: in the image's files and config (docker image save) ${foundWord(saved[at]!)}, its history ${foundWord(history.includes(value))}, docker image inspect ${foundWord(inspect.includes(value))}, meta.json ${foundWord(meta.includes(value))}, the build's output ${foundWord(output.includes(value))}`
    )
  )
  return lines
}
