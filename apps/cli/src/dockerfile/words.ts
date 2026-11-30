/**
 * The words of what zekno finds in a Dockerfile before signing
 * (specs/016-build-from-source, design/lines.md parts B and C; contracts/cli.md
 * CL3; tasks T141, T142, T154): the warning of a base image named without a
 * digest (B14), B15's refusal of a `# syntax=` line, and the stops C10 to C16
 * and C18; and step 1b's forms of B14 and B15 for a build that reads a
 * secret (H3, H20; T203, T204); and the (a) forms of B14 and H3 for an image
 * a step copies from or mounts (security-review.md S2-1, decided on
 * 2026-11-30), with the forms of B15, H20, C11 and C18 approved that day
 * (test/dockerfile/words-forms.test.ts). Each sentence is its row's, word for word,
 * filled in with real values; test/dockerfile/words.test.ts and
 * test/shared/build-secrets-words.test.ts pin each one against lines.md.
 * The stops of the lexer and the images by ids of their own, C34 to C38
 * (approved on 2026-11-30; T156), are pinned by
 * test/dockerfile/stop-words.test.ts.
 *
 * A name in a sentence passed its rule; an image, an instruction or an
 * address read from the Dockerfile is cleaned where the line was made, and
 * a path or a name C34 to C38 say is cleaned here too. The bounds are
 * core's (`LIMITS`) or the lexer's, given by the caller.
 */
import { FIRST_SENTENCE, firstWith, shortened } from "../pack/words"
import { sanitize } from "../server/sanitize"
import type { ImageUse, LineOf, SyntaxForm } from "../shared/build-lines"
import { andList, count, NOTHING_SIGNED, refusal } from "../shared/build-words"
import { megabytes } from "../shared/sizes"
import type { OwnImageLine } from "./images"
import type { OwnDockerfileLine } from "./lex"

/**
 * The dim line under B14 and H3: where to pin the image. An image a step
 * copies from or mounts has H3 (a)'s, which B14 (a) takes too (S2-1).
 */
function pinLine(image: string, use: ImageUse | undefined): string {
  const where =
    use === undefined
      ? "its FROM line"
      : use === "copy"
        ? "that COPY line"
        : "that RUN line"
  return `To pin it, write ${image}@sha256:<digest> in ${where}.`
}

/**
 * How the Dockerfile takes the image in, as B14 (a) and H3 (a) say it
 * (S2-1): `by tag`, H3's words, stands after the image, and before `in a
 * step` for a mount.
 */
function takesIn(image: string, use: ImageUse | undefined, byTag: boolean) {
  const tag = byTag ? " by tag" : ""
  if (use === "copy") return `copies files from ${image}${tag}`
  if (use === "mount") return `mounts ${image}${tag} in a step`
  return `starts from ${image}${tag}`
}

/**
 * B14, a warning: its sentence after the mark, then a dim line under it.
 * With `use`, B14 (a), decided on 2026-11-30 (S2-1): an image a step
 * copies from or mounts, with H3 (a)'s dim line.
 */
export const B14 = ({
  service,
  image,
  use,
}: LineOf<"B14">): { text: string; dim: string } => ({
  text: `The Dockerfile of ${service} ${takesIn(image, use, false)}, a tag that can point to another image at any time.`,
  dim: pinLine(image, use),
})

/**
 * H3, B14 in its form for a build that reads named secrets (step 1b): its
 * sentence after the mark, then B14's dim line. Several build secrets are
 * listed as a sentence lists names, H3's form approved on 2026-11-30. With
 * `use`, H3 (a), decided on 2026-11-30 (S2-1): an image a step copies from
 * or mounts, with its own dim line.
 */
export const H3 = ({
  service,
  image,
  secrets,
  use,
}: LineOf<"H3">): { text: string; dim: string } => ({
  text: `The Dockerfile of ${service} ${takesIn(image, use, true)}: whoever controls that tag can read ${andList(secrets)} during the build.`,
  dim: pinLine(image, use),
})

/** What B15 and H20 ask, by the form of the line: remove a line, or write a JSON object as Dockerfile lines. */
const rewrite = (form: SyntaxForm): string =>
  form === "json"
    ? "Write it as Dockerfile lines, then deploy again."
    : "Remove that line, then deploy again."

