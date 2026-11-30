/**
 * Check L1, asserting, and FR-083 for runner 0.1.1, job `released`
 * (specs/016-build-from-source, T164; FR-076, FR-083, SC-009;
 * contracts/runner.md RB13 and RB18; research/map-checks.md part 7, L1).
 * It runs only in the Linux stand-in `gate.ts` names; without
 * ZEKNO_LINUX_SERVER it prints its one skip line.
 *
 * Runner 0.1.1 itself, downloaded in the stand-in for its processor over
 * plain HTTPS with no token, its SHA-256 held to what commit `ee40f7d`
 * recorded in apps/cli/src/version/runner-release.json (`git show`; the job
 * fetches the whole history; a SHA-256 that is not the recorded one stops
 * with one line), is put at `/usr/local/bin/zekno-runner` and set up for a
 * team made in the run (`released-run.ts`). Then:
 *
 * - L1's record, kept as a record for the docs row T024 drafted (lines.md
 *   K37): signed version-2 deploys whose Compose text asks for a build
 *   (context `.`, a git address on a name that cannot resolve, `../..`),
 *   and for each what 0.1.1 and Compose did. Nothing of it is asserted.
 * - FR-083 for runner 0.1.1, asserted (`released-fr083.ts`): handed a
 *   signed deploy with a build entry it answers `malformed` with no number
 *   used; handed `pack`, `builds` or `builder`, `invalid_request`.
 * - The runner of this commit, put back in its place, through the runner
 *   (`through-runner/`), handed L1's same Compose texts: each answers
 *   `start_failed`, with its number used, and builds nothing: no new image,
 *   no build record, no image of the app (RB13, `up --no-build`).
 *
 * Every command runs in the stand-in. Each part removes what it made there,
 * by name: the apps' containers, networks and images, the build records in
 * its own Docker configuration, runner 0.1.1 with the stand-in's own put
 * back, and its folders.
 */
import { describe, expect, test } from "bun:test"
import { RUNNER_PROTOCOL } from "@workspace/core"

import { requestLine } from "../support/real-build"
import { inventoryOf } from "../support/real-build-calls"
import { gate } from "../support/linux-server/gate"
import { record } from "../support/linux-server/jobs/record"
import type { InStandIn } from "../support/linux-server/build-runs/rb7"
import {
  askReleased,
  fr083Words,
  MALFORMED,
  OLDER_VERSION,
  UNREAD,
  type Fr083Seen,
} from "../support/linux-server/checks/released-fr083"
import {
  cleanUpReleased,
  gitRecorded,
  observeReleased,
  type ReleasedMade,
} from "../support/linux-server/checks/released-run"
import {
  appOf,
  BUILD_CASES,
  CHECK,
  composeText,
  imageOf,
} from "../support/linux-server/checks/released-runner"
import {
  builtTags,
  recordCount,
  sessionOf,
} from "../support/linux-server/through-runner/calls"
import {
  throughRunner,
  type RunnerWorld,
} from "../support/linux-server/through-runner/world"

const open = gate(CHECK)
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
const THIS_ROOT = "/tmp/zekno-check-released-this"

/** The runner of this commit handed each of L1's Compose texts, with no build listed. */
async function composeTexts(run: InStandIn, world: RunnerWorld) {
  const asked = await sessionOf(
    run,
    world.places,
    requestLine("version"),
    2 * MINUTE
  )
  const cases = []
  for (const item of BUILD_CASES) {
    const app = appOf(item.key)
    const before = {
      images: (await inventoryOf(run)).images,
      records: await recordCount(run, world.places),
    }
    const sent = await world.deployWith(app, {
      builds: [],
      compose: composeText(item),
    })
    const images = (await inventoryOf(run)).images
    cases.push({
      words: item.words,
      app,
      result: sent.result,
      states: sent.states,
      newImages: images.filter((line) => !before.images.includes(line)),
      records: {
        before: before.records,
        after: await recordCount(run, world.places),
      },
      tags: await builtTags(run, app),
      image:
        (
          await run([
            ...["docker", "image", "inspect", "--format", "{{.Id}}"],
            imageOf(item.key),
          ])
        ).code === 0,
    })
  }
  return { version: asked.results[0], cases }
}

describe.skipIf(!open.ready)(
  "L1: runner 0.1.1 itself, and the runner of this commit, given signed Compose texts that ask for a build (asserts FR-083 and RB13)",
  () => {
    test(
      "runner 0.1.1: records what it and Compose did with each Compose text; a deploy with a build entry is malformed with no number used, pack, builds and builder invalid_request",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const made: ReleasedMade = { started: false, cases: [] }
        let fr: Fr083Seen | undefined
        let failure: { error: unknown } | undefined
        try {
          record(
            CHECK,
            await observeReleased(run, made, {
              recorded: () => gitRecorded(),
              after: async (context) => {
                fr = await askReleased(run, context)
                return fr083Words(fr)
              },
            })
          )
        } catch (error) {
          failure = { error }
        }
        const left = await cleanUpReleased(run, made)
        if (failure !== undefined) throw failure.error
        if (left.length > 0)
          throw new Error(`L1 left in the stand-in: ${left.join("; ")}`)
        expect(fr).toBeDefined()
        expect(fr!.deploy).toEqual({ result: MALFORMED, events: [] })
        expect(fr!.number).toBe("no number used")
        expect(fr!.asked.map((each) => each.label)).toEqual([
          "pack",
          "builds",
          "builds with apps",
          "builder",
          "builder with usage",
        ])
        for (const each of fr!.asked)
          expect(each).toEqual({
            label: each.label,
            result: UNREAD,
            version: OLDER_VERSION,
          })
      },
      15 * MINUTE
    )

    test(
      "the runner of this commit: each Compose text that asks for a build answers start_failed and builds nothing",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const seen = await throughRunner(
          run,
          {
            root: THIS_ROOT,
            apps: BUILD_CASES.map((item) => appOf(item.key)),
          },
          (world) => composeTexts(run, world)
        )
        record(
          CHECK,
          [
            `the runner of this commit, version ${JSON.stringify(seen.version)}`,
            ...seen.cases.map(
              (each) =>
                `${each.words}: ${String(each.result.outcome)}, ${each.newImages.length === 0 ? "no new image" : `new images ${each.newImages.join(" ")}`}, Docker's records ${each.records.before} then ${each.records.after}`
            ),
          ].join("; ")
        )
        // Runner 0.1.1 was put back aside: this is the runner of this commit.
        expect(seen.version).toMatchObject({ protocol: RUNNER_PROTOCOL })
        expect(seen.cases.map((each) => each.app)).toEqual(
          BUILD_CASES.map((item) => appOf(item.key))
        )
        for (const each of seen.cases) {
          expect({ app: each.app, result: each.result }).toMatchObject({
            app: each.app,
            result: { outcome: "start_failed", app: each.app, sequence: 1 },
          })
          expect({
            app: each.app,
            states: each.states,
            newImages: each.newImages,
            records: each.records.after - each.records.before,
            tags: each.tags,
            image: each.image,
          }).toEqual({
            app: each.app,
            states: [],
            newImages: [],
            records: 0,
            tags: [],
            image: false,
          })
        }
      },
      15 * MINUTE
    )
  }
)
