/**
 * B6's helper (specs/016-build-from-source, T174; quickstart.md US10,
 * "GitHub (job released, B6, after M7)"; FR-085): what
 * `test/scenarios/linux-proof-update.test.ts` needs beyond the proofs'
 * shared helpers (`linux-proof.ts`, `linux-proof-stand-in.ts`).
 *
 * - Whether this zekno carries a runner newer than 0.1.1 with a SHA-256 for
 *   each processor (`carriesNewer`): until it does, the proof says so in one
 *   line and skips (`noNewerRunner`).
 * - Runner 0.1.1 itself, fetched in the stand-in exactly as check L1 fetches
 *   it (`checks/released-runner.ts` and `checks/released-run.ts`): for the
 *   stand-in's processor, over HTTPS only with no token, into L1's folder,
 *   its SHA-256 held to what commit `ee40f7d` recorded in
 *   runner-release.json (`git show`; the job fetches the whole history), then
 *   put at `/usr/local/bin/zekno-runner` with the stand-in's own runner kept
 *   aside under L1's name (`placeReleased`). L1 and B6 run one after the
 *   other in job `released`, and each removes that folder when it ends.
 * - Afterwards the runner at that path is removed only when its SHA-256 is
 *   one of the released runners the proof put or had put there, and the
 *   stand-in's own is put back (`putBackScript`, `putBack`).
 * - What runs at that path: its SHA-256 and its `version` answer
 *   (`runnerAt`).
 * - The app's settings file: first one service that runs the fixtures'
 *   base, serving a page on the fixtures' port, with one domain
 *   (`imageSettings`); then the fixture `dockerfile-web` with the same
 *   domain (`buildWithDomain`), as a person turns an app that runs an image
 *   into one built from its folder.
 *
 * Nothing here is a line zekno says: the proof compares those with the
 * CLI's own word functions.
 */
import {
  compareRunnerVersions,
  type RunnerVersion,
  RunnerVersionSchema,
} from "@workspace/core"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import type { InStandIn } from "../../../runner/test/support/linux-server/build-runs/rb7"
import { gitRecorded } from "../../../runner/test/support/linux-server/checks/released-run"
import {
  type Arch,
  archOf,
  downloadScript,
  hashIn,
  placeScript,
  RECORDED_AT,
  recordedHash,
  releaseUrl,
  ROOT,
  RUNNER,
  type RunnerPaths,
  STAND_IN_PATHS,
  VERSION,
} from "../../../runner/test/support/linux-server/checks/released-runner"
import { firstLine } from "../../../runner/test/support/linux-server/host/host-lists"
import { q } from "../../../runner/test/support/linux-server/stand-in/shell"
import { BASE } from "../../../runner/test/support/real-build"
import { SETTINGS_FILE } from "../../src/settings/values"
import type { RunnerRelease } from "../../src/version/runner-release"
import { APP_PORT, copyFixture, FIXTURES } from "./linux-proof"

/** The released runner the stand-in starts with. */
export const FROM_VERSION = VERSION
/** The fixture the folder becomes for the build after the update. */
export const BUILT_FIXTURE = "dockerfile-web"
/** What the app that runs an image serves before the build. */
export const IMAGE_BODY = "zekno-before-update\n"

const MINUTE = 60_000
const SHA256 = /^[0-9a-f]{64}$/

/** Whether `release` names a runner newer than 0.1.1, with a SHA-256 for each processor. */
export function carriesNewer(release: RunnerRelease): boolean {
  return (
    compareRunnerVersions(release.version, FROM_VERSION) > 0 &&
    Object.values(release.files).every((file) => file.sha256 !== null)
  )
}

/** The one line the proof prints while zekno carries no such runner. */
export function noNewerRunner(what: string, release: RunnerRelease): string {
  return `${what} skipped: apps/cli/src/version/runner-release.json names runner ${release.version}, and the update needs one newer than ${FROM_VERSION} with its checksums`
}