/**
 * H20 (step 1b; written after the approval of 2026-11-27): a `# syntax=`
 * line in a build that reads a secret, whatever item 11 decided; `line`,
 * the first one core's `syntaxLinesOf` finds. Its forms approved on
 * 2026-11-30: a `// syntax=` line and a Dockerfile that is a JSON object,
 * and `build secrets` for a build that reads two or more, whose names
 * joined would pass one line of 100 columns.
 */
export function H20({ service, secrets, line, server, form }: LineOf<"H20">) {
  const reads = secrets.length === 1 ? secrets[0]! : "build secrets"
  const has =
    form === "json" ? "is a JSON object" : `has a ${form ?? "#"} syntax= line`
  return refusal(
    `The build of ${service} reads ${reads}, and its Dockerfile ${has} (line ${line}).`,
    `A build that reads a secret uses only the Dockerfile version built into ${server}'s Docker. ${rewrite(form ?? "#")} ${NOTHING_SIGNED}`
  )
}

/**
 * B15's refusal: a `# syntax=` line, in every build (plan item 11 (a), as
 * check L2 settled it on 2026-11-28); `line`, the first one core's
 * `syntaxLinesOf` finds. B15's warning, item 11 (c)'s form, did not ship.
 * Its forms for a `// syntax=` line and a Dockerfile that is a JSON object
 * were approved on 2026-11-30.
 */
export function B15({ service, line, server, form }: LineOf<"B15">): string {
  const first =
    form === "json"
      ? `The Dockerfile of ${service} is a JSON object, which asks for another Dockerfile version (line ${line}).`
      : `The Dockerfile of ${service} asks for another Dockerfile version with ${form ?? "#"} syntax= (line ${line}).`
  return refusal(
    first,
    `${server} builds only with the version built into its Docker. ${rewrite(form ?? "#")} ${NOTHING_SIGNED}`
  )
}

/** C10: the Dockerfile names an image built for another app. */
export const C10 = ({ service, image }: LineOf<"C10">): string =>
  refusal(
    `The Dockerfile of ${service} starts from ${image}, an image built for another app.`,
    `A build starts only from images in a registry. ${NOTHING_SIGNED}`
  )

/**
 * C11: an image name zekno cannot work out; its advice names the variable to
 * give a default, when the form has one, else asks for the whole name (its
 * form approved on 2026-11-30). An `ADD` line (`dockerfile/add.ts`) names a
 * URL or path, and has one second part whatever its variable (approved on
 * 2026-12-01): in a stage built from an image no default lets zekno work a
 * variable out (`dockerfile/expand.ts`, `envOf`).
 */
