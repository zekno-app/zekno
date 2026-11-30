/**
 * The words of `zekno doctor`'s lines (specs/006-cli-small-features,
 * contracts/doctor.md): the label of each line, its sentences by their ids,
 * and the making of a line from them, its words cleaned. Split from
 * ops/doctor.ts with no change of behaviour (specs/016-build-from-source,
 * contracts/cli.md CL14); doctor.ts re-exports what is imported from it.
 */
import type { Arch } from "@workspace/core"

import { PROXY_LABEL } from "../domains/words"
import { sanitize } from "../server/sanitize"
import { archWords } from "../shared/build-failed-words"
import { BUILDX_FLOOR, ENGINE_FLOOR, floorShown } from "../shared/docker-floors"
import { freeAndFloor, freeGigabytes, gigabytes } from "../shared/sizes"
import { CLI_VERSION } from "../version/version"
import type { CheckId, CheckLine, CheckResult } from "./doctor"

/** The label of each line, as mock-up 5 draws it. */
export const LABELS: Record<CheckId, string> = {
  zekno: "zekno",
  key: "Key",
  profile: "Profile",
  folder: "This folder",
  reachable: "Reachable",
  docker: "Docker",
  runner: "Runner",
  proxy: PROXY_LABEL,
  // The build rows' labels, as lines.md's G33 to G39a and the board `BuildStatus` give them (specs/016-build-from-source).
  builds: "Builds",
  build_disk: "Build disk",
  memory: "Memory",
  build_records: "Build records",
  disk: "Disk",
  // Step 2's rows, as G40 and G50 give their labels (lines.md, "Written on 2026-12-01, step 2").
  railpack: "Railpack",
  mise: "mise",
  image_store: "Image store",
}

// The sentences of contracts/doctor.md. Those the mock-up shows are approved; the rest need approval (research Q4).

/** D1 (mock-up). */
export const zeknoDetail = (carried: string): string =>
  `${CLI_VERSION}, installs runner ${carried}`
/** D2. */
export const noChecksum = (carried: string): string =>
  `This build holds no checksum for runner ${carried}, so it cannot install a runner`
export const KEY_GOOD = "in your system keychain"
/** D3, D4. */
export const NO_TEAM = "no team on this machine"
export const MAKE_TEAM = "Run zekno deploy in a project folder, or zekno init"
/** D5, D6. */
export const KEYCHAIN_UNREADABLE = "the system keychain could not be read"
export const UNLOCK_KEYCHAIN =
  "Unlock the keychain, or let zekno read it, and run zekno doctor again"
/** D7, D8. */
export const KEY_MISSING = "not in the system keychain"
export const RESTORE_KEYCHAIN =
  "Restore the keychain from a backup: the key is kept nowhere else"
/** D9, D10. */
export const KEY_FORM = "the keychain entry is not in a form this zekno reads"
export const OLDER_ZEKNO = "Use the zekno that made this key, or a newer one"
export const profileGood = (version: number): string =>
  `verified, team list v${version}`
/** D11, D12, D13. */
export const PROFILE_UNREADABLE = "profile.json cannot be read"
export const NOT_VERIFIED = "could not be verified"
export const restoreProfile = (folder: string): string =>
  `Restore ${folder} from a copy you trust: zekno does not repair it`
/** D14 (mock-up), D15. */
export const folderGood = (
  app: string,
  server: string,
  compose: string
): string => `linked to ${app} on ${server}, ${compose} is readable`
export const NOT_LINKED = "not linked, compose.yaml is readable"
/** D16, D17. */
export const notUsedYet = (
  app: string,
  server: string,
  member: string
): string => `linked to ${app} on ${server} by ${member}, not used here yet`
export const LINK_HERE = "Run zekno link here to use it"
/** D18, D19. */
export const NOT_SIGNED = "zekno.json is not signed by your team"
export const LINK_YOURSELF =
  "Run zekno link --app <name> --server <name> --force to link this folder yourself"
