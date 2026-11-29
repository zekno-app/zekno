/**
 * What the proofs of rollback, plain variables, doctor and the older engines
 * read and change in the Linux stand-in (specs/016-build-from-source, T170
 * to T173), beside `linux-proof-stand-in.ts`. Every command runs in the
 * stand-in through `inStandIn` (`docker exec -i <stand-in> …`, by
 * `host-docker.ts`), never on this machine's Docker.
 *
 * - `askBuilder`: the runner's own answer to `builder` with `usage`, asked
 *   on a session of the runner zekno reaches over SSH (root, its own
 *   folders), so a proof can compare the doctor's rows with their words for
 *   the very figures the runner gave.
 * - `doctorRows`: the rows `zekno doctor --json` gave one server.
 * - `readsSentence`: B10 as plain output says it (B29), made by the
 *   summary's own words.
 * - The work folders' parent on a small tmpfs (`mountSmallScript`), so the
 *   runner reports free disk below the floor and the doctor says G38, as
 *   the runner's real-build set holds its folder on a small filesystem.
 * - A build plugin below the floor (`oldBuildxScript`, T172). No engine of
 *   pins.json pairs an engine at the floor with a buildx below 0.34.1, so a
 *   proof places a script that answers Docker's plugin metadata and
 *   `docker buildx version` with an older version, and nothing else: what
 *   the runner reads before it refuses (`builder/facts.ts`). It is removed
 *   afterwards.
 * - The processor an image was built for, and the one the job's machine has
 *   on GitHub (T173).
 * - Step 1b's proof (T206): the fixture `dockerfile-web` with check L12's
 *   step, which mounts a build secret and prints only whether its SHA-256 is
 *   the one given (`secretWebDockerfile`), and what that step printed among
 *   a deploy's `remote:` lines (`secretRead`).
 */
import {
  LIMITS,
  type RunnerBuilder,
  RunnerBuilderSchema,
} from "@workspace/core"

import type { InStandIn } from "../../../runner/test/support/linux-server/build-runs/rb7"
import { jobNamed } from "../../../runner/test/support/linux-server/jobs/jobs"
import {
  type Arch,
  archOf,
  framesOf,
  requestLine,
  STAND_IN_PATH,
} from "../../../runner/test/support/real-build"
import { readingDockerfile } from "../../../runner/test/support/linux-server/checks/secret-checks"
import { stepReadWords } from "../../../runner/test/support/linux-server/checks/secret-runner"
import { must } from "../../../runner/test/support/real-build-calls"
import { buildSummaryOf } from "../../src/shared/build-summary"
import { REMOTE_MARK } from "../../src/ui/types"
import { RUNNER_PATH } from "./linux-proof"
import { RUNNER_UNPACKED } from "./linux-proof-stand-in"

const MINUTE = 60_000
const VERSION = /^\d+\.\d+\.\d+$/

/** The runner zekno reaches over SSH, on a session of its own: root, its own folders, nothing of the stand-in's shell. */
export const runnerSession = (): string[] => [
  ...["env", "-i", `PATH=${STAND_IN_PATH}`, "HOME=/root"],
  RUNNER_PATH,
  "session",
]

/** What the proof's runner answers `builder` with `usage`, as `zekno doctor` asks it (RB17). */
export async function askBuilder(run: InStandIn): Promise<RunnerBuilder> {
  const answer = await run(runnerSession(), {
    stdin: { text: requestLine("builder", { usage: true }) },
    timeoutMs: 2 * MINUTE,
  })
  const result = framesOf(answer.stdout).results[0]
  const parsed = RunnerBuilderSchema.safeParse(result)
  if (!parsed.success)
    throw new Error(
      `the runner's builder answered ${JSON.stringify(result ?? answer.stderr.slice(0, 200))}`
    )
  return parsed.data
}

