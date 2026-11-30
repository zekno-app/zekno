/**
 * The summary's facts of a deploy's Railpack builds (specs/016-build-from-source,
 * contracts/cli.md CL5 and CL10; FR-059, FR-060a; design/lines.md I9 to I14
 * and I30, and their rows of 2026-12-01, step 2, group C; tasks T238), from
 * one pure function. Each fact is a line by its id with its values; no
 * sentence is written here.
 *
 * - I9 for each Railpack build, then I10 under it: the rows said once for the
 *   deploy, after B9 and B10. `language` from the info file (info.ts), left
 *   out when it gives no Node version; `start`, the settings' start command
 *   when set, else the plan's `deploy.startCommand`, cleaned; `images`, the
 *   build's images by digest.
 * - One reason for a build that is sent again, a note, with this machine's
 *   history of the app's latest accepted deploy, and left out with none
 *   (CL5): I30 when the pin's Railpack is not the one the history's build
 *   entry signed; else, when the plan's fingerprint is not the one it
 *   signed, I12 when the Node version Railpack picks now differs from the
 *   one kept with the service's last plan from this machine (kept-plans.ts),
 *   else I13.
 * - I14, a warning, once: the info file names npm as the tool of a Node app,
 *   and the top of the folder sent holds no lockfile of a Node tool.
 */
import type { SentEntry } from "../pack/entries"
import { sanitize } from "../server/sanitize"
import type { BuildLine, LineOf } from "../shared/build-lines"
import type { HistoryBuild } from "../shared/history"
import type { RailpackInfo } from "./info"
import type { KeptPlan } from "./kept-plans"

/** The lockfiles of the Node tools, at the top of the folder sent (I14; T238's fixed table, for Node, the one language a check has seen). */
export const NODE_LOCKFILES = [
  "package-lock.json",
  "npm-shrinkwrap.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lock",
  "bun.lockb",
] as const

/** Whether the top of the folder sent holds a lockfile of a Node tool. */
export const hasNodeLockfile = (entries: readonly SentEntry[]): boolean =>
  entries.some(
    (entry) =>
      entry.kind === "file" &&
      (NODE_LOCKFILES as readonly string[]).includes(entry.name)
  )

/** The longest start command I9 shows; a longer one is cut. */
const SHOWN = 200

/** The plan's `deploy.startCommand`, cleaned, or null when it holds none. The plan was read by core's strict schema. */
export function planStart(bytes: Uint8Array): string | null {
  try {
    const plan: unknown = JSON.parse(new TextDecoder().decode(bytes))
    const deploy =
      typeof plan === "object" && plan !== null
        ? (plan as Record<string, unknown>).deploy
        : undefined
    const start =
      typeof deploy === "object" && deploy !== null
        ? (deploy as Record<string, unknown>).startCommand
        : undefined
    return typeof start === "string" ? shown(start) : null
  } catch {
    return null
  }
}

/** A command as I9 shows it: cleaned, on one line, at most `SHOWN` characters; null when nothing is left. */
function shown(command: string): string | null {
  const clean = sanitize(command).replace(/\s+/g, " ").trim()
  if (clean === "") return null
  return clean.length > SHOWN ? `${clean.slice(0, SHOWN)}...` : clean
}

/** One Railpack build of the deploy, as its facts need it. */
export type RailpackBuildFacts = {
  /** In the settings' order; the first names it in a line. */
  readonly services: readonly string[]
  /** Its plan, as it is signed: its fingerprint, its bytes and its images by digest. */
  readonly plan: {
    readonly hash: string
    readonly bytes: Uint8Array
    readonly images: readonly string[]
  }
  /** What the info file says Railpack found. */
  readonly info: RailpackInfo
  /** The settings' start command of its first service, or null. */
  readonly start: string | null
  /** Whether the top of its folder sent holds a lockfile of a Node tool. */
  readonly lockfile: boolean
}

export type RailpackFactsInput = {
  readonly server: string
  /** The pin's version of Railpack. */
  readonly version: string
  readonly builds: readonly RailpackBuildFacts[]
  /** The app's latest accepted deploy from this machine: its number and its builds; undefined with none. */
  readonly history:
    | { readonly deploy: number; readonly builds: readonly HistoryBuild[] }
    | undefined
  /** The plan kept for each service at its last deploy from this machine. */
  readonly kept: ReadonlyMap<string, KeptPlan>
}

/** The facts of the Railpack builds: rows (I9, I10), warnings (I14) and notes (I12, I13, I30). */
export function railpackFacts(input: RailpackFactsInput): {
  rows: BuildLine[]
  warnings: BuildLine[]
  notes: BuildLine[]
} {
  const rows: BuildLine[] = []
  const notes: BuildLine[] = []
  let noLockfile = false
  for (const build of input.builds) {
    const { info } = build
    const node =
      info.language === "node" && info.version !== undefined
        ? {
            version: info.version,
            ...(info.tool === undefined ? {} : { tool: info.tool }),
          }
        : null
    rows.push({
      id: "I9",
      services: [...build.services],
      node,
      start:
        (build.start === null ? null : shown(build.start)) ??
        planStart(build.plan.bytes),
      images: [...build.plan.images],
    })
    rows.push({ id: "I10" })
    const reason = againBecause(input, build)
    if (reason !== undefined) notes.push(reason)
    if (info.language === "node" && info.tool === "npm" && !build.lockfile)
      noLockfile = true
  }
  return {
    rows,
    warnings: noLockfile ? [{ id: "I14", server: input.server }] : [],
    notes,
  }
}

/** Why one build is sent and built again, I30 before I12 before I13; undefined with no history, or no Railpack build of its services there. */
function againBecause(
  input: RailpackFactsInput,
  build: RailpackBuildFacts
): LineOf<"I12" | "I13" | "I30"> | undefined {
  const { history } = input
  const service = build.services[0]!
  const before = history?.builds.find((each) =>
    build.services.some((name) => each.services.includes(name))
  )?.build.builder
  if (history === undefined || before?.name !== "railpack") return undefined
  if (before.version !== input.version)
    return { id: "I30", service, now: input.version, was: before.version }
  if (before.plan.hash === build.plan.hash) return undefined
  const now = build.info.language === "node" ? build.info.version : undefined
  const was = input.kept.get(service)
  if (
    now !== undefined &&
    was?.node !== undefined &&
    was.hash === before.plan.hash &&
    was.node !== now
  )
    return { id: "I12", service, now, was: was.node }
  return { id: "I13", service, deploy: history.deploy }
}