/** D20, D21. */
export const notConnected = (server: string): string =>
  `zekno.json names ${server}, which is not connected here`
export const CONNECT_OR_LINK =
  "Connect it, or link this folder again with zekno link --force"
/** D22 (its next step, D23, is the sentence `findProject` gave). */
export const LINK_UNUSABLE = "zekno.json cannot be used"
/** D24 (its next step, D25, is the sentence `readCompose` gave). */
export const composeUnreadable = (link?: {
  app: string
  server: string
  compose: string
}): string =>
  link
    ? `linked to ${link.app} on ${link.server}, ${link.compose} cannot be read`
    : "compose.yaml cannot be read"
export const OVER_SSH = "over SSH"
export const ON_THIS_MACHINE = "on this machine"
/** The mock-up's words for a server where SSH would have asked, and where it can. */
export const NEEDS_ANSWER = "SSH needs an answer"
export const answerInApp = (server: string): string =>
  `Open zekno and press enter on ${server}`
/** D26, D27, D28, D29. */
export const UNREACHABLE = "could not be reached over SSH"
export const NO_ANSWER = "did not answer within 20 seconds"
export const NOT_EXPECTED = "answered, but not as zekno expects"
export const checkWith = (destination: string): string =>
  `Check with: ssh ${destination} true`
// D30 and D31, which only the interfaces draw, are `doctorCounts` and `SERVERS_SKIPPED` in ui/types.ts.
/** D32, D33. */
export const quietLogin = (server: string): string =>
  `Check that the login shell on ${server} prints nothing of its own`
export const NO_COMPOSE = "not found with Compose"
export const installDocker = (server: string): string =>
  `Install Docker with its Compose plugin on ${server}`
export const composeDetail = (version: string | undefined): string =>
  version === undefined ? "Compose, version not reported" : `Compose ${version}`
/** D34 (mock-up) and its next step (mock-up); D35. */
export const runnerOlder = (found: string, carried: string): string =>
  `${found}, older than this zekno's ${carried}`
export const updateRunner = (server: string): string =>
  `Run zekno server update ${server}`
export const noVersionReported = (carried: string): string =>
  `does not report its version, older than this zekno's ${carried}`
/** D36, D36n, D37, D38. */
export const runnerNewer = (found: string, carried: string): string =>
  `${found}, newer than this zekno's ${carried}`
export const MATCH_ZEKNO = "Update zekno to match it"
export const runnerNewerProtocol = (found: string, carried: string): string =>
  `${found}, newer than this zekno's ${carried}, and speaks a newer protocol`
export const updateZekno = (server: string): string =>
  `Update zekno before you deploy to ${server}`
/** D39, D40. */
export const runnerMissing = (path: string): string => `not found at ${path}`
export const PUT_RUNNER_BACK =
  "Put the runner back at that path, as apps/runner/README.md describes"
/** D41, D42. */
export const otherServer = (server: string): string =>
  `answered as a different server than the one connected as ${server}`
export const checkDestination = (destination: string, server: string): string =>
  `Check that ${destination} is the server you added as ${server}`
/** D44 (D43 is the session's own sentence, `sessionSentence`). */
export const replaceRunner = (server: string): string =>
  `Run zekno server update ${server} to replace it`
/** D45, D46, D47, D48. */
export const SPACE_UNKNOWN = "free space could not be read"
export const freeSpace = (server: string): string =>
  `Free some space on ${server} before the next deploy`
export const checkSpace = (destination: string): string =>
  `Check with: ssh ${destination} df -Pk`
export const freeForUpdate = (server: string): string =>
  `Free some space on ${server}: updating the runner needs 256 MiB`
/** D49, as the detail of both the Runner and the Disk lines, and its next step. */
export const NO_HOME = "the user zekno logs in as has no home folder"
export const LOG_IN_WITH_HOME = "Log in as a user with a home folder"
/**
 * The next step for a runner on this machine that did not answer as it
 * should: `zekno server update` has nothing to update there, so it points at
 * the command that says why. Not in contracts/doctor.md: needs approval.
 */
