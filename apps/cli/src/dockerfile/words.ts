/**
 * The words of what zekno finds in a Dockerfile before signing
 * (specs/016-build-from-source, design/lines.md parts B and C; contracts/cli.md
 * CL3; tasks T141, T142, T154): the warning of a base image named without a
 * digest (B14), B15's refusal of a `# syntax=` line, and the stops C10 to C16
 * and C18; and step 1b's forms of B14 and B15 for a build that reads a
 * secret (H3, H20; T203, T204). Each sentence is its row's, word for word,
 * filled in with real values; test/dockerfile/words.test.ts and
 * test/shared/build-secrets-words.test.ts pin each one against lines.md.
 *
 * A name in a sentence passed its rule; an image, an instruction or an
 * address read from the Dockerfile is cleaned where the line was made. The
 * bounds are core's (`LIMITS`), given by the caller.
 */
import type { LineOf } from "../shared/build-lines"
import { andList, count, NOTHING_SIGNED, refusal } from "../shared/build-words"

/** B14, a warning: its sentence after the mark, then a dim line under it. */
export const B14 = ({
  service,
  image,
}: LineOf<"B14">): { text: string; dim: string } => ({
  text: `The Dockerfile of ${service} starts from ${image}, a tag that can point to another image at any time.`,
  dim: `To pin it, write ${image}@sha256:<digest> in its FROM line.`,
})

/**
 * H3, B14 in its form for a build that reads named secrets (step 1b): its
 * sentence after the mark, then B14's dim line. Several build secrets are
 * listed as a sentence lists names, a form the row does not draw.
 */
export const H3 = ({
  service,
  image,
  secrets,
}: LineOf<"H3">): { text: string; dim: string } => ({
  text: `The Dockerfile of ${service} starts from ${image} by tag: whoever controls that tag can read ${andList(secrets)} during the build.`,
  dim: B14({ id: "B14", service, image }).dim,
})

/**
 * H20 (step 1b; written after the approval of 2026-11-27): a `# syntax=`
 * line in a build that reads a secret, whatever item 11 decided; `line`,
 * the first one core's `syntaxLinesOf` finds. Said too for the other two
 * forms, as B15 is.
 */
export const H20 = ({ service, secrets, line, server }: LineOf<"H20">) =>
  refusal(
    `The build of ${service} reads ${andList(secrets)}, and its Dockerfile has a # syntax= line (line ${line}).`,
    `A build that reads a secret uses only the Dockerfile version built into ${server}'s Docker. Remove that line, then deploy again. ${NOTHING_SIGNED}`
  )

/**
 * B15's refusal: a `# syntax=` line, in every build (plan item 11 (a), as
 * check L2 settled it on 2026-11-28); `line`, the first one core's
 * `syntaxLinesOf` finds. B15's warning, item 11 (c)'s form, did not ship.
 * Said too for a `// syntax=` line and a file that is a JSON object, which
 * the row does not name (B15 has one form, `# syntax=`).
 */
export const B15 = ({ service, line, server }: LineOf<"B15">): string =>
  refusal(
    `The Dockerfile of ${service} asks for another Dockerfile version with # syntax= (line ${line}).`,
    `${server} builds only with the version built into its Docker. Remove that line, then deploy again. ${NOTHING_SIGNED}`
  )

/** C10: the Dockerfile names an image built for another app. */
export const C10 = ({ service, image }: LineOf<"C10">): string =>
  refusal(
    `The Dockerfile of ${service} starts from ${image}, an image built for another app.`,
    `A build starts only from images in a registry. ${NOTHING_SIGNED}`
  )

/** C11: an image name zekno cannot work out; its advice names the variable to give a default, when the form has one. */
export function C11({
  service,
  instruction,
  line,
  variable,
}: LineOf<"C11">): string {
  const first = `The Dockerfile of ${service} names an image zekno cannot work out: ${instruction} on line ${line}.`
  if (variable === null) return refusal(first, NOTHING_SIGNED)
  return refusal(
    first,
    `Give ${variable} a default in its ARG line, or set it with \`zekno settings set ${service}.plain.${variable} <image>\`. ${NOTHING_SIGNED}`
  )
}

/** C12: `ADD` of an address with no checksum. */
export const C12 = ({ service, url, line }: LineOf<"C12">): string =>
  refusal(
    `The Dockerfile of ${service} fetches ${url} with ADD and no checksum (line ${line}).`,
    `Add --checksum=sha256:<hash> to that line. ${NOTHING_SIGNED}`
  )

/** C13: `ADD` of the server itself or a private address. */
export const C13 = ({ service, url, line }: LineOf<"C13">): string =>
  refusal(
    `The Dockerfile of ${service} fetches ${url} with ADD, a private address (line ${line}).`,
    `A build cannot fetch from the server or its private network. ${NOTHING_SIGNED}`
  )

/** C14: more plain variables than a build can carry; `bound`, core's 32. */
export const C14 = (
  { service, count: read }: LineOf<"C14">,
  bound: number
): string =>
  refusal(
    `The build of ${service} would read ${count(read)} plain variables, over the ${count(bound)} a build can carry.`,
    `Remove the ARG lines it does not need, then deploy again. ${NOTHING_SIGNED}`
  )

/** C15: a value longer than a build can carry; `bound`, core's 4,096 bytes. */
export const C15 = (
  { service, name, bytes }: LineOf<"C15">,
  bound: number
): string =>
  refusal(
    `${name} is ${count(bytes)} bytes, over the ${count(bound)} bytes a build can carry for one value.`,
    `Shorten it, or remove ARG ${name} from the Dockerfile of ${service}. ${NOTHING_SIGNED}`
  )

/** C16: more plain variables in all than one deploy can carry; `bound`, core's 65,536 bytes. */
export const C16 = ({ app, bytes }: LineOf<"C16">, bound: number): string =>
  refusal(
    `${app}'s builds would read ${count(bytes)} bytes of plain variables, over the ${count(bound)} a deploy can carry.`,
    `Remove the ARG lines they do not need, then deploy again. ${NOTHING_SIGNED}`
  )

/** C18: no stage of the name `build.stage` gives; its stages listed when it names some. */
export function C18({ service, stage, stages }: LineOf<"C18">): string {
  const first = `The Dockerfile of ${service} has no stage named ${stage}.`
  const set = `Set one with \`zekno settings set ${service}.stage <stage>\`. ${NOTHING_SIGNED}`
  if (stages.length === 0) return refusal(first, set)
  return refusal(first, `Its stages are ${andList(stages)}. ${set}`)
}
