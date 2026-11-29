/**
 * Checks L14 and L16 (specs/016-build-from-source, T018, T205; FR-037,
 * FR-037b, FR-037g, FR-089; quickstart.md US12; plan step 1b items 1 and
 * 5). They run only in the Linux stand-in `gate.ts` names; without
 * ZEKNO_LINUX_SERVER the file prints its one skip line. Each asks `jobs.ts`
 * whether it runs on this leg: both in `checks` at the floor, on both
 * stores. L12 and L13 assert through the runner in secret-reads.test.ts,
 * L15 in secret-salts.test.ts.
 *
 * L14, asserting through the runner of step 1b (T205): a build secret
 * named `GIT_AUTH_TOKEN`, a credential name (core's `isCredentialName`), is
 * refused before signing (core's `createDeployV2`, which zekno signs with,
 * throws, naming no value); a deploy signed by hand whose build reads it
 * (`readingSigned`, `secret-runner.ts`), sent as zekno sends a deploy, is
 * `malformed`: no number used, no event, the value in nothing the session
 * printed. Beside it, L14 keeps its record of what the builder itself does
 * with that name, as it showed on 2026-11-28 with git in the stand-in: a
 * step can read it, and the builder sends it as a credential when an `ADD`
 * fetches a git address from a listener in the stand-in (`git-listener.ts`),
 * which is why the name is refused. That part asserts nothing about
 * Docker; without git it says so.
 *
 * L16, in record mode: a step writes the secret into the app's cache
 * folder; a second build, with no secret and no cached step (`--no-cache
 * --pull`), says whether it reads the earlier contents (FR-037g, for the
 * docs).
 *
 * The records build with RB7's list (`rb7.ts`) and `--secret
 * id=<NAME>,env=ZEKNO_BUILD_SECRET_<i>`; every value is a marker made in
 * the run, and no record, error or Dockerfile holds it (`secret-checks.ts`).
 * Every command runs in the stand-in. Each check removes what it made
 * there, by name, also after a failure: its images, build records and
 * build cache (by each record's id, `cache-records.ts`), the listener it
 * started, the fixtures' base when its builds pulled it, its folder, and
 * through the runner what the runner made.
 */
import { describe, expect, test } from "bun:test"
import { isCredentialName } from "@workspace/core"

import { file } from "../support/code-packs"
import { GREETING } from "../support/deploy-v2"
import { BASE, deployText } from "../support/real-build"
import {
  cacheIds,
  pruneNewCache,
} from "../support/linux-server/build-runs/cache-records"
import { gate } from "../support/linux-server/gate"
import {
  LISTENER_PORT,
  listenerFiles,
  listenerWords,
  noGitWords,
  startListener,
  stopListener,
} from "../support/linux-server/checks/git-listener"
import { firstLine } from "../support/linux-server/host/host-lists"
import { runsHere } from "../support/linux-server/jobs/jobs"
import {
  newMarker,
  sha256Hex,
} from "../support/linux-server/build-runs/marker-search"
import { loadPins } from "../support/linux-server/pins"
import {
  hide,
  stepOutput,
} from "../support/linux-server/build-runs/rawjson-logs"
import {
  builtName,
  buildxVersionOf,
  type Built,
  type InStandIn,
  newRunToken,
  outcomeWords,
  rb7Build,
  rb7Command,
  rb7Env,
  type Rb7Options,
  refOf,
  removeImages,
  removeRecords,
} from "../support/linux-server/build-runs/rb7"
import { record } from "../support/linux-server/jobs/record"
import {
  CACHE_ID,
  cacheReadDockerfile,
  cacheReadWords,
  cacheWriteDockerfile,
  gitAddDockerfile,
  readingDockerfile,
  readWords,
} from "../support/linux-server/checks/secret-checks"
import {
  CREDENTIAL,
  readingSigned,
} from "../support/linux-server/checks/secret-runner"
import { withKeepRunning } from "../support/linux-server/checks/reuse-runner"
import { readInStandIn } from "../support/linux-server/build-runs/stand-in-files"
import {
  sessionOf,
  stateNow,
} from "../support/linux-server/through-runner/calls"
import { lastNumberOf } from "../support/linux-server/through-runner/places"
import {
  throughRunner,
  type RunnerWorld,
} from "../support/linux-server/through-runner/world"

const open = gate("L14 and L16")
if (!open.ready) console.log(open.skip)

type Id = "L14" | "L16"

const MINUTE = 60_000
const ROOT = "/tmp/zekno-check-secrets"
const HOME = `${ROOT}/home`
const LISTENER = `${ROOT}/listener`
const FIXTURES = loadPins().images.fixtures.image
const SECRET = "NPM_TOKEN"
const APPS: Readonly<Record<Id, string>> = {
  L14: "check-secret-git",
  L16: "check-secret-cache",
}
// L14 through the runner.
const L14 = {
  root: "/tmp/zekno-check-secret-names-runner",
  app: "check-secret-names",
}