/** The stand-in's engine as `docker version` gives it, and its processor in Go's words. */
export async function engineOf(
  run: InStandIn
): Promise<{ engine: string; arch: Arch }> {
  const version = await must(run, [
    ...["docker", "version", "--format"],
    "{{.Server.Version}}",
  ])
  const uname = await must(run, ["uname", "-m"])
  return {
    engine: version.stdout.trim().replace(/^v/, ""),
    arch: archOf(uname.stdout),
  }
}

export type DoctorRow = {
  readonly check: string
  readonly result: string
  readonly detail?: string
  readonly next?: string
}

/** The rows `zekno doctor --json` printed for the server `server`, by check; a report without it throws. */
export function doctorRows(
  json: string,
  server: string
): Map<string, DoctorRow> {
  const report = JSON.parse(json) as {
    servers?: { name: string; checks: DoctorRow[] }[]
  }
  const found = report.servers?.find((each) => each.name === server)
  if (found === undefined)
    throw new Error(`zekno doctor --json named no server ${server}`)
  return new Map(found.checks.map((row) => [row.check, row]))
}

/** B10 as plain output says it, among B29's sentences: what the build of `service` reads. */
export function readsSentence(
  service: string,
  names: readonly string[]
): string {
  const [line] = buildSummaryOf({
    folders: [],
    rows: [{ id: "B10", reads: [{ service, names: [...names] }] }],
    warnings: [],
    notes: [],
    panel: [],
    said: [],
  }).plain
  if (line === undefined) throw new Error("B10 gave no sentence")
  return line
}

/** What made each layer of an image, as `docker history` prints it whole. */
export async function historyOf(
  run: InStandIn,
  image: string
): Promise<string[]> {
  const answer = await must(run, [
    ...["docker", "history", "--no-trunc", "--format", "{{.CreatedBy}}"],
    image,
  ])
  return answer.stdout.split("\n").filter((line) => line.trim() !== "")
}

/** The processor an image is for, as Docker names it: `amd64` or `arm64`. */
export async function imageArch(
  run: InStandIn,
  image: string
): Promise<string> {
  const answer = await must(run, [
    ...["docker", "image", "inspect", "--format", "{{.Architecture}}"],
    image,
  ])
  return answer.stdout.trim()
}

/** The image a container runs, as Compose named it. */
export async function containerImage(
  run: InStandIn,
  container: string
): Promise<string> {
  const answer = await must(run, [
    ...["docker", "inspect", "--format", "{{.Config.Image}}"],
    container,
  ])
  return answer.stdout.trim()
}

/**
 * The processor of the machine run-checks.ts runs the job on, on GitHub
 * only: `arm64` for `ubuntu-24.04-arm`, else `amd64`. Undefined by hand and
 * on the Mac, whose stand-in is ARM64 whatever job it stands for.
 */
export function jobArch(
  env: Readonly<Record<string, string | undefined>> = process.env
): Arch | undefined {
  const name = env.ZEKNO_CHECK_JOB
  if (env.GITHUB_ACTIONS !== "true" || name === undefined || name === "")
    return undefined
  return jobNamed(name).runsOn.endsWith("-arm") ? "arm64" : "amd64"
}

/** The labels a Dockerfile proof records under: B4's proof part, or in job `arm64` B1's Dockerfile part and B4's ARM64 part. */
export function proofLabels(
  env: Readonly<Record<string, string | undefined>> = process.env
): string[] {
  return env.ZEKNO_CHECK_JOB === "arm64"
    ? ["B1 (Dockerfile part)", "B4 (ARM64 part)"]
    : ["B4 (proof part)"]
}

/** The tmpfs a proof mounts on the work folders' parent: half the disk floor, so the least free disk the runner reads is below it. */
export const SMALL_DISK = {
  name: "zekno-check-proof-small",
  bytes: LIMITS.diskFloorBytes / 2,
} as const

/** Mounts the small tmpfs on the work folders' parent, mode 700 as the runner makes it; one there already is refused. */
export function mountSmallScript(): string {
  return [
    "set -eu",
    `if mountpoint -q ${RUNNER_UNPACKED}; then echo "${RUNNER_UNPACKED} is a mount point already" >&2; exit 1; fi`,
    `mkdir -p ${RUNNER_UNPACKED}`,
    `mount -t tmpfs -o size=${SMALL_DISK.bytes},mode=0700 ${SMALL_DISK.name} ${RUNNER_UNPACKED}`,
  ].join("\n")
}

