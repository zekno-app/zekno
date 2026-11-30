/**
 * Check L19, in record mode (specs/016-build-from-source, the maintainer's
 * decision D15 of 2026-11-28; tasks.md, "Phase 3, the CLI's logic, first
 * pass", "To confirm on Linux"; contracts/cli.md CL3; FR-042). It runs only
 * in the Linux stand-in `gate.ts` names; without ZEKNO_LINUX_SERVER it
 * prints its one skip line. It asserts nothing about Docker: it prints one
 * record line, `L19 <engine> <store>: ...`, and fails only on its own fault.
 *
 * How the builder reads a line in the JSON form followed by more text, so
 * that a person can say whether zekno's reader (`jsonList`, the first JSON
 * array of strings, the rest unread) reads it as BuildKit does. Five packs
 * (`json-form.ts`), each built from a tar on standard input with RB7's list
 * (`rb7.ts`) and the run's token as a build argument: the control, `RUN
 * [...]`; `RUN [...] trailing`; `RUN [...] <<#x` with a line after it;
 * `COPY ["a", "/a"] #x` and `ADD ["a", "/x"] x`, each followed by a step
 * that prints the file. For each, the record says the JSON form, the shell
 * form, or the builder's error, and how many steps it numbered. Where the
 * engine has no buildx, the record says so and nothing is built.
 *
 * Every command runs in the stand-in. It removes what it made there, by
 * name: the images it tagged, the fixtures' base when its builds pulled it,
 * the build records its builds left in its own BUILDX_CONFIG, and its
 * folder.
 */
import { describe, test } from "bun:test"

import {
  formCases,
  formWords,
  RUN_ARG,
} from "../support/linux-server/checks/json-form"
import { gate } from "../support/linux-server/gate"
import { firstLine } from "../support/linux-server/host/host-lists"
import { loadPins } from "../support/linux-server/pins"
import {
  builtName,
  buildxVersionOf,
  type Built,
  type InStandIn,
  newRunToken,
  rb7Build,
  rb7Command,
  rb7Env,
  type Rb7Options,
  refOf,
  removeImages,
  removeRecords,
} from "../support/linux-server/build-runs/rb7"
import { record } from "../support/linux-server/jobs/record"

const CHECK = "L19"
const open = gate(CHECK)
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
const ROOT = "/tmp/zekno-check-json-form"
const HOME = `${ROOT}/home`
const APP = "check-json-form"
const FIXTURES = loadPins().images.fixtures.image

/** What the check's builds made, for the removal. */
type Made = {
  readonly options: Rb7Options[]
  readonly results: Built[]
  basePresent?: boolean
}

async function must(run: InStandIn, args: readonly string[]): Promise<void> {
  const answer = await run(args)
  if (answer.code !== 0)
    throw new Error(`${args.join(" ")}: ${firstLine(answer)}`)
}

const present = async (run: InStandIn, image: string) =>
  (await run(["docker", "image", "inspect", "--format", "{{.Id}}", image]))
    .code === 0

/** Runs the builds and gives what the record line says. */
async function observe(run: InStandIn, made: Made): Promise<string> {
  const token = newRunToken()
  const env = rb7Env({ home: HOME, run: token })
  await must(run, ["rm", "-rf", ROOT])
  await must(run, ["mkdir", "-p", HOME])
  const version = await run(rb7Command(["docker", "buildx", "version"], env))
  if (version.code !== 0)
    return `no buildx (${firstLine(version)}); nothing built`
  made.basePresent = await present(run, FIXTURES)
  const words: string[] = []
  for (const form of formCases(FIXTURES)) {
    const options: Rb7Options = {
      app: APP,
      key: form.key,
      dockerfile: "Dockerfile",
      network: "default",
      args: [[RUN_ARG, token]],
      work: `${ROOT}/${form.key}`,
    }
    made.options.push(options)
    const built = await rb7Build(run, {
      options,
      home: HOME,
      run: token,
      files: form.files,
    })
    made.results.push(built)
    words.push(formWords(form, built))
  }
  return [
    `buildx ${buildxVersionOf(version.stdout) ?? firstLine(version)}`,
    ...words,
  ].join(" | ")
}

/** Removes, by name, what the check made in the stand-in; gives what it could not. */
async function cleanUp(run: InStandIn, made: Made): Promise<string[]> {
  const left = await removeImages(run, made.options.map(builtName))
  if (made.basePresent === false && (await present(run, FIXTURES)))
    left.push(...(await removeImages(run, [FIXTURES])))
  const records = await removeRecords(
    run,
    HOME,
    made.results.map((built) => refOf(built.metadata))
  )
  if (records.length > 0)
    console.log(
      `${CHECK} could not remove its build records ${records.join(", ")}; they go with the stand-in`
    )
  const folder = await run(["rm", "-rf", ROOT])
  if (folder.code !== 0) left.push(`${ROOT} (${firstLine(folder)})`)
  return left
}

describe.skipIf(!open.ready)(
  "L19: a line in the JSON form followed by more text (record mode)",
  () => {
    test(
      "records how the builder read each line",
      async () => {
        if (!open.ready) return
        const made: Made = { options: [], results: [] }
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
      20 * MINUTE
    )
  }
)
