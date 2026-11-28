/**
 * Words of feature 016 shared by its parts (specs/016-build-from-source,
 * design/lines.md; tasks T141 to T144, T152, T153, T154): the rows, notes
 * and warnings about the builds of a deploy (B9 to B11, B16 to B18, B20 to
 * B23, B28, B30, D12, D13), the stops of a Compose file written by hand and
 * of a deploy's builds (C8, C9, C17, C21, C21c), the runner's refusals (R11
 * to R14, R12a), what old and new programs say (F1, F4, F4a), the deploy
 * while it runs (D2 to D9, D14 to D17, D19, D20), and what every words file
 * of the feature writes its sentences with. A failed build's words are in
 * build-failed-words.ts, those of status and rollback (G28 to G32, G43, G44)
 * in build-status-words.ts. Each sentence
 * is its row's, word for word, filled in with real values;
 * test/shared/build-words.test.ts, build-deploy-words.test.ts and
 * build-runner-words.test.ts pin each one against lines.md.
 *
 * A command is in backticks where lines.md puts it there: a terminal drops
 * them, plain output prints them. The runner's refusals keep 014's R-lines'
 * form, with no backticks. A sentence is given only names that passed their
 * rule, paths already cleaned, numbers and fixed words. This file imports
 * nothing of zekno's but types, the Docker floors, the sizes and the times.
 */
import type { BuildGroup, LineOf } from "./build-lines"
import { BUILDX_FLOOR, ENGINE_FLOOR, floorShown } from "./docker-floors"
import { freeAndFloor } from "./sizes"
import { limitWords } from "./start-limit"
import { seconds as secondsShown } from "./time"

/** The last sentence of every stop before signing. */
export const NOTHING_SIGNED = "Nothing was signed."

/** Two parts of a refusal, as one text: a terminal draws the first sentence bold and the rest dim below it. */
export const refusal = (first: string, rest: string): string =>
  `${first} ${rest}`

/** A whole number with its thousands apart, as lines.md writes them: `1,204`, `65,536`. */
export const count = (n: number): string =>
  String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",")

/** Names as a sentence lists them: `web`, `web and worker`, `deps, build and runner`. */
export function andList(names: readonly string[]): string {
  if (names.length <= 1) return names.join("")
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)!}`
}

/** A row of a block or of the deploy panel: its label and its value, with a reason drawn dim after it in brackets. */
export type WordsRow = { label: string; value: string; reason?: string }

// B. The summary before signing.

/** The label of B9's row, and of the panel's (B28, D12). */
export const BUILDS_LABEL = "builds"

/** B9 and D12: one build's words, `web and worker, one build with Dockerfile`, or `web with Dockerfile` for a build of one service. */
function buildWords(group: BuildGroup, fresh: boolean): string {
  if (group.services.length > 1 || fresh)
    return `${andList(group.services)}, one ${fresh ? "fresh " : ""}build with ${group.dockerfile}`
  return `${group.services[0]!} with ${group.dockerfile}`
}

/** B9's row, and the panel's `builds` row (B28; D12 for `--fresh`): every build, one after another. */
export const buildsRow = (
  builds: readonly BuildGroup[],
  fresh = false
): WordsRow => ({
  label: BUILDS_LABEL,
  value: builds.map((group) => buildWords(group, fresh)).join(", "),
})

/**
 * B10's rows, `reads     API_URL (a plain variable)`: with one build, one
 * name a row with its reason; with several, a row a build that starts with
 * its service, `web: API_URL`.
 */
export function readsRows(line: LineOf<"B10">): WordsRow[] {
  if (line.reads.length === 1)
    return line.reads[0]!.names.map((name, at) => ({
      label: at === 0 ? "reads" : "",
      value: name,
      reason: "(a plain variable)",
    }))
  return line.reads.map(({ service, names }, at) => ({
    label: at === 0 ? "reads" : "",
    value: `${service}: ${names.join(", ")}`,
  }))
}

/** B11, a note. */
export const B11 = ({ service, port }: LineOf<"B11">): string =>
  `${service} is given PORT=${port}, to match its port. To change both, run \`zekno settings set ${service}.port <port>\`.`

