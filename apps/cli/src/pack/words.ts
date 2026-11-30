/**
 * The words of what a deploy sends (specs/016-build-from-source,
 * design/lines.md parts A, B and C; contracts/cli.md CL2, CL5, CL6; tasks
 * T140, T141, T142, T152): the block of the folder sent (B1 to B6, and A2
 * with `your server` before a server is chosen), its warnings and notes (B7,
 * B8, B12, B13), the same facts as sentences with no terminal (B29), the
 * proposed `.dockerignore`'s block, its first line and its notes (A5, A6,
 * A5a), the questions of a folder and of the files the settings name (B24,
 * B26, its `.git` form among them), and the stops of the folder and its
 * files (C1 to C7, C19); C1a, the pieces of a whole deploy, and the stops
 * of the ignore file in use, C32 and C33 (approved on 2026-11-30; tasks
 * T152, T156). Each sentence is its row's, word for word, filled in with
 * real values; test/pack/words.test.ts and ignore-stops.test.ts pin each one
 * against lines.md.
 *
 * Paths reach a sentence cleaned, as pass 1 shows them. Sizes are written as
 * zekno prints them (`shared/sizes.ts`), decimal MB.
 */
import { LIMITS } from "@workspace/core"

import { sanitize } from "../server/sanitize"
import type {
  FolderBytes,
  LeftOutRule,
  LineOf,
  SecretKind,
} from "../shared/build-lines"
import {
  andList,
  count,
  NOTHING_SIGNED,
  refusal,
  type WordsRow,
} from "../shared/build-words"
import { megabytes } from "../shared/sizes"
import type { OwnIgnoreLine } from "./ignore"

/** The stop of the ignore file of one id. */
type IgnoreLineOf<Id extends OwnIgnoreLine["id"]> = Extract<
  OwnIgnoreLine,
  { id: Id }
>

/** A2: the server named before one is chosen, in place of `prod-1`. */
export const YOUR_SERVER = "your server"

/** A6: the first line of the proposed `.dockerignore`, a comment. */
export const A6 =
  "# Written by zekno deploy. What is listed here is not sent to the server."

/** A5: the proposed `.dockerignore`'s block, its title and dim words; its lines, A6 first, are drawn in a dim box under it. */
export const A5: WordsTitle = {
  text: "Writes .dockerignore",
  detail: "drawn from .gitignore, plus dependency folders",
}

/** A5a, a note under A5 for each line of the proposal dropped because the Dockerfile copies that path. */
export const A5a = ({ path }: LineOf<"A5a">): string =>
  `${path} is not in the proposed .dockerignore: the Dockerfile copies it.`

/** A block's title and the dim words after it. */
export type WordsTitle = { text: string; detail: string }

/** B1, and A2 with `your server`: the block's title. */
export const B1 = ({ server }: LineOf<"B1">): WordsTitle => ({
  text: `Sends this folder to ${server}`,
  detail: `sealed, so only ${server} can open it`,
})

/** B2: the folder sent is above the settings file, `root` as shown from there. */
export const B2 = ({ server, root, top }: LineOf<"B2">): WordsTitle => ({
  text: `Sends ${root} to ${server}`,
  detail: `${top ? "the top of this git repository, " : ""}sealed, so only ${server} can open it`,
})

/** Files as B3 and B29 count them: `1,204 files, 18 MB`. */
const filesAndSize = (files: number, bytes: number): string =>
  `${count(files)} ${files === 1 ? "file" : "files"}, ${megabytes(bytes)}`

/** Folders with their sizes, as B4, B12 and C1 list them: `src 9 MB, public 6 MB`. */
const foldersShown = (largest: readonly FolderBytes[]): string =>
  largest.map(({ folder, bytes }) => `${folder} ${megabytes(bytes)}`).join(", ")

/** B3, the size row. */
export const B3 = ({ files, bytes }: LineOf<"B3">): WordsRow => ({
  label: "files",
  value: filesAndSize(files, bytes),
})

/** B4, the largest folders. */
export const B4 = ({ largest }: LineOf<"B4">): WordsRow => ({
  label: "largest",
  value: foldersShown(largest),
})

/** B5's reason for each rule, dim in brackets; none for what is not a file, which has no row yet. */
function leftOutReason(
  rule: LeftOutRule,
  ignoreFile: string | null
): string | undefined {
  switch (rule) {
    case "ignore_file":
      return `(${ignoreFile ?? ".dockerignore"})`
    case "zekno":
      return "(zekno's own rule)"
    case "secret_looking":
      return "(they look like they hold secrets)"
    case "link":
      return "(a link that leads out of this folder)"
    default:
      return undefined
  }
}

