/**
 * Check L2, asserting item 11 (a) as L2 settled it on 2026-11-28
 * (specs/016-build-from-source, T158; plan item 11; contracts/runner.md RB4,
 * RB5 and RB7; quickstart.md US4, "GitHub (L2)"). It runs only in the Linux
 * stand-in `gate.ts` names; without ZEKNO_LINUX_SERVER it prints its one
 * skip line.
 *
 * Where the runner builds (job `checks`, at the floor and the newest on both
 * stores), through the runner itself (`through-runner/`), with deploys
 * signed in the test. The check's registry (`registry.ts`) serves a small
 * image made from the fixtures' base as `127.0.0.1:5000/check/frontend:1`.
 * A deploy whose Dockerfile names it in each form BuildKit's `DetectSyntax`
 * reads, a first line `# syntax=`, a first line `//syntax=`, and a
 * Dockerfile that is `{"syntax": ...}`, is refused `unsupported_version`
 * before the number: no number used, no request for the frontend in the
 * registry's log, no image of that name pulled. A pull of it afterwards
 * shows the log does hold a request when one is made. The runner's
 * `builder` says it can build, and at the floor that the buildx it met is
 * 0.34.1, the buildx floor the runner holds (`builder/facts.ts`). Then a
 * pack with no such line and a deny-all `Dockerfile.rego` beside its
 * Dockerfile builds and starts (RB7, `--policy reset=true`). It prints its
 * record line, `L2 <engine> <store>: ...`, then asserts.
 *
 * Where it is only observed (job `older-engine`, below the floor, where the
 * runner refuses every build), it records what the builder itself does
 * with the list args.ts builds (`rb7.ts`), and asserts nothing: whether
 * each form fetches the frontend, and whether a deny-all `Dockerfile.rego`
 * stops the plain pack, with `--policy reset=true` where buildx lists it.
 * Where the engine has no buildx, the record says so and nothing is built.
 *
 * Every command runs in the stand-in. Each path removes what it made there,
 * by name: the images, the frontend's name, the small image (and the base
 * when it pulled it), the registry and its files, its folder, the build
 * records its builds left, and through the runner what the runner made.
 */
import { describe, expect, test } from "bun:test"

import { BUILDX_FLOOR } from "../../src/builder/facts"
import { BASE, requestLine } from "../support/real-build"
import {
  builtName,
  buildxVersionOf,
  type Built,
  type InStandIn,
  newRunToken,
  outcomeWords,
  type PackFile,
  policyListed,
  rb7Build,
  rb7Command,
  rb7Env,
  type Rb7Options,
  refOf,
  removeImages,
  removeRecords,
} from "../support/linux-server/build-runs/rb7"
import {
  inRegistry,
  requestWords,
  smallImage,
  startRegistry,
  stopRegistry,
} from "../support/linux-server/build-runs/registry"
import {
  DENY_ALL,
  FRONTEND,
  FRONTEND_NAME,
  regoFiles,
  syntaxForms,
} from "../support/linux-server/checks/syntax-runner"
import { gate } from "../support/linux-server/gate"
import { firstLine } from "../support/linux-server/host/host-lists"
import { observedHere } from "../support/linux-server/jobs/jobs"
import { legOf, record } from "../support/linux-server/jobs/record"
import {
  sessionOf,
  stateNow,
} from "../support/linux-server/through-runner/calls"
import { lastNumberOf } from "../support/linux-server/through-runner/places"
import {
  throughRunner,
  type RunnerWorld,
} from "../support/linux-server/through-runner/world"

const CHECK = "L2"
const open = gate(CHECK)
if (!open.ready) console.log(open.skip)
const observed = observedHere(CHECK)

const MINUTE = 60_000
const SOURCE = "zekno-check-syntax-line-source:1"
const FRONTEND_REF = inRegistry(FRONTEND_NAME)

// Through the runner.
const RUNNER_ROOT = "/tmp/zekno-check-syntax-runner"
const RUNNER_APP = "check-syntax-line"

type FormSeen = {
  readonly form: string
  readonly result: Record<string, unknown>
  readonly asked: readonly string[]
  readonly pulled: boolean
  readonly last: number
}

type Seen = {
  readonly builder: Record<string, unknown>
  readonly forms: readonly FormSeen[]
  readonly control: readonly string[]
  readonly rego: {
    readonly result: Record<string, unknown>
    readonly states: readonly Record<string, unknown>[]
  }
}

const imageThere = async (run: InStandIn, name: string) =>
  (await run(["docker", "image", "inspect", "--format", "{{.Id}}", name]))
    .code === 0

