/**
 * What checks R1, R2 and R5 share in the stand-in (specs/016-build-from-
 * source, T219; `test/linux-checks/railpack-build.test.ts`):
 *
 *   const session = await openSession(open.inStandIn)   // before the first build
 *   const made = newMade()
 *   const built = await build(run, session, made, "pinned", workFiles(session.code, session.pinned))
 *   await appOf(run, "pinned", built)                    // the app's file and its answer on 8080
 *   const { left, records } = await cleanUp(run, made)   // after each part, also after a failure
 *   await closeSession(run, session)                     // after the last part
 *
 * The session reads, once: the pin, the committed plan and the plan as
 * zekno will sign it, the fixture's app, core's `secretsHash` of a build
 * with no variable, buildx's version, whether it lists `--policy`, the
 * stand-in's processor, and which of Railpack's images the image store
 * already holds. Every build is RB8's (`rb8.ts`) under one folder of the
 * stand-in, `/tmp/zekno-check-railpack-frontend`, with one home; `cleanUp`
 * removes by name what a part made, and `closeSession` the Railpack images
 * the builds put in the image store that were not there before, and the
 * folder. Every command runs in the stand-in, through `gate.ts`.
 */
import { secretsHash } from "@workspace/core"
import { readFileSync } from "node:fs"

import {
  buildxVersionOf,
  builtName,
  type InStandIn,
  newRunToken,
  policyListed,
  rb7Command,
  rb7Env,
  refOf,
  removeImages,
  removeRecords,
} from "../build-runs/rb7"
import { firstLine } from "../host/host-lists"
import {
  APP_CONTAINER,
  answerCommand,
  appSeen,
  type AppSeen,
} from "./app-answer"
import {
  fixtureCode,
  loadPin,
  type Pin,
  PLAN_FILE,
  pinnedPlan,
  planText,
} from "./plans"
import {
  builtWords,
  rb8Build,
  type Rb8Built,
  removeFolder,
  type TreeFile,
  workFiles,
  workWords,
} from "./rb8"

const MINUTE = 60_000
export const ROOT = "/tmp/zekno-check-railpack-frontend"
export const HOME = `${ROOT}/home`
export const APP = "check-railpack-frontend"

export type Session = {
  readonly pin: Pin
  /** `plan.macos.json`, byte for byte, and as read. */
  readonly committed: Uint8Array
  readonly plan: unknown
  /** The plan as zekno will sign it, every image by digest. */
  readonly pinned: string
  readonly code: readonly TreeFile[]
  /** core's `secretsHash` of a build with no variable. */
  readonly hash: string
  readonly buildx: string
  readonly policyReset: boolean
  /** `uname -m` in the stand-in. */
  readonly machine: string
  /** Each Railpack reference, and whether the image store had it before the first build. */
  readonly before: ReadonlyMap<string, boolean>
}

/** What a part made in the stand-in, for its removal. */
export type Made = {
  readonly keys: string[]
  readonly refs: (string | undefined)[]
}

export const newMade = (): Made => ({ keys: [], refs: [] })

/** The image a build of `key` is tagged with. */
export const imageOf = (key: string): string => builtName({ app: APP, key })

/** The frontend and the images of the pin, each by tag and by digest. */
export const railpackRefs = (pin: Pin): string[] =>
  [pin.frontend, ...pin.images.values()].flatMap((ref) => [
    ref,
    ref.split("@")[0]!,
  ])

async function must(run: InStandIn, args: readonly string[]) {
  const answer = await run(args)
  if (answer.code !== 0)
    throw new Error(`${args.join(" ")}: ${firstLine(answer)}`)
  return answer
}

const present = async (run: InStandIn, image: string) =>
  (await run(["docker", "image", "inspect", "--format", "{{.Id}}", image]))
    .code === 0

