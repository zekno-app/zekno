/**
 * The runner's gated real-Docker set, in the Linux stand-in (specs/016-
 * build-from-source, T102; contracts/runner.md, "Tests" last bullet;
 * quickstart.md US3, US5, US9): what `scenarios/real-build.test.ts` runs in
 * the stand-in, and how it reads what the runner left there.
 *
 * Every command runs in the stand-in `gate.ts` names, through
 * `inStandIn` (`docker exec -i <stand-in> …`, by `host-docker.ts`), so the
 * builds run on the stand-in's own daemon, never on the machine's. The
 * runner is the one `server.ts up` compiled from this commit and placed at
 * `/usr/local/bin/zekno-runner`, run with an environment of its own
 * (`env -i`). Its folder is on a small filesystem the set makes in the
 * stand-in (a tmpfs of the disk floor and 256 MiB), so a file written
 * beside it during a build brings it under the floor: no switch in the
 * runner. The proxy runs under its test switch (Caddy's own authority, on
 * 127.0.0.1:18080 and 18443 of the stand-in); ports 3000 and 3100 are
 * never used. Base images are named by the digest pins.json holds.
 *
 * What the set makes is named here, so it can be refused when it is
 * there already, removed by name afterwards, and nothing else touched.
 * Here are the names, the commands and the readings of what the stand-in
 * prints; `real-build-calls.ts` makes the calls, `real-build-world.ts`
 * holds what the set's tests share.
 */
import { LIMITS } from "@workspace/core"

import { file, folder, type PackFile } from "./code-packs"
import { loadPins } from "./linux-server/pins"

const MIB = 1024 * 1024
/** The stand-in's `PATH` for root, as `docker exec` gives it. */
export const STAND_IN_PATH =
  "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

/** The name the set gives itself in its one line. */
export const SET = "The real-build set (T102)"
/** The set's folder in the stand-in. */
export const ROOT = "/tmp/zekno-check-real-build"
/** The small filesystem, mounted here; the runner's folder and the filler are on it. */
export const SMALL = `${ROOT}/small`
export const HOME = `${SMALL}/home`
export const FILLER = `${SMALL}/filler`
/** The tmpfs's name, as `mount` lists it. */
export const MOUNT_NAME = "zekno-check-real-build"
/** The Docker configuration of the runner and of the set's own reads. */
export const DOCKER_CONFIG = `${ROOT}/docker`
/** The folder of the set's own reads: buildx's folder is its `buildx/`, never the runner's. */
export const READS = `${ROOT}/reads`
export const READS_BUILDX = `${READS}/buildx`
export const RUNNER = "/usr/local/bin/zekno-runner"
/** Where a runner run by root makes its work folders (RB7). */
export const UNPACKED = "/var/lib/zekno-unpacked"

export const APP = "real-build"
export const DOMAIN = "real-build.example.com"
/** The app's port inside its container, behind the route. */
export const APP_PORT = 8080
/** The proxy's test switch (feature 015): its ports on 127.0.0.1 of the stand-in. */
export const PROXY_PORTS = { http: 18080, https: 18443 } as const
/** The disk floor and 256 MiB: above the floor until the filler is written. */
export const SMALL_BYTES = LIMITS.diskFloorBytes + 256 * MIB
/** More than the margin, so the filler brings the filesystem under the floor. */
export const FILLER_BYTES = 384 * MIB
/** The base every build starts from, by digest. */
export const BASE = loadPins().images.fixtures.image

/** What the runner and the set may name, and nothing else, so the set can refuse what is there before it. */
export const MADE = {
  /** Compose's project and its containers, networks; the route's network. */
  prefixes: [`zekno-${APP}`, `zekno-route-${APP}`, "zekno-proxy"],
  images: `zekno.invalid/${APP}`,
  volumes: ["zekno-proxy-data", "zekno-proxy-config"],
} as const

export type RunnerCommand = "setup" | "sync" | "session"

/** A command of the runner, with an environment of its own and nothing of the stand-in's shell. */
export function runnerCommand(command: RunnerCommand): string[] {
  return [
    ...["env", "-i", `PATH=${STAND_IN_PATH}`, "HOME=/root"],
    `DOCKER_CONFIG=${DOCKER_CONFIG}`,
    `ZEKNO_RUNNER_HOME=${HOME}`,
    `ZEKNO_PROXY_TEST=${PROXY_PORTS.http}:${PROXY_PORTS.https}`,
    RUNNER,
    command,
  ]
}

/** One request of a session, as zekno writes it. */
export function requestLine(command: string, input?: unknown): string {
  return `${JSON.stringify(input === undefined ? { command } : { command, input })}\n`
}