/** B16, a warning after its mark. */
export const B16 = ({ service, name }: LineOf<"B16">): string =>
  `The build of ${service} is not given ${name}: the builder would read that name as a setting of its own.`

/** B17, a warning after its mark. */
export const B17 = ({ service, name }: LineOf<"B17">): string =>
  `The build of ${service} is not given ${name}: zekno reserves that name for itself.`

/** B18, a warning after its mark (step 1, before step 1b ships). */
export const B18 = ({ service, name, app }: LineOf<"B18">): string =>
  `The build of ${service} is not given ${name}: it is a secret of ${app}, and a secret never reaches a build through ARG.`

/** B20, a note: what reaches only the running app. */
export const B20 = ({ service, names }: LineOf<"B20">): string =>
  `${andList(names)} ${names.length === 1 ? "reaches" : "reach"} only the running app, not the build of ${service}. A build reads a plain variable only when the Dockerfile declares it with ARG.`

/** B21, a note. */
export const B21 =
  "This signature does not cover what the build downloads while it runs, such as base images named by tag and packages."

/** B22, a note: the build's network is `none`. */
export const B22 = ({ service }: LineOf<"B22">): string =>
  `The RUN steps of ${service}'s build have no network. The builder still fetches base images, and files that ADD names by URL.`

/** B23, a note: built again because a plain variable it reads changed. */
export const B23 = ({ service, name }: LineOf<"B23">): string =>
  `${name} changed, and the build of ${service} reads it, so ${service} is sent and built again.`

/** B28's second row in the deploy panel: `sends     1,204 files, 18 MB`. */
export const sendsRow = (files: number, size: string): WordsRow => ({
  label: "sends",
  value: `${count(files)} ${files === 1 ? "file" : "files"}, ${size}`,
})

/**
 * B30, a warning after its mark: the server reports an older fresh build of
 * a service than this machine's history, or none, so the history's is signed
 * (plan item 23; contracts/cli.md CL7 step 9).
 */
export const B30 = ({
  server,
  service,
  reported,
  signed,
}: LineOf<"B30">): string =>
  reported === null
    ? `${server} reports no fresh build of ${service}, and this machine's history has one from deploy ${signed}. zekno signs that one.`
    : `${server} reports an older fresh build of ${service} than this machine's history: deploy ${reported}, not deploy ${signed}. zekno signs the one from deploy ${signed}.`

// D. The deploy while it runs.

/** D13, a note: a fresh build. */
export const D13 = ({ service }: LineOf<"D13">): string =>
  `The build of ${service} is fresh: every base image is fetched again, and no cached step is used.`

/** The bytes sent of a total, as D2 and D3 say them: `6 of 18 MB`, in the decimal MB of `shared/sizes.ts`, never more sent than the total. */
function sentOfTotal(sent: number, total: number): string {
  const all = Math.max(1, Math.round(total / 1_000_000))
  return `${Math.min(all, Math.round(Math.max(0, sent) / 1_000_000))} of ${all} MB`
}

/** D2, the live line while the code is sent. */
export const D2 = ({ sent, total }: LineOf<"D2">): string =>
  `sending the code  ${sentOfTotal(sent, total)}`

/** D3, the live line while the pieces the server lacks are sent again in the same run. */
export const D3 = ({ server, sent, total }: LineOf<"D3">): string =>
  `sending what ${server} lacks  ${sentOfTotal(sent, total)}`

/** D5, the live line of a deploy with more than one build: the service first, then the builder's line (D4 is the line alone). */
export const D5 = ({ service, line }: LineOf<"D5">): string =>
  `${service}  ${line}`

/** D6: the server kept the build, so nothing was sent or built. */
export const D6 = ({ service, deploy }: LineOf<"D6">): string =>
  `${service}  reused the build of deploy ${deploy}, nothing sent`