export const seeWhyHere = (server: string): string =>
  `Run zekno status --server ${server} to see why`

/**
 * G34a of specs/016-build-from-source/design/lines.md (tasks T154; plan item
 * 11 (a), as check L2 settled it on 2026-11-28): the `Builds` line's detail
 * when the build plugin is below its floor, and its next step. The line
 * itself comes with the doctor's build rows (tasks T136, T147).
 */
export const buildPluginOld = (buildx: string): string =>
  `build plugin ${buildx}, older than the ${BUILDX_FLOOR} building needs`
export const updateBuildPlugin = (server: string): string =>
  `Update Docker's build plugin (docker-buildx-plugin) on ${server}`

/**
 * G39a (tasks T153; plan items 23 and 28 (b), written after the approval of
 * 2026-11-27): the `Build records` line's detail, the records of stopped
 * builds that still run in Docker (`stale`), `2 still run …` for more than
 * one, and its next step.
 */
export const staleRecords = (count: number): string =>
  `${count} ${count === 1 ? "still runs" : "still run"} in Docker after its build was stopped`
export const STALE_RECORDS_NEXT =
  "The runner tries again to remove it at each deploy"

/**
 * G40 (step 2; its mise row of 2026-12-01, pick 1; T243): this machine's
 * kept copy of Railpack or mise, `0.43.1, checksum verified`; changed on
 * disk since it was fetched, with its next step; not fetched, drawn dim in
 * the form of a row not checked, with its next step.
 */
export const keptVerified = (version: string): string =>
  `${version}, checksum verified`
export const keptChanged = (version: string): string =>
  `${version} changed since it was fetched`
export const FETCHED_AGAIN =
  "zekno fetches it again at the next deploy that needs it"
export const NOT_FETCHED = "not fetched on this machine"
export const FETCHED_FIRST =
  "zekno fetches it at the first deploy that needs it"

/**
 * G50 (step 2, pick 7; T243): the image store a server's runner reports,
 * with `--builds`: containerd, or another, a warning with its next step.
 */
export const STORE_CONTAINERD = "containerd, which Railpack builds need"
export const STORE_OTHER = "not containerd, which Railpack builds need"
export const turnOnContainerd = (server: string): string =>
  `Turn on the containerd image store in ${server}'s Docker to build with Railpack`

// The other build rows of specs/016-build-from-source/design/lines.md, G33 to G39 (tasks T147; board `BuildStatus`):
// each row's detail and its next step. Sizes in decimal GB, as the Disk line says them.

/** Docker by its version, or by its name alone when the runner could not read the version, a form with no row. */
const dockerNamed = (engine: string): string =>
  engine === "" ? "Docker" : `Docker ${engine}`

/**
 * G33: it can build, `Docker 29.8.2 with its build plugin, x86-64`. A
 * processor the runner reports as `other` has no word in lines.md, so it
 * is left out, a form with no row.
 */
export const canBuild = (engine: string, arch: Arch): string =>
  `${dockerNamed(engine)} with its build plugin${arch === "other" ? "" : `, ${archWords(arch)}`}`

/**
 * G34: Docker is too old, `Docker 28.5, older than the 29.5 building
 * needs`, the engine's version as the runner reports it. With no version
 * read, it is left out with its comma, as F1 leaves out a version it does
 * not know, a form with no row.
 */
export const dockerOld = (engine: string): string =>
  `${dockerNamed(engine)}${engine === "" ? "" : ","} older than the ${floorShown(ENGINE_FLOOR)} building needs`
export const updateDocker = (server: string): string =>
  `Update Docker on ${server}`