/** The SHA-256 `release` holds for `arch`; none throws. */
export function carriedHash(release: RunnerRelease, arch: Arch): string {
  const hash = release.files[`linux-${arch}`].sha256
  if (hash === null)
    throw new Error(
      `runner-release.json holds no SHA-256 of runner ${release.version} for linux-${arch}`
    )
  return hash
}

/** What the proof put in the stand-in, for `putBack`. */
export type ReleasedMade = {
  /** L1's folder may hold the download: set before it starts. */
  fetched: boolean
  /**
   * Set before runner 0.1.1 is put in place, so the stand-in's own may be
   * kept aside: the processor, and 0.1.1's SHA-256 as `ee40f7d` recorded.
   */
  placed?: { readonly arch: Arch; readonly hash: string }
}

/** A step of L1's that stopped, said as B6's. */
function asB6<T>(step: () => T): T {
  try {
    return step()
  } catch (error) {
    throw new Error(
      `B6 fetches runner ${FROM_VERSION} as L1 does, and that stopped: ${(error as Error).message}`,
      { cause: error }
    )
  }
}

/**
 * Downloads runner 0.1.1 for the stand-in's processor with L1's script,
 * holds its SHA-256 to what `ee40f7d` recorded (`recorded` gives that file's
 * text), and puts it at `/usr/local/bin/zekno-runner`, the stand-in's own
 * kept aside. A failure or another SHA-256 stops with one line, before
 * anything is put in place.
 */
export async function placeReleased(
  run: InStandIn,
  made: ReleasedMade,
  recorded: () => string = () => gitRecorded()
): Promise<{ arch: Arch; hash: string }> {
  const uname = await run(["uname", "-m"])
  if (uname.code !== 0)
    throw new Error(
      `B6 stopped: uname -m failed in the stand-in: ${firstLine(uname)}`
    )
  const arch = asB6(() => archOf(uname.stdout))
  const hash = asB6(() => recordedHash(recorded(), arch))
  const url = releaseUrl(arch)
  made.fetched = true
  const downloaded = await run(["sh", "-c", downloadScript(url)], {
    timeoutMs: 6 * MINUTE,
  })
  if (downloaded.code !== 0)
    throw new Error(
      `B6 stopped: the download of ${url} failed: ${firstLine(downloaded)}`
    )
  const found = hashIn(downloaded.stdout)
  if (found !== hash)
    throw new Error(
      `B6 stopped: the runner ${FROM_VERSION} downloaded for linux-${arch} has SHA-256 ${found ?? "unreadable"}, not ${hash} as ${RECORDED_AT} recorded`
    )
  made.placed = { arch, hash }
  const placed = await run(["sh", "-c", placeScript()])
  if (placed.code !== 0)
    throw new Error(
      `B6 stopped: runner ${FROM_VERSION} could not be put at ${RUNNER}: ${firstLine(placed)}`
    )
  return { arch, hash }
}

/**
 * Removes the runner at `paths.runner` when its SHA-256 is one of `hashes`
 * (the released runners the proof put or had put there), and puts back the
 * one kept aside. A runner of another SHA-256 is left, and so is the one kept
 * aside, with one line.
 */
export function putBackScript(
  hashes: readonly string[],
  paths: RunnerPaths = STAND_IN_PATHS
): string {
  if (hashes.length === 0 || !hashes.every((hash) => SHA256.test(hash)))
    throw new Error("each SHA-256 is 64 hex, and there is at least one")
  const runner = q(paths.runner)
  const kept = q(paths.kept)
  return [
    "set -eu",
    `rm -f ${q(`${paths.runner}.part`)}`,
    `if [ -e ${runner} ]; then`,
    `  case "$(sha256sum ${runner} | cut -d ' ' -f 1)" in ${hashes.join("|")}) rm -f ${runner} ;; esac`,
    "fi",
    `if [ -e ${kept} ]; then`,
    `  if [ -e ${runner} ]; then echo ${q(`${paths.runner} is none of the released runners the proof put there; the runner kept aside is left at ${paths.kept}`)} >&2; exit 1; fi`,
    `  mv ${kept} ${runner}`,
    "fi",
  ].join("\n")
}