/** B5, one rule a row: `left out  node_modules, .next (.dockerignore)`, the rows after it under its value. */
export const B5 = ({ groups, ignoreFile }: LineOf<"B5">): WordsRow[] =>
  groups.map(({ rule, paths }, at) => {
    const reason = leftOutReason(rule, ignoreFile)
    return {
      label: at === 0 ? "left out" : "",
      value: paths.join(", "),
      ...(reason === undefined ? {} : { reason }),
    }
  })

/** B6: the files the settings name that this machine agreed to send. */
export const B6 = ({ file, paths }: LineOf<"B6">): WordsRow => ({
  label: "also sent",
  value: paths.join(", "),
  reason: `(${file} names it, and you agreed on this machine)`,
})

/** What a secret-looking file looks like it holds, as B8, B26 and E7 say it. */
export const looksLike = (kind: SecretKind): string =>
  kind === "private_key" ? "a private key" : "it holds secrets"

/** B7, a note for each `.env` or `.env.*` left out. */
export const B7 = ({ path }: LineOf<"B7">): string =>
  `${path} was left out: it looks like it holds secrets. To give its values to the app, run \`zekno secret import ${path}\`.`

/**
 * The list B8 and E7 advise to set: `set` takes `source.include` whole
 * (C40), so the paths it already holds come first, in the file's order, then
 * the new one, joined by commas (B19's whole-list pattern; approved on
 * 2026-12-01).
 */
export const includeList = (include: readonly string[], path: string) =>
  [...include, path].join(",")

/** B8, a note for any other secret-looking file left out. */
export const B8 = ({ path, service, kind, include }: LineOf<"B8">): string =>
  `${path} was left out: it looks like ${looksLike(kind)}. To send it, run \`zekno settings set ${service}.include ${includeList(include, path)}\`.`

/** B12, a warning above 100 MB. */
export function B12({ bytes, largest }: LineOf<"B12">): string {
  const most = largest.length === 0 ? "" : ` Largest: ${foldersShown(largest)}.`
  return `This deploy sends ${megabytes(bytes)}.${most} To send less, list what the build does not need in .dockerignore.`
}

/** B13, a warning: changes not committed. */
export const B13 =
  "This folder has changes that are not committed yet. They are sent and built too."

/** B29: what one folder sent says with no terminal, one sentence a line (B1 to B6). */
export function B29Folder(lines: {
  readonly title: LineOf<"B1" | "B2">
  readonly size: LineOf<"B3">
  readonly largest?: LineOf<"B4">
  readonly leftOut?: LineOf<"B5">
  readonly sent?: LineOf<"B6">
}): string[] {
  const { title, size, largest, leftOut, sent } = lines
  const most =
    largest === undefined ? "" : ` Largest: ${foldersShown(largest.largest)}.`
  const said = [
    `Sends ${filesAndSize(size.files, size.bytes)} to ${title.server}.${most}`,
  ]
  if (title.id === "B2" && title.top)
    said.push(`Sends ${title.root}, the top of this git repository.`)
  if (leftOut !== undefined) {
    const of = (rule: LeftOutRule) =>
      leftOut.groups.find((group) => group.rule === rule)?.paths ?? []
    const ignored = of("ignore_file")
    if (ignored.length > 0)
      said.push(
        `Left out by ${leftOut.ignoreFile ?? ".dockerignore"}: ${ignored.join(", ")}.`
      )
    const own = of("zekno")
    const secrets = of("secret_looking")
    const parts = [
      ...(own.length === 0 ? [] : [own.join(", ")]),
      ...(secrets.length === 0
        ? []
        : [`${andList(secrets)}, which look like they hold secrets`]),
    ]
    if (parts.length > 0) said.push(`Left out by zekno: ${parts.join("; ")}.`)
  }
  if (sent !== undefined)
    said.push(
      `Also sent: ${andList(sent.paths)}, which ${sent.file} names and you agreed to on this machine.`
    )
  return said
}

// C. Stops before signing.

/** The first sentence of a stop fits one line of 100 columns beside its mark: 98 characters (lines.md, "Habits kept"). */
export const FIRST_SENTENCE = 98

/** C1 and C2 with no folder to name, every byte or entry in files at the top of the folder sent (approved on 2026-11-30). */
const LIST_WHAT = `List what the build does not need in .dockerignore, then deploy again. ${NOTHING_SIGNED}`

