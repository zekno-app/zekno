/**
 * What Railpack's lines on this machine say (specs/016-build-from-source,
 * design/lines.md part I, and its section "Written on 2026-12-01, step 2",
 * whose rows were approved as written that night under "finish step 2 for
 * me"; contracts/cli.md CL10): each sentence its row's, word for word, with
 * real values. test/railpack/words.test.ts pins each one against lines.md.
 *
 * A refusal is its two parts as one text: a terminal draws the first
 * sentence bold and the rest dim, plain output prints it on one line. A
 * warning and a fetch line are given without their mark (`!`, `✔`), which
 * the interface draws. The paths in I32, I33 and I40 are the ones zekno
 * fixes, never one read from the folder sent, so they are never shortened;
 * the reason in I24 and the image in I25 were cleaned by the logic that read
 * them. The forms group C of that section wrote that night (T243 to T245):
 * I24 with no reason and for a Railpack that could not be started; I25 at a
 * first deploy and for a plan that names no image; I40; and I7 from the
 * info file Railpack writes (info.ts).
 */
import { LIMITS } from "@workspace/core"

import { count, NOTHING_SIGNED, refusal } from "../shared/build-words"
import { megabytes } from "../shared/sizes"
import { limitWords } from "../shared/start-limit"
import type { RailpackInfo } from "./info"
import type { Program, RailpackLine, RailpackLineOf } from "./lines"
import { MISE_FOLDER } from "./release"

/** Each program by its name as the rows write it, and its release's. */
const NAMES: Readonly<Record<Program, { name: string; release: string }>> = {
  railpack: { name: "Railpack", release: "Railpack's release" },
  mise: { name: "mise", release: "mise's release" },
}

/** Said by every stop of a fetch or of mise's folder: the other way still works. */
const DOCKERFILE_DEPLOYS = "A folder with a Dockerfile still deploys."

/** Railpack's own folder, fixed by Railpack, as I33 names it. */
const RAILPACK_FOLDER = MISE_FOLDER.slice(0, MISE_FOLDER.lastIndexOf("/"))

/** I5, the step's spinner: `Fetching Railpack 0.43.1`, `Fetching mise 2026.11.12`. */
export const I5 = ({ program, version }: RailpackLineOf<"I5">): string =>
  `Fetching ${NAMES[program].name} ${version}`

/**
 * I6, the fetch line after its `✔`: the words, and the detail drawn dim two
 * spaces after them; plain output prints both, two spaces apart.
 */
export const I6 = ({
  program,
  version,
  bytes,
}: RailpackLineOf<"I6">): { text: string; detail: string } => ({
  text: `${NAMES[program].name} ${version} fetched`,
  detail: `${megabytes(bytes)} from ${NAMES[program].release} on GitHub, checksum verified`,
})

/** I7's form while Railpack runs: the step's spinner. */
export const I7_RUNNING = "Running Railpack"

/**
 * I7, what Railpack found, after its `✔`: from its info file (info.ts), `a
 * Node app` with the detail `Node 22.23.5, npm` drawn dim, the tool left out
 * when the file gives none, and the detail when it gives no version; any
 * other build, `how to build this folder` with no detail.
 */
export function I7Found(info: RailpackInfo): { text: string; detail?: string } {
  if (info.language !== "node")
    return { text: "Railpack found how to build this folder" }
  const text = "Railpack found a Node app"
  if (info.version === undefined) return { text }
  const tool = info.tool === undefined ? "" : `, ${info.tool}`
  return { text, detail: `Node ${info.version}${tool}` }
}

/** I17, a warning after its `!`. */
export const I17 = ({ program }: RailpackLineOf<"I17">): string =>
  `The copy of ${NAMES[program].name} on this machine changed since zekno checked it, so zekno fetches it again.`

/** I20: the archive, or the program in it, does not match the checksum the pin holds. */
export const I20 = ({ program, version }: RailpackLineOf<"I20">): string =>
  refusal(
    `The ${NAMES[program].name} ${version} file on ${NAMES[program].release} does not match the checksum this zekno carries.`,
    `zekno deleted it and ran nothing. ${DOCKERFILE_DEPLOYS} ${NOTHING_SIGNED}`
  )

/** I21: the fetch failed. */
export const I21 = ({ program, version }: RailpackLineOf<"I21">): string =>
  refusal(
    `zekno could not fetch ${NAMES[program].name} ${version} from ${NAMES[program].release}.`,
    `Check this machine's connection, then deploy again. ${DOCKERFILE_DEPLOYS} ${NOTHING_SIGNED}`
  )

/**
 * I24: Railpack made no plan, with its reason; with none, its form of
 * 2026-12-01; at a first deploy its second way points to the docs. With
 * `unstarted`, the pin's version: the kept Railpack could not be started at
 * all, the same with a service and at a first deploy.
 */
export function I24({
  service,
  reason,
  unstarted,
}: RailpackLineOf<"I24">): string | undefined {
  if (unstarted !== undefined)
    return unstarted === ""
      ? undefined
      : refusal(
          `zekno could not start Railpack ${unstarted} on this machine.`,
          `Check that programs can run from zekno's own folder, then deploy again. ${DOCKERFILE_DEPLOYS} ${NOTHING_SIGNED}`
        )
  const then =
    service === null
      ? `Add a Dockerfile, or read what Railpack needs at https://www.zekno.dev/docs/building#railpack. ${NOTHING_SIGNED}`
      : `Add a Dockerfile, or set a start command with \`zekno settings set ${service}.start <command>\`. ${NOTHING_SIGNED}`
  return refusal(
    reason === ""
      ? "Railpack made no plan for this folder, and gave no reason."
      : `Railpack cannot tell how to build this folder: ${reason}.`,
    then
  )
}

