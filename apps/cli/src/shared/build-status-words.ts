/**
 * The words of `zekno status` and `zekno rollback` for an app built from
 * source (specs/016-build-from-source, design/lines.md part G; board
 * `BuildStatus`; tasks T147, T153): under a built app's line, each service
 * and how it was built (G28), the record, as the server's word (G29), how
 * the app's latest build ended when it failed (G30), and with no terminal
 * one line a build (G32); then a rollback whose build the server no longer
 * keeps (G43) or whose kept image changed (G44), found by the runner or
 * before signing, and one whose build read a secret set again (G45) or
 * removed (G46) since, found before signing (step 1b; T203); and G47,
 * `pack_missing` to a rollback, or to a deploy, that sends no code; and G48,
 * a build of the app still under way (approved on 2026-12-01); and (step 2,
 * T243) G31, G28 and G29 for a Railpack build's record. Split from
 * build-words.ts by subject. Each sentence is its row's, word for word;
 * test/shared/build-status-words.test.ts and build-forms.test.ts pin each
 * one against lines.md. G30's words for each reason, G43's form for a
 * deploy whose build failed and G47 were approved on 2026-11-30.
 *
 * Forms lines.md has no words for are said as the code says them, each
 * named where it is written: a record whose cache was not used, a record
 * with no base or with several. A record
 * holds only fields core holds to a pattern (CO14); `zekno status` cleans
 * every line it shows all the same.
 */
import type { BuildRecord, BuildReason } from "@workspace/core"

import type { LineOf } from "./build-lines"
import { andList, builtOf, NOTHING_SIGNED, refusal } from "./build-words"
import { clockTime } from "./time"

/**
 * G28: a built service and how it was built, `web  built today 10:28 with
 * Dockerfile`, its time as an app's deploy history says one (`clockTime`),
 * in this machine's time zone; (step 2) G31's form, `with Railpack 0.43.1`,
 * the version the record holds. `zekno status` sets it in by two under the
 * app's line.
 */
export const G28 = (
  { service, built, builder, railpack }: LineOf<"G28">,
  now: Date = new Date()
): string =>
  `${service}  built ${clockTime(built, now)} with ${builder === "railpack" ? `Railpack ${railpack ?? ""}`.trimEnd() : "Dockerfile"}`

/**
 * An image's id as G29 and G32 say it: the first 12 hex digits of its config
 * digest, Docker's short form of an image id. The config digest is the one
 * the record holds whatever Docker's image store (plan.md, "How an image is
 * known again").
 */
export const imageShown = (record: Pick<BuildRecord, "config">): string =>
  record.config.replace(/^sha256:/, "").slice(0, 12)

/** The prefix of an image of Docker Hub's library, as Docker leaves it out. */
const LIBRARY = "docker.io/library/"

/**
 * A base image as G29 names it: by Docker's short name, `docker.io/library/`
 * or `docker.io/` left out as Docker leaves them out, then its digest's first
 * and last four hex digits: `node:22-slim@sha256:4c2e…9a1f`.
 */
