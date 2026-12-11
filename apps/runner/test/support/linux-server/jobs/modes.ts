/**
 * Each check of feature 016's Linux checks and where it stands
 * (specs/016-build-from-source, T009; quickstart.md, "Phase 0" and "The
 * jobs"; research/map-checks.md part 7): `record`, which prints what it saw
 * and fails only on its own fault, or `assert`; and its file, or, while it
 * has none, the task that writes it. L18 asserts from its first run
 * (quickstart.md, phase 0, item 3); each task of phase 5 that turns a check
 * to assert changes its line (T158 L2, T159 L3, L4 and L4b, T160 L5, T161
 * L6 and L7, T162 L8, L9 and L10, T163 L17, T164 L1, T165 L11, which the
 * CLI's checks hold since its driver and clean-up are the CLI's, on the Mac
 * only), and in step 1b T205 L12 to L15, through the runner, while L16
 * stays a record (plan.md's step 1b item 5 has it assert; T260 writes the
 * difference into "As built"). The B checks assert
 * with their files: B4's proof part, the proofs of T168, T169, T170 and
 * step 1b's T206; B1's
 * Dockerfile part and B4's ARM64 part, the proofs of T168 and T169 on ARM64
 * (T173); B5, T171's proof with T172's part; B2 and B3's fingerprint part,
 * SC-013's comparison (T166); B6, T174's proof of the update from runner
 * 0.1.1. A check that asserts may still only be observed
 * where its job's row says so (`jobs.ts`, `observedHere`): there it records.
 *
 * L7 has two parts: its disk part, and the check of US9's kept images
 * (T167), which quickstart.md's table gives no row of its own; both run in
 * `checks` at the floor on both stores, where L7 runs.
 *
 * A task that writes a check puts its file in place of its own name, on its
 * check's line, and that removes the check's skip line from run-checks.ts. A
 * check with two parts names each part so. Files are paths from the
 * repository's root, of the form FILE_FORM gives.
 *
 * L19 (how the builder reads a line in the JSON form followed by more text)
 * and L20 (what `docker buildx history inspect` gives) were added on the
 * maintainer's decision D15 of 2026-11-28, written with no task of their
 * own; T117's reader and T085 read their records.
 *
 * Step 2 (T217): R2 and R3 name the check of the fixture `node-railpack`'s
 * plan, and so does B3's Railpack part, which is R3's macOS side (map-checks
 * part 7: "SC-013 and R3, macOS side"), so the `macos` job runs it and hands
 * its plan to `checks`. R2's build of that plan on Linux is check R1's
 * (T219). T246 turns R1 to R9 and R16 to assert through the runner and
 * zekno of step 2, as T221 recorded them; R10 stays a record (FR-037h keeps
 * Railpack secrets refused), and so does R4's `--network none` build, within
 * R4's file; R6 is the pin tool's step of `checks` (T214), which fails on a
 * difference: its place is that step's name, so run-checks.ts runs nothing
 * for it and prints no skip line beside the step. T247's proof of step 2 is B1's Railpack part, in job `arm64`,
 * and part of B4's proof part, in job `proof`.
 */

export const CHECK_IDS = [
  "L1",
  "L2",
  "L3",
  "L4",
  "L4b",
  "L5",
  "L6",
  "L7",
  "L8",
  "L9",
  "L10",
  "L11",
  "L12",
  "L13",
  "L14",
  "L15",
  "L16",
  "L17",
  "L18",
  "L19",
  "L20",
  "R1",
  "R2",
  "R3",
  "R4",
  "R5",
  "R6",
  "R7",
  "R8",
  "R9",
  "R10",
  "R16",
  "B1",
  "B2",
  "B3",
  "B4",
  "B5",
  "B6",
] as const
export type CheckId = (typeof CHECK_IDS)[number]

export type Mode = "record" | "assert"

/** A check that is a step of the workflow and has no file: the step's name in `linux-checks.yml`. */
export type Step = { readonly step: string }

/** The task that writes a check (`T011`), or its file, or its files, or the workflow's step it is. */
export type Place = string | readonly string[] | Step

export type Check =
  | { readonly mode: Mode; readonly at: Place }
  | { readonly mode: Mode; readonly parts: Readonly<Record<string, Place>> }

/** The proofs of a folder with a Dockerfile (T168, T169), which B1 and B4 run on each processor (T173). */
const DOCKERFILE_PROOFS = [
  "apps/cli/test/scenarios/linux-proof-dockerfile.test.ts",
  "apps/cli/test/scenarios/linux-proof-failed.test.ts",
] as const

/** The check of `node-railpack`'s plan on macOS and Linux (T217): R2, R3 and B3's Railpack part. */
const RAILPACK_PLAN = "apps/cli/test/linux-checks/railpack-plan.test.ts"

/** The builds of `node-railpack` with RB8's list in the stand-in (T219): R1 and R5; it also records R2's build of the macOS plan on Linux, where R1 runs. */
const RAILPACK_BUILD = "apps/runner/test/linux-checks/railpack-build.test.ts"

/** What reaches a Railpack build, with RB8's list in the stand-in (T220): R4, R7, R8, R9 and R10. */
const RAILPACK_INPUTS = "apps/runner/test/linux-checks/railpack-inputs.test.ts"

/** The proof of step 2, a folder with no Dockerfile built with Railpack (T247). */
const RAILPACK_PROOF = "apps/cli/test/scenarios/linux-proof-railpack.test.ts"

