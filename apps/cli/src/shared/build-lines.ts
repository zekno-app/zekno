/**
 * The lines of feature 016 that zekno's logic says, by their row in
 * specs/016-build-from-source/design/lines.md, each with the values its
 * sentence needs (plan.md step 1 item 3; tasks T104). No sentence is written
 * here: a line says its row's words (shared/build-text.ts, written by the
 * words tasks of phase 4, T140 to T156), and a row whose words are a later
 * task's says its id (FR-092), so a logic test checks which line is said.
 *
 * A stop is a `BuildStop` (exit status 1) and a setting `zekno settings set`
 * or `unset` refuses is a `BuildValueRefused` (exit status 2), as CL11's
 * table gives them (contracts/cli.md CL11, CL1).
 *
 * Step 1b's rows are here since T200 to T202 (part H, B19, C31, F3, F4b,
 * R12b, G45, G46), and say their words since T203 and T204. Step 2's are
 * build-lines-step2.ts's (T239 to T241), Railpack's own run railpack/lines.ts's.
 * Left out: rows of step 2 drawn by the screens (G23 by `zekno settings
 * plan`, G31 as G28's and G29's forms); rows removed on
 * 2026-11-27 (C30, E14, R15); rows kept as today's lines, said where today's
 * code says them (H6 is B25's); H1, the change line of `build-secrets`,
 * drawn as every change line is; and a line's plain form, which is the same
 * line with no terminal (B29, D10, E18, G32, G42). The stage row's labels
 * (D1, D7, D8's time) and the settings' row labels (G1 to G11, G14, J13 to
 * J18) are drawn by the screens from the deploy's stage and the settings.
 */
import type {
  AppBuildsAnswer,
  Arch,
  BuildReason,
  BuildRecord,
} from "@workspace/core"

import { CliError, WrongInput } from "../cli/errors"
import type { StepTwoLineValues } from "./build-lines-step2"
import { sentenceOf } from "./build-text"

/** A line with no value: its sentence is fixed. */
type Fixed = Record<never, never>

/** A top-level folder of the folder sent, with the bytes it holds (B4, B12, C1). */
export type FolderBytes = { folder: string; bytes: number }

/** Services built from one recipe, which share one build (B9, B28, D12); step 2's by Railpack at its version. */
export type BuildGroup =
  | { services: string[]; dockerfile: string }
  | { services: string[]; railpack: string }

/** Why a path was left out of the pack (B5; contracts/cli.md CL2, "Entries"). */
export type LeftOutRule =
  "ignore_file" | "zekno" | "secret_looking" | "link" | "not_a_file"

/** What a secret-looking file looks like it holds (B8, B26, E7; CL2, "The secret-looking list"). */
export type SecretKind = "private_key" | "secrets"

/**
 * How a stage built takes in an image other than its base: a `COPY --from`
 * or a mount's `from` (security-review.md S2-1, decided on 2026-11-30; the
 * (a) forms of B14, H3 and H4a). Left out of a line, the image is a base.
 */
export type ImageUse = "copy" | "mount"

/** An image a stage built copies from or mounts, named without a digest, and how it takes it in (S2-1). */
export type TakenImage = { readonly image: string; readonly use: ImageUse }

/**
 * Which form BuildKit reads as a request for another Dockerfile reader a
 * line has (CO6; check L2): `# syntax=`, `// syntax=`, or a Dockerfile that
 * is a JSON object. B15 and H20 say each in its own words (lines.md,
 * "Written on 2026-11-29" part B, approved on 2026-11-30); left out, `#`.
 */
export type SyntaxForm = "#" | "//" | "json"

/** The failed build's lead, as each line of part E names it: `running` is the deploy the app still runs, null when none runs yet. */
type Failed = {
  service: string
  server: string
  app: string
  running: number | null
}

/**
 * Each id and its values. Names: `server`, `app` and `service` as they
 * passed their rule; `deploy`, `running`, `signed` deploy numbers; `file`
 * the settings file or the Compose file as zekno shows it; `path` a path in
 * the folder sent, `/` between folders; sizes in bytes; times and limits in
 * seconds, as the runner gives them. Step 2's are build-lines-step2.ts's.
 */
