/**
 * The lines of Railpack on this machine that zekno's logic says
 * (specs/016-build-from-source, contracts/cli.md CL10; design/lines.md part
 * I and its section "Written on 2026-12-01, step 2"; tasks T236 to T238),
 * each by its row with the values its sentence needs: fetching and keeping
 * Railpack and mise (I5, I6, I17, I20, I21), the run (I7's spinner, I24,
 * I35), mise's folder around it (I32 to I34, I40) and the plan (I25). What
 * each says is words.ts's (T243 to T245); a form no row gives says its id
 * (FR-092), as shared/build-lines.ts does for its rows, so a logic test
 * still finds which line is said.
 *
 * A stop is a `RailpackStop`: exit status 1, nothing signed (CL11). The
 * rest are said while the run goes on. These rows are not in
 * shared/build-lines.ts, which leaves step 2's rows to the part that needs
 * them and is near its 500 lines.
 */
import { CliError } from "../cli/errors"
import { sentenceOf } from "./words"

/** The two programs zekno fetches, keeps and checks for a Railpack build (pick 1). */
export type Program = "railpack" | "mise"

/** Why mise's folder or Railpack's own folder cannot be used (I32), the form for another user's first when two fit. */
export type FolderFault = "another_user" | "link" | "not_a_folder"

/** A line with no value: its sentence is fixed. */
type Fixed = Record<never, never>

/**
 * `service`: the service whose build Railpack plans, null at a first deploy
 * in a folder with no settings file yet (I24's and I35's forms for it).
 */
type Of = { readonly service: string | null }

/** Each id and its values. Versions are the pin's; `bytes` the pin's size of the archive. */
interface RailpackLineValues {
  /** The step's spinner while zekno fetches the program. */
  I5: { program: Program; version: string }
  /** The fetch line, once the program is kept and checked. */
  I6: { program: Program; version: string; bytes: number }
  /** The step's spinner while Railpack runs (the form found beside the list). */
  I7: Fixed
  /** A warning: the kept copy changed on disk, so it is fetched again. */
  I17: { program: Program }
  /** The archive, or the program taken from it, does not match the pin: deleted, never run. */
  I20: { program: Program; version: string }
  /** The fetch failed: no answer, another status, a redirect not allowed, or its time limit. */
  I21: { program: Program; version: string }
  /**
   * Railpack made no plan: its reason, cleaned, after the colon, empty when
   * it gave none; `unstarted`, the pin's version, when the kept Railpack
   * could not be started at all.
   */
  I24: Of & { reason: string; unstarted?: string }
  /**
   * The plan cannot be signed: `image`, an image of its four image fields
   * the pin has no digest for (cleaned); `unreadable`, core reads it as
   * `"unreadable"` or it is no JSON; `size`, in one form it is over
   * `LIMITS.planBytes`, or it was over 1 MiB as written; `none`, it names no
   * image, which a build entry needs.
   */
  I25: Of &
    (
      | { form: "image"; image: string }
      | { form: "unreadable" }
      | { form: "size" }
      | { form: "none" }
    )
  /** `/tmp/railpack` or `/tmp/railpack/mise`, the first at fault, as zekno fixes the path. */
  I32: { path: string; fault: FolderFault }
  /** The mise zekno placed changed while Railpack ran, or was removed (`gone`). */
  I33: { gone: boolean }
  /** Another zekno holds the lock: the live line at a terminal, one line on standard error with none. */
  I34: { terminal: boolean }
  /** Railpack cut at its time limit, in whole seconds. */
  I35: Of & { seconds: number }
  /** An entry of mise's folder zekno cannot remove before the run. */
  I40: Fixed
}

/** The id of a row of design/lines.md that Railpack's logic says. */
export type RailpackLineId = keyof RailpackLineValues

/** One line: its id and the values its sentence needs. */
export type RailpackLine = {
  [Id in RailpackLineId]: { id: Id } & RailpackLineValues[Id]
}[RailpackLineId]

/** The line of one id. */
export type RailpackLineOf<Id extends RailpackLineId> = Extract<
  RailpackLine,
  { id: Id }
>

/** CL11's status 1: the ids that end a run, each a stop before signing. */
const STOPS = [
  "I20",
  "I21",
  "I24",
  "I25",
  "I32",
  "I33",
  "I35",
  "I40",
] as const satisfies readonly RailpackLineId[]

/** The ids a `RailpackStop` holds. */
export type RailpackStopId = (typeof STOPS)[number]

/** Whether a line ends the run (exit status 1), or is said while it goes on. */
export const isRailpackStop = (id: RailpackLineId): id is RailpackStopId =>
  (STOPS as readonly string[]).includes(id)

/** What a line says: its row's words, or its id where no row gives them (FR-092). */
export function railpackLineText(line: RailpackLine): string {
  return sentenceOf(line) ?? line.id
}

/** A stop of Railpack on this machine: exit status 1, nothing signed (CL11). */
export class RailpackStop extends CliError {
  constructor(readonly line: RailpackLineOf<RailpackStopId>) {
    super(railpackLineText(line))
  }
}
