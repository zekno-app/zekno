/**
 * Checks R2 and R3, and B3's Railpack part (R3's macOS side), each printing
 * its record line and then asserting, as `modes.ts` has them since T246
 * (specs/016-build-from-source, T217; quickstart.md, step 2;
 * research/map-checks.md part 7, R2, R3 and B3). The fixture is
 * `node-railpack` of apps/runner/test/support/linux-server/fixtures, whose
 * plan `plan.macos.json` was made on the Mac by hand (plan.macos.md says
 * when and how). Railpack is the pinned program from the archives the pin
 * tool kept, named by ZEKNO_RAILPACK_ARCHIVES and checked against
 * `src/railpack/railpack-release.json` before it is used; this file fetches
 * nothing. It runs `railpack prepare` as contracts/cli.md CL10 says
 * (`support/railpack/prepare-run.ts`).
 *
 * - R2, where its job runs it: the committed plan is dated and names only
 *   images the pin holds by digest, so check R1 (T219) can build it on
 *   Linux on x86-64. It needs no stand-in, so it runs in the whole suite.
 * - R3, the Linux side: in the stand-in `gate.ts` names, Railpack for its
 *   processor makes the fixture's plan, compared with the committed one; in
 *   job `checks` on GitHub, the plan the `macos` job handed on
 *   (ZEKNO_MACOS_PLAN) is compared too. Without ZEKNO_LINUX_SERVER it
 *   prints its one skip line.
 * - B3's Railpack part, the macOS side, on macOS only: Railpack for this Mac
 *   makes the plan, compared with the committed one; in job `macos` it is
 *   written to GITHUB_OUTPUT as `plan=<base64 of its bytes>`, which the job
 *   hands to `checks`. Without ZEKNO_RAILPACK_ARCHIVES it prints one skip
 *   line, except in a job on GitHub, where the archives must be there.
 *
 * A plan that differs fails with the first key that differs (T217). Each
 * run removes its own folders and what Railpack added under /tmp/railpack.
 */
import { describe, expect, test } from "bun:test"
import { appendFileSync, readFileSync } from "node:fs"
import { arch, platform } from "node:os"
import { join } from "node:path"

import { gate } from "../../../runner/test/support/linux-server/gate"
import { runsHere } from "../../../runner/test/support/linux-server/jobs/jobs"
import { record } from "../../../runner/test/support/linux-server/jobs/record"
import type { RailpackSystem } from "../../src/railpack/release"
import {
  differenceWords,
  firstDifference,
} from "../support/railpack/difference"
import {
  ARCHIVES_VARIABLE,
  archivesFolder,
  committedPin,
  keptProgram,
  linuxSystem,
} from "../support/railpack/kept-program"
import { planImages } from "../support/railpack/plans"
import {
  fixtureApp,
  FIXTURES,
  PLAN_LIMIT,
  prepareInStandIn,
  prepareOnHost,
  type Prepared,
} from "../support/railpack/prepare-run"

const FIXTURE = "node-railpack"
const committed = new Uint8Array(
  readFileSync(join(FIXTURES, FIXTURE, "plan.macos.json"))
)
const env = process.env
const job = env.ZEKNO_CHECK_JOB ?? ""
const onGitHub = job !== "" && env.GITHUB_ACTIONS === "true"
const MINUTE = 60_000
const MACOS = "B3 (Railpack part)"

const sha256 = (bytes: Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex")
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes)

/** The environment a record line goes with: GitHub's step summary only in a job of linux checks. */
const recordEnv = () =>
  job === "" ? { ...env, GITHUB_STEP_SUMMARY: undefined } : env

/** A plan against the committed one: the words of its record, and the first difference. */
function compared(plan: Uint8Array): {
  words: string
  differs?: string
} {
  const head = `${sha256(plan)} (${plan.length} bytes)`
  if (plan.length > PLAN_LIMIT)
    return { words: head, differs: "the plan is more than 1 MiB" }
  if (Buffer.compare(plan, committed) === 0)
    return { words: `${head}, the committed plan byte for byte` }
  let value: unknown
  try {
    value = JSON.parse(text(plan))
  } catch {
    return { words: `${head}, not JSON`, differs: "the plan is not JSON" }
  }
  const found = firstDifference(JSON.parse(text(committed)), value)
  if (found === undefined)
    return { words: `${head}, the committed plan's JSON in other bytes` }
  const differs = differenceWords(found, "the committed plan", "this one")
  return { words: `${head}; ${differs}`, differs }
}

/** What a run did, for its record line. */
function runWords(made: Prepared): string {
  const ran = `exit ${made.code} in ${made.seconds.toFixed(1)} s`
  const left = `Railpack added ${made.added} entries under /tmp/railpack, removed after`
  if (made.plan === undefined)
    return `${ran}; no plan; ${left}; it printed: ${made.output.slice(0, 400)}`
  return `${ran}; ${compared(made.plan).words}; ${left}`
}