interface BuildLineValues extends StepTwoLineValues {
  // A. The first deploy in a folder with a Dockerfile (contracts/cli.md CL6).
  A1: Fixed
  A2: Fixed
  A3: Fixed
  A4: { service: string; port: number }
  /** The lines of the proposed `.dockerignore`. */
  A5: { lines: string[] }
  A5a: { path: string }
  A6: Fixed
  /** `ignore`: the answer also writes a `.dockerignore` (A7, A12, A18, G25). */
  A7: { ignore: boolean }
  A8: { port: number }
  A9: Fixed
  A10: { port: number | null }
  A12: { ignore: boolean }
  A14: { dockerfiles: { path: string; port: number | null }[] }
  A15: { dockerfile: string }
  A18: { ignore: boolean }

  // B. The summary before signing (CL5).
  B1: { server: string }
  /** `root` as shown from the settings file's folder; `top`: it is the top of the git repository. */
  B2: { server: string; root: string; top: boolean }
  B3: { files: number; bytes: number }
  B4: { largest: FolderBytes[] }
  /** `ignoreFile`: the ignore file in use, null when there is none. */
  B5: {
    groups: { rule: LeftOutRule; paths: string[] }[]
    ignoreFile: string | null
  }
  B6: { file: string; paths: string[] }
  B7: { path: string }
  /** `include`: the service's `source.include` as the file holds it, cleaned, which its advice keeps (approved on 2026-12-01). */
  B8: { path: string; service: string; kind: SecretKind; include: string[] }
  B9: { builds: BuildGroup[] }
  /** The plain variables each build reads, names only (FR-072b). */
  B10: { reads: { service: string; names: string[] }[] }
  B11: { service: string; port: number }
  B12: { bytes: number; largest: FolderBytes[] }
  B13: Fixed
  /** One line for each base image named without a digest; with `use`, B14 (a), for an image a step copies from or mounts. */
  B14: { service: string; image: string; use?: ImageUse }
  /**
   * A `# syntax=` line in a build that reads no secret: refused before
   * signing in every build (plan item 11 (a), as check L2 settled it on
   * 2026-11-28). `line`: the first line core's `syntaxLinesOf` finds, from 1.
   */
  B15: { service: string; line: number; server: string; form?: SyntaxForm }
  B16: { service: string; name: string }
  B17: { service: string; name: string }
  B18: { service: string; name: string; app: string }
  /** The names that reach only the running app; `railpack`: a Railpack build's form, its secrets only (step 2). */
  B20: { service: string; names: string[]; railpack?: boolean }
  B21: Fixed
  B22: { service: string }
  B23: { service: string; name: string }
  B24: { server: string }
  B26: { server: string; file: string; path: string; kind: SecretKind | "git" }
  B28: { builds: BuildGroup[]; files: number; bytes: number }
  /** `reported`: the fresh build the server reports, null when none; `signed`: the one from this machine's history. */
  B30: {
    server: string
    service: string
    reported: number | null
    signed: number
  }

  // C. Stops before signing (CL7 steps 1 to 4).
  C1: { bytes: number; largest: FolderBytes[] }
  /** The distinct pieces of the deploy's packs, the most one deploy carries, and the folders sent (decided 2026-11-28, D9). */
  C1a: { pieces: number; bound: number; folders: number }
  C2: { entries: number; largest: { folder: string; entries: number }[] }
  C3: Fixed
  C4: Fixed
  C5: { path: string }
  C6: { path: string }
  C7: { path: string; why: "not_utf8" | "control_character" | "too_long" }
  C8: { file: string; service: string }
  C9: { file: string; image: string }
  C10: { service: string; image: string }
  /** `instruction` as written, and the variable to give a default, null when the form has none. */
  C11: {
    service: string
    instruction: string
    line: number
    variable: string | null
  }
  C12: { service: string; url: string; line: number }
  C13: { service: string; url: string; line: number }
  C14: { service: string; count: number }
  C15: { service: string; name: string; bytes: number }
  C16: { app: string; bytes: number }
  C17: { app: string; count: number }
  C18: { service: string; stage: string; stages: string[] }
  C19: { file: string; path: string }
  C20: { file: string; service: string; dockerfile: string; folder: string }
  C21: { app: string }
  C21a: { file: string; service: string; dockerfiles: string[] }
  C21b: {
    service: string
    folder: string
    relation: "is" | "holds"
    whose: "home" | "zekno"
  }
  C21c: { app: string }
  /** `repository`: the settings file is in a git repository. */
  C22: { file: string; service: string; repository: boolean }
  C23: { file: string; service: string }
  C24: { file: string; service: string }
  C25: { file: string; service: string }
  C26: { file: string; service: string }
  C27: { file: string; service: string }
  C28: { file: string; service: string }
  C29: { file: string; service: string }

