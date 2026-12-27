/**
 * The stand-in runners of the tests, and what compares a folder byte for
 * byte: a runner that only answers its version, the real runner behind a
 * stand-in Docker, one released under another version, one that reports,
 * an older one, one that stalls, and the snapshot of a folder. Moved out
 * of stand-in-server.ts, which hands each of them on under its own name.
 */
import { RUNNER_PROTOCOL } from "@workspace/core"
import {
  chmodSync,
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { RUNNER_MAIN } from "../../../runner/test/support/helpers"

/** Writes a program of the stand-ins: its text, then its mode. */
export const write = (path: string, text: string, mode = 0o755) => {
  writeFileSync(path, text)
  chmodSync(path, mode)
}

/** A stand-in runner: answers `version` with `version` and this zekno's protocol, and in `session` echoes each line it reads after saying `session`. */
export function fakeRunner(version: string | undefined): string {
  const versionLine =
    version === undefined
      ? "exit 2"
      : `printf '%s\\n' '{"version":"${version}","protocol":${RUNNER_PROTOCOL}}'`
  return `#!/bin/sh
case $1 in
  version) ${versionLine} ;;
  session) echo session; while IFS= read -r line; do printf 'got %s\\n' "$line"; done ;;
  *) exit 2 ;;
esac
`
}

/** The real runner from this repository, with the stand-in Docker of the runner's tests: what a release would be, as a shell script. */
export function realRunner(docker: string): string {
  return `#!/bin/sh\nexec env ZEKNO_DOCKER="${docker}" "${process.execPath}" --no-env-file "${RUNNER_MAIN}" "$@"\n`
}

/**
 * The real runner, as a release of `version` would be: it answers `version`
 * with that version and this zekno's protocol, and does everything else as
 * the runner of this repository does.
 */
export function releasedRunner(docker: string, version: string): string {
  return `#!/bin/sh
if [ "$1" = version ]; then printf '%s\\n' '{"version":"${version}","protocol":${RUNNER_PROTOCOL}}'; exit 0; fi
exec env ZEKNO_DOCKER="${docker}" "${process.execPath}" --no-env-file "${RUNNER_MAIN}" "$@"
`
}

/**
 * The real runner, as a runner of another release and protocol would be: it
 * answers `version`, and a session's first request, which is always the
 * CLI's request for its version, with `version` and `protocol`; the rest of
 * the session, and everything else, the runner of this repository does.
 */
export function reportingRunner(
  docker: string,
  version: string,
  protocol: number
): string {
  const answer = JSON.stringify({ version, protocol })
  return `#!/bin/sh
if [ "$1" = version ]; then printf '%s\\n' '${answer}'; exit 0; fi
if [ "$1" = session ]; then
  IFS= read -r request || exit 1
  printf '%s\\n' '{"result":${answer}}'
fi
exec env ZEKNO_DOCKER="${docker}" "${process.execPath}" --no-env-file "${RUNNER_MAIN}" "$@"
`
}

/** A runner that does not report its version: it knows neither `version` nor `session`, as feature 003's runner. */
export function olderRunner(docker: string): string {
  return `#!/bin/sh
case $1 in
  version|session) echo 'Usage: zekno-runner <setup|sync|apply|status>' >&2; exit 2 ;;
esac
exec env ZEKNO_DOCKER="${docker}" "${process.execPath}" --no-env-file "${RUNNER_MAIN}" "$@"
`
}

/**
 * A runner that answers its session with a line that is not a frame, so the
 * CLI takes it for a runner from before sessions, and then never answers its
 * one-shot `status` (specs/006-cli-small-features, security review S2). Each
 * process started for `status` writes its id to `pids` before it waits, so
 * a test can see whether any is left running (`stillRunning`).
 */
export function stallingRunner(pids: string): string {
  return `#!/bin/sh
case $1 in
  session) echo hello ;;
  status) echo $$ >> "${pids}"; exec sleep 30 ;;
  *) exit 2 ;;
esac
`
}

/** The processes named in `pids` that are still running once `ms` have passed for them to go. */
export async function stillRunning(pids: string, ms = 3000): Promise<number[]> {
  const ids = existsSync(pids)
    ? readFileSync(pids, "utf8").trim().split("\n").filter(Boolean).map(Number)
    : []
  const alive = (pid: number) => {
    try {
      process.kill(pid, 0)
      return true
    } catch {
      return false
    }
  }
  const until = Date.now() + ms
  while (ids.some(alive) && Date.now() < until) await Bun.sleep(25)
  return ids.filter(alive)
}

export const sha256 = (bytes: Uint8Array | string): string =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")

/**
 * Every entry under `root`, with its bytes (as a hash) and its mode, a link
 * by where it leads, a folder by its mode: what "byte for byte the same"
 * compares (specs/006-cli-small-features, SC-005). Under a stand-in server's
 * root the stand-ins' own logs are left out: they are the test's notes of
 * each call, not part of the server; so is the cache of the stand-in Docker, a Bun program the runner
 * starts to read its proxy (specs/015-domains-https, RN13): a real Docker leaves nothing in that home.
 * Bun keeps that cache under `Library` on macOS and `.cache` or `.bun` on Linux (`.bun` seen with Bun 1.4.4).
 */
export function snapshot(root: string): string[] {
  const entries: string[] = []
  const walk = (dir: string) => {
    if (!existsSync(dir)) return
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name)
      const relative = path.slice(root.length)
      if (/^\/state\/(.*\.log|wget\.urls)$/.test(relative)) continue
      if (/^\/home\/(Library|\.cache|\.bun)(\/|$)/.test(relative)) continue
      const stat = lstatSync(path)
      if (stat.isSymbolicLink())
        entries.push(`${relative} -> ${readlinkSync(path)}`)
      else if (stat.isDirectory()) {
        entries.push(`${relative}/ ${(stat.mode & 0o7777).toString(8)}`)
        walk(path)
      } else
        entries.push(
          `${relative} ${(stat.mode & 0o7777).toString(8)} ${sha256(readFileSync(path))}`
        )
    }
  }
  walk(root)
  return entries
}