/** D8: how long a deploy took, past one minute in minutes and seconds (`1m 12s`, choice D-d (b)), under it today's form (`48.2s`). */
export function deployTime(ms: number): string {
  if (ms < 60_000) return secondsShown(ms)
  const whole = Math.floor(ms / 1000)
  return `${Math.floor(whole / 60)}m ${whole % 60}s`
}

/** D9, under the result of the first deploy of a settings file zekno wrote: a built service with a port and no domain. */
export const D9 = ({ service, port, server }: LineOf<"D9">): string =>
  `${service} listens on port ${port}, but nothing outside ${server} can reach it yet. Give it a domain with \`zekno domain add <domain>\`, then run \`zekno deploy\` again.`

/** The first sentence of D14 and D20: the runner used no number. */
const NOTHING_RAN = "Nothing of this deploy ran, and it used no deploy number."

/** D14: Ctrl-C during the upload or the wait, or an upload whose connection still fails (written after the approval of 2026-11-27). */
export const D14 = refusal(
  NOTHING_RAN,
  "Run `zekno deploy` again: it sends the code from the start."
)

/** D15, a warning after its mark: Ctrl-C at a terminal while it builds does not stop the build (step 1). */
export const D15 = ({ server, service, deploy }: LineOf<"D15">): string =>
  `Ctrl-C does not stop this deploy: ${server} goes on building ${service}, and starts deploy ${deploy} if the build succeeds. Run \`zekno status\` to see how it ends.`

/** D16: the connection drops while it builds. */
export const D16 = ({ server, service, deploy }: LineOf<"D16">): string =>
  refusal(
    `The connection to ${server} dropped during the build of ${service}.`,
    `${server} goes on with deploy ${deploy}, and starts it if the build succeeds. Run \`zekno status\` to see how it ends.`
  )

/** A whole number of `unit`s, `1 minute`, `26 minutes`. */
const plural = (n: number, unit: string): string =>
  `${n} ${unit}${n === 1 ? "" : "s"}`

/**
 * D19 at a terminal, the live line while zekno waits for another app's
 * build: `4 of 30 minutes`, the time it has built of its limit, worded as
 * 015's B20 words a limit (`limitWords`), in seconds when the limit is not
 * whole minutes.
 */
export function D19Live({ server, app, seconds, limit }: LineOf<"D19">) {
  const built = Math.min(Math.max(0, seconds), limit)
  const of =
    limit % 60 === 0
      ? `${Math.floor(built / 60)} of ${limitWords(limit)}`
      : `${built} of ${limitWords(limit)}`
  return `waiting for ${server} to finish building ${app}  ${of}`
}

/** D19 with no terminal, once when the wait starts: up to the time left of that build's limit, in whole minutes rounded up, in seconds under one. */
export function D19({ server, app, seconds, limit }: LineOf<"D19">): string {
  const left = Math.max(0, limit - seconds)
  const upTo =
    left < 60 ? plural(left, "second") : plural(Math.ceil(left / 60), "minute")
  return `${server} is building ${app}. zekno sent the code of this deploy and waits up to ${upTo} for that build to end.`
}

/** D20: the server still lacks part of the deploy after three rounds of sending it (written after the approval of 2026-11-27). */
export const D20 = ({ server }: LineOf<"D20">): string =>
  refusal(
    `${server} still lacks part of this deploy after zekno sent it three times.`,
    `${NOTHING_RAN} Run \`zekno deploy\` again.`
  )

// C. Stops before signing.

/** C8: a Compose file written by hand asks Docker to build. */
export const C8 = ({ file, service }: LineOf<"C8">): string =>
  refusal(
    `${file} asks Docker to build ${service}.`,
    `zekno builds from a settings file only: run \`zekno settings init\` to start one. ${NOTHING_SIGNED}`
  )

/** C9: a Compose file written by hand names the space reserved for built images. */
export const C9 = ({ file, image }: LineOf<"C9">): string =>
  refusal(
    `${file} names ${image}, a name zekno reserves for the images it builds.`,
    `Use the image's own name. ${NOTHING_SIGNED}`
  )