  // The runner's refusals (CL7, "The answer"; core.md CO10).
  R11: Fixed
  R12: Fixed
  /** `docker_too_old` for the build plugin, below 0.34.1 (plan item 11 (a)). */
  R12a: Fixed
  R13: Fixed
  /** The free disk and the floor the runner reports. */
  R14: { server: string; free: number; floor: number }

  // D. The deploy while it runs (CL7 steps 12 and 13).
  /** Bytes sent of the total. */
  D2: { sent: number; total: number }
  D3: { server: string; sent: number; total: number }
  /** The builder's latest line, already cleaned. */
  D4: { line: string }
  D5: { service: string; line: string }
  D6: { service: string; deploy: number }
  D9: { service: string; port: number; server: string }
  D12: { builds: BuildGroup[] }
  D13: { service: string }
  D14: Fixed
  D15: { server: string; service: string; deploy: number }
  D16: { server: string; service: string; deploy: number }
  /** One builder's line on standard error, already cleaned. */
  D17: { line: string }
  /** `seconds` since the other app's build started and its `limit`, as `busy` carries them. */
  D19: { server: string; app: string; seconds: number; limit: number }
  D20: { server: string }

  // E. A failed build (CL7, "The answer").
  E1: Failed & { running: number }
  E2: Omit<Failed, "running">
  /** The failing step and its error from `build_error`, cleaned, and the builder's last lines. */
  E3: { step: string; error: string; lines: string[] }
  E4: { shown: number; total: number }
  E6: Fixed
  /** A `COPY` or `ADD` of a file zekno's own rule left out; `include` as B8's, as the deploy that failed read it. */
  E7: Failed & { path: string; kind: SecretKind; include: string[] }
  E8: Failed
  /** The build's time limit, in seconds. */
  E9: Failed & { limit: number }
  E10: Failed
  E11: Failed & { image: Arch; host: Arch }
  E12: Failed
  /** The team list's version, the signer, and the deploy that was not started. */
  E13: Failed & { team: number; signer: string; deploy: number }
  /** `reserved_image`: the build used, or asked for, an image under `zekno.invalid/` (plan item 17 (c), (a) beside it, as check L9 settled it on 2026-11-28). */
  E20: Failed
  E15: { server: string; app: string; seconds: number; limit: number }
  E15a: { server: string; app: string; phase: "stopping" | "starting" }
  E17: { app: string }

  // F. What old and new programs say (CL13).
  /** `version`: the runner's, undefined for a runner that does not speak sessions. */
  F1: { server: string; version: string | undefined }
  /** The engine's version, as `builder` reports it. */
  F4: { server: string; engine: string }
  /** The build plugin's version, as `builder` reports it, below 0.34.1 (plan item 11 (a)). */
  F4a: { server: string; buildx: string }
  F5: { file: string; service: string }
  F11: Fixed