export function C11({
  service,
  instruction,
  line,
  variable,
}: LineOf<"C11">): string {
  if (instruction.startsWith("ADD "))
    return refusal(
      `The Dockerfile of ${service} names a URL or path zekno cannot work out: ${instruction} on line ${line}.`,
      `Before signing, zekno checks every URL that ADD fetches. Write the whole URL or path in that line, then deploy again. ${NOTHING_SIGNED}`
    )
  const first = `The Dockerfile of ${service} names an image zekno cannot work out: ${instruction} on line ${line}.`
  if (variable === null)
    return refusal(
      first,
      `Write the image's whole name in that line, such as node:22-slim, then deploy again. ${NOTHING_SIGNED}`
    )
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

/**
 * C18: no stage of the name `build.stage` gives; its stages listed when it
 * names some, else how to name one or remove the setting (its form approved
 * on 2026-11-30).
 */
export function C18({ service, stage, stages }: LineOf<"C18">): string {
  const first = `The Dockerfile of ${service} has no stage named ${stage}.`
  if (stages.length === 0)
    return refusal(
      first,
      `None of its stages has a name. Name one with AS in its FROM line, or remove the setting with \`zekno settings unset ${service}.stage\`. ${NOTHING_SIGNED}`
    )
  return refusal(
    first,
    `Its stages are ${andList(stages)}. Set one with \`zekno settings set ${service}.stage <stage>\`. ${NOTHING_SIGNED}`
  )
}

// The stops by ids of their own, said by their rows since the approval of 2026-11-30 (C34 to C38; T156).

/** The lexer's bounds (`dockerfile/lex.ts`): a Dockerfile's bytes and lines. */
export type DockerfileBounds = { bytes: number; lines: number }

/** The stop of the lexer of one id. */
type LexLineOf<Id extends OwnDockerfileLine["id"]> = Extract<
  OwnDockerfileLine,
  { id: Id }
>

/** The stop of the images of one id. */
type ImageLineOf<Id extends OwnImageLine["id"]> = Extract<
  OwnImageLine,
  { id: Id }
>

/**
 * C34 (`dockerfile_size`): the Dockerfile past its bytes, said as zekno
 * prints sizes, or its lines. It knows the file, not a service, so it names
 * the file, as the folder sent holds it, cleaned, and shortened by C7's rule
 * when the first sentence would pass one line (`firstWith`, 2026-12-01), as
 * C35 and C38 name it.
 */
export function C34(
  { why, file }: LexLineOf<"dockerfile_size">,
  { bytes, lines }: DockerfileBounds
): string {
  return refusal(
    firstWith(file, (shown) =>
      why === "bytes"
        ? `${shown} is larger than the ${megabytes(bytes)} zekno reads in a Dockerfile.`
        : `${shown} has more than the ${count(lines)} lines zekno reads in a Dockerfile.`
    ),
    `Shorten it, then deploy again. ${NOTHING_SIGNED}`
  )
}

/**
 * C35 (`dockerfile_directive`): a directive at the top set twice, a second
 * `# syntax=` with its own second part, or `# escape=` set to a character
 * Docker does not take. `name` is the directive's, in lower case.
 */
export function C35({
  why,
  name,
  file,
  at,
}: LexLineOf<"dockerfile_directive">): string {
  if (why === "escape")
    return refusal(
      firstWith(
        file,
        (shown) =>
          `${shown} sets # escape= to a character Docker does not take (line ${at}).`
      ),
      `Use \\ or a backtick, then deploy again. ${NOTHING_SIGNED}`
    )
  return refusal(
    firstWith(
      file,
      (shown) =>
        `${shown} has a second # ${name}= line at its top (line ${at}).`
    ),
    name === "syntax"
      ? `zekno builds only with the Dockerfile version built into the server's Docker. Remove both lines, then deploy again. ${NOTHING_SIGNED}`
      : `Docker does not build a file that sets one twice. Keep one, then deploy again. ${NOTHING_SIGNED}`
  )
}

/** C38 (`dockerfile_heredoc`): a line that may start a heredoc whose name zekno does not work out. */
export const C38 = ({ file, at }: LexLineOf<"dockerfile_heredoc">): string =>
  refusal(
    firstWith(
      file,
      (shown) =>
        `${shown} has a line zekno cannot read as Docker does (line ${at}).`
    ),
    `It may start a heredoc (<<) whose name is made with \${…#…}, \${…%…} or \${…/…}, which zekno does not work out. Write that name plainly, then deploy again. ${NOTHING_SIGNED}`
  )

/** What a stop of the lexer says: C34, C35 or C38. */
export function dockerfileStopText(
  line: OwnDockerfileLine,
  bounds: DockerfileBounds
): string {
  switch (line.id) {
    case "dockerfile_size":
      return C34(line, bounds)
    case "dockerfile_directive":
      return C35(line)
    case "dockerfile_heredoc":
      return C38(line)
  }
}

/**
 * C36 (`dockerfile_reference`): a name in an image place that is neither a
 * stage nor an image name. Read from the file, it is cleaned, then shortened
 * in its middle with `…` when the first sentence would pass one line of 100
 * columns with its mark, as C7 shortens a path.
 */
export function C36({
  service,
  name,
  line,
}: ImageLineOf<"dockerfile_reference">): string {
  const before = `The Dockerfile of ${service} names `
  const after = `, which is neither a stage nor an image name (line ${line}).`
  const shown = shortened(
    sanitize(name),
    FIRST_SENTENCE - before.length - after.length
  )
  return refusal(
    `${before}${shown}${after}`,
    `Name a stage by its AS name, or an image such as node:22-slim, then deploy again. ${NOTHING_SIGNED}`
  )
}

/** C37 (`dockerfile_no_stage`): a Dockerfile with no `FROM` line, as a `build.dockerfile` that names another file gives. */
export const C37 = ({ service }: ImageLineOf<"dockerfile_no_stage">): string =>
  refusal(
    `The Dockerfile of ${service} has no FROM line, so it has nothing to build.`,
    `Check that build.dockerfile names the Dockerfile, or set it with \`zekno settings set ${service}.dockerfile <path>\`. ${NOTHING_SIGNED}`
  )

/** What a stop of the images says: C36 or C37. */
export const imageStopText = (line: OwnImageLine): string =>
  line.id === "dockerfile_reference" ? C36(line) : C37(line)