/** The registry with the frontend, the three forms, the control, the builder's answer, and the rego pack, through the runner. */
async function throughTheRunner(
  run: InStandIn,
  world: RunnerWorld
): Promise<Seen> {
  const registry = await startRegistry(run)
  try {
    const image = await smallImage(run, SOURCE)
    try {
      await registry.push(image.name, FRONTEND_NAME)
    } finally {
      await image.remove()
    }
    const asked = await sessionOf(
      run,
      world.places,
      requestLine("builder"),
      2 * MINUTE
    )
    const forms: FormSeen[] = []
    for (const each of syntaxForms(BASE)) {
      const mark = await registry.mark()
      const sent = await world.deploy(RUNNER_APP, each.files)
      forms.push({
        form: each.form,
        result: sent.result,
        asked: await registry.requestsSince(mark, FRONTEND),
        pulled: await imageThere(run, FRONTEND_REF),
        last: lastNumberOf(await stateNow(run, world.places), RUNNER_APP),
      })
    }
    const mark = await registry.mark()
    const pull = await run(["docker", "pull", "--quiet", FRONTEND_REF], {
      timeoutMs: 5 * MINUTE,
    })
    const control = await registry.requestsSince(mark, FRONTEND)
    const left = await removeImages(run, [FRONTEND_REF])
    if (pull.code !== 0)
      throw new Error(`the control's pull failed: ${firstLine(pull)}`)
    if (left.length > 0) throw new Error(`the control left ${left.join(", ")}`)
    const rego = await world.deploy(RUNNER_APP, regoFiles(BASE))
    return {
      builder: asked.results[0] ?? {},
      forms,
      control,
      rego: { result: rego.result, states: rego.states },
    }
  } finally {
    await stopRegistry(run)
  }
}

function seenWords(seen: Seen): string {
  const docker = (seen.builder.docker ?? {}) as Record<string, unknown>
  return [
    `the runner's builder: can ${String(seen.builder.can)}, buildx ${String(docker.buildx)}, the floor it holds ${BUILDX_FLOOR}`,
    ...seen.forms.map(
      (form) =>
        `${form.form}: ${String(form.result.outcome)} ${String(form.result.reason ?? "")}, last number ${form.last}, ${requestWords(form.asked, FRONTEND)}, ${form.pulled ? "pulled" : "not pulled"}`
    ),
    `the control's pull: ${requestWords(seen.control, FRONTEND)}`,
    `deny-all Dockerfile.rego: ${String(seen.rego.result.outcome)}, ${seen.rego.states.map((state) => String(state.state)).join(" then ")}`,
  ].join("; ")
}

// Observed on an older engine: the builder itself, with the list args.ts builds.
const ROOT = "/tmp/zekno-check-syntax-line"
const HOME = `${ROOT}/home`
const APP = "check-syntax-line"
const BODY = "FROM scratch\nCOPY hello.txt /hello.txt\n"
const HELLO: PackFile = { path: "hello.txt", data: "zekno check L2\n" }

const PACKS = {
  syntax: [
    { path: "Dockerfile", data: `# syntax=${FRONTEND_REF}\n${BODY}` },
    HELLO,
  ],
  cstyle: [
    { path: "Dockerfile", data: `//syntax=${FRONTEND_REF}\n${BODY}` },
    HELLO,
  ],
  json: [
    {
      path: "Dockerfile",
      data: `${JSON.stringify({ syntax: FRONTEND_REF })}\n`,
    },
    HELLO,
  ],
  plain: [{ path: "Dockerfile", data: BODY }, HELLO],
  rego: [
    { path: "Dockerfile", data: BODY },
    { path: "Dockerfile.rego", data: DENY_ALL },
    HELLO,
  ],
} satisfies Record<string, PackFile[]>

/** What the observed builds made, for the removal. */
type Made = { readonly options: Rb7Options[]; readonly results: Built[] }

async function must(run: InStandIn, args: readonly string[]): Promise<void> {
  const answer = await run(args)
  if (answer.code !== 0)
    throw new Error(`${args.join(" ")}: ${firstLine(answer)}`)
}