/** A `pack` for each piece, then the deploy: one session's text, as zekno sends a deploy that builds. */
export function deployText(
  input: { readonly envelope: unknown },
  pieces: readonly Uint8Array[] = []
): string {
  return [
    ...pieces.map((piece) =>
      requestLine("pack", {
        envelope: input.envelope,
        piece: Buffer.from(piece).toString("base64url"),
      })
    ),
    requestLine("deploy", input),
  ].join("")
}

export type Frames = {
  /** Each request's result, in order. */
  readonly results: Record<string, unknown>[]
  /** Every event before the last result. */
  readonly events: Record<string, unknown>[]
  /** Lines that were not JSON objects. */
  readonly unreadable: string[]
}

/** The frames a session printed: each a JSON object on its own line. */
export function framesOf(stdout: string): Frames {
  const results: Record<string, unknown>[] = []
  const events: Record<string, unknown>[] = []
  const unreadable: string[] = []
  for (const line of stdout.split("\n")) {
    if (line.trim() === "") continue
    let frame: unknown
    try {
      frame = JSON.parse(line)
    } catch {
      unreadable.push(line)
      continue
    }
    if (typeof frame !== "object" || frame === null || Array.isArray(frame))
      unreadable.push(line)
    else if ("result" in frame)
      results.push((frame as { result: Record<string, unknown> }).result)
    else events.push(frame as Record<string, unknown>)
  }
  return { results, events, unreadable }
}

/** The build lines (`build_line`) among a deploy's events. */
export const buildLines = (events: readonly Record<string, unknown>[]) =>
  events
    .filter((event) => event.event === "build_line")
    .map((event) => String(event.line))

/**
 * The steps of a stage, but its `FROM`, that the builder took from its
 * cache, by the plain form's lines (`#5 [build 2/3] COPY . /app`, then
 * `#5 CACHED`). A fresh build shows none. `[internal]` steps are not a
 * stage's and never count.
 */
export function cachedStageSteps(lines: readonly string[]): string[] {
  const names = new Map<string, string>()
  const cached: string[] = []
  for (const line of lines) {
    const found = /^#(\d+) (.*)$/.exec(line)
    if (!found) continue
    const [, index, rest] = found as unknown as [string, string, string]
    if (rest === "CACHED") {
      const name = names.get(index) ?? ""
      if (!name.startsWith("[internal]") && !/\] FROM /.test(name))
        cached.push(name)
    } else if (!names.has(index)) names.set(index, rest)
  }
  return cached
}

/** A start script that writes the time every second and answers on the app's port. */
export const START = [
  "mkdir -p /data",
  "(while true; do date +%s >> /data/ticks; sleep 1; done) &",
  `exec httpd -f -p ${APP_PORT} -h /app/www`,
  "",
].join("\n")

/** The app: its page says `version`, so each version is new code and a new key. */
export function appFiles(version: string): PackFile[] {
  return [
    file(
      "Dockerfile",
      `FROM ${BASE}\nCOPY . /app\nCMD ["/bin/sh", "/app/start.sh"]\n`
    ),
    file("start.sh", START),
    folder("www/"),
    file("www/index.html", `hello ${version}\n`),
  ]
}

/** The ways a build of the set fails while the app runs. */
export type Failing = "step" | "sleep" | "processor"

export type Arch = "amd64" | "arm64"

/** The stand-in's processor, as `uname -m` prints it, in Go's words. */
export function archOf(uname: string): Arch {
  const machine = uname.trim()
  if (machine === "x86_64") return "amd64"
  if (machine === "aarch64") return "arm64"
  throw new Error(
    `the stand-in's processor is ${machine}, not x86_64 or aarch64`
  )
}

export const otherArch = (arch: Arch): Arch =>
  arch === "amd64" ? "arm64" : "amd64"

/**
 * A build that fails: a step that exits 3; a step that sleeps 300 seconds,
 * stopped by the time limit, the disk floor or the team list; or the base
 * for the other processor, copied into with no step to run, so the image is
 * of the wrong processor and nothing needs an emulator.
 */
export function failingFiles(kind: Failing, server: Arch): PackFile[] {
  if (kind === "step")
    return [
      file(
        "Dockerfile",
        `FROM ${BASE}\nRUN echo zekno-real-build failing step && exit 3\n`
      ),
    ]
  if (kind === "sleep")
    return [file("Dockerfile", `FROM ${BASE}\nRUN sleep 300\n`)]
  return [
    file(
      "Dockerfile",
      `FROM --platform=linux/${otherArch(server)} ${BASE}\nCOPY note.txt /note.txt\n`
    ),
    file("note.txt", "zekno real-build, the other processor\n"),
  ]
}

/**
 * The longest stretch, in seconds, with no tick of the app between `from`
 * and `to`, both ends counted: 1 when it wrote every second throughout.
 */
