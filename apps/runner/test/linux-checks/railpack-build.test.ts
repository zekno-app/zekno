/**
 * Checks R1 and R5 through the runner of step 2, and R2's build on Linux,
 * asserting (specs/016-build-from-source, T246 after T219 and T221; FR-049,
 * FR-049a, FR-089a; contracts/runner.md RB4, RB5, RB8; research/step2-
 * decisions.md, picks 4, 5, 6 and 7; quickstart.md, step 2, US6). They run
 * only in the Linux stand-in `gate.ts` names; without ZEKNO_LINUX_SERVER the
 * file prints its one skip line. Each asks `jobs.ts` whether it runs on this
 * leg: job `checks` at the floor, on both stores. Each prints its record
 * line, `<id> <engine> <store>: ...`, then asserts; a failure says what was
 * seen.
 *
 * On the overlay2 store every Railpack build of T221 failed at once
 * (`mergeop`, only with the containerd image store), so there the runner
 * refuses a Railpack build before the number (`no_containerd_store`, pick
 * 7), and R1 and R5 assert that refusal where they assert a build.
 *
 * - R2 (the builder itself, `railpack-frontend/`): `plan.macos.json`, the
 *   plan made on the Mac, byte for byte (its images by tag), built with
 *   RB8's list and the pinned frontend: on containerd it builds, its image
 *   holds `/app/server.js` and answers `node-railpack` on 8080, and the work
 *   folder is gone after `rm -rf`; on overlay2 it fails with the builder's
 *   own error as T221 recorded it.
 * - R1 (through the runner, `railpack-runner/`): the fixture's code and the
 *   committed plan with its images by the pin's digests, as zekno signs it,
 *   deployed: deploy 1 started, the app answers on 8080, its image holds
 *   `/app/server.js`, and the runner's work folders' parent is empty after.
 *   Then a copy whose code folder holds a `.dockerignore` naming
 *   `server.js` and deny-all `Dockerfile.rego` and `plan.json.rego`: the
 *   same (FR-049, pick 6).
 * - R5, images (CO15, pick 4): the plan with an image in each field R5 saw
 *   pulled, signed with the plan's own images only, and the plan with one
 *   unknown key: each refused `pack_mismatch` before the number on
 *   containerd.
 * - R5, `.git` (RB8 "Environment", pick 5): a deploy whose pack holds a
 *   `.git` naming the check's own programs as `core.fsmonitor` and
 *   `core.hooksPath`, its session under strace: no program of the `.git`
 *   ran, and no `git` was started by the runner or any program it started;
 *   on containerd the trace shows the build's client, so it saw the build.
 *
 * Every command runs in the stand-in. Each part removes what it and the
 * runner made, by name, also after a failure, and the Railpack images its
 * builds pulled; BuildKit's cache records the runner's builds made go too.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"

import { file, type PackFile } from "../support/code-packs"
import { gate } from "../support/linux-server/gate"
import { runsHere } from "../support/linux-server/jobs/jobs"
import { legOf, record } from "../support/linux-server/jobs/record"
import type { InStandIn } from "../support/linux-server/build-runs/rb7"
import { DENY_ALL } from "../support/linux-server/checks/syntax-runner"
import {
  isGit,
  startedPrograms,
} from "../support/linux-server/railpack-frontend/git-programs"
import {
  FIELDS,
  fixtureCode,
  loadPin,
  PLAN_FILE,
  pinnedPlan,
  planText,
  withImageFields,
  withUnknownKey,
} from "../support/linux-server/railpack-frontend/plans"
import {
  builtWords,
  removeFolder,
  workFiles,
  workWords,
} from "../support/linux-server/railpack-frontend/rb8"
import {
  appOf,
  build,
  cleanUp,
  closeSession,
  newMade,
  openSession,
  ROOT,
  type Session,
} from "../support/linux-server/railpack-frontend/session"
import {
  MERGEOP_ERROR,
  railpackOn,
  refusalFaults,
  resultWords,
  startedFaults,
} from "../support/linux-server/railpack-runner/expected"
import {
  gitPackFiles,
  markScripts,
  marksIn,
  marksOf,
  traceRunner,
} from "../support/linux-server/railpack-runner/git-pack"
import {
  answerOf,
  fileOf,
  placeScripts,
  storeSaid,
  textOf,
  unpackedNow,
} from "../support/linux-server/railpack-runner/reads"
import {
  deployRailpack,
  throughRailpack,
} from "../support/linux-server/railpack-runner/world"
import {
  builtTags,
  stateNow,
} from "../support/linux-server/through-runner/calls"
import { lastNumberOf } from "../support/linux-server/through-runner/places"
import type { RunnerWorld } from "../support/linux-server/through-runner/world"
import { imagesOf } from "../support/railpack-packs"

const CHECKS = "R1, R2 and R5"
const open = gate(CHECKS)
const here = { R1: runsHere("R1"), R2: runsHere("R2"), R5: runsHere("R5") }
if ((here.R1 || here.R2 || here.R5) && !open.ready) console.log(open.skip)

const MINUTE = 60_000
const APP_ANSWER = "node-railpack\n"
const APP_FILE = "/app/server.js"
const store = () => legOf(process.env).store
let session: Session | undefined

/** The fixture's code as the runner's pack holds it. */
const code = (): PackFile[] =>
  fixtureCode().map((one) => file(one.path, one.data))

