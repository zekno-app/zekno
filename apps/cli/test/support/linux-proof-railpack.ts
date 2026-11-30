/**
 * What the proof of step 2 needs beside the step 1 proofs' helpers
 * (specs/016-build-from-source, T247; quickstart.md US6, "Linux stand-in,
 * GitHub (job proof, SC-016 and SC-004 for Railpack)"; research/step2-
 * decisions.md, pick 1):
 *
 * - `keptFetch`: zekno's fetch (`deps.fetch`, the only way it reaches the
 *   network, src/railpack/fetch.ts) answered from the archives the pin tool
 *   kept (ZEKNO_RAILPACK_ARCHIVES), for exactly the two addresses the pin
 *   makes for this machine, Railpack's and mise's; any other address is
 *   refused and listed. So zekno in the proof fetches nothing from the
 *   network, and still fetches and checks both as from a profile that never
 *   had them: what it is given is the pinned files, which it checks itself.
 * - `tmpRailpack`: Railpack 0.44.0 runs mise from `/tmp/railpack/mise`
 *   whatever it is given, so zekno holds that folder of this machine (pick
 *   1); a folder of the test's would leave Railpack to download mise itself.
 *   The proof runs only where that folder may be used: on GitHub's
 *   throwaway machine, or where ZEKNO_PROOF_TMP_RAILPACK=1 says so, and it
 *   removes the folder after when it was not there before.
 * - `writeRailpackApp`: the fixture `node-railpack`'s app (never its
 *   `plan.*` files), the server's answer for a version, its settings file
 *   (a Railpack build on 8080), and a package whose build step fails.
 * - `railpackProofLabels`: B4's proof part in job `proof`, B1's Railpack
 *   part in job `arm64`.
 */
