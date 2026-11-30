/**
 * Checks R1 and R5, and R2's build on Linux, in record mode
 * (specs/016-build-from-source, T219; FR-049, FR-049a, FR-089a;
 * contracts/runner.md RB8; research/map-checks.md part 7; quickstart.md,
 * step 2, US6). They run only in the Linux stand-in `gate.ts` names; without
 * ZEKNO_LINUX_SERVER the file prints its one skip line. Each asks `jobs.ts`
 * whether it runs on this leg: job `checks` at the floor, on both stores.
 * They assert nothing about Docker or Railpack: each prints its record line,
 * `<id> <engine> <store>: ...`, and fails only on its own fault.
 *
 * The runner does not build with Railpack yet, so the builder is driven
 * here with RB8's list and environment as the contract writes them
 * (`railpack-frontend/rb8.ts`): the pinned frontend by its digest from
 * `apps/cli/src/railpack/railpack-release.json` (T216), and core's
 * `secretsHash` of a build with no variable (`railpack-frontend/session.ts`).
 * The fixture is `node-railpack` (T217). Nothing here runs `railpack
 * prepare` (R3 and R16 do).
 *
 * - R2: `plan.macos.json`, the plan made on the Mac, byte for byte (its
 *   images by tag), built on this stand-in's processor: whether it built,
 *   whether the app answers on 8080, what the build left in the work
 *   folder, and whether the folder is gone after `rm -rf`, as RB8 removes it.
 * - R1: the same plan as zekno will sign it, each image by digest
 *   (`pinnedPlan`): the same records. Then a copy whose code folder also
 *   holds a `.dockerignore` naming `server.js`, and deny-all
 *   `Dockerfile.rego` and `plan.json.rego`, beside the empty
 *   `plan/plan.json.dockerignore`: whether either was applied (FR-049). When
 *   that copy does not build, one with the `.dockerignore` alone says
 *   whether the `.dockerignore` was.
 * - R5, images (FR-049a; CO15): a plan with an image in each field that can
 *   hold one (`plans.ts`), each a repository of the check's registry, and a
 *   plan with one unknown key that holds an image; each built with its
 *   images by tag, and with every image by digest (the form zekno signs,
 *   from another marker image, so nothing comes from the cache): whether it
 *   built, and which repositories the registry was asked for. Without the
 *   runner nothing is signed here: what the runner refuses is T246's.
 * - R5, `.git` (RB8, "Environment"): a `.git` in the code folder, the work
 *   folder and the folder above it, each naming `core.fsmonitor` and
 *   `core.hooksPath` programs that write a mark (`git-programs.ts`), built
 *   with RB8's environment under strace: whether a program of a `.git` ran,
 *   and whether the client started `git`. Two controls, so a record of
 *   nothing means nothing ran: the same build with buildx's git facts at
 *   their defaults (BUILDX_GIT_INFO and BUILDX_GIT_LABELS unset), and `git
 *   status` run by the check itself in that build's code folder.
 *
 * Every command runs in the stand-in. Each part removes, by name, also
 * after a failure, the images and container it made, its marker images,
 * the registry, its build records and its folders; after the last part,
 * the Railpack images the builds put in the image store that were not
 * there before. BuildKit's cache stays until the stand-in goes, as for
 * every check.
 */
import { afterAll, beforeAll, describe, test } from "bun:test"

import { gate } from "../support/linux-server/gate"
import { firstLine } from "../support/linux-server/host/host-lists"
import { runsHere } from "../support/linux-server/jobs/jobs"
import { record } from "../support/linux-server/jobs/record"
import {
  type InStandIn,
  rb7Command,
  removeImages,
} from "../support/linux-server/build-runs/rb7"
import {
  requestWords,
  smallImage,
  type SmallImage,
  startRegistry,
} from "../support/linux-server/build-runs/registry"
import { DENY_ALL } from "../support/linux-server/checks/syntax-runner"
import { ignoreFilesWords } from "../support/linux-server/railpack-frontend/app-answer"
import {
  gitFiles,
  marksFile,
  marksOf,
  marksWords,
  startedWords,
} from "../support/linux-server/railpack-frontend/git-programs"
import {
  FIELDS,
  type Field,
  type Form,
  FORMS,
  markerRef,
  planText,
  REPOSITORIES,
  UNKNOWN_KEY,
  withImageFields,
  withUnknownKey,
} from "../support/linux-server/railpack-frontend/plans"
import {
  builtWords,
  removeFolder,
  type TreeFile,
  workFiles,
} from "../support/linux-server/railpack-frontend/rb8"
import {
  appOf,
  build,
  builtAndRun,
  cleanUp,
  closeSession,
  HOME,
  type Made,
  newMade,
  openSession,
  ROOT,
  type Session,
} from "../support/linux-server/railpack-frontend/session"