/** The committed plan with its images by the pin's digests, as zekno signs it. */
const signedPlan = (): Uint8Array =>
  new TextEncoder().encode(
    planText(pinnedPlan(JSON.parse(readFileSync(PLAN_FILE, "utf8")), loadPin()))
  )

/** What a deploy through the runner left to see: its answer, its app's answer and file, the work folders' parent. */
async function seenAfter(
  run: InStandIn,
  world: RunnerWorld,
  app: string,
  result: Record<string, unknown>
) {
  const started = result.outcome === "started"
  return {
    result,
    answer: started ? await answerOf(run, app) : "(no app)",
    file: started ? (await fileOf(run, app, APP_FILE)) !== undefined : false,
    unpacked: await unpackedNow(run),
    tags: await builtTags(run, app),
    number: lastNumberOf(await stateNow(run, world.places), app),
  }
}

type Seen = Awaited<ReturnType<typeof seenAfter>>

const seenWords = (app: string, seen: Seen) =>
  `${app}: ${resultWords(seen.result)}; ${seen.result.outcome === "started" ? `answered ${JSON.stringify(seen.answer)}, ${APP_FILE} ${seen.file ? "in" : "not in"} its image` : `images ${seen.tags.length}`}; the work folders' parent after: ${seen.unpacked.length === 0 ? "empty" : seen.unpacked.join(", ")}`

/** What a deploy through the runner should have given on this store: a started app answering with its file, or the refusal. */
function seenFaults(app: string, seen: Seen): string[] {
  const expected = railpackOn(store())
  const faults = expected.builds
    ? [
        ...startedFaults(seen.result, app, 1),
        ...(seen.answer === APP_ANSWER
          ? []
          : [`${app} answered ${JSON.stringify(seen.answer)}`]),
        ...(seen.file ? [] : [`${APP_FILE} is not in ${app}'s image`]),
      ]
    : [
        ...refusalFaults(seen.result, expected.reason),
        ...(seen.tags.length === 0
          ? []
          : [`${app} has ${seen.tags.join(", ")}`]),
        ...(seen.number === 0
          ? []
          : [`${app}'s last number is ${seen.number}`]),
      ]
  if (seen.unpacked.length > 0)
    faults.push(`the work folders' parent holds ${seen.unpacked.join(", ")}`)
  return faults
}

