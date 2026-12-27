/**
 * What the tests of `zekno doctor` share: the versions and lines they compare,
 * a stand-in for GitHub's answer, a fleet of three servers with its baseline
 * report, and what a broken setup changes in it.
 */
import { expect } from "bun:test"
import {
  appendFileSync,
  chmodSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import runnerPackage from "../../../runner/package.json"
import heldRelease from "../../src/version/runner-release.json"
import { tempDir } from "../../../runner/test/support/helpers"
import { runDoctor } from "../../src/ops/doctor"
import type { Fetch } from "../../src/version/newest"
import { CLI_VERSION } from "../../src/version/version"
import { machine } from "../support/helpers"
import {
  realRunner,
  snapshot,
  sshStandIn,
  standInServer,
  withSsh,
  type StandInServer,
} from "../support/stand-in-server"

/** The version the repository's runner reports, and so the one a stand-in release made from it carries: this zekno's. */
export const OWN = runnerPackage.version
/**
 * The version of the release file this zekno is built with. A machine with
 * no stand-in release (no server added over SSH) says this one; it differs
 * from `OWN` between a change of the runner's version and the second build
 * that records its checksums.
 */
export const HELD = heldRelease.version
/**
 * Whether that release file holds its checksums. Between the commit that
 * prepares a prod release and the second build that records them, it holds
 * none (apps/runner/RELEASING.md, part 4), and doctor says so with D2.
 */
export const HELD_HAS_CHECKSUMS = Object.values(heldRelease.files).every(
  (file) => typeof file.sha256 === "string"
)
/** The line `zekno` of a machine that uses the release file itself: good, or the warning D2. */
export const HELD_LINE = HELD_HAS_CHECKSUMS
  ? `this machine\tzekno\tgood\t${CLI_VERSION}, installs runner ${HELD}`
  : `this machine\tzekno\twarning\t${CLI_VERSION}, installs runner ${HELD}\tThis build holds no checksum for runner ${HELD}, so it cannot install a runner`
/** How a summary counts that line's warning, when it is one. */
export const HELD_WARNINGS = HELD_HAS_CHECKSUMS ? "no warnings" : "1 warning"
/**
 * What the release file on main names when this zekno carries the newest
 * release: its own version. Main never names a development version, so while
 * the repository's runner is one (between a dev release and the next prod
 * release) it is an older, plain version.
 */
export const NEWEST_ON_MAIN = /-dev\./.test(OWN) ? "0.0.1" : OWN
export const PATH = "~/.local/bin/zekno-runner"
export const COMPOSE = "services:\n  web:\n    image: example/web:1\n"
/** 133 GB free, as mock-up 5 shows: 129,882,813 KiB is 133,000,000,512 bytes. */
export const ROOMY = 129_882_813

/** A stand-in for GitHub's answer about the newest release: `fails`, or the release file on main naming a published version (both checksums). Counts its calls. */
export function github(version: string | "fails", wait = 0) {
  let calls = 0
  let settled = false
  const fetch: Fetch = async () => {
    calls++
    settled = false
    if (wait > 0) await Bun.sleep(wait)
    settled = true
    if (version === "fails") throw new TypeError("fetch failed")
    const sha256 = "0123456789abcdef".repeat(4)
    return new Response(
      JSON.stringify({
        version,
        files: { "linux-x64": { sha256 }, "linux-arm64": { sha256 } },
      }),
      { status: 200 }
    )
  }
  return { fetch, calls: () => calls, settled: () => settled }
}

/** A connection that is a read in batch mode: the check script, a session, or an older runner's one-shot `status`. */
export const READ_ONLY =
  /^-o ServerAliveInterval=30 -o BatchMode=yes -- \S+ (sh -s -- check ~\/\.local\/bin\/zekno-runner|~\/\.local\/bin\/zekno-runner (session|status))$/

/** An executable script in a folder of its own. */
export function script(text: string): string {
  const path = join(tempDir("script"), "run")
  writeFileSync(path, `#!/bin/sh\n${text}`)
  chmodSync(path, 0o755)
  return path
}

/**
 * A machine with a team, and servers over stand-in `ssh`s: `ssh` is a router
 * that notes each call and sends it to the stand-in its destination names.
 * `route` sends a destination elsewhere (the last route given wins).
 */
export async function fleet() {
  const m = machine()
  expect(await m.zekno("init", "--name", "Ada")).toBe(0)
  const dir = tempDir("fleet")
  const map = join(dir, "map")
  const log = join(dir, "calls")
  writeFileSync(map, "")
  const ssh = script(`printf '%s\\n' "$*" >> "${log}"
dest=
next=
for word in "$@"; do
  if [ -n "$next" ]; then dest=$word; break; fi
  [ "$word" = -- ] && next=1
done
target=$(awk -v d="$dest" '$1 == d { t = $2 } END { print t }' "${map}")
[ -n "$target" ] || exit 255
exec "$target" "$@"
`)
  const remotes: Record<
    string,
    {
      server: StandInServer
      stand: ReturnType<typeof sshStandIn>
      destination: string
    }
  > = {}
  const run = <T>(work: () => Promise<T>) => withSsh({ path: ssh }, work)
  const route = (destination: string, to: string) =>
    appendFileSync(map, `${destination} ${to}\n`)
  return {
    m,
    remotes,
    route,
    run,
    calls: () =>
      existsSync(log)
        ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean)
        : [],
    /** Adds a server over SSH as `zekno server add` does: the installer from the stand-in release, or a runner already at its path. */
    async add(
      name: string,
      destination: string,
      options: { runnerPath?: boolean } = {}
    ) {
      const server = standInServer()
      const stand = sshStandIn(server)
      route(destination, stand.path)
      remotes[name] = { server, stand, destination }
      if (options.runnerPath) {
        server.installed(realRunner(m.docker.path))
        expect(
          await run(() =>
            m.zekno(
              "server",
              "add",
              name,
              "--ssh",
              destination,
              "--runner-path",
              PATH
            )
          )
        ).toBe(0)
      } else {
        m.deps.release = {
          version: OWN,
          files: {
            "linux-x64": { sha256: server.release(realRunner(m.docker.path)) },
            "linux-arm64": { sha256: null },
          },
        }
        expect(
          await run(() => m.zekno("server", "add", name, "--ssh", destination))
        ).toBe(0)
      }
      return remotes[name]!
    },
  }
}
export type Fleet = Awaited<ReturnType<typeof fleet>>