/** G34 on a server with no Docker at all (`no_docker`), and its next step (its form of 2026-11-28, approved on 2026-11-30). */
export const NO_DOCKER = "no Docker found"
export const installDockerEngine = (server: string): string =>
  `Install Docker Engine ${floorShown(ENGINE_FLOOR)} or later on ${server}`

/** G35: no build plugin, and its next step. */
export const NO_BUILD_PLUGIN = "Docker has no build plugin"
export const installBuildPlugin = (server: string): string =>
  `Install Docker's build plugin (docker-buildx-plugin) on ${server}`

/**
 * G36: a runner that does not build, `runner 0.1.1 does not build`; its
 * next step is D34's, `updateRunner`. A runner that reports no version is
 * named without one, as F1 names it, a form with no row.
 */
export const runnerDoesNotBuild = (version: string | undefined): string =>
  version === undefined
    ? "runner does not build"
    : `runner ${version} does not build`

/**
 * G37: what Zekno's builds take, `6 GB in built images and build cache`;
 * under 1 GB in MB, as the Disk line says a size under 1 GB, and nothing as
 * `0 MB`, forms with no row.
 */
export function buildDisk(bytes: number): string {
  const size = bytes >= 1e9 ? gigabytes(bytes) : `${Math.round(bytes / 1e6)} MB`
  return `${size} in built images and build cache`
}

/**
 * G38: free disk below the floor a build needs, `1 GB free, below the 3 GB
 * a build needs`, the free disk and the floor as R14 says them, so the free
 * disk always reads below the floor; and its next step, which names the
 * next build where today's Disk line names the next deploy.
 */
export function diskBelowFloor(free: number, floor: number): string {
  const shown = freeAndFloor(free, floor)
  return `${shown.free} free, below the ${shown.floor} a build needs`
}
export const freeSpaceToBuild = (server: string): string =>
  `Free some space on ${server} before the next build`

/**
 * G39, choice G-c (B): the server's memory, `4 GB`; below `bound`, `1 GB,
 * less than 2 GB`, the memory to one place, rounded down as R14 says free
 * disk, so it always reads below the bound; and its next step.
 */
export const memoryShown = (memory: number): string => gigabytes(memory)
export const memoryLow = (memory: number, bound: number): string =>
  `${freeGigabytes(memory)}, less than ${gigabytes(bound)}`
export const moreMemory = (server: string): string =>
  `Give ${server} more memory or swap space before it builds`

/** A size of free space as a person reads it: `133 GB`, `102 MB`. */
export function freeText(kib: number): string {
  const bytes = kib * 1024
  return bytes >= 1e9
    ? `${Math.round(bytes / 1e9)} GB`
    : `${Math.max(1, Math.round(bytes / 1e6))} MB`
}

/**
 * D43: what a session that failed said, cut at its first full stop and
 * without it, for the Runner line. Its "The runner" goes, since the line's
 * label says it: `did not answer as expected`.
 */
export function sessionSentence(error: unknown): string {
  const said =
    error instanceof Error && error.message
      ? error.message
      : "did not answer as expected."
  const end = said.search(/\.(\s|$)/)
  const first = end === -1 ? said : said.slice(0, end)
  return first.replace(/^The runner (on that server )?/, "")
}

/** One line, its words cleaned: a few of them came from a server or a file. */
function line(
  check: CheckId,
  result: Exclude<CheckResult, "not checked">,
  detail: string,
  next?: string
): CheckLine {
  return {
    check,
    label: LABELS[check],
    result,
    detail: sanitize(detail),
    ...(next === undefined ? {} : { next: sanitize(next) }),
  }
}
export const good = (check: CheckId, detail: string) =>
  line(check, "good", detail)
export const warning = (check: CheckId, detail: string, next: string) =>
  line(check, "warning", detail, next)
export const problem = (check: CheckId, detail: string, next: string) =>
  line(check, "problem", detail, next)
export const notChecked = (check: CheckId): CheckLine => ({
  check,
  label: LABELS[check],
  result: "not checked",
  detail: "",
})