  // G. Settings, status, doctor and rollback (CL1, CL8, CL9).
  G12: { service: string; image: string; dockerfile: string }
  G13: { service: string; dockerfile: string; image: string }
  G16: { service: string }
  G17: { service: string }
  G18: Fixed
  G19: Fixed
  /** The setting whose value is refused; `railpack`, the builder a zekno of step 1 does not know; `image`, a name under `zekno.invalid`. */
  G20: {
    refused:
      | "builder"
      | "railpack"
      | "dockerfile"
      | "stage"
      | "build-timeout"
      | "build-network"
      | "root"
      | "image"
  }
  /**
   * `made`: from the code packed here; at deploy since the server reports a
   * fresh build, or (step 1b) since the build reads secrets, whose versions
   * on the server make its key; or, in a folder with no zekno.json, a second
   * note after the service's other one: the name holds the app as `<app>`
   * (decided 2026-11-28, D6).
   */
  G22: {
    service: string
    server: string
    made: "from_code" | "fresh" | "secrets" | "no_zekno_json" | "railpack"
  }
  G25: { ignore: boolean }
  /** `built`: the record's time; (step 2, G31) `railpack`, the Railpack version of a Railpack build's record. */
  G28: {
    service: string
    built: string
    builder: "dockerfile" | "railpack"
    railpack?: string
  }
  G29: { server: string; record: BuildRecord }
  /** How the latest build ended, by the runner's reason: a dropped connection never ends a build (approved on 2026-12-01). */
  G30: { deploy: number; ended: BuildReason }
  G33: { engine: string; arch: Arch }
  /** `none`: no Docker at all (`no_docker`), said in its form of 2026-11-28. */
  G34: { server: string; engine: string; none?: boolean }
  /** The build plugin's version, below 0.34.1 (plan item 11 (a)). */
  G34a: { server: string; buildx: string }
  G35: { server: string }
  /** `version`: the runner's, undefined for a runner that does not speak sessions, as F1's. */
  G36: { server: string; version: string | undefined }
  /** What images and the build cache take. */
  G37: { bytes: number }
  G38: { server: string; free: number; floor: number }
  G39: { server: string; memory: number }
  /** The build records that still run after their build was stopped (`stale`). */
  G39a: { count: number }
  /**
   * `found`: by the runner (`pack_missing`), or before signing (`builds` with
   * `check`); `failed`: the deploy rolled back to ended `build_failed`, so its
   * build never made an image (its form of 2026-11-28, found before signing).
   */
  G43: {
    server: string
    deploy: number
    found: "runner" | "before_signing"
    failed?: boolean
  }
  G44: { server: string; deploy: number; found: "runner" | "before_signing" }
  /** `pack_missing` to a rollback that names no image of the builds it signed, or to a deploy that signed no build. */
  G47: { server: string; to: "rollback" | "deploy" }
  /** A build of the app still under way, as `builds` says (`building`); `seconds` and `limit` as the runner gives them (2026-12-01). */
  G48: Omit<NonNullable<AppBuildsAnswer["building"]>, "sequence"> & {
    deploy: number
  }

  // J. The full-screen app. `dockerfile`: J10's form for a folder with one, else its step-2 form.
  J10: { dockerfile: boolean }
  J19: Fixed

  // H and the rows of step 1b (T200 to T202). `secret`: a build secret's name, `secrets` a build's, in the order signed.
  /** `secrets`: the build secrets the build already reads, which B19's advice keeps (approved on 2026-11-30). */
  B19: { service: string; name: string; app: string; secrets: string[] }
  /** More than 32 build secrets for one build, read from the file. */
  C31: { file: string; service: string }
  /** A build with secrets for a runner below `BUILD_SECRETS_PROTOCOL` (ops/deploy-format.ts). */
  F3: { server: string; version: string }
  /** The server's engine or build plugin, as `builder` reports it, newer than the runner's `covered` (plan item 12 (i)). */
  F4b: {
    server: string
    part: "engine" | "buildx"
    version: string
    service: string
    secrets: string[]
  }
  /** `docker_unchecked` (plan item 12 (i)). */
  R12b: Fixed
  /** A rollback whose build read a secret set again (G45) or removed (G46) since; `deploy`: the one rolled back to. */
  G45: { secret: string; deploy: number; app: string; server: string }
  G46: { secret: string; deploy: number; app: string; server: string }
  /** B10 in its step-1b form, for a deploy whose builds read a named secret: for each build, its plain variables and its build secrets. */
  H2: { reads: { service: string; names: string[]; secrets: string[] }[] }
  /** B14 in its form for a build that reads named secrets, one line for each base image named without a digest; with `use`, H3 (a) (S2-1). */
  H3: { service: string; image: string; secrets: string[]; use?: ImageUse }
  /**
   * The question, once for each secret, service, app and server. Its block
   * holds an H4a for each of `images`, the base images of that build named
   * without a digest, then one for each of `taken` (H4a (a), S2-1), then H5.
   */
  H4: {
    service: string
    secret: string
    images: string[]
    taken?: readonly TakenImage[]
  }
  H4a: { secret: string; image: string; use?: ImageUse }
  H5: Fixed
  /** A note: the build reads a secret set again since the app's latest accepted deploy from this machine. */
  H7: { service: string; secret: string }
  /** No terminal, and no yes on this machine for that secret, service, app and server. */
  H9: { service: string; secret: string }
  /** A credential name, at deploy (H10, exit status 1) and at `zekno settings set` (H11, exit status 2). */
  H10: { name: string }
  H11: { name: string }
  /** Not a secret of the app on the server (H12), or one removed (H13), as the listing found it. */
  H12: { service: string; secret: string; app: string; server: string }
  H13: { service: string; secret: string; app: string }
  /** More than 32 build secrets for one build, at `zekno settings set`. */
  H14: { service: string }
  /** A `# syntax=` line in a build that reads a secret; `line`: the first core's `syntaxLinesOf` finds, from 1. */
  H20: {
    service: string
    secrets: string[]
    line: number
    server: string
    form?: SyntaxForm
  }
}