/** Runs `work` with `ssh` meaning the router, and checks that nothing changed anywhere and every connection only read. */
export async function unchanged<T>(
  f: Fleet,
  work: () => Promise<T>
): Promise<T> {
  const roots = [
    f.m.home,
    f.m.project,
    ...Object.values(f.remotes).map((remote) => remote.server.root),
  ]
  const before = roots.map(snapshot)
  const links = existsSync(join(f.m.home, "links.json"))
  const calls = f.calls().length
  const result = await f.run(work)
  expect(roots.map(snapshot)).toEqual(before)
  expect(existsSync(join(f.m.home, "links.json"))).toBe(links)
  for (const call of f.calls().slice(calls)) expect(call).toMatch(READ_ONLY)
  return result
}

/** `zekno doctor <args>` with the plain interface: its status and what it printed. Nothing may change. */
export async function doctor(f: Fleet, ...args: string[]) {
  const [out, err] = [f.m.out.length, f.m.err.length]
  const code = await unchanged(f, () => f.m.zekno("doctor", ...args))
  return { code, out: f.m.out.slice(out), err: f.m.err.slice(err) }
}

/** `runDoctor`, as data. Nothing may change. */
export const report = (
  f: Fleet,
  options: Parameters<typeof runDoctor>[1] = {}
) => unchanged(f, () => runDoctor(f.m.deps, options))

/** One server, prod, every check good; the folder linked to demo on prod; GitHub says this is the newest release. */
export async function baseline() {
  const f = await fleet()
  const prod = await f.add("prod", "deploy@203.0.113.7")
  prod.server.df(ROOMY)
  f.m.compose(COMPOSE)
  expect(await f.m.zekno("link", "--app", "demo", "--server", "prod")).toBe(0)
  f.m.deps.fetch = github(NEWEST_ON_MAIN).fetch
  return { f, prod }
}

export const MACHINE_GOOD = [
  `this machine\tzekno\tgood\t${CLI_VERSION}, installs runner ${OWN}`,
  "this machine\tkey\tgood\tin your system keychain",
  "this machine\tprofile\tgood\tverified, team list v2",
  "this machine\tfolder\tgood\tlinked to demo on prod, compose.yaml is readable",
]
export const BASELINE = [
  ...MACHINE_GOOD,
  "prod\treachable\tgood\tover SSH",
  "prod\tdocker\tgood\tCompose 2.40.3",
  `prod\trunner\tgood\t${OWN}`,
  "prod\tdisk\tgood\t133 GB free",
  "No problems, no warnings.",
]
export const PROD_NOT_CHECKED = [
  "prod\tdocker\tnot checked",
  "prod\trunner\tnot checked",
  "prod\tdisk\tnot checked",
]

/** The baseline's lines with some replaced, by their check's place, and the last line said again. */
export function changed(
  replacements: Record<number, string[]>,
  last: string
): string[] {
  const lines: string[] = []
  BASELINE.slice(0, -1).forEach((line, index) =>
    lines.push(...(replacements[index] ?? [line]))
  )
  return [...lines.filter((line) => line !== ""), last]
}