/** What I25 names: the service's plan, or at a first deploy, where no service is named yet, the folder's. */
const planOf = (service: string | null) =>
  `Railpack's plan for ${service ?? "this folder"}`

/** I25's other way: build the service with a Dockerfile, or at a first deploy add one. */
const withDockerfile = (service: string | null) =>
  service === null ? "add a Dockerfile" : `build ${service} with a Dockerfile`

/** The second part of I25 for a plan zekno cannot check whole, and of its size form; `why`, what zekno signs only. */
const notWhole = (
  service: string | null,
  why = "a plan it can check whole"
) => {
  const way = withDockerfile(service)
  return `zekno signs only ${why}. ${way[0]!.toUpperCase()}${way.slice(1)}, or remove what railpack.json adds. ${NOTHING_SIGNED}`
}

/**
 * I25, in its form for an image not pinned, a plan it cannot read whole, one
 * larger than zekno signs, and one that names no image; each with a service,
 * and at a first deploy with `this folder` (2026-12-01).
 */
export function I25(line: RailpackLineOf<"I25">): string {
  const { service } = line
  switch (line.form) {
    case "image":
      return refusal(
        `${planOf(service)} names ${line.image}, an image this zekno does not pin.`,
        `Remove it from railpack.json, or ${withDockerfile(service)}. ${NOTHING_SIGNED}`
      )
    case "unreadable":
      return refusal(
        `${planOf(service)} has a part this zekno cannot read.`,
        notWhole(service)
      )
    case "size":
      return refusal(
        `${planOf(service)} is larger than the ${count(LIMITS.planBytes)} bytes zekno signs for a plan.`,
        notWhole(service)
      )
    case "none":
      return refusal(
        `${planOf(service)} names no image to build from.`,
        notWhole(service, "a plan that builds from images it pins")
      )
  }
}

/** I32, naming the first path at fault, in its form for another user's, a link, or not a folder. */
export function I32({ path, fault }: RailpackLineOf<"I32">): string {
  const then = `then deploy again. ${DOCKERFILE_DEPLOYS} ${NOTHING_SIGNED}`
  switch (fault) {
    case "another_user":
      return refusal(
        `${path} belongs to another user of this machine, so zekno will not run Railpack.`,
        `Railpack always runs mise from inside it, and its owner could change what runs. Ask that user to remove it, ${then}`
      )
    case "link":
      return refusal(
        `${path} is a link, so zekno will not run Railpack.`,
        `Railpack always runs mise from that folder, and a link could lead it elsewhere. Remove the link, ${then}`
      )
    case "not_a_folder":
      return refusal(
        `${path} is not a folder, so zekno will not run Railpack.`,
        `Railpack always runs mise from ${MISE_FOLDER}. Remove what is there, ${then}`
      )
  }
}

/** I33: the mise zekno placed changed, or was removed, while Railpack ran. */
export const I33 = ({ gone }: RailpackLineOf<"I33">): string =>
  refusal(
    `The mise program in ${MISE_FOLDER} ${gone ? "was removed" : "changed"} while Railpack ran.`,
    `Railpack may have run a mise that zekno did not check, so zekno used nothing from that run. Deploy again; if this comes back, look for what else on this machine writes to ${RAILPACK_FOLDER}. ${NOTHING_SIGNED}`
  )

/** I34: the live line under I7's spinner at a terminal, dim; with no terminal, one line on standard error. */
export const I34 = ({ terminal }: RailpackLineOf<"I34">): string =>
  terminal
    ? "waiting for another zekno on this machine to finish running Railpack"
    : "Another zekno on this machine is running Railpack. zekno waits for it to end."

/** I35: Railpack cut at its time limit, with a service and at a first deploy. */
export const I35 = ({ service, seconds }: RailpackLineOf<"I35">): string =>
  service === null
    ? refusal(
        `Railpack did not finish planning a build of this folder within ${limitWords(seconds)}, so zekno stopped it.`,
        `Check this machine's connection, then deploy again, or add a Dockerfile. ${NOTHING_SIGNED}`
      )
    : refusal(
        `Railpack did not finish planning the build of ${service} within ${limitWords(seconds)}, so zekno stopped it.`,
        `Check this machine's connection, then deploy again, or build ${service} with a Dockerfile. ${NOTHING_SIGNED}`
      )

/** I40: an entry of mise's folder zekno cannot remove before Railpack runs (2026-12-01). */
export const I40 = refusal(
  `zekno could not clear ${MISE_FOLDER}, so it will not run Railpack.`,
  `Railpack always runs mise from inside it, and mise would read what an earlier run left there. Remove what is in that folder, then deploy again. ${DOCKERFILE_DEPLOYS} ${NOTHING_SIGNED}`
)

/** The one text a line says, a refusal's two parts as one; undefined for a form no row gives words for. */
export function sentenceOf(line: RailpackLine): string | undefined {
  switch (line.id) {
    case "I5":
      return I5(line)
    case "I6": {
      const { text, detail } = I6(line)
      return `${text}  ${detail}`
    }
    case "I7":
      return I7_RUNNING
    case "I17":
      return I17(line)
    case "I20":
      return I20(line)
    case "I21":
      return I21(line)
    case "I24":
      return I24(line)
    case "I25":
      return I25(line)
    case "I32":
      return I32(line)
    case "I33":
      return I33(line)
    case "I34":
      return I34(line)
    case "I35":
      return I35(line)
    case "I40":
      return I40
  }
}
