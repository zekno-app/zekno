/**
 * Check L20, in record mode (specs/016-build-from-source, the maintainer's
 * decision D15 of 2026-11-28; tasks.md T085 and its open note, "no check has
 * recorded which field of `docker buildx history inspect` gives the
 * Dockerfile reader's version"; contracts/runner.md RB11 and RB12). It runs
 * only in the Linux stand-in `gate.ts` names; without ZEKNO_LINUX_SERVER it
 * prints its one skip line. It asserts nothing about Docker: it prints one
 * record line, `L20 <engine> <store>: ...`, and fails only on its own fault.
 *
 * A plain Dockerfile (`FROM scratch`, one `COPY`) is built from a tar on
 * standard input with RB7's list (`rb7.ts`), as the runner will build it;
 * its record is read with `docker buildx history inspect --builder default
 * --format json <ref>`, the ref from its `meta.json`. The record line holds
 * only the answer's keys and the values that name the Dockerfile frontend
 * or a version (`history-keys.ts`): never a line the builder printed. Where
 * the engine has no buildx, the record says so and nothing is built.
 *
 * Every command runs in the stand-in. It removes what it made there, by
 * name: the image it tagged, the build record, and its folder.
 */
import { describe, test } from "bun:test"

import {
  historyKeys,
  historyWords,
} from "../support/linux-server/checks/history-keys"
import { gate } from "../support/linux-server/gate"
import { firstLine } from "../support/linux-server/host/host-lists"
import {
  builtName,
  buildxVersionOf,
  type Built,
  type InStandIn,
  newRunToken,
  outcomeWords,
  type PackFile,
  rb7Build,
  rb7Command,
  rb7Env,
  type Rb7Options,
  refOf,
  removeImages,
  removeRecords,
} from "../support/linux-server/build-runs/rb7"
import { record } from "../support/linux-server/jobs/record"

const CHECK = "L20"
const open = gate(CHECK)
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
const ROOT = "/tmp/zekno-check-history-inspect"
const HOME = `${ROOT}/home`
const LONGEST = 300

const PACK: PackFile[] = [
  { path: "Dockerfile", data: "FROM scratch\nCOPY hello.txt /hello.txt\n" },
  { path: "hello.txt", data: "zekno check L20\n" },
]
const OPTIONS: Rb7Options = {
  app: "check-history-inspect",
  key: "plain",
  dockerfile: "Dockerfile",
  network: "default",
  work: `${ROOT}/plain`,
}

async function must(run: InStandIn, args: readonly string[]): Promise<void> {
  const answer = await run(args)
  if (answer.code !== 0)
    throw new Error(`${args.join(" ")}: ${firstLine(answer)}`)
}

/** Builds, reads Docker's record of the build, and gives what the record line says. */
async function observe(
  run: InStandIn,
  made: { built?: Built }
): Promise<string> {
  const token = newRunToken()
  const env = rb7Env({ home: HOME, run: token })
  await must(run, ["rm", "-rf", ROOT])
  await must(run, ["mkdir", "-p", HOME])
  const version = await run(rb7Command(["docker", "buildx", "version"], env))
  if (version.code !== 0)
    return `no buildx (${firstLine(version)}); nothing built`
  const buildx = `buildx ${buildxVersionOf(version.stdout) ?? firstLine(version)}`
  made.built = await rb7Build(run, {
    options: OPTIONS,
    home: HOME,
    run: token,
    files: PACK,
  })
  const plain = `a plain Dockerfile ${outcomeWords(made.built)}`
  const ref = refOf(made.built.metadata)
  if (ref === undefined)
    return `${buildx}; ${plain}; no buildx.build.ref in its metadata, so nothing inspected`
  const inspect = await run(
    rb7Command(
      [
        ...["docker", "buildx", "history", "inspect"],
        ...["--builder", "default", "--format", "json", ref],
      ],
      env
    )
  )
  const asked = "docker buildx history inspect --format json"
  if (inspect.code !== 0)
    return `${buildx}; ${plain}; ${asked} failed (exit ${inspect.code}): ${firstLine(inspect).slice(0, LONGEST)}`
  return `${buildx}; ${plain}; ${asked}: ${historyWords(historyKeys(inspect.stdout))}`
}

/** Removes, by name, what the check made in the stand-in; gives what it could not. */
async function cleanUp(
  run: InStandIn,
  made: { built?: Built }
): Promise<string[]> {
  const left = await removeImages(run, [builtName(OPTIONS)])
  const records = await removeRecords(run, HOME, [refOf(made.built?.metadata)])
  if (records.length > 0)
    console.log(
      `${CHECK} could not remove its build records ${records.join(", ")}; they go with the stand-in`
    )
  const folder = await run(["rm", "-rf", ROOT])
  if (folder.code !== 0) left.push(`${ROOT} (${firstLine(folder)})`)
  return left
}

describe.skipIf(!open.ready)(
  "L20: what docker buildx history inspect gives of a plain Dockerfile's build (record mode)",
  () => {
    test(
      "records the keys and the values that name the frontend",
      async () => {
        if (!open.ready) return
        const made: { built?: Built } = {}
        let failure: { error: unknown } | undefined
        try {
          record(CHECK, await observe(open.inStandIn, made))
        } catch (error) {
          failure = { error }
        }
        const left = await cleanUp(open.inStandIn, made)
        if (failure !== undefined) throw failure.error
        if (left.length > 0)
          throw new Error(`${CHECK} left in the stand-in: ${left.join("; ")}`)
      },
      10 * MINUTE
    )
  }
)