/** The id of a row of design/lines.md that the logic says. */
export type BuildLineId = keyof BuildLineValues

/** One line: its id and the values its sentence needs. */
export type BuildLine = {
  [Id in BuildLineId]: { id: Id } & BuildLineValues[Id]
}[BuildLineId]

/** The line of one id. */
export type LineOf<Id extends BuildLineId> = Extract<BuildLine, { id: Id }>

/** CL11's status 1: ids that end a run. */
const STOPS = [
  // Every new stop before signing, item 23's new stops (C21a to C21c, D20), and C1a (decided 2026-11-28, D9).
  ...["C1", "C1a", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10"],
  ...["C11", "C12", "C13", "C14", "C15", "C16", "C17", "C18", "C19", "C20"],
  ...["C21", "C21a", "C21b", "C21c", "D20", "F1", "F4", "F4a", "F5", "G43"],
  // G44, and B15's refusal of a `# syntax=` line (plan item 11 (a)).
  ...["G44", "B15"],
  // Step 1b: its stops before signing, C31 read from the file, and the runner's `docker_unchecked`.
  ...["C31", "F3", "F4b", "G45", "G46", "H9", "H10", "H12", "H13", "H20"],
  "R12b",
  // `pack_missing` to a rollback or a deploy that sends no code (approved on 2026-11-30).
  "G47",
  // Step 2: its stops before signing (CL10) and the runner's `no_containerd_store` (pick 7).
  ...["F2", "H15", "I23", "I26", "I27", "I36", "I37", "I39", "R12c", "G24"],
  // A fault of the settings file, said when it is read (lines.md part C).
  ...["C22", "C23", "C24", "C25", "C26", "C27", "C28", "C29"],
  // `build_failed`: the lead of each reason.
  ...["E1", "E2", "E7", "E8", "E9", "E10", "E11", "E12", "E13", "E20"],
  // A runner's refusal, a `busy` whose wait ran out among them.
  ...["R11", "R12", "R12a", "R13", "R14", "F11", "E15", "E15a"],
  // Ctrl-C or a dropped connection during the upload or the wait, and a drop during the build (decided 2026-11-28, CL11).
  ...["D14", "D16"],
  // `zekno logs --build` with nothing saved.
  "E17",
] as const satisfies readonly BuildLineId[]

/**
 * CL11's status 2: a value `zekno settings set` refuses (G20, H11, H14), and, made as
 * today's refusals of `set` and `unset` are (CS5, CS6, CS15), an unset it
 * refuses and a setting it does not know.
 */
const REFUSED_SETTINGS = [
  "G16",
  "G17",
  "G18",
  "G19",
  "G20",
  // Step 1b: a credential name and more than 32 build secrets (CL1).
  "H11",
  "H14",
  // Step 2: a value a Railpack build refuses (CL1).
  ...["G21", "G49", "H16", "I38"],
] as const satisfies readonly BuildLineId[]

/** The ids a `BuildStop` holds. */
export type StopId = (typeof STOPS)[number]
/** The ids a `BuildValueRefused` holds. */
export type RefusedSettingId = (typeof REFUSED_SETTINGS)[number]

/** The exit status a line ends a run with (CL11), undefined for a line said while the run goes on or under a stop. */
export function exitStatusOf(id: BuildLineId): 1 | 2 | undefined {
  if ((STOPS as readonly string[]).includes(id)) return 1
  if ((REFUSED_SETTINGS as readonly string[]).includes(id)) return 2
  return undefined
}

/** What a line says: its row's words, or its id while they are a later task's (FR-092). */
export function lineText(line: BuildLine): string {
  return sentenceOf(line) ?? line.id
}

/** A stop that ends the run with exit status 1, holding the line said (CL11). */
export class BuildStop extends CliError {
  constructor(readonly line: LineOf<StopId>) {
    super(lineText(line))
  }
}

/**
 * A setting `zekno settings set` or `unset` refuses: exit status 2, said
 * without the help line, as today's value refusals are (`WrongInput`; CL1,
 * CL11).
 */
export class BuildValueRefused extends WrongInput {
  constructor(readonly line: LineOf<RefusedSettingId>) {
    super(lineText(line))
  }
}