export function baseShown(ref: string): string {
  const at = ref.lastIndexOf("@sha256:")
  const name = ref.slice(0, at)
  const hex = ref.slice(at + "@sha256:".length)
  const short =
    name.startsWith(LIBRARY) && !name.slice(LIBRARY.length).includes("/")
      ? name.slice(LIBRARY.length)
      : name.replace(/^docker\.io\//, "")
  return `${short}@sha256:${hex.slice(0, 4)}…${hex.slice(-4)}`
}

/**
 * The bases of a record as G29 says them: `base <image>`. lines.md writes
 * one base; several are said `bases <a>, <b> and <c>`, and none (a build
 * `FROM scratch`, or bases the runner could not learn) leaves the part out,
 * forms with no row.
 */
function basesWords(bases: readonly string[]): string[] {
  if (bases.length === 0) return []
  const shown = bases.map(baseShown)
  return shown.length === 1
    ? [`base ${shown[0]!}`]
    : [`bases ${andList(shown)}`]
}

/**
 * G29: the record, as the server's word, drawn dim under G28: `prod-1 says:
 * image 3f9a1c2b7d4e, Docker 29.8.2 with BuildKit 0.31.1, cache used, base
 * node:22-slim@sha256:4c2e…9a1f`. A build whose cache was not used leaves
 * `cache used` out, a form with no row.
 */
export function G29({ server, record }: LineOf<"G29">): string {
  const said = [
    `image ${imageShown(record)}`,
    `Docker ${record.docker.engine} with BuildKit ${record.docker.buildkit}`,
    ...(record.cache ? ["cache used"] : []),
    ...basesWords(record.bases),
    ...(record.reader.kind === "railpack"
      ? [`built by Railpack's image ${frontendShown(record.reader.frontend)}`]
      : []),
  ]
  return `${server} says: ${said.join(", ")}`
}

/**
 * G31 (step 2): the digest of the Railpack image a build was made with, as
 * the row writes it, its first four hex digits: `sha256:1f0b…`. Said after
 * G29's other parts, which the row's `…` stands for.
 */
const frontendShown = (digest: string): string =>
  `sha256:${digest.replace(/^sha256:/, "").slice(0, 4)}…`

/**
 * How a build ended, as G30 says it after `build failed:`, for each reason
 * the runner gives (lines.md, "Written on 2026-11-28", approved on
 * 2026-11-30, beside the two approved before). A dropped connection never
 * ends a build, so it has no line (approved on 2026-12-01).
 */
const ENDED_WORDS: Record<LineOf<"G30">["ended"], string> = {
  step_failed: "a step failed",
  out_of_memory: "out of memory",
  out_of_disk: "out of disk",
  time_limit: "the time limit",
  wrong_processor: "built for another processor",
  cache_used: "a fresh build used the cache",
  team_changed: "the team list changed",
  runner_restarted: "the runner restarted",
  reserved_image: "it named an image built for another app",
}

/**
 * G30's two parts, as a terminal draws them: the deploy in the text colour,
 * then how it ended after a red `✖`.
 */
export const G30Parts = ({
  deploy,
  ended,
}: LineOf<"G30">): { deploy: string; ended: string } => ({
  deploy: `deploy ${deploy}`,
  ended: `build failed: ${ENDED_WORDS[ended]}`,
})

/**
 * G30: how the app's latest build ended, `deploy 8  ✖ build failed: out of
 * memory`, or `… the runner restarted` (written after the approval of
 * 2026-11-27), which `zekno status` sets in by two under the app.
 */
export function G30(line: LineOf<"G30">): string {
  const parts = G30Parts(line)
  return `${parts.deploy}  ✖ ${parts.ended}`
}

/** What G48 says of each phase after its `●` (approved on 2026-12-01). */
const PHASE_WORDS: Record<LineOf<"G48">["phase"], string> = {
  building: "building",
  stopping: "stopping its build",
  starting: "starting after its build",
}

/**
 * G48's parts, as a terminal draws them: the deploy in the text colour, the
 * phase after a `●`, then, while it builds, the time it has built of its
 * limit as D19's live line words it (`builtOf`); none in the other phases.
 */
export function G48Parts({ deploy, seconds, limit, phase }: LineOf<"G48">): {
  deploy: string
  phase: string
  time?: string
} {
  const said = { deploy: `deploy ${deploy}`, phase: PHASE_WORDS[phase] }
  return phase === "building"
    ? { ...said, time: builtOf(seconds, limit) }
    : said
}

/**
 * G48 (found beside the list, approved on 2026-12-01): a build of the app
 * still under way, `deploy 7  ● building  4 of 30 minutes`, which `zekno
 * status` sets in by two under the app, after G28 to G30.
 */
export function G48(line: LineOf<"G48">): string {
  const { deploy, phase, time } = G48Parts(line)
  return `${deploy}  ● ${phase}${time === undefined ? "" : `  ${time}`}`
}

/**
 * G32 with no terminal, a build of the deploy that runs: `build`, the app,
 * the service, the deploy, `built`, then the builder, the time, the image,
 * Docker's version and `cached`, tab-separated, as 015's `domain` lines are.
 * `service` is empty for a build this machine's history names no service
 * of; a build whose cache was not used has an empty last field. Both are
 * forms with no row. Each value is one that passed its rule or a record's
 * field; the caller cleans them.
 */
export const G32Built = (input: {
  app: string
  service: string
  deploy: number
  record: BuildRecord
}): string =>
  [
    "build",
    input.app,
    input.service,
    String(input.deploy),
    "built",
    input.record.builder,
    input.record.built,
    imageShown(input.record),
    input.record.docker.engine,
    input.record.cache ? "cached" : "",
  ].join("\t")

/** G32 with no terminal, the latest build that failed: `build`, the app, the service, the deploy, `failed` and the runner's reason, as `--json` names it. */
export const G32Failed = (input: {
  app: string
  service: string
  deploy: number
  reason: BuildReason
}): string =>
  [
    "build",
    input.app,
    input.service,
    String(input.deploy),
    "failed",
    input.reason,
  ].join("\t")

/**
 * G32 with no terminal, a build still under way (G48, approved on
 * 2026-12-01): `build`, the app, the service, the deploy, the phase, then
 * the seconds and the limit as the runner gives them.
 */
export const G32Building = (
  input: { app: string; service: string } & LineOf<"G48">
): string =>
  [
    "build",
    input.app,
    input.service,
    String(input.deploy),
    input.phase,
    String(input.seconds),
    String(input.limit),
  ].join("\t")

/** The way back, found before signing and by the runner, as G45 words it. */
const GO_BACK = "To go back to it, deploy that code again from a checkout."

/**
 * The second part of G43 and G44: found by the runner, 014's `Nothing of it
 * ran.` for a rollback first; found before signing (written after the
 * approval of 2026-11-27), `Nothing was signed.` last.
 */
const AFTER = {
  runner: `Nothing of this rollback ran. ${GO_BACK}`,
  before_signing: `${GO_BACK} ${NOTHING_SIGNED}`,
} as const

/**
 * G43: the server no longer keeps the build of the deploy rolled back to
 * (`pack_missing` with `gone`, or `builds` with `check`); for a deploy whose
 * build failed, which never made an image, its form of 2026-11-28.
 */
export const G43 = ({ server, deploy, found, failed }: LineOf<"G43">) =>
  refusal(
    failed === true
      ? `The build of deploy ${deploy} failed, so ${server} never kept an image of it.`
      : `${server} no longer keeps the build of deploy ${deploy}.`,
    AFTER[found]
  )

/** G44: the kept image's name now leads to another image (`changed`, from the runner or from `builds` with `check`). */
export const G44 = ({ server, deploy, found }: LineOf<"G44">): string =>
  refusal(
    `The image ${server} kept for deploy ${deploy} has changed since it was built, so ${server} will not run it.`,
    AFTER[found]
  )

/**
 * G47: `pack_missing` to a rollback that names no image of the builds it
 * signed (it asks for pieces, which a rollback never sends), or to a deploy
 * that signed no build (approved on 2026-11-30).
 */
export const G47 = ({ server, to }: LineOf<"G47">): string =>
  to === "rollback"
    ? refusal(
        `${server} asked for the code of a build, and a rollback sends no code.`,
        AFTER.runner
      )
    : refusal(
        `${server} asked for code to build, and this deploy builds nothing.`,
        "Nothing of it ran. Run zekno status to compare its version with this zekno's."
      )

/** G45 (step 1b): the build rolled back to read a secret set again since, found before signing. */
export const G45 = ({ secret, deploy, app, server }: LineOf<"G45">): string =>
  refusal(
    `${secret} was set again after deploy ${deploy} of ${app} was built, so ${server} cannot reuse that build.`,
    AFTER.before_signing
  )

/** G46 (step 1b): the same, a secret removed since, worded as G45. */
export const G46 = ({ secret, deploy, app, server }: LineOf<"G46">): string =>
  refusal(
    `${secret} was removed after deploy ${deploy} of ${app} was built, so ${server} cannot reuse that build.`,
    AFTER.before_signing
  )