/** C1: over the bytes a deploy can carry. */
export function C1({ bytes, largest }: LineOf<"C1">): string {
  const first = `This deploy would send ${megabytes(bytes)}, over the ${megabytes(LIMITS.packBytes)} a deploy can carry.`
  const list = `List them in .dockerignore, then deploy again. ${NOTHING_SIGNED}`
  if (largest.length === 0) return refusal(first, LIST_WHAT)
  return refusal(first, `Largest: ${foldersShown(largest)}. ${list}`)
}

/** C2: over the files and folders a deploy can carry. */
export function C2({ entries, largest }: LineOf<"C2">): string {
  const first = `This folder holds ${count(entries)} files and folders, over the ${count(LIMITS.packEntries)} a deploy can carry.`
  const list = `List them in .dockerignore, then deploy again. ${NOTHING_SIGNED}`
  if (largest.length === 0) return refusal(first, LIST_WHAT)
  const most = largest
    .map(({ folder, entries: inside }) => `${folder} ${count(inside)}`)
    .join(", ")
  return refusal(first, `Most files: ${most}. ${list}`)
}

/** C3: an empty folder. */
export const C3 = refusal(
  "This folder has no files to send.",
  `Deploy from the folder that holds the code. ${NOTHING_SIGNED}`
)

/** C4: every file is left out. */
export const C4 = refusal(
  "Every file of this folder is left out, so there is nothing to send.",
  `Check .dockerignore, then deploy again. ${NOTHING_SIGNED}`
)

/** C5: a file zekno cannot read. */
export const C5 = ({ path }: LineOf<"C5">): string =>
  refusal(
    `zekno could not read ${path} in this folder.`,
    `Check that you can read it, or list it in .dockerignore. ${NOTHING_SIGNED}`
  )

/** C6: a file that changed while zekno read it. */
export const C6 = ({ path }: LineOf<"C6">): string =>
  refusal(
    `${path} changed while zekno was reading this folder.`,
    `Run \`zekno deploy\` again. ${NOTHING_SIGNED}`
  )

/**
 * A path shortened in its middle with `…` so that `around` it fits `room`
 * characters: whole folders taken out of the middle first, keeping the first
 * and the last part, then, if that is not enough, characters.
 */
export function shortened(path: string, room: number): string {
  if ([...path].length <= room) return path
  const parts = path.split("/")
  if (parts.length > 2) {
    for (let cut = 1; cut <= parts.length - 2; cut++) {
      const left = Math.ceil((parts.length - cut) / 2)
      const kept = [
        ...parts.slice(0, left),
        "…",
        ...parts.slice(left + cut),
      ].join("/")
      if ([...kept].length <= room) return kept
    }
  }
  const chars = [...path]
  const keep = Math.max(2, room - 1)
  const head = Math.ceil(keep / 2)
  return `${chars.slice(0, head).join("")}…${chars.slice(chars.length - (keep - head)).join("")}`
}

/**
 * A stop's first sentence that names a file read from the folder sent: the
 * path cleaned, then shortened as C7 shortens one, so the sentence holds at
 * most `FIRST_SENTENCE` characters, counted as `shortened` counts them (C32
 * to C35 and C38, the rule of 2026-12-01). `sentence` puts the path in its
 * place; a sentence that fits keeps it whole.
 */
export function firstWith(
  path: string,
  sentence: (shown: string) => string
): string {
  const rest = [...sentence("")].length
  return sentence(shortened(sanitize(path), FIRST_SENTENCE - rest))
}

/** C7's reason for each kind of name the pack cannot hold. */
const C7_REASON: Record<LineOf<"C7">["why"], string> = {
  not_utf8: "its name is not valid UTF-8",
  control_character: "its name holds a control character",
  too_long: "its path is too long",
}

/**
 * C7: a name zekno cannot send, shown cleaned, its path shortened in its
 * middle when the first sentence would not fit one line; for a path the
 * pack's form cannot hold, `its path is too long` (plan item 16 (a)).
 */
export function C7({ path, why }: LineOf<"C7">): string {
  const reason = C7_REASON[why]
  const around = ` cannot be sent: ${reason}.`
  const shown = shortened(path, FIRST_SENTENCE - around.length)
  return refusal(
    `${shown}${around}`,
    `Rename it, or list it in .dockerignore. ${NOTHING_SIGNED}`
  )
}

/** C19: a secret-looking file the settings name, no terminal, and no earlier yes on this machine. */
export const C19 = ({ file, path }: LineOf<"C19">): string =>
  refusal(
    `${file} names ${path} to send, and no one said yes to that on this machine.`,
    `Run \`zekno deploy\` once at a terminal to answer. ${NOTHING_SIGNED}`
  )

