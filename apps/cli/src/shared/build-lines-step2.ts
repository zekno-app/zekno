/**
 * The rows of step 2 that a deploy, `zekno settings` and `zekno doctor` say
 * as lines of feature 016 (specs/016-build-from-source, contracts/cli.md
 * CL1, CL7, CL9 and CL10; design/lines.md part I and its section "Written on
 * 2026-12-01, step 2"; tasks T239 to T241), each with the values its
 * sentence needs. build-lines.ts takes them into its union, which is near
 * its 500 lines. The rows of Railpack's own run on this machine (fetching,
 * mise's folder, the run and the plan) are railpack/lines.ts's.
 *
 * No sentence is written here, nor in the logic: each says its row's words
 * (build-words-step2.ts, railpack-summary-words.ts and settings/build-words.ts,
 * T243 to T245; shared/build-text-step2.ts), and a form with no row says its
 * id (FR-092), as the rest of build-lines.ts's do.
 */

/** A line with no value: its sentence is fixed. */
type Fixed = Record<never, never>

/** Which setting of a Railpack service's file I36 names, the first in this order. */
export type NotForRailpack = "network" | "dockerfile" | "stage"

/** Each id of step 2 and its values; names as build-lines.ts holds them. */
export interface StepTwoLineValues {
  /** The first question in a folder with no Dockerfile: the programs to fetch, and their files' bytes together (pick 1). */
  I1: { programs: ("railpack" | "mise")[]; bytes: number }
  /** The same, with both programs kept on this machine. */
  I2: Fixed
  /** Under I1 and I2, dim. */
  I3: Fixed
  /** The second question: A7 with Railpack's words; `ignore`, it writes a `.dockerignore` too. */
  I8: { ignore: boolean }
  /** A Railpack build to a runner below `RAILPACK_PROTOCOL` (ops/deploy-format.ts); `version`: the runner's. */
  F2: { server: string; version: string }
  /** `set <service>.build-network none` on a Railpack build (exit status 2). */
  G21: { service: string }
  /** `zekno settings plan` for a service built from a Dockerfile, or (`image`) one that runs an image; exit status 1. */
  G24: { service: string; image?: boolean }
  /** `set <service>.dockerfile` or `.stage` on a Railpack service (exit status 2). */
  G49: { service: string; setting: "dockerfile" | "stage" }
  /** A Railpack build that names a build secret, before signing; `secret` the first in the file's order. */
  H15: { service: string; secret: string }
  /** `set <service>.build-secrets` on a Railpack build (exit status 2). */
  H16: { service: string }
  /** A note: what the signature does not cover, for Railpack (in B21's place). */
  I15: Fixed
  /** A warning: a plain variable a Railpack build is not given, a name core keeps from it (FR-037b). */
  I16: { service: string; name: string }
  /** No Railpack for this system, as Node names it (`process.platform`, `process.arch`). */
  I23: { platform: string; arch: string }
  /** `--fresh` with a Railpack build. */
  I26: { service: string }
  /** More than 32 plain variables a Railpack build would be given. */
  I27: { service: string; count: number }
  /** A Railpack service whose file sets `build.network` none, `build.dockerfile` or `build.stage`, the first of them. */
  I36: { file: string; service: string; setting: NotForRailpack }
  /** A plain variable named `RAILPACK_…` or `MISE_…`, any case, the first in the build's sorted order. */
  I37: { service: string; name: string }
  /** The same at `set <service>.plain.<NAME>` on a Railpack service (exit status 2). */
  I38: { service: string; name: string }
  /** The server's Docker does not use the containerd image store, as `builder` says (pick 7). */
  I39: { server: string; service: string }
  /** The runner's `no_containerd_store` (pick 7). */
  R12c: Fixed
  /** `zekno doctor`, this machine: the kept copy of Railpack or (pick 1) mise, verified, changed since fetched, or not fetched. */
  G40: {
    program: "railpack" | "mise"
    version: string
    state: "verified" | "changed" | "missing"
  }
  /** `zekno doctor --builds`, a server whose runner reports its image store (pick 7). */
  G50: { server: string; store: "containerd" | "other" }
  /**
   * The short form of a Railpack build's plan, a block of the summary (T238;
   * lines.md, "Written on 2026-12-01, step 2", I9): the services it serves;
   * `node`, I7's version and tool from the info file, null when I7 has no
   * detail; `start`, the settings' start command, else the plan's, cleaned,
   * null with neither; `images`, the build's images by digest.
   */
  I9: {
    services: string[]
    node: { version: string; tool?: string } | null
    start: string | null
    images: string[]
  }
  /** Under I9, dim: where the whole plan is. */
  I10: Fixed
  /** A note: the Node version Railpack picks now, and the one kept with the service's last plan from this machine. */
  I12: { service: string; now: string; was: string }
  /** A note: the plan's fingerprint differs from the one this machine's history signed at `deploy`, the reason not known. */
  I13: { service: string; deploy: number }
  /** A warning: npm, and no lockfile of a Node tool at the top of the folder sent. */
  I14: { server: string }
  /** A note: the pin's Railpack now, and the one the history's build entry signed. */
  I30: { service: string; now: string; was: string }
}