/** C17: more builds than one deploy can carry; `bound`, core's 8. */
export const C17 = ({ app, count: builds }: LineOf<"C17">, bound: number) =>
  refusal(
    `${app} would build ${builds} images, over the ${bound} one deploy can build.`,
    `Run some services from an image, or build several from one Dockerfile and stage. ${NOTHING_SIGNED}`
  )

/** C21: `--fresh` on a deploy that builds nothing. */
export const C21 = ({ app }: LineOf<"C21">): string =>
  refusal(
    `\`--fresh\` asks for a fresh build, and no service of ${app} is built from source.`,
    "Deploy without it."
  )

/** C21c: an app whose name ends with a hyphen, which an image name cannot (plan item 15 (a)). */
export const C21c = ({ app }: LineOf<"C21c">): string =>
  refusal(
    `The app ${app} cannot be built, since an image name cannot end with a hyphen.`,
    `Deploy it under a name that ends with a letter or a digit, with \`zekno deploy --app <app>\`. ${NOTHING_SIGNED}`
  )

// The runner's refusals, in 014's R-line pattern: the runner answers a fixed word, so most name no app.

/** R11: `pack_mismatch`. */
export const R11 =
  "What this deploy sent to build does not match what it signed. Nothing of it ran. Run zekno deploy again."

/** R12: `docker_too_old`, the engine below its floor, when zekno did not know it before signing. */
export const R12 = `The server's Docker is older than ${floorShown(ENGINE_FLOOR)}, too old to build. Nothing of this deploy ran. Update Docker on that server; zekno doctor shows its version.`

/** R12a: `docker_too_old`, the build plugin below its floor (plan item 11 (a)). */
export const R12a = `The server's Docker build plugin is older than ${BUILDX_FLOOR}, too old to build. Nothing of this deploy ran. Update it on that server; zekno doctor shows its version.`

/** R13: `no_build_plugin`. */
export const R13 =
  "The server's Docker has no build plugin, so it cannot build. Nothing of this deploy ran. Run zekno doctor to see what to install."

/** R14: `low_disk`, to a deploy or to an upload, with the free disk and the floor the runner reports, in bytes, the free disk always shown below the floor. */
export function R14({ server, free, floor }: LineOf<"R14">): string {
  const shown = freeAndFloor(free, floor)
  return `${server} has ${shown.free} of free disk, below the ${shown.floor} a build needs. Nothing of this deploy ran. Free some space on ${server}, then run zekno deploy again.`
}

// F. What old and new programs say, in 015's B10 pattern.

/** The second part of F1: update the runner, then deploy again. */
const updateTheRunner = (server: string): string =>
  `Run \`zekno server update ${server}\`, then run \`zekno deploy\` again. ${NOTHING_SIGNED}`

/** F1: a deploy that builds, to a runner below protocol 6. `version` undefined: a runner run one request at a time, which reports none, so it is left out as B10 of 015 leaves it out. */
export const F1 = ({ server, version }: LineOf<"F1">): string =>
  refusal(
    `The runner on ${server} is ${version === undefined ? "" : `version ${version}, `}too old to build from source.`,
    updateTheRunner(server)
  )

/** F4: the engine below its floor, known before signing. */
export const F4 = ({ server, engine }: LineOf<"F4">): string =>
  refusal(
    `${server} runs Docker ${engine}, and building needs Docker ${floorShown(ENGINE_FLOOR)} or newer.`,
    `Update Docker on ${server}, then run \`zekno deploy\` again. ${NOTHING_SIGNED}`
  )

/** F4a: the build plugin below its floor, known before signing (plan item 11 (a)). */
export const F4a = ({ server, buildx }: LineOf<"F4a">): string =>
  refusal(
    `${server} runs Docker's build plugin ${buildx}, and building needs ${BUILDX_FLOOR} or newer.`,
    `Update Docker's build plugin on ${server}, then run \`zekno deploy\` again. ${NOTHING_SIGNED}`
  )