/**
 * C1a (decided 2026-11-28, approved 2026-11-30): the folders of one deploy
 * need more pieces than a deploy carries, each folder within C1's bound. A
 * piece is core's 8 MiB, said as zekno prints sizes.
 */
export const C1a = ({ pieces, bound, folders }: LineOf<"C1a">): string =>
  refusal(
    `This deploy would send its code in ${count(pieces)} pieces, over the ${count(bound)} a deploy can carry.`,
    `It sends ${count(folders)} folders, each in pieces of up to ${megabytes(LIMITS.chunkBytes)}. Build more services from one folder, or list what the builds do not need in .dockerignore. ${NOTHING_SIGNED}`
  )

/** The ignore file's bounds as `pack/ignore.ts` holds it to them: its bytes, and the bytes of a line with its end. */
export type IgnoreBounds = { fileBytes: number; lineBytes: number }

/**
 * C32 (`ignore_pattern`): a pattern of the ignore file in use that zekno
 * cannot match exactly as Docker does, by why. The file is named as the
 * folder sent holds it, cleaned, and shortened by C7's rule when the first
 * sentence would pass one line (`firstWith`); `at` is its line.
 */
export function C32({ why, file, at }: IgnoreLineOf<"ignore_pattern">): string {
  const unread = firstWith(
    file,
    (shown) =>
      `zekno cannot read line ${at} of ${shown} exactly as Docker does.`
  )
  switch (why) {
    case "class":
      return refusal(
        unread,
        `Write that bracket with plain characters and ranges only, such as [a-z0-9], then deploy again. ${NOTHING_SIGNED}`
      )
    case "escape":
      return refusal(
        unread,
        `zekno takes \\ only before a character that is not a letter or a digit. Write that line another way, then deploy again. ${NOTHING_SIGNED}`
      )
    case "syntax":
      return refusal(
        firstWith(
          file,
          (shown) =>
            `Line ${at} of ${shown} holds a pattern Docker cannot read.`
        ),
        `Fix that line, then deploy again. ${NOTHING_SIGNED}`
      )
    case "text":
      return refusal(
        firstWith(
          file,
          (shown) => `Line ${at} of ${shown} is not plain UTF-8 text.`
        ),
        `Save the file as UTF-8, then deploy again. ${NOTHING_SIGNED}`
      )
  }
}

/**
 * C33 (`ignore_file`): the ignore file in use past its bounds (`size`, said
 * as zekno prints sizes; a `line` of `lineBytes` or more, the most Docker
 * reads one less), or not a plain file inside the folder sent. Its path as
 * C32's.
 */
export function C33(
  line: IgnoreLineOf<"ignore_file">,
  { fileBytes, lineBytes }: IgnoreBounds
): string {
  const first = (sentence: (shown: string) => string) =>
    firstWith(line.file, sentence)
  switch (line.why) {
    case "size":
      return refusal(
        first(
          (shown) =>
            `${shown} is larger than the ${megabytes(fileBytes)} zekno reads.`
        ),
        `Make it shorter, then deploy again. ${NOTHING_SIGNED}`
      )
    case "line":
      return refusal(
        first(
          (shown) =>
            `Line ${line.at} of ${shown} is longer than the ${count(lineBytes - 1)} bytes Docker reads in a line.`
        ),
        `Shorten it, then deploy again. ${NOTHING_SIGNED}`
      )
    case "not_a_file":
      return refusal(
        first(
          (shown) => `${shown} is not a plain file inside the folder sent.`
        ),
        `zekno reads it only as a file of its own, never through a link. Make it a plain file, then deploy again. ${NOTHING_SIGNED}`
      )
  }
}

/** What a stop of the ignore file says: C32 or C33. */
export const ignoreStopText = (
  line: OwnIgnoreLine,
  bounds: IgnoreBounds
): string => (line.id === "ignore_pattern" ? C32(line) : C33(line, bounds))

// B. The questions before signing.

/** B24, the question asked once for each folder on this machine. */
export const B24 = ({ server }: LineOf<"B24">): string =>
  `Send this folder to ${server} and build it there? zekno asks once for each folder on this machine.`

/**
 * B26 for a file the settings name, the first time at a terminal; for `.git`,
 * or a path under it, asked once per entry (plan item 23), the repository's
 * history and configuration in place of what the file looks like.
 */
export function B26({ server, file, path, kind }: LineOf<"B26">): string {
  if (kind === "git")
    return `Send ${path} to ${server}? It carries the repository's history and configuration, and ${file} names it.`
  const holds =
    kind === "private_key"
      ? "It looks like a private key"
      : "It looks like it holds secrets"
  return `Send ${path} to ${server}? ${holds}, and ${file} names it.`
}