/** What a check made, for the removal. */
type Made = {
  readonly options: Rb7Options[]
  readonly results: Built[]
  cache?: readonly string[]
  basePresent?: boolean
  listener: boolean
}

/** One check's run: its stand-in, its token, buildx's version. */
type Run = {
  readonly run: InStandIn
  readonly id: Id
  readonly made: Made
  readonly token: string
  readonly version: string
}

async function must(run: InStandIn, args: readonly string[]): Promise<void> {
  const answer = await run(args)
  if (answer.code !== 0)
    throw new Error(`${args.join(" ")}: ${firstLine(answer)}`)
}

const present = async (run: InStandIn, image: string) =>
  (await run(["docker", "image", "inspect", "--format", "{{.Id}}", image]))
    .code === 0

/** An empty folder, buildx's version, and the cache and base as they were; or why there is no buildx. */
async function begin(
  run: InStandIn,
  id: Id,
  made: Made
): Promise<Run | { none: string }> {
  const token = newRunToken()
  await must(run, ["rm", "-rf", ROOT])
  await must(run, ["mkdir", "-p", HOME])
  const version = await run(
    rb7Command(
      ["docker", "buildx", "version"],
      rb7Env({ home: HOME, run: token })
    )
  )
  if (version.code !== 0)
    return { none: `no buildx (${firstLine(version)}); nothing built` }
  made.cache = await cacheIds(run, HOME)
  made.basePresent = await present(run, FIXTURES)
  return {
    run,
    id,
    made,
    token,
    version: `buildx ${buildxVersionOf(version.stdout) ?? firstLine(version)}`,
  }
}

/** One build of the check with RB7's list; `secrets` maps each name to its value. */
async function build(
  at: Run,
  key: string,
  dockerfile: string,
  secrets: readonly (readonly [string, string])[] = [],
  more: Partial<Rb7Options> = {}
): Promise<Built> {
  const options: Rb7Options = {
    app: APPS[at.id],
    key,
    dockerfile: "Dockerfile",
    network: "default",
    work: `${ROOT}/${key}`,
    ...(secrets.length > 0 ? { secrets: secrets.map(([name]) => name) } : {}),
    ...more,
  }
  at.made.options.push(options)
  const built = await rb7Build(at.run, {
    options,
    home: HOME,
    run: at.token,
    files: [{ path: "Dockerfile", data: dockerfile }],
    ...(secrets.length > 0
      ? { secrets: secrets.map(([, value]) => value) }
      : {}),
  })
  at.made.results.push(built)
  return built
}

/** L14's record: what the builder itself does with a secret of the credential name, as on 2026-11-28. */
async function observeL14(at: Run, value: string): Promise<string> {
  const name = CREDENTIAL
  const readable = await build(
    at,
    "read",
    readingDockerfile(FIXTURES, name, sha256Hex(value), at.token),
    [[name, value]]
  )
  const read = readable.built
    ? readWords(stepOutput(readable.answer.stderr))
    : outcomeWords(readable)
  const said = `the builder itself: ${at.version}; with a secret named ${name}: ${read}`
  const noGit = await noGitWords(at.run)
  if (noGit !== undefined) return `${said}; ${noGit}`
  at.made.listener = true
  try {
    await startListener(at.run, LISTENER)
  } catch (error) {
    return `${said}; no listener (${(error as Error).message}), so no git address fetched`
  }
  const url = `http://127.0.0.1:${LISTENER_PORT}/zekno-check-${at.token.slice(0, 8)}.git`
  const git = await build(at, "git", gitAddDockerfile(FIXTURES, url), [
    [name, value],
  ])
  const log = await readInStandIn(at.run, listenerFiles(LISTENER).log)
  return `${said}; an ADD of a git address on the stand-in ${outcomeWords(git)}; ${listenerWords(log, value)}`
}

async function observeL16(at: Run, value: string): Promise<string> {
  const write = await build(
    at,
    "write",
    cacheWriteDockerfile(FIXTURES, SECRET, at.token),
    [[SECRET, value]]
  )
  if (!write.built)
    return `${at.version}; the build that writes the secret into the cache folder ${outcomeWords(write)}; nothing read`
  const read = await build(
    at,
    "read",
    cacheReadDockerfile(FIXTURES, sha256Hex(value), at.token),
    [],
    { fresh: true }
  )
  return [
    at.version,
    `a step copied the secret into the app's cache folder (${CACHE_ID})`,
    `a later build of the app with no secret and no cached step (--no-cache --pull): ${
      read.built
        ? cacheReadWords(stepOutput(read.answer.stderr))
        : outcomeWords(read)
    }`,
  ].join("; ")
}