export const MODES: Readonly<Record<CheckId, Check>> = {
  L1: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/released-runner.test.ts",
  },
  L2: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/syntax-line.test.ts",
  },
  L3: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/cache-and-identity.test.ts",
  },
  L4: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/cache-and-identity.test.ts",
  },
  L4b: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/cache-and-identity.test.ts",
  },
  L5: { mode: "assert", at: "apps/runner/test/linux-checks/stopping.test.ts" },
  L6: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/memory-and-disk.test.ts",
  },
  L7: {
    mode: "assert",
    parts: {
      disk: "apps/runner/test/linux-checks/memory-and-disk.test.ts",
      "kept images": "apps/runner/test/linux-checks/kept-images.test.ts",
    },
  },
  L8: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/registry-and-proxies.test.ts",
  },
  L9: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/materials-and-records.test.ts",
  },
  L10: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/materials-and-records.test.ts",
  },
  L11: {
    mode: "assert",
    at: "apps/cli/test/linux-checks/upload-times.test.ts",
  },
  L12: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/secret-reads.test.ts",
  },
  L13: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/secret-reads.test.ts",
  },
  L14: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/secrets.test.ts",
  },
  L15: {
    mode: "assert",
    at: "apps/runner/test/linux-checks/secret-salts.test.ts",
  },
  L16: {
    mode: "record",
    at: "apps/runner/test/linux-checks/secrets.test.ts",
  },
  L17: { mode: "assert", at: "apps/cli/test/linux-checks/file-choice.test.ts" },
  L18: { mode: "assert", at: "apps/runner/test/linux-checks/sandbox.test.ts" },
  L19: {
    mode: "record",
    at: "apps/runner/test/linux-checks/json-form.test.ts",
  },
  L20: {
    mode: "record",
    at: "apps/runner/test/linux-checks/history-inspect.test.ts",
  },
  R1: { mode: "assert", at: RAILPACK_BUILD },
  R2: { mode: "assert", at: RAILPACK_PLAN },
  R3: { mode: "assert", at: RAILPACK_PLAN },
  R4: { mode: "assert", at: RAILPACK_INPUTS },
  R5: { mode: "assert", at: RAILPACK_BUILD },
  R6: { mode: "record", at: { step: "Railpack's release (R6)" } },
  R7: { mode: "assert", at: RAILPACK_INPUTS },
  R8: { mode: "assert", at: RAILPACK_INPUTS },
  R9: { mode: "assert", at: RAILPACK_INPUTS },
  R10: { mode: "record", at: RAILPACK_INPUTS },
  R16: {
    mode: "assert",
    at: "apps/cli/test/linux-checks/railpack-prepare.test.ts",
  },
  B1: {
    mode: "assert",
    parts: { Dockerfile: DOCKERFILE_PROOFS, Railpack: RAILPACK_PROOF },
  },
  B2: { mode: "assert", at: "apps/cli/test/linux-checks/fingerprint.test.ts" },
  B3: {
    mode: "assert",
    parts: {
      fingerprint: "apps/cli/test/linux-checks/fingerprint.test.ts",
      Railpack: RAILPACK_PLAN,
    },
  },
  B4: {
    mode: "assert",
    parts: {
      proof: [
        ...DOCKERFILE_PROOFS,
        "apps/cli/test/scenarios/linux-proof-rollback.test.ts",
        "apps/cli/test/scenarios/linux-proof-secrets.test.ts",
        RAILPACK_PROOF,
      ],
      ARM64: DOCKERFILE_PROOFS,
    },
  },
  B5: {
    mode: "assert",
    at: "apps/cli/test/scenarios/linux-proof-older-engine.test.ts",
  },
  B6: {
    mode: "assert",
    at: "apps/cli/test/scenarios/linux-proof-update.test.ts",
  },
}

const TASK = /^T\d{3}$/

/** A check's file: under a package's `test/linux-checks/`, or a proof of `apps/cli/test/scenarios/`. */
export const FILE_FORM =
  /^apps\/(?:runner|cli)\/test\/linux-checks\/[a-z0-9-]+\.test\.ts$|^apps\/cli\/test\/scenarios\/linux-proof-[a-z0-9-]+\.test\.ts$/

/** True while a place names the task that will write the check. */
export function isTask(place: Place): place is string {
  return typeof place === "string" && TASK.test(place)
}

/** True when a place names a step of the workflow, which run-checks.ts does not run. */
export function isStep(place: Place): place is Step {
  return typeof place === "object" && "step" in place
}

/** The files a place names; none for a task or a step. */
export function filesOf(place: Place): readonly string[] {
  if (isTask(place) || isStep(place)) return []
  return typeof place === "string" ? [place] : place
}

/** What a skip line or a record line calls a part: `B1 (Dockerfile part)`. */
export function partLabel(id: CheckId, part: string): string {
  return `${id} (${part} part)`
}

export type Unit = { readonly label: string; readonly place: Place }

/**
 * A check as it is run: itself, or each of its parts (only `parts` when
 * given). A part the check does not have throws.
 */
export function unitsOf(
  id: CheckId,
  parts?: readonly string[],
  modes: Readonly<Record<CheckId, Check>> = MODES
): Unit[] {
  const check = modes[id]
  if ("at" in check) {
    if (parts !== undefined) throw new Error(`${id} has no parts`)
    return [{ label: id, place: check.at }]
  }
  const names = parts ?? Object.keys(check.parts)
  return names.map((part) => {
    const place = check.parts[part]
    if (place === undefined) throw new Error(`${id} has no ${part} part`)
    return { label: partLabel(id, part), place }
  })
}

/** Every id and part label a record line may name. */
export function labels(): string[] {
  return CHECK_IDS.flatMap((id) => [
    id,
    ...unitsOf(id)
      .map((unit) => unit.label)
      .filter((label) => label !== id),
  ])
}

/** The line run-checks.ts prints for an id or part that has no file yet. */
export function notWritten(label: string): string {
  return `${label} skipped: not written yet`
}