/** Unmounts it, and only it: a mount of another name there is left. */
export function unmountSmallScript(): string {
  return [
    "set -eu",
    `if grep -q "^${SMALL_DISK.name} ${RUNNER_UNPACKED} " /proc/mounts; then umount ${RUNNER_UNPACKED}; fi`,
  ].join("\n")
}

/** Where a proof puts its build plugin below the floor: a folder Docker's client reads plugins from, which no engine package fills. */
export const OLD_BUILDX = "/usr/local/lib/docker/cli-plugins/docker-buildx"

/**
 * The build plugin below the floor (T172): Docker's plugin metadata, and
 * `docker buildx version` in buildx's own form with `version`; anything else
 * fails, so nothing builds with it.
 */
export function oldBuildxScript(version: string): string {
  if (!VERSION.test(version))
    throw new Error(`${JSON.stringify(version)} is not a version`)
  const metadata = JSON.stringify({
    SchemaVersion: "0.1.0",
    Vendor: "zekno check",
    Version: `v${version}`,
    ShortDescription: "A build plugin below the floor, for a check",
  })
  return [
    "#!/bin/sh",
    "# zekno's proof (T172): a build plugin below the floor, which answers only its metadata and its version.",
    'case "$1" in',
    "docker-cli-plugin-metadata)",
    `  printf '%s\\n' '${metadata}'`,
    "  exit 0",
    "  ;;",
    "buildx)",
    '  if [ "${2:-}" = version ]; then',
    `    printf '%s\\n' 'github.com/docker/buildx v${version} zekno-check'`,
    "    exit 0",
    "  fi",
    `  echo "the proof's build plugin answers only version" >&2`,
    "  exit 1",
    "  ;;",
    "esac",
    "exit 1",
    "",
  ].join("\n")
}

/** Puts the script given on standard input at `OLD_BUILDX`, mode 755; a plugin there already is refused. */
export function placeOldBuildxScript(): string {
  return [
    "set -eu",
    `if [ -e ${OLD_BUILDX} ]; then echo "${OLD_BUILDX} is there already" >&2; exit 1; fi`,
    `mkdir -p ${OLD_BUILDX.slice(0, OLD_BUILDX.lastIndexOf("/"))}`,
    `cat > ${OLD_BUILDX}.part`,
    `chmod 0755 ${OLD_BUILDX}.part`,
    `mv -f ${OLD_BUILDX}.part ${OLD_BUILDX}`,
  ].join("\n")
}

/** Removes it, and its folders when they hold nothing else. */
export function removeOldBuildxScript(): string {
  return [
    "set -eu",
    `rm -f ${OLD_BUILDX} ${OLD_BUILDX}.part`,
    "rmdir /usr/local/lib/docker/cli-plugins /usr/local/lib/docker 2> /dev/null || :",
  ].join("\n")
}

/**
 * Step 1b's proof (T206): `dockerfile-web`'s Dockerfile from `base` (by
 * digest) with check L12's step first, which mounts the build secret `name`
 * and prints only whether its SHA-256 is `sha` (`readingDockerfile`). No
 * line holds the value. `token`, the run's own, keeps any earlier run's
 * cached step from standing in for it.
 */
export function secretWebDockerfile(
  base: string,
  name: string,
  sha: string,
  token: string
): string {
  return `${readingDockerfile(base, name, sha, token)}COPY . /app\nCMD ["/bin/sh", "/app/start.sh"]\n`
}

/** What check L12's step printed, read from a deploy's `remote:` builder lines (`#7 0.21 <text>`), in its check's words. */
export function secretRead(err: readonly string[]): string {
  const mark = `${REMOTE_MARK} `
  return stepReadWords(
    err
      .filter((line) => line.startsWith(mark))
      .map((line) => line.slice(mark.length))
  )
}