import {
  existsSync,
  lstatSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { RAILPACK_RELEASES } from "../../src/railpack/kept"
import {
  MISE_FOLDER,
  miseArchiveUrl,
  railpackFileFor,
  type RailpackRelease,
  type RailpackSystem,
} from "../../src/railpack/release"
import type { Fetch } from "../../src/version/newest"
import { FIXTURES } from "./linux-proof"

/** The fixture the proof deploys: a Node app on 8080 with no Dockerfile (T217). */
export const RAILPACK_FIXTURE = "node-railpack"
/** What the fixture's server answers. */
export const APP_ANSWER = "node-railpack\n"
/** Railpack 0.44.0's own folder on this machine, mise's folder's parent. */
export const TMP_RAILPACK = MISE_FOLDER.slice(0, MISE_FOLDER.lastIndexOf("/"))
/** The variable that lets the proof use `/tmp/railpack` on a machine other than GitHub's. */
export const TMP_RAILPACK_VARIABLE = "ZEKNO_PROOF_TMP_RAILPACK"

type Env = Readonly<Record<string, string | undefined>>

/** The system zekno runs on here, as the pin names it; one with no file throws. */
export function hostSystem(
  pin: RailpackRelease,
  platform: string = process.platform,
  arch: string = process.arch
): RailpackSystem {
  const found = railpackFileFor(pin, platform, arch)
  if ("id" in found)
    throw new Error(
      `the pin has no Railpack for ${platform} on ${arch}, so zekno cannot plan here`
    )
  return found.system
}

/** The two addresses the pin makes for `system`: Railpack's archive, then mise's. */
export function pinnedAddresses(
  pin: RailpackRelease,
  system: RailpackSystem
): { readonly url: string; readonly name: string }[] {
  const railpack = pin.files[system].name
  const mise = pin.downloads.mise.files[system].name
  return [
    { url: `${RAILPACK_RELEASES}/v${pin.version}/${railpack}`, name: railpack },
    { url: miseArchiveUrl(pin.downloads.mise.version, mise), name: mise },
  ]
}

/**
 * A fetch that answers the pin's two addresses for `system` with the kept
 * archives of `folder`, each read when asked, and every other address with
 * 404. `asked` lists every address, in order.
 */
export function keptFetch(
  folder: string,
  pin: RailpackRelease,
  system: RailpackSystem
): { readonly fetch: Fetch; readonly asked: string[] } {
  const files = new Map(
    pinnedAddresses(pin, system).map(({ url, name }) => [
      url,
      join(folder, name),
    ])
  )
  const asked: string[] = []
  return {
    asked,
    fetch: async (url) => {
      asked.push(url)
      const path = files.get(url)
      if (path === undefined || !existsSync(path))
        return new Response("not kept", { status: 404 })
      return new Response(new Uint8Array(readFileSync(path)), { status: 200 })
    },
  }
}

/** Whether the proof may use `/tmp/railpack` here: on GitHub in a job, or with the variable set to 1; else why not. */
export function mayUseTmpRailpack(
  env: Env = process.env
): { readonly may: true } | { readonly may: false; readonly why: string } {
  if (env.GITHUB_ACTIONS === "true" && (env.ZEKNO_CHECK_JOB ?? "") !== "")
    return { may: true }
  if (env[TMP_RAILPACK_VARIABLE] === "1") return { may: true }
  return {
    may: false,
    why: `the Railpack proof runs zekno's real Railpack, which runs mise from ${TMP_RAILPACK} of this machine whatever it is given; set ${TMP_RAILPACK_VARIABLE}=1 to let it use that folder here (removed after when it was not there before)`,
  }
}

/** Whether a name stands at `path`, a link included. */
export function standsAt(path: string): boolean {
  try {
    lstatSync(path)
    return true
  } catch {
    return false
  }
}

/** Removes `/tmp/railpack` after the proof when it was not there before; says what was done. */
export function tmpRailpackAfter(was: boolean, path = TMP_RAILPACK): string {
  if (was) return `${path} was there before; left as zekno left it`
  if (!standsAt(path)) return `${path} was not made`
  rmSync(path, { recursive: true, force: true })
  return standsAt(path)
    ? `${path} could not be removed`
    : `${path} made by the proof, removed`
}

/** The server's file with its answer for `version`: the fixture's as it is for `v1`, else naming the version. */
export function serverText(version: string): string {
  const text = readFileSync(
    join(FIXTURES, RAILPACK_FIXTURE, "server.js"),
    "utf8"
  )
  if (version === "v1") return text
  const said = '"node-railpack\\n"'
  if (!text.includes(said))
    throw new Error(`the fixture's server.js does not answer ${said}`)
  return text.replace(said, `"node-railpack ${version}\\n"`)
}

/** What the server answers for `version`. */
export const answerOf = (version: string): string =>
  version === "v1" ? APP_ANSWER : `node-railpack ${version}\n`

/** The settings file: the service `web` built with Railpack, on 8080. */
export const SETTINGS = {
  zekno: 1,
  services: {
    web: { build: { builder: "railpack" }, networking: { port: 8080 } },
  },
} as const

/** The fixture's package with a build step that fails: Railpack runs `npm run build` in its build step. */
export function failingPackage(): string {
  const value = JSON.parse(
    readFileSync(join(FIXTURES, RAILPACK_FIXTURE, "package.json"), "utf8")
  ) as { scripts: Record<string, string> }
  value.scripts.build = 'node -e "process.exit(3)"'
  return `${JSON.stringify(value, null, 2)}\n`
}

/**
 * Writes the app into `folder`: the fixture's package and lockfile (or the
 * failing package), the server answering for `version`, and the settings
 * file. Gives the paths written, sorted.
 */
export function writeRailpackApp(
  folder: string,
  version: string,
  options: { readonly failing?: boolean } = {}
): string[] {
  const fixture = (name: string) =>
    readFileSync(join(FIXTURES, RAILPACK_FIXTURE, name), "utf8")
  const files: Record<string, string> = {
    "package-lock.json": fixture("package-lock.json"),
    "package.json": options.failing
      ? failingPackage()
      : fixture("package.json"),
    "server.js": serverText(version),
    "zekno.app.json": `${JSON.stringify(SETTINGS, null, 2)}\n`,
  }
  for (const [name, text] of Object.entries(files))
    writeFileSync(join(folder, name), text)
  return Object.keys(files).sort()
}

/** The labels the Railpack proof records under: B1's Railpack part in job `arm64`, else B4's proof part. */
export function railpackProofLabels(env: Env = process.env): string[] {
  return env.ZEKNO_CHECK_JOB === "arm64"
    ? ["B1 (Railpack part)"]
    : ["B4 (proof part)"]
}
