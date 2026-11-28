/**
 * What the scenarios of what is signed and what stays share (specs/016-
 * build-from-source, T100; contracts/runner.md RB4, RB7, "Tests" eighth to
 * tenth bullets; SC-006, SC-007, SC-008): a build's fields changed and the
 * deploy signed again by a member with the key as it was signed; a stand-in
 * for Docker behind a script of its own that copies the state each call
 * finds, can hold the call whose words start as a test says, and can make
 * the build print lines before the stand-in's own; a search of a folder's
 * files for bytes, the whole folder down, links never followed; and a
 * deploy of `web` with one Dockerfile build, its pieces offered by `pack`.
 */
import {
  PAYLOAD_TYPES,
  type Build,
  type Envelope,
  type SecretRecord,
  type Signer,
} from "@workspace/core"
import { randomBytes } from "node:crypto"
import {
  chmodSync,
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { serverKey, stateFile, type Ready } from "./build-checks"
import { timedTar, sha256 } from "./client-packs"
import {
  dockerfileBuild,
  packOf,
  project,
  sealAll,
  type PackFile,
} from "./code-packs"
import { buildDeployV2, payloadOf, signPayload } from "./deploy-v2"
import { runner, session, tempDir } from "./helpers"
import { packRequest } from "./pack-staging"

/** A string a project's code holds, made new for each test: it must never be readable in `<home>`. */
export const newMarker = (): string =>
  `zekno-signed-marker-${randomBytes(8).toString("hex")}`

/**
 * `envelope`'s payload with `change` made to its first build, signed again
 * by `signer` as a member's own signing would (`signPayload`): the build's
 * key and the Compose text stay as they were signed, so only the key's rule
 * (CO4) tells the build is not the one its key names.
 */
export function resigned(
  envelope: Envelope,
  signer: Signer,
  change: (build: Record<string, unknown>) => void
): Envelope {
  const payload = payloadOf(envelope)
  change((payload.builds as Record<string, unknown>[])[0]!)
  return signPayload(PAYLOAD_TYPES.deployV2, JSON.stringify(payload), signer)
}

/** One `rawjson` line of a step and one of its output, as buildx writes them on standard error. */
export function printedStep(text: string): {
  lines: string
  base64: string
} {
  const digest = `sha256:${randomBytes(32).toString("hex")}`
  const at = new Date().toISOString()
  const base64 = Buffer.from(`${text}\n`).toString("base64")
  const vertex = {
    vertexes: [
      { digest, name: "[build 2/3] RUN cat src/marker.txt", started: at },
    ],
  }
  const log = {
    logs: [{ vertex: digest, stream: 1, data: base64, timestamp: at }],
  }
  const done = {
    vertexes: [
      {
        digest,
        name: "[build 2/3] RUN cat src/marker.txt",
        started: at,
        completed: at,
      },
    ],
  }
  return {
    lines: [vertex, log, done].map((each) => JSON.stringify(each)).join("\n"),
    base64,
  }
}

/**
 * The stand-in for Docker `docker` (its path), behind a script that first
 * writes each call's words and the runner's `state.json` as the call finds
 * it; holds the call whose words start with `hold`'s until `go`, or for 150
 * seconds at most, so a test that failed leaves no call waiting; and before
 * a `buildx build` prints `print`'s lines on standard error, as a step of
 * the build would. The process the runner started is still the stand-in's
 * (`exec`).
 */
export function signedDocker(home: string, docker: string) {
  const dir = tempDir("signed")
  const path = join(dir, "docker")
  writeFileSync(
    path,
    `#!/bin/sh
d="${dir}"
printf '%s\\n' "$*" >> "$d/args"
{ cat "${stateFile(home)}"; echo; } >> "$d/states"
if [ -f "$d/hold" ]; then
  case "$*" in
    "$(cat "$d/hold")"*)
      rm -f "$d/hold"
      touch "$d/held"
      i=0
      while [ ! -f "$d/go" ] && [ "$i" -lt 3000 ]; do sleep 0.05; i=$((i + 1)); done ;;
  esac
fi
if [ "$1" = "buildx" ] && [ "$2" = "build" ] && [ -f "$d/print" ]; then
  cat "$d/print" >&2
fi
exec "${docker}" "$@"
`
  )
  chmodSync(path, 0o755)
  const lines = (name: string) =>
    existsSync(join(dir, name))
      ? readFileSync(join(dir, name), "utf8").split("\n").filter(Boolean)
      : []
  return {
    path,
    /** Each call, with the state as it found it. */
    seen: () => {
      const states = lines("states")
      return lines("args").map((args, index) => ({
        args,
        state: JSON.parse(states[index]!) as Record<string, unknown>,
      }))
    },
    /** Holds the next call whose words start with `prefix`. */
    hold: (prefix: string) => writeFileSync(join(dir, "hold"), prefix),
    held: () => existsSync(join(dir, "held")),
    go: () => writeFileSync(join(dir, "go"), ""),
    /** What each later `buildx build` prints on standard error before the stand-in's own lines. */
    print: (text: string) => writeFileSync(join(dir, "print"), `${text}\n`),
  }
}

/**
 * Every file under `dir` whose bytes hold any of `needles`, sorted, the
 * whole folder down. A link is read as the link it is, never followed, so
 * nothing outside the folder counts.
 */
export function filesHolding(
  dir: string,
  needles: readonly string[]
): string[] {
  if (!existsSync(dir)) return []
  const found: string[] = []
  const walk = (folder: string) => {
    for (const name of readdirSync(folder)) {
      const path = join(folder, name)
      const info = lstatSync(path)
      if (info.isDirectory()) walk(path)
      else if (info.isFile()) {
        const bytes = readFileSync(path)
        if (needles.some((needle) => bytes.includes(needle))) found.push(path)
      }
    }
  }
  walk(dir)
  return found.sort()
}

/**
 * The second, in `[from, to]`, at which `tar` with each header timed (as
 * `withTime` times them) begins with bytes whose SHA-256 is `sha` and whose
 * length is `bytes`; undefined when there is none, so what a client got was
 * not the start of that pack.
 */
export function timedPrefixAt(
  tar: Uint8Array,
  received: { bytes: number; sha256: string },
  from: number,
  to: number
): number | undefined {
  for (let second = from; second <= to; second++)
    if (
      sha256(timedTar(tar, second).subarray(0, received.bytes)) ===
      received.sha256
    )
      return second
  return undefined
}

/** A report `refused` with `reason`, as a runner answers one. */
export const refused = (reason: string) => ({ outcome: "refused", reason })

/** A deploy of `web` made against 1, signed by the admin against the newer team list, building `files` with `change`. */
export async function signedBuild(
  w: Ready,
  files: readonly PackFile[] = project(),
  change: Parameters<typeof dockerfileBuild>[2] = {}
) {
  const pack = packOf(files)
  const pieces = sealAll(pack.tar, serverKey(w))
  const { envelope, records } = await buildDeployV2({
    trust: w.newer.trust,
    serverId: w.serverId,
    signer: w.signer,
    previous: 1,
    builds: [
      dockerfileBuild(
        { hash: pack.hash, size: pack.tar.length },
        pieces,
        change
      ),
    ],
  })
  const build = (payloadOf(envelope).builds as Build[])[0]!
  return { pack, pieces, envelope, records, build }
}

/** What a zekno sends for `envelope`: the newer team lists and its records. */
export const inputOf = (
  w: Ready,
  envelope: Envelope,
  records: readonly SecretRecord[]
) => ({ rosters: w.newer.rosters, envelope, records })

/** Sends `pack` for each piece on one session, after the newer team list is synced; gives each answer. */
export async function packEach(
  w: Ready,
  envelope: Envelope,
  pieces: readonly Uint8Array[]
) {
  const synced = await runner(w.home, w.docker.path, "sync", {
    rosters: w.newer.rosters,
  })
  if (synced.json?.outcome !== "ok")
    throw new Error(`sync was refused: ${JSON.stringify(synced.json)}`)
  const s = session(w.home, w.docker.path)
  const answers: unknown[] = []
  for (const piece of pieces)
    answers.push((await s.request(packRequest(envelope, piece))).result)
  await s.close()
  return answers
}

/** One byte of `bytes` changed, in a copy. */
export function oneByteChanged(bytes: Uint8Array, at: number): Uint8Array {
  const changed = new Uint8Array(bytes)
  changed[at]! ^= 0x01
  return changed
}