/** Runs the observed builds and gives what the record line says. */
async function observeBuilder(run: InStandIn, made: Made): Promise<string> {
  const env = rb7Env({ home: HOME, run: newRunToken() })
  await must(run, ["rm", "-rf", ROOT])
  await must(run, ["mkdir", "-p", HOME])
  const version = await run(rb7Command(["docker", "buildx", "version"], env))
  if (version.code !== 0)
    return `no buildx (${firstLine(version)}); nothing built`
  const help = await run(
    rb7Command(["docker", "buildx", "build", "--help"], env)
  )
  const listed = policyListed(help.stdout)

  const registry = await startRegistry(run)
  const image = await smallImage(run, SOURCE)
  try {
    await registry.push(image.name, FRONTEND_NAME)
  } finally {
    await image.remove()
  }

  const build = async (
    key: string,
    files: readonly PackFile[],
    more: Partial<Rb7Options> = {}
  ) => {
    const options: Rb7Options = {
      app: APP,
      key,
      dockerfile: "Dockerfile",
      network: "default",
      work: `${ROOT}/${key}`,
      ...more,
    }
    made.options.push(options)
    const built = await rb7Build(run, { options, home: HOME, files })
    made.results.push(built)
    return built
  }
  const asking = async (key: string, files: readonly PackFile[]) => {
    const mark = await registry.mark()
    const built = await build(key, files)
    const asked = await registry.requestsSince(mark, FRONTEND)
    return `${outcomeWords(built)}, ${requestWords(asked, FRONTEND)}`
  }

  const hash = await asking("syntax", PACKS.syntax)
  const cstyle = await asking("cstyle", PACKS.cstyle)
  const json = await asking("json", PACKS.json)
  const plain = await build("plain", PACKS.plain)
  const rego = await build("rego", PACKS.rego)
  const reset = listed
    ? `with it and --policy reset=true ${outcomeWords(
        await build("rego-reset", PACKS.rego, { policyReset: true })
      )}`
    : "docker buildx build --help does not list --policy"
  return [
    `buildx ${buildxVersionOf(version.stdout) ?? firstLine(version)}`,
    `a first line # syntax=: ${hash}`,
    `a first line //syntax=: ${cstyle}`,
    `a Dockerfile that is {"syntax": ...}: ${json}`,
    `deny-all Dockerfile.rego: the pack without it ${outcomeWords(plain)}, with it ${outcomeWords(rego)}, ${reset}`,
  ].join("; ")
}

/** Removes, by name, what the observed builds made in the stand-in; gives what it could not. */
async function cleanUpBuilder(run: InStandIn, made: Made): Promise<string[]> {
  const left = await removeImages(run, [
    ...made.options.map(builtName),
    FRONTEND_REF,
  ])
  const records = await removeRecords(
    run,
    HOME,
    made.results.map((built) => refOf(built.metadata))
  )
  if (records.length > 0)
    console.log(
      `L2 could not remove its build records ${records.join(", ")}; they go with the stand-in`
    )
  try {
    // Also a registry whose start failed half way: stopRegistry goes by its pid file.
    await stopRegistry(run)
  } catch (error) {
    left.push((error as Error).message)
  }
  const folder = await run(["rm", "-rf", ROOT])
  if (folder.code !== 0) left.push(`${ROOT} (${firstLine(folder)})`)
  return left
}

describe.skipIf(!open.ready || observed)(
  "L2: every syntax line refused before the number, the buildx floor, and a Dockerfile.rego that stops nothing, through the runner (asserts)",
  () => {
    test(
      "refuses each form unsupported_version with no number used and no request for the frontend; builds the rego pack",
      async () => {
        if (!open.ready) return
        const seen = await throughRunner(
          open.inStandIn,
          { root: RUNNER_ROOT, apps: [RUNNER_APP] },
          (world) => throughTheRunner(open.inStandIn, world)
        )
        record(CHECK, seenWords(seen))

        expect(seen.builder.can).toBe("yes")
        if (legOf(process.env).engine === "floor")
          expect((seen.builder.docker as Record<string, unknown>).buildx).toBe(
            BUILDX_FLOOR
          )
        expect(seen.forms.map((form) => form.form)).toEqual([
          "# syntax=",
          "//syntax=",
          '{"syntax": ...}',
        ])
        for (const form of seen.forms) {
          expect({ form: form.form, result: form.result }).toMatchObject({
            form: form.form,
            result: { outcome: "refused", reason: "unsupported_version" },
          })
          expect({ form: form.form, sequence: form.result.sequence }).toEqual({
            form: form.form,
            sequence: undefined,
          })
          expect({ form: form.form, last: form.last }).toEqual({
            form: form.form,
            last: 0,
          })
          expect({ form: form.form, asked: form.asked }).toEqual({
            form: form.form,
            asked: [],
          })
          expect({ form: form.form, pulled: form.pulled }).toEqual({
            form: form.form,
            pulled: false,
          })
        }
        expect(seen.control.length).toBeGreaterThan(0)
        // The number the refusals left unused is the first the rego pack takes.
        expect(seen.rego.result).toEqual({
          outcome: "started",
          app: RUNNER_APP,
          sequence: 1,
        })
        expect(seen.rego.states.map((state) => state.state)).toEqual([
          "building",
          "built",
        ])
      },
      30 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !observed)(
  "L2 on an older engine: what the builder does with each syntax line and a Dockerfile.rego (observed, record mode)",
  () => {
    test(
      "records what the builder did",
      async () => {
        if (!open.ready) return
        const made: Made = { options: [], results: [] }
        let failure: { error: unknown } | undefined
        try {
          record(CHECK, await observeBuilder(open.inStandIn, made))
        } catch (error) {
          failure = { error }
        }
        const left = await cleanUpBuilder(open.inStandIn, made)
        if (failure !== undefined) throw failure.error
        if (left.length > 0)
          throw new Error(`L2 left in the stand-in: ${left.join("; ")}`)
      },
      20 * MINUTE
    )
  }
)