/** Empties the check's folder and reads what every part needs. */
export async function openSession(run: InStandIn): Promise<Session> {
  const pin = loadPin()
  const committed = new Uint8Array(readFileSync(PLAN_FILE))
  const plan: unknown = JSON.parse(new TextDecoder().decode(committed))
  await must(run, ["rm", "-rf", ROOT])
  await must(run, ["mkdir", "-p", HOME])
  const env = rb7Env({ home: HOME, run: newRunToken() })
  const version = await run(rb7Command(["docker", "buildx", "version"], env))
  const help = await run(
    rb7Command(["docker", "buildx", "build", "--help"], env)
  )
  const before = new Map<string, boolean>()
  for (const ref of railpackRefs(pin)) before.set(ref, await present(run, ref))
  return {
    pin,
    committed,
    plan,
    pinned: planText(pinnedPlan(plan, pin)),
    code: fixtureCode(),
    hash: secretsHash({ args: [], secrets: [] }, []),
    buildx:
      version.code === 0
        ? (buildxVersionOf(version.stdout) ?? firstLine(version))
        : `none (${firstLine(version)})`,
    policyReset: policyListed(help.stdout),
    machine: (await must(run, ["uname", "-m"])).stdout.trim(),
    before,
  }
}

/** Removes the Railpack images the builds put in the image store, and the check's folder; gives what is left. */
export async function closeSession(
  run: InStandIn,
  session: Session
): Promise<string[]> {
  const now: string[] = []
  for (const [ref, was] of session.before)
    if (!was && (await present(run, ref))) now.push(ref)
  const left = await removeImages(run, now)
  const gone = await removeFolder(run, ROOT)
  return gone === "gone" ? left : [...left, `${ROOT} ${gone}`]
}

/** One build with RB8's list; its work folder is `<ROOT>/<key>` unless given. */
export async function build(
  run: InStandIn,
  session: Session,
  made: Made,
  key: string,
  files: readonly TreeFile[],
  more: {
    readonly top?: string
    readonly work?: string
    readonly trace?: string
    readonly without?: readonly string[]
  } = {}
): Promise<Rb8Built> {
  made.keys.push(key)
  const built = await rb8Build(run, {
    options: {
      app: APP,
      key,
      work: more.work ?? `${ROOT}/${key}`,
      frontend: session.pin.frontend,
      secretsHash: session.hash,
      policyReset: session.policyReset,
    },
    home: HOME,
    files,
    top: more.top,
    trace: more.trace,
    without: more.without,
  })
  made.refs.push(refOf(built.metadata))
  return built
}

/** The built image's app file and answer, when there is an image. */
export async function appOf(
  run: InStandIn,
  key: string,
  built: Rb8Built
): Promise<AppSeen | undefined> {
  if (!built.built) return undefined
  return appSeen(
    await run(answerCommand(imageOf(key)), { timeoutMs: 3 * MINUTE })
  )
}

/** A build of the fixture from `plan`, its app, and its work folder removed, in a record's words. */
export async function builtAndRun(
  run: InStandIn,
  session: Session,
  made: Made,
  key: string,
  plan: string | Uint8Array
): Promise<string> {
  const built = await build(
    run,
    session,
    made,
    key,
    workFiles(session.code, plan)
  )
  const app = await appOf(run, key, built)
  const gone = await removeFolder(run, `${ROOT}/${key}`)
  return `${builtWords(built)}; ${app?.words ?? "no image to run"}; the work folder: ${workWords(built)}, then ${gone}`
}

/**
 * Removes, by name, what a part made: the app's container, the images it
 * tagged, its build records and its folders. Gives what it could not
 * remove, and the records apart (they go with the stand-in).
 */
export async function cleanUp(
  run: InStandIn,
  made: Made
): Promise<{ left: string[]; records: string[] }> {
  await run(["docker", "rm", "--force", APP_CONTAINER])
  const left = await removeImages(run, made.keys.map(imageOf))
  const records = await removeRecords(run, HOME, made.refs)
  for (const key of new Set(made.keys)) {
    const gone = await removeFolder(run, `${ROOT}/${key}`)
    if (gone !== "gone") left.push(`${ROOT}/${key} ${gone}`)
  }
  return { left, records }
}