/** Fails unless the run wrote a plan equal to the committed one. */
function expectCommitted(made: Prepared) {
  if (made.plan === undefined)
    throw new Error(
      `railpack prepare wrote no plan (exit ${made.code}): ${made.output.slice(0, 400)}`
    )
  expect(compared(made.plan).differs).toBeUndefined()
}

/** The kept archives' folder; on GitHub in a job, one that is not named fails. */
function folderOrFail(label: string): string {
  const folder = archivesFolder()
  if (folder === undefined)
    throw new Error(
      `${label} needs the kept Railpack archives, and ${ARCHIVES_VARIABLE} is not set (the step "Railpack's release (R6)" keeps them on GitHub; on the Mac, M3's folder)`
    )
  return folder
}

describe.skipIf(!runsHere("R2"))(
  "R2: the plan made on macOS that check R1 builds on Linux",
  () => {
    test("the committed plan is dated and names only images the pin holds by digest", () => {
      const pin = committedPin()
      const images = planImages(
        [{ file: `${FIXTURE}/plan.macos.json`, text: text(committed) }],
        PLAN_LIMIT
      )
      const pinned = new Map(pin.images.map((one) => [one.tag, one.digest]))
      const date = /\*\*Date\*\*: (\d{4}-\d{2}-\d{2})/.exec(
        readFileSync(join(FIXTURES, FIXTURE, "plan.macos.md"), "utf8")
      )?.[1]
      record(
        "R2",
        `${FIXTURE}/plan.macos.json, made on macOS on ${date ?? "no date"} with Railpack ${pin.version}: ${sha256(committed)} (${committed.length} bytes); its images ${images
          .map((tag) =>
            pinned.has(tag) ? `${tag}@${pinned.get(tag)}` : `${tag} unpinned`
          )
          .join(", ")}; built on Linux by check R1`,
        recordEnv()
      )
      expect(date).toBeDefined()
      expect(images.length).toBeGreaterThan(0)
      expect(images.filter((tag) => !pinned.has(tag))).toEqual([])
    })
  }
)

const linux = runsHere("R3")
const open = gate("R3")
if (linux && !open.ready) console.log(open.skip)

describe.skipIf(!linux || !open.ready)(
  "R3: the plan Railpack makes on Linux, in the stand-in",
  () => {
    test(
      "equals the committed macOS plan",
      async () => {
        if (!open.ready) return
        const folder = folderOrFail("R3")
        const uname = await open.inStandIn(["uname", "-m"])
        const system = linuxSystem(uname.stdout)
        const program = await keptProgram(folder, system)
        const made = await prepareInStandIn(
          open.inStandIn,
          program.bytes,
          fixtureApp(FIXTURE)
        )
        record(
          "R3",
          `the Linux plan of Railpack ${committedPin().version} (${system}) in the stand-in: ${runWords(made)}`,
          recordEnv()
        )
        expectCommitted(made)
      },
      5 * MINUTE
    )
  }
)

describe.skipIf(!linux || job !== "checks" || !onGitHub)(
  "R3: the plan the macos job made on GitHub's macOS",
  () => {
    test("equals the committed macOS plan", () => {
      const handed = env.ZEKNO_MACOS_PLAN ?? ""
      if (handed === "")
        throw new Error(
          "the macos job handed on no plan (ZEKNO_MACOS_PLAN is empty), so macOS was not compared"
        )
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(handed))
        throw new Error("ZEKNO_MACOS_PLAN is not base64")
      const plan = new Uint8Array(Buffer.from(handed, "base64"))
      const result = compared(plan)
      record(
        "R3",
        `the macOS plan the macos job handed on: ${result.words}`,
        recordEnv()
      )
      expect(result.differs).toBeUndefined()
    })
  }
)

const mac = platform() === "darwin" && runsHere("B3")
const macFolder = archivesFolder()
if (mac && macFolder === undefined && !onGitHub)
  console.log(
    `${MACOS} skipped: no kept Railpack archives (${ARCHIVES_VARIABLE} is not set)`
  )

describe.skipIf(!mac || (macFolder === undefined && !onGitHub))(
  `${MACOS}: the plan Railpack makes on macOS`,
  () => {
    test(
      "equals the committed one; in job macos it is handed on as the output plan",
      async () => {
        const folder = folderOrFail(MACOS)
        const machine = arch()
        if (machine !== "arm64" && machine !== "x64")
          throw new Error(`the processor ${machine} has no Railpack archive`)
        const system = `darwin-${machine}` as RailpackSystem
        const program = await keptProgram(folder, system)
        const made = await prepareOnHost(program.bytes, fixtureApp(FIXTURE))
        record(
          MACOS,
          `the macOS plan of Railpack ${committedPin().version} (${system}): ${runWords(made)}`,
          recordEnv()
        )
        if (job === "macos" && env.GITHUB_OUTPUT && made.plan !== undefined)
          appendFileSync(
            env.GITHUB_OUTPUT,
            `plan=${Buffer.from(made.plan).toString("base64")}\n`
          )
        expectCommitted(made)
      },
      5 * MINUTE
    )
  }
)