/**
 * Puts the stand-in's own runner back, the runner there removed when it is
 * 0.1.1 or the one `carried` names for the same processor, and removes L1's
 * folder; gives what it could not.
 */
export async function putBack(
  run: InStandIn,
  made: ReleasedMade,
  carried: RunnerRelease
): Promise<string[]> {
  const left: string[] = []
  if (made.placed !== undefined) {
    const { arch, hash } = made.placed
    const next = carried.files[`linux-${arch}`].sha256
    const hashes = next === null ? [hash] : [hash, next]
    const back = await run(["sh", "-c", putBackScript(hashes)])
    if (back.code !== 0) left.push(`${RUNNER} (${firstLine(back)})`)
  }
  if (made.fetched) {
    const removed = await run(["rm", "-rf", ROOT])
    if (removed.code !== 0) left.push(`${ROOT} (${firstLine(removed)})`)
  }
  return left
}

/** A runner's `version` answer, held to core's strict schema; anything else is undefined. */
export function versionIn(line: string): RunnerVersion | undefined {
  try {
    const parsed = RunnerVersionSchema.safeParse(JSON.parse(line))
    return parsed.success ? parsed.data : undefined
  } catch {
    return undefined
  }
}

export type RunnerAt = {
  /** Its SHA-256, or undefined when there is none to read. */
  readonly sha?: string
  /** Its `version` answer, when it is one. */
  readonly version?: RunnerVersion
  /** The first line it answered `version` with, or what failed. */
  readonly said: string
}

/** The runner at `/usr/local/bin/zekno-runner`: its SHA-256 and its `version` answer. */
export async function runnerAt(run: InStandIn): Promise<RunnerAt> {
  const hashed = await run(["sha256sum", RUNNER])
  const sha =
    hashed.code === 0 ? hashIn(hashed.stdout.split(" ")[0] ?? "") : undefined
  const asked = await run([RUNNER, "version"])
  const said = asked.stdout.trim().split("\n")[0] ?? ""
  const version = asked.code === 0 ? versionIn(said) : undefined
  return {
    ...(sha === undefined ? {} : { sha }),
    ...(version === undefined ? {} : { version }),
    said:
      said === "" ? `nothing (exit ${asked.code}: ${firstLine(asked)})` : said,
  }
}

/** A settings file whose one service runs the fixtures' base, serving `IMAGE_BODY` on the fixtures' port, reached at `domain`. */
export function imageSettings(domain: string): string {
  const page = IMAGE_BODY.trimEnd()
  const start = `sh -c "echo ${page} > /tmp/index.html && exec httpd -f -p ${APP_PORT} -h /tmp"`
  const settings = {
    zekno: 1,
    services: {
      web: {
        source: { image: BASE },
        deploy: { start },
        networking: { port: APP_PORT, domains: [domain] },
      },
    },
  }
  return `${JSON.stringify(settings, null, 2)}\n`
}

/** What the fixture `dockerfile-web` serves. */
export const builtBody = (fixtures: string = FIXTURES): string =>
  readFileSync(join(fixtures, BUILT_FIXTURE, "www", "index.html"), "utf8")

/**
 * The folder becomes the fixture `dockerfile-web`, its settings file the
 * fixture's with `domain` kept on the service, as a person would write it.
 */
export function buildWithDomain(
  folder: string,
  domain: string,
  fixtures?: string
): void {
  copyFixture(BUILT_FIXTURE, folder, undefined, fixtures)
  const path = join(folder, SETTINGS_FILE)
  const settings = JSON.parse(readFileSync(path, "utf8")) as {
    services: { web: { networking: { domains?: string[] } } }
  }
  settings.services.web.networking.domains = [domain]
  writeFileSync(path, `${JSON.stringify(settings, null, 2)}\n`)
}
