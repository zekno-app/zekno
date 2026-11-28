/**
 * The check of US9's kept images through the runner (specs/016-build-from-
 * source, T167; SC-012; FR-067, FR-068; contracts/runner.md RB11, RB14):
 * the packs of its deploys, each build's key before it is signed, which
 * images the runner must keep, and the reading of `docker buildx du`.
 * Pure; `test/linux-checks/kept-images.test.ts` deploys them in the
 * stand-in.
 *
 *   versionFiles(base, token, "v1")        // a new code, a new key
 *   failingAfter(okKey, base)              // a failing build whose key sorts after okKey
 *   keptAfter([["k1"], ["k2"], ...])       // the keys of the last three successful deploys
 *   duTotalBytes(stdout)                   // `Total:` of `docker buildx du`
 */
import { buildKey } from "@workspace/core"

import { dockerfileBuild, file, packOf, type PackFile } from "../../code-packs"
import { randomHex } from "../build-runs/marker-search"
import type { Change } from "../through-runner/world"
import { withKeepRunning } from "./reuse-runner"

const TOKEN = /^[a-z0-9]{8,32}$/

/** An image the check tags outside `zekno.invalid/`, which no removal by the runner may touch. */
export const OUTSIDE_TAG = "zekno-check-kept-outside:1"

/** The app's code at `version`: its page names the run's token and the version, so each version is a new key. */
export function versionFiles(
  base: string,
  token: string,
  version: string
): PackFile[] {
  if (!TOKEN.test(token))
    throw new Error(`${JSON.stringify(token)} is not a check's token`)
  return [
    file(
      "Dockerfile",
      withKeepRunning(`FROM ${base}\nCOPY version.txt /version.txt\n`)
    ),
    file("version.txt", `${token} ${version}\n`),
  ]
}

/** A build whose one step fails: it prints the token and exits 3. */
export function failingFiles(base: string, token: string): PackFile[] {
  if (!TOKEN.test(token))
    throw new Error(`${JSON.stringify(token)} is not a check's token`)
  return [
    file(
      "Dockerfile",
      `FROM ${base}\nRUN echo zekno-check-kept ${token} && exit 3\n`
    ),
  ]
}

/** A build's key as core makes it (CO4), before anything is sealed: a build that names no secret. */
export function keyOf(files: readonly PackFile[], change: Change = {}): string {
  const pack = packOf(files)
  return buildKey(
    dockerfileBuild({ hash: pack.hash, size: pack.tar.length }, [], change),
    []
  )
}

/**
 * A failing build whose key sorts after `okKey`, so that the runner, which
 * builds a deploy's builds in key order (RB3, B1), builds `okKey`'s first
 * and tags its image before this one fails. Tokens are tried until one
 * does; each try is even odds.
 */
export function failingAfter(
  okKey: string,
  base: string,
  token: () => string = () => randomHex(8)
): { files: PackFile[]; key: string } {
  for (let tries = 0; tries < 256; tries++) {
    const files = failingFiles(base, token())
    const key = keyOf(files)
    if (key > okKey) return { files, key }
  }
  throw new Error("no failing build sorted after the other in 256 tries")
}

/**
 * The keys the runner keeps after `successes`, each the keys of one deploy
 * that started, in order (FR-067): the deploy that runs now and the two
 * before it, sorted, each once.
 */
export function keptAfter(successes: readonly (readonly string[])[]): string[] {
  return [...new Set(successes.slice(-3).flat())].sort()
}

/** The units `docker buildx du` prints a size in: go-units' decimal ones, and the binary ones. */
const UNITS: Readonly<Record<string, number>> = {
  B: 1,
  kB: 1e3,
  KB: 1e3,
  MB: 1e6,
  GB: 1e9,
  TB: 1e12,
  KiB: 2 ** 10,
  MiB: 2 ** 20,
  GiB: 2 ** 30,
  TiB: 2 ** 40,
}

/** The bytes of the last `Total:` line of `docker buildx du`; undefined when there is none, or its unit is unknown. */
export function duTotalBytes(stdout: string): number | undefined {
  const found = stdout
    .split("\n")
    .map((line) => /^Total:\s*(\d+(?:\.\d+)?)\s*([A-Za-z]+)$/.exec(line.trim()))
    .filter((match) => match !== null)
    .at(-1)
  const unit = found === undefined ? undefined : UNITS[found[2]!]
  return found === undefined || unit === undefined
    ? undefined
    : Math.round(Number(found[1]) * unit)
}

/** The tags under `zekno.invalid/` among `docker image ls` lines (`<repository>:<tag>`, maybe ` <id>` after), sorted, each once. */
export function reservedTags(lines: readonly string[]): string[] {
  return [
    ...new Set(
      lines
        .map((line) => line.trim().split(/\s+/)[0] ?? "")
        .filter((tag) => tag.startsWith("zekno.invalid/"))
    ),
  ].sort()
}
