/**
 * B2 and B3's fingerprint part, SC-013 (specs/016-build-from-source, T166;
 * quickstart.md US2, "Mac and GitHub (SC-013)", and "Fixtures"): the
 * committed fixture `test/pack/fixtures/fingerprint/` packed with zekno's own
 * pack code gives the fingerprint its test records (T118), on macOS and on
 * Linux. It packs on the machine it runs on, and reaches no Docker and no
 * stand-in, so it has no gate: it runs in the whole suite too.
 *
 * In job `macos`, on GitHub's macOS machine, it records `B3 (fingerprint
 * part)` and writes `fingerprint=<hash>` to GITHUB_OUTPUT, which the job
 * hands to `checks` (.github/workflows/linux-checks.yml). In job `checks`, at
 * the floor on Linux, it records `B2` and compares the macOS fingerprint the
 * job was handed (ZEKNO_MACOS_FINGERPRINT) with the recorded one: when
 * `macos` handed none, that comparison alone fails, with one line. Run by
 * hand it records the side it ran on, which quickstart.md's "Results" keeps.
 * The recorded value is read from `test/pack/fingerprint.test.ts`, so the two
 * never differ.
 */
import { describe, expect, test } from "bun:test"
import { appendFileSync, readFileSync } from "node:fs"
import { arch, platform } from "node:os"
import { join } from "node:path"

import { record } from "../../../runner/test/support/linux-server/jobs/record"
import { packFolder } from "../../src/pack/chunks"
import { readIgnoreFile } from "../../src/pack/ignore"
import { walkFolder } from "../../src/pack/walk"

const PACK = join(import.meta.dir, "..", "pack")
const FIXTURE = join(PACK, "fixtures", "fingerprint")
const env = process.env
const job = env.ZEKNO_CHECK_JOB ?? ""
/** The side this machine is: macOS gives B3's fingerprint part, Linux B2. */
const label = platform() === "darwin" ? "B3 (fingerprint part)" : "B2"

/** The fingerprint and size `test/pack/fingerprint.test.ts` records. */
function recorded(): { hash: string; size: number } {
  const text = readFileSync(join(PACK, "fingerprint.test.ts"), "utf8")
  const hash = /const FINGERPRINT =\s*"([0-9a-f]{64})"/.exec(text)?.[1]
  const size = /const SIZE = ([0-9_]+)\n/.exec(text)?.[1]
  if (hash === undefined || size === undefined)
    throw new Error(
      "test/pack/fingerprint.test.ts no longer records FINGERPRINT and SIZE as this check reads them"
    )
  return { hash, size: Number(size.replaceAll("_", "")) }
}

/** The fixture packed with zekno's own pack code, sealed for no server, as T118's test packs it. */
async function packed(): Promise<{ hash: string; size: number }> {
  const walk = walkFolder(FIXTURE, {
    dockerfile: "Dockerfile",
    ignore: readIgnoreFile(FIXTURE, {
      builder: "dockerfile",
      dockerfile: "Dockerfile",
    }),
    include: [],
    agreed: () => false,
    zeknoHome: join(FIXTURE, "..", "no-zekno-home-here"),
    own: [],
  })
  const pack = await packFolder(walk, { seal: null })
  return { hash: pack.hash, size: pack.size }
}

/** The environment a record line goes with: GitHub's step summary only in a job of linux checks. */
const recordEnv = () =>
  job === "" ? { ...env, GITHUB_STEP_SUMMARY: undefined } : env

describe(`${label}, SC-013: the fingerprint fixture packed here`, () => {
  test("gives the recorded fingerprint; in job macos it is handed on as the output fingerprint", async () => {
    const pack = await packed()
    record(
      label,
      `${pack.hash} (${pack.size} bytes), packed on ${platform()} ${arch()}`,
      recordEnv()
    )
    if (job === "macos" && env.GITHUB_OUTPUT)
      appendFileSync(env.GITHUB_OUTPUT, `fingerprint=${pack.hash}\n`)
    expect(pack).toEqual(recorded())
  })

  // Only on GitHub does another job hand a fingerprint on. On the Mac the
  // test above packs on macOS itself, so nothing is left to compare.
  test.skipIf(job !== "checks" || env.GITHUB_ACTIONS !== "true")(
    "the fingerprint the macos job handed on equals the recorded one",
    () => {
      const handed = env.ZEKNO_MACOS_FINGERPRINT ?? ""
      if (handed === "")
        throw new Error(
          "the macos job handed on no fingerprint (ZEKNO_MACOS_FINGERPRINT is empty), so macOS was not compared"
        )
      expect(handed).toBe(recorded().hash)
    }
  )
})