export function longestGap(
  ticks: readonly number[],
  from: number,
  to: number
): number {
  const inside = ticks
    .filter((tick) => tick >= from && tick <= to)
    .sort((a, b) => a - b)
  const points = [from, ...inside, to]
  let longest = 0
  for (let at = 1; at < points.length; at++)
    longest = Math.max(longest, points[at]! - points[at - 1]!)
  return longest
}

/** The tags of `tags` that the state's `builds` does not name for `app`, sorted (SC-012). */
export function strayOf(
  tags: readonly string[],
  state: Record<string, unknown>,
  app: string
): string[] {
  const entry = (state.builds as Record<string, Record<string, unknown>>)[app]
  const named = new Set(
    [
      ...((entry?.images ?? []) as { key: string }[]),
      ...((entry?.drop ?? []) as { key: string }[]),
    ].map((image) => `zekno.invalid/${app}:${image.key}`)
  )
  return tags.filter((tag) => !named.has(tag)).sort()
}

/** The records `docker buildx history ls --format json` printed: one object a line, or one array. */
export function recordsIn(stdout: string): number {
  const text = stdout.trim()
  if (text === "") return 0
  if (text.startsWith("[")) return (JSON.parse(text) as unknown[]).length
  return text.split("\n").filter((line) => line.trim() !== "").length
}

/** The lists the set compares before and after, by name, in the stand-in's Docker. */
export const LISTS = {
  containers: ["docker", "ps", "--all", "--format", "{{.Names}}"],
  networks: ["docker", "network", "ls", "--format", "{{.Name}}"],
  volumes: ["docker", "volume", "ls", "--format", "{{.Name}}"],
  images: [
    ...["docker", "image", "ls", "--all", "--no-trunc"],
    ...["--format", "{{.Repository}}:{{.Tag}} {{.ID}}"],
  ],
} as const

export type Inventory = Record<keyof typeof LISTS, string[]>

/** Why the set cannot run because something it would make is there already, or undefined. */
export function leftoverWhy(inventory: Inventory): string | undefined {
  const named = [...inventory.containers, ...inventory.networks].filter(
    (name) => MADE.prefixes.some((prefix) => name.startsWith(prefix))
  )
  const volumes = inventory.volumes.filter((name) =>
    (MADE.volumes as readonly string[]).includes(name)
  )
  const images = inventory.images.filter((line) =>
    line.startsWith(`${MADE.images}:`)
  )
  const there = [...named, ...volumes, ...images]
  return there.length === 0
    ? undefined
    : `the stand-in has ${there.sort().join(", ")} already, which the set would make and remove`
}

/** Makes the set's folder and mounts the small filesystem; an earlier run's is unmounted and removed first. */
export function prepareScript(): string {
  return [
    "set -eu",
    `if mountpoint -q ${SMALL}; then umount ${SMALL}; fi`,
    `rm -rf ${ROOT}`,
    `mkdir -p ${SMALL} ${DOCKER_CONFIG} ${READS_BUILDX}`,
    `chmod 700 ${ROOT} ${SMALL}`,
    `mount -t tmpfs -o size=${SMALL_BYTES},mode=0700 ${MOUNT_NAME} ${SMALL}`,
    `if [ -e ${UNPACKED} ]; then echo there; else echo none; fi`,
  ].join("\n")
}

/** Writes the filler beside the runner's folder, on its filesystem. */
export const FILL_SCRIPT = `set -eu\nhead -c ${FILLER_BYTES} /dev/zero > ${FILLER}`

/** Unmounts the small filesystem and removes the set's folder, and the work folders' parent when the set made it. */
export function removeScript(unpackedWasThere: boolean): string {
  return [
    "set -eu",
    `if mountpoint -q ${SMALL}; then umount ${SMALL}; fi`,
    `rm -rf ${ROOT}`,
    ...(unpackedWasThere ? [] : [`rm -rf ${UNPACKED}`]),
  ].join("\n")
}

/** The Docker calls that remove, by name, what the runner made for the set. */
export function removalCalls(tags: readonly string[]): string[][] {
  for (const tag of tags)
    if (!tag.startsWith(`${MADE.images}:`))
      throw new Error(`${tag} is not an image the runner made for the set`)
  return [
    [
      ...["docker", "compose", "-p", `zekno-${APP}`, "down"],
      ...["--remove-orphans", "--timeout", "1"],
    ],
    ["docker", "rm", "--force", "zekno-proxy"],
    ...tags.map((tag) => ["docker", "image", "rm", tag]),
    ["docker", "network", "rm", `zekno-route-${APP}`],
    ["docker", "network", "rm", "zekno-proxy"],
    ["docker", "volume", "rm", ...MADE.volumes],
  ]
}
