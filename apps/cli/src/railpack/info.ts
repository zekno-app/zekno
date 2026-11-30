/**
 * What the summary reads of the info file Railpack writes beside its plan
 * (`--info-out`; specs/016-build-from-source, design/lines.md, section
 * "Written on 2026-12-01, step 2", group C, rows I7, I9, I12 and I14; tasks
 * T238). The file is not signed and comes from a program run on the folder
 * sent, so it is read as data and narrowly: at most 1 MiB of it, UTF-8 JSON,
 * and only the fields those rows name; no other field is read (I7's second
 * row: not `logs`, `requestedVersion`, `source`, `metadata.nodeRuntime`,
 * `metadata.providers`, `railpackVersion` nor `success`).
 *
 * - `detectedProviders` exactly `["node"]`, the one provider a check has
 *   seen (`results/railpack-info.macos.json`), is a Node app; anything else,
 *   several, none, or no file, is a build whose language zekno does not
 *   name.
 * - For a Node app, `resolvedPackages.node.resolvedVersion` is its version
 *   and `metadata.nodePackageManager` its tool, each cleaned as every value
 *   read from Railpack is, and held to a short plain pattern; a field
 *   missing, not text, or past the pattern leaves out the part it gives,
 *   and never stops a deploy.
 */
import { sanitize } from "../server/sanitize"

/** The most of the info file that is read; a larger one is read as none. */
export const INFO_READ_LIMIT = 1024 * 1024

/** What the summary says Railpack found: a Node app, with its version and tool when the file gives them, or a build of another kind. */
export type RailpackInfo =
  | {
      readonly language: "node"
      readonly version?: string
      readonly tool?: string
    }
  | { readonly language: null }

/** A version or a tool as the rows say it: a short word of letters, digits and `.`, `-`, `+` or `_`. */
const WORD = /^[0-9A-Za-z][0-9A-Za-z.+_-]{0,63}$/

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The own field `key` of `holder`, when both are there. */
const field = (holder: unknown, key: string): unknown =>
  isObject(holder) && Object.hasOwn(holder, key) ? holder[key] : undefined

/** A text field, cleaned, when it holds to `WORD`; else undefined. */
function word(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const clean = sanitize(value).trim()
  return WORD.test(clean) ? clean : undefined
}

/** Reads the info file Railpack wrote, or undefined when it wrote none; never throws. */
export function readInfo(written: Uint8Array | undefined): RailpackInfo {
  const none = { language: null } as const
  if (written === undefined || written.length > INFO_READ_LIMIT) return none
  let info: unknown
  try {
    info = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(written))
  } catch {
    return none
  }
  const providers = field(info, "detectedProviders")
  if (
    !Array.isArray(providers) ||
    providers.length !== 1 ||
    providers[0] !== "node"
  )
    return none
  const version = word(
    field(field(field(info, "resolvedPackages"), "node"), "resolvedVersion")
  )
  const tool = word(field(field(info, "metadata"), "nodePackageManager"))
  return {
    language: "node",
    ...(version === undefined ? {} : { version }),
    ...(tool === undefined ? {} : { tool }),
  }
}