describe.skipIf(!open.ready || !here.R2)(
  "R2: the plan made on macOS, built on Linux with RB8's list (the builder itself)",
  () => {
    beforeAll(async () => {
      if (open.ready) session = await openSession(open.inStandIn)
    }, 2 * MINUTE)

    afterAll(async () => {
      if (!open.ready || session === undefined) return
      const left = await closeSession(open.inStandIn, session)
      if (left.length > 0)
        console.log(`R2 left in the stand-in: ${left.join("; ")}`)
    }, 5 * MINUTE)

    test(
      "builds on containerd and answers; on overlay2 fails with the builder's mergeop error",
      async () => {
        if (!open.ready || session === undefined) return
        const run = open.inStandIn
        const made = newMade()
        try {
          const built = await build(
            run,
            session,
            made,
            "committed",
            workFiles(session.code, session.committed)
          )
          const app = await appOf(run, "committed", built)
          const gone = await removeFolder(run, `${ROOT}/committed`)
          record(
            "R2",
            `node-railpack/plan.macos.json byte for byte, its images by tag, built on Linux (${session.machine}) with the pinned frontend: ${builtWords(built)}; ${app?.words ?? "no image to run"}; the work folder: ${workWords(built)}, then ${gone}`
          )
          expect(gone).toBe("gone")
          if (railpackOn(store()).builds) {
            expect(built.built ? "built" : built.error).toBe("built")
            expect(app?.words ?? "no image").toMatch(/in the image; answered/)
            expect(app).toMatchObject({ file: true, answered: true })
          } else {
            expect(built.built ? "built" : built.error).toMatch(MERGEOP_ERROR)
          }
        } finally {
          const { left } = await cleanUp(run, made)
          if (left.length > 0)
            console.log(`R2 left in the stand-in: ${left.join("; ")}`)
        }
      },
      30 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !here.R1)(
  "R1: the committed plan as zekno signs it, through the runner",
  () => {
    test(
      "deploys and answers, its work folder gone; a .dockerignore and deny-all .rego files in the code change nothing (FR-049); on overlay2 no_containerd_store",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const apps = { main: "check-rp-pinned", copy: "check-rp-ignore" }
        const plan = signedPlan()
        const seen = await throughRailpack(
          run,
          { root: "/tmp/zekno-check-rp-runner", apps: Object.values(apps) },
          async (world) => {
            const main = await deployRailpack(world, apps.main, code(), {
              plan,
            })
            const mainSeen = await seenAfter(run, world, apps.main, main.result)
            const copyFiles = [
              ...code(),
              file(".dockerignore", "server.js\n"),
              file("Dockerfile.rego", DENY_ALL),
              file("plan.json.rego", DENY_ALL),
            ]
            const copy = await deployRailpack(world, apps.copy, copyFiles, {
              plan,
            })
            return {
              main: mainSeen,
              copy: await seenAfter(run, world, apps.copy, copy.result),
              store: await storeSaid(run),
            }
          }
        )
        record(
          "R1",
          [
            `the runner of this commit, Docker's DriverStatus ${seen.store}`,
            `the committed plan with its images by digest, as zekno signs it, ${seenWords(apps.main, seen.main)}`,
            `a copy whose code folder holds a .dockerignore naming server.js and deny-all Dockerfile.rego and plan.json.rego, ${seenWords(apps.copy, seen.copy)}`,
          ].join(" | ")
        )
        expect([
          ...seenFaults(apps.main, seen.main),
          ...seenFaults(apps.copy, seen.copy),
        ]).toEqual([])
      },
      40 * MINUTE
    )
  }
)

/** R5's images: a digest made from a name, for a field's image no build ever pulls. */
const unsigned = (name: string): string =>
  `ghcr.io/zekno-check/${name}@sha256:${new Bun.CryptoHasher("sha256").update(name).digest("hex")}`

describe.skipIf(!open.ready || !here.R5)(
  "R5: what the runner checks of a plan, and .git, through the runner",
  () => {
    test(
      "a plan with an image in each field, signed with its own images only, and a plan with an unknown key: pack_mismatch before the number (on overlay2 no_containerd_store)",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const apps = { fields: "check-rp-fields", unknown: "check-rp-unknown" }
        const bytes = signedPlan()
        const pinned: unknown = JSON.parse(new TextDecoder().decode(bytes))
        const images = Object.fromEntries(
          FIELDS.map((field) => [field, unsigned(field.replace(" ", "-"))])
        ) as Record<(typeof FIELDS)[number], string>
        // What a zekno signs for the committed plan: its own images, as core reads them.
        const own = imagesOf(bytes)
        const plans = {
          fields: withImageFields(pinned, images),
          unknown: withUnknownKey(pinned, unsigned("unknown-key")),
        }
        const seen = await throughRailpack(
          run,
          { root: "/tmp/zekno-check-rp-plans", apps: Object.values(apps) },
          async (world) => {
            const answers: Record<string, Record<string, unknown>> = {}
            for (const [what, app] of Object.entries(apps)) {
              const plan = new TextEncoder().encode(
                planText(plans[what as keyof typeof plans])
              )
              const sent = await deployRailpack(world, app, code(), {
                plan,
                images: own,
              })
              answers[what] = sent.result
            }
            const state = await stateNow(run, world.places)
            return {
              answers,
              numbers: Object.values(apps).map((app) =>
                lastNumberOf(state, app)
              ),
            }
          }
        )
        record(
          "R5",
          `signed with the plan's own images (${own.join(", ")}): an image in each field (${FIELDS.join(", ")}) ${resultWords(seen.answers.fields!)}; one unknown key holding an image ${resultWords(seen.answers.unknown!)}; numbers used ${seen.numbers.join(", ")}`
        )
        const expected = railpackOn(store())
        const reason = expected.builds ? "pack_mismatch" : expected.reason
        expect([
          ...refusalFaults(seen.answers.fields!, reason),
          ...refusalFaults(seen.answers.unknown!, reason),
        ]).toEqual([])
        expect(seen.numbers).toEqual([0, 0])
      },
      20 * MINUTE
    )

    test(
      "a pack holding a .git that names programs: none ran, and neither the runner nor anything it started ran git",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const root = "/tmp/zekno-check-rp-git"
        const app = "check-rp-git"
        const seen = await throughRailpack(
          run,
          { root, apps: [app] },
          async (world) => {
            await placeScripts(run, markScripts(root))
            const sent = await deployRailpack(
              world,
              app,
              [...code(), ...gitPackFiles(root)],
              { plan: signedPlan() },
              { prefix: traceRunner(`${root}/trace`) }
            )
            const trace = await textOf(run, `${root}/trace`)
            return {
              result: sent.result,
              programs: startedPrograms(trace),
              traced: trace.length,
              marks: marksIn(await textOf(run, marksOf(root))),
            }
          }
        )
        const names = [
          ...new Set(seen.programs.map((one) => one.path.split("/").at(-1)!)),
        ]
        const git = seen.programs.filter(isGit)
        record(
          "R5",
          `.git in the pack, naming core.fsmonitor and core.hooksPath programs that write a mark; the runner's session under strace: ${resultWords(seen.result)}; the trace ${seen.traced} bytes, started ${names.join(", ") || "nothing"}; git ${git.length === 0 ? "never" : `${git.length} times (${git.map((one) => one.args.slice(0, 4).join(" ")).join(" | ")})`}; marks ${seen.marks.length === 0 ? "none" : seen.marks.join(", ")}`
        )
        const expected = railpackOn(store())
        if (expected.builds) {
          expect(startedFaults(seen.result, app, 1)).toEqual([])
          expect(names).toContain("docker-buildx")
        } else expect(refusalFaults(seen.result, expected.reason)).toEqual([])
        expect(git.map((one) => one.path)).toEqual([])
        expect(seen.marks).toEqual([])
      },
      20 * MINUTE
    )
  }
)