const CHECKS = "R1, R2 and R5"
const open = gate(CHECKS)
const here = { R1: runsHere("R1"), R2: runsHere("R2"), R5: runsHere("R5") }
const anyHere = here.R1 || here.R2 || here.R5
if (anyHere && !open.ready) console.log(open.skip)

const MINUTE = 60_000
const GIT_FACTS = ["BUILDX_GIT_INFO", "BUILDX_GIT_LABELS"]
let session: Session | undefined

type Observe = (run: InStandIn, s: Session, made: Made) => Promise<void>

/** Runs one part, then removes what it made; a fault of either fails the part. */
async function part(observe: Observe) {
  if (!open.ready) return
  if (session === undefined)
    throw new Error(`${CHECKS}: the setup before the builds did not end`)
  const made = newMade()
  let failure: { error: unknown } | undefined
  try {
    await observe(open.inStandIn, session, made)
  } catch (error) {
    failure = { error }
  }
  const { left, records } = await cleanUp(open.inStandIn, made)
  if (records.length > 0)
    console.log(
      `${CHECKS} could not remove the build records ${records.join(", ")}; they go with the stand-in`
    )
  if (failure !== undefined) throw failure.error
  if (left.length > 0)
    throw new Error(`${CHECKS} left in the stand-in: ${left.join("; ")}`)
}

const observeR2: Observe = async (run, s, made) => {
  const words = await builtAndRun(run, s, made, "committed", s.committed)
  record(
    "R2",
    `node-railpack/plan.macos.json byte for byte, its images by tag, built on Linux (${s.machine}) with the pinned frontend: ${words}`
  )
}

/** R1's copy: the code folder also holds a `.dockerignore` naming the app's file, and deny-all `.rego` files. */
const IGNORE_FILE: TreeFile = { path: ".dockerignore", data: "server.js\n" }
const REGO_FILES: TreeFile[] = [
  { path: "Dockerfile.rego", data: DENY_ALL },
  { path: "plan.json.rego", data: DENY_ALL },
]

const observeR1: Observe = async (run, s, made) => {
  const main = await builtAndRun(run, s, made, "pinned", s.pinned)
  const copyFiles = [...s.code, IGNORE_FILE, ...REGO_FILES]
  const copy = await build(
    run,
    s,
    made,
    "ignore-files",
    workFiles(copyFiles, s.pinned)
  )
  const copyApp = await appOf(run, "ignore-files", copy)
  let file = copyApp?.file
  let alone = ""
  if (!copy.built) {
    const onlyFiles = workFiles([...s.code, IGNORE_FILE], s.pinned)
    const only = await build(run, s, made, "ignore-file-alone", onlyFiles)
    const onlyApp = await appOf(run, "ignore-file-alone", only)
    file = onlyApp?.file
    alone = `; with the .dockerignore alone: ${builtWords(only)}; ${onlyApp?.words ?? "no image to run"}`
  }
  const reset = s.policyReset
    ? "--policy reset=true passed"
    : "--policy not listed by buildx, not passed"
  record(
    "R1",
    [
      `the pinned frontend ${s.pin.frontend} (Railpack ${s.pin.version}), buildx ${s.buildx}, ${reset}`,
      `the committed plan with its images by digest, as zekno signs it: ${main}`,
      `a copy whose code folder holds a .dockerignore naming server.js and deny-all Dockerfile.rego and plan.json.rego: ${builtWords(copy)}; ${copyApp?.words ?? "no image to run"}${alone}; so ${ignoreFilesWords(copy, file)}`,
    ].join(" | ")
  )
}

type Asked = Record<Field | "unknown key", string>

/** R5's two plans in one form, each built and what the registry was asked for read. */
async function imagePlans(
  run: InStandIn,
  s: Session,
  made: Made,
  form: Form,
  markers: Readonly<Asked>,
  registry: { mark(): Promise<number>; asked(mark: number): Promise<Asked> }
): Promise<string> {
  const base = form === "by-tag" ? s.plan : JSON.parse(s.pinned)
  const plans = {
    fields: withImageFields(base, markers),
    unknown: withUnknownKey(base, markers["unknown key"]),
  }
  const seen: Record<string, { words: string; asked: Asked }> = {}
  for (const [name, plan] of Object.entries(plans)) {
    const key = `${name}-${form}`
    const mark = await registry.mark()
    const built = await build(
      run,
      s,
      made,
      key,
      workFiles(s.code, planText(plan))
    )
    seen[name] = { words: builtWords(built), asked: await registry.asked(mark) }
    await removeFolder(run, `${ROOT}/${key}`)
  }
  const fields = FIELDS.map((field) => `${field}: ${seen.fields!.asked[field]}`)
  return [
    `${form}: an image in each field, ${seen.fields!.words}; ${fields.join(", ")}`,
    `${form}: one unknown key ${UNKNOWN_KEY} holding an image, ${seen.unknown!.words}; ${seen.unknown!.asked["unknown key"]}`,
  ].join(" | ")
}