/** Removes, by name, what a check made in the stand-in; gives what it could not. */
async function cleanUp(run: InStandIn, id: Id, made: Made): Promise<string[]> {
  const left = await removeImages(run, made.options.map(builtName))
  if (made.basePresent === false && (await present(run, FIXTURES)))
    left.push(...(await removeImages(run, [FIXTURES])))
  const records = await removeRecords(
    run,
    HOME,
    made.results.map((built) => refOf(built.metadata))
  )
  if (records.length > 0)
    console.log(
      `${id} could not remove its build records ${records.join(", ")}; they go with the stand-in`
    )
  if (made.listener)
    try {
      await stopListener(run, LISTENER)
    } catch (error) {
      left.push((error as Error).message)
    }
  if (made.cache !== undefined)
    try {
      const cache = await pruneNewCache(run, HOME, made.cache)
      if (cache.length > 0)
        console.log(
          `${id} could not remove its build cache ${cache.join(", ")}; it goes with the stand-in`
        )
    } catch (error) {
      left.push(`its build cache (${(error as Error).message})`)
    }
  const folder = await run(["rm", "-rf", ROOT])
  if (folder.code !== 0) left.push(`${ROOT} (${firstLine(folder)})`)
  return left
}

/** Runs a check with a value made for it, removes what it made whatever happened, and never shows the value. */
async function runCheck(
  id: Id,
  observe: (at: Run, value: string) => Promise<string>
): Promise<void> {
  if (!open.ready) return
  const value = newMarker(`zekno-${id.toLowerCase()}`)
  const made: Made = { options: [], results: [], listener: false }
  let failure: { error: unknown } | undefined
  try {
    const at = await begin(open.inStandIn, id, made)
    record(id, hide("none" in at ? at.none : await observe(at, value), [value]))
  } catch (error) {
    failure = { error }
  }
  const left = await cleanUp(open.inStandIn, id, made)
  if (failure !== undefined) {
    const error =
      failure.error instanceof Error
        ? failure.error
        : new Error(String(failure.error))
    error.message = hide(error.message, [value])
    throw error
  }
  if (left.length > 0)
    throw new Error(
      `${id} left in the stand-in: ${hide(left.join("; "), [value])}`
    )
}

/** L14 through the runner: refused before signing, and `malformed` when signed by hand. */
async function credentialThroughRunner(run: InStandIn, world: RunnerWorld) {
  const value = newMarker("zekno-l14-runner")
  const files = [
    file(
      "Dockerfile",
      withKeepRunning(
        readingDockerfile(BASE, CREDENTIAL, sha256Hex(value), newRunToken())
      )
    ),
  ]
  // The app may hold a secret of that name; no build may read it.
  const values = { GREETING, [CREDENTIAL]: value }
  let refused = "signed"
  try {
    await world.signDeploy(L14.app, {
      builds: [{ files, change: { secrets: [CREDENTIAL] } }],
      values,
    })
  } catch (error) {
    refused = hide((error as Error).message, [value])
  }
  const signed = await world.signDeploy(L14.app, {
    builds: [{ files }],
    values,
  })
  const hand = readingSigned(
    signed.input.envelope,
    world.w.team!.signer,
    CREDENTIAL
  )
  const frames = await sessionOf(
    run,
    world.places,
    deployText({ ...signed.input, envelope: hand.envelope }, signed.sealed)
  )
  return {
    value,
    refused,
    results: frames.results,
    events: frames.events,
    printed: frames.output.includes(value),
    last: lastNumberOf(await stateNow(run, world.places), L14.app),
  }
}

describe.skipIf(!open.ready || !runsHere("L14"))(
  "L14: a build secret named GIT_AUTH_TOKEN, refused before signing and malformed through the runner (asserts), beside the builder's own record",
  () => {
    test(
      "records what the builder does with the name (as on 2026-11-28)",
      () => runCheck("L14", observeL14),
      20 * MINUTE
    )

    test(
      "core refuses to sign it; signed by hand, every request is malformed, no number used, no event, the value printed nowhere",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const seen = await throughRunner(
          run,
          { root: L14.root, apps: [L14.app] },
          (world) => credentialThroughRunner(run, world)
        )
        record(
          "L14",
          hide(
            [
              `through the runner: before signing, ${seen.refused === "signed" ? "core signed it" : "core refused to sign it"}`,
              `signed by hand, ${seen.results.map((each) => `${String(each.outcome)} ${String(each.reason ?? "")}`).join(", ")}`,
              `last number ${seen.last}`,
              `the value in what the session printed: ${seen.printed ? "found" : "not found"}`,
            ].join("; "),
            [seen.value]
          )
        )
        expect(isCredentialName(CREDENTIAL)).toBe(true)
        expect(seen.refused).not.toBe("signed")
        expect(seen.results.length).toBeGreaterThan(0)
        for (const result of seen.results)
          expect(result).toEqual({ outcome: "refused", reason: "malformed" })
        expect(seen.events).toEqual([])
        expect(seen.last).toBe(0)
        expect(seen.printed).toBe(false)
      },
      20 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !runsHere("L16"))(
  "L16: a build with no cached step and a cache folder the app wrote earlier (record mode)",
  () => {
    test(
      "records what the builder did",
      () => runCheck("L16", observeL16),
      20 * MINUTE
    )
  }
)