const observeR5Images: Observe = async (run, s, made) => {
  const registry = await startRegistry(run)
  const images: SmallImage[] = []
  // The markers by name, so whatever the builds put in the image store goes.
  const named: string[] = []
  let left: string[]
  try {
    const reading = {
      mark: () => registry.mark(),
      async asked(mark: number) {
        const found = {} as Asked
        for (const [what, repository] of Object.entries(REPOSITORIES))
          found[what as keyof Asked] = requestWords(
            await registry.requestsSince(mark, repository),
            repository
          )
        return found
      },
    }
    const words: string[] = []
    for (const form of FORMS) {
      const image = await smallImage(run, `zekno-check-railpack-marker:${form}`)
      images.push(image)
      const markers = {} as Asked
      let missing: string | undefined
      for (const [what, repository] of Object.entries(REPOSITORIES)) {
        const pushed = await registry.push(image.name, `${repository}:${form}`)
        if (form === "by-digest" && pushed.digest === undefined)
          missing = repository
        else {
          const ref = markerRef(repository, form, pushed.digest)
          markers[what as keyof Asked] = ref
          named.push(ref, ref.split("@")[0]!)
        }
      }
      words.push(
        missing !== undefined
          ? `${form}: not built, docker push printed no digest for ${missing}`
          : await imagePlans(run, s, made, form, markers, reading)
      )
    }
    record(
      "R5",
      `images (fields: ${FIELDS.join(", ")}; each its own repository of the check's registry): ${words.join(" | ")}`
    )
  } finally {
    left = await removeImages(run, named)
    for (const image of images.reverse()) await image.remove()
    await registry.stop()
  }
  if (left.length > 0)
    throw new Error(`${CHECKS} left in the stand-in: ${left.join("; ")}`)
}

const observeR5Git: Observe = async (run, s, made) => {
  const marksAt = async (top: string) =>
    marksOf(
      (
        await run([
          "sh",
          "-c",
          'cat "$1" 2> /dev/null || :',
          "sh",
          marksFile(top),
        ])
      ).stdout
    )
  const gitBuild = async (key: string, without: readonly string[]) => {
    const top = `${ROOT}/${key}`
    const files = [...gitFiles(top), ...workFiles(s.code, s.pinned, "work/")]
    const built = await build(run, s, made, key, files, {
      top,
      work: `${top}/work`,
      trace: `${top}/trace`,
      without,
    })
    return { top, built, marks: await marksAt(top) }
  }
  const rb8 = await gitBuild("git", [])
  const control = await gitBuild("git-control", GIT_FACTS)
  const cleared = await run(["rm", "-f", marksFile(control.top)])
  if (cleared.code !== 0)
    throw new Error(
      `the control's marks were not removed: ${firstLine(cleared)}`
    )
  const status = await run(
    rb7Command(
      ["git", "-C", `${control.top}/work/code`, "status", "--porcelain"],
      { PATH: "/usr/bin:/bin", HOME },
      { timeoutSeconds: 60 }
    )
  )
  const own = await marksAt(control.top)
  const said = (built: typeof rb8) =>
    `${builtWords(built.built)}; ${startedWords(built.built.trace)}; ${marksWords(built.marks)}`
  record(
    "R5",
    [
      ".git in the code folder, the work folder and the folder above it, each naming core.fsmonitor and core.hooksPath programs that write a mark",
      `RB8's environment (BUILDX_GIT_INFO=0, BUILDX_GIT_LABELS=0): ${said(rb8)}`,
      `the control, buildx's git facts at their defaults: ${said(control)}`,
      `the control, git status run by the check in that code folder: exit ${status.code}; ${marksWords(own)}`,
    ].join(" | ")
  )
}

describe.skipIf(!open.ready || !anyHere)(
  `${CHECKS}: Railpack's pinned frontend with RB8's list (record mode)`,
  () => {
    beforeAll(async () => {
      if (open.ready) session = await openSession(open.inStandIn)
    }, 2 * MINUTE)

    afterAll(async () => {
      if (!open.ready || session === undefined) return
      const left = await closeSession(open.inStandIn, session)
      if (left.length > 0)
        console.log(
          `${CHECKS} left in the stand-in: ${left.join("; ")}; they go with the stand-in`
        )
    }, 5 * MINUTE)

    test.skipIf(!here.R2)(
      "R2: records the plan made on macOS built on Linux, and its app",
      () => part(observeR2),
      30 * MINUTE
    )
    test.skipIf(!here.R1)(
      "R1: records the plan with its images by digest, its app, and a .dockerignore and .rego files in the code folder",
      () => part(observeR1),
      40 * MINUTE
    )
    test.skipIf(!here.R5)(
      "R5: records what the frontend fetched for an image in each field and for an unknown key",
      () => part(observeR5Images),
      30 * MINUTE
    )
    test.skipIf(!here.R5)(
      "R5: records whether a program of a .git ran, and whether the client started git",
      () => part(observeR5Git),
      30 * MINUTE
    )
  }
)
