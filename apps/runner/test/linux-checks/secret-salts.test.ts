/**
 * Check L15, asserting item 12 (a) through the runner of step 1b
 * (specs/016-build-from-source, T205, after T017's record of 2026-11-28;
 * FR-037d, FR-037e; SC-022; plan item 12 and step 1b item 5; quickstart.md
 * US12, "GitHub (L15)"). It runs only in the Linux stand-in `gate.ts`
 * names; without ZEKNO_LINUX_SERVER it prints its one skip line. `jobs.ts`
 * runs it in `checks` at the floor and the newest, on both stores.
 *
 * Through the runner itself (`through-runner/`), set up for a team made in
 * the run, every deploy signed in the test, each pack the one Dockerfile of
 * `secret-salts.ts` (a step that mounts `NPM_TOKEN` and writes into the
 * image a word made when it ran), with a note that changes the pack and no
 * step. The runner gives each build that reads a secret `--add-host
 * zekno-<salt>:127.0.0.1`, the salt core's `buildSalt` of the app and the
 * listing (`args.ts`). Five deploys, in `SALT_DEPLOYS`' order
 * (`secret-runner.ts`): app `a` with value 1; app `a` with the same record
 * listed again, other code; app `a` with value 2 set again; app `a` with a
 * build that reads no secret; app `b` with a secret of the same name. The
 * word in each image, read in its running container, says which deploy's
 * step it holds. Asserted: the second reuses the first's step (the same app
 * and fingerprint, SC-022), and every other runs its own: no reuse across
 * values, apps or no secret. The salts are checked against core's for the
 * same deploys. The values are markers made in the run, never printed.
 *
 * It prints its record line, `L15 <engine> <store>: ...`, ending `item 12
 * goes back to the maintainer` when two salts shared a step, then asserts.
 * Every command runs in the stand-in. It removes, by name, also after a
 * failure, what it and the runner made.
 */
import { describe, expect, test } from "bun:test"
import type { SecretRecord } from "@workspace/core"

import { GREETING } from "../support/deploy-v2"
import { BASE, cachedStageSteps } from "../support/real-build"
import { must } from "../support/real-build-calls"
import { gate } from "../support/linux-server/gate"
import { record } from "../support/linux-server/jobs/record"
import { newMarker } from "../support/linux-server/build-runs/marker-search"
import { hide } from "../support/linux-server/build-runs/rawjson-logs"
import {
  newRunToken,
  type InStandIn,
} from "../support/linux-server/build-runs/rb7"
import {
  SALT_DEPLOYS,
  SALT_ORIGINS,
  saltFiles,
  saltOf,
  SECRET,
} from "../support/linux-server/checks/secret-runner"
import {
  RAN_FILE,
  ranWordOf,
  saltsShared,
  type SaltSeen,
  saltWords,
  stepOrigins,
} from "../support/linux-server/checks/secret-salts"
import { appContainer } from "../support/linux-server/through-runner/calls"
import {
  throughRunner,
  type RunnerWorld,
} from "../support/linux-server/through-runner/world"

const CHECK = "L15"
const open = gate(CHECK)
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
const ROOT = "/tmp/zekno-check-secret-salts-runner"
const APPS = { a: "check-salt-a", b: "check-salt-b" } as const

/** What one deploy gave: its answer, the salt its build got, the word its image holds, the steps the builder took from its cache. */
type DeploySeen = {
  readonly result: Record<string, unknown>
  readonly salt: string | undefined
  readonly seen: SaltSeen
  readonly cached: number
}

/** The word the step wrote, read in `app`'s running container. */
async function wordOf(run: InStandIn, app: string): Promise<SaltSeen> {
  const answer = await must(run, [
    ...["docker", "exec", await appContainer(run, app)],
    ...["cat", RAN_FILE],
  ])
  const word = ranWordOf(answer.stdout)
  return word === undefined
    ? { built: true, why: `${RAN_FILE} holds no word` }
    : { built: true, word }
}

/** The five deploys through the runner, in their order. */
async function fiveDeploys(
  run: InStandIn,
  world: RunnerWorld,
  values: Readonly<Record<1 | 2, string>>
): Promise<DeploySeen[]> {
  const token = newRunToken()
  const held = new Map<string, readonly SecretRecord[]>()
  const seen: DeploySeen[] = []
  for (const [at, each] of SALT_DEPLOYS.entries()) {
    const app = APPS[each.app]
    const secrets = each.secret === "none" ? [] : [SECRET]
    const sent = await world.deploy(
      app,
      saltFiles(BASE, token, `deploy ${at + 1}`),
      { secrets },
      each.secret === "set"
        ? { values: { GREETING, [SECRET]: values[each.value!] } }
        : { held: held.get(app) ?? [] }
    )
    if (each.secret === "set") held.set(app, sent.records)
    seen.push({
      result: sent.result,
      salt: saltOf(app, secrets, sent.listed),
      seen:
        sent.result.outcome === "started"
          ? await wordOf(run, app)
          : { built: false, why: JSON.stringify(sent.result) },
      cached: cachedStageSteps(sent.lines).length,
    })
  }
  return seen
}

describe.skipIf(!open.ready)(
  "L15: a step built with a secret, reused only by the same app with the same fingerprint, through the runner's salt (asserts)",
  () => {
    test(
      "the same record again reuses the step; another value, no secret, or another app never does",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const values = {
          1: newMarker("zekno-l15-one"),
          2: newMarker("zekno-l15-two"),
        } as const
        const deploys = await throughRunner(
          run,
          { root: ROOT, apps: Object.values(APPS) },
          (world) => fiveDeploys(run, world, values)
        )
        const seen = deploys.map((each) => each.seen)
        record(
          CHECK,
          hide(
            [
              saltWords(SALT_DEPLOYS, seen),
              `cached steps by deploy: ${deploys.map((each) => each.cached).join(", ")}`,
            ].join("; "),
            [values[1], values[2]]
          )
        )
        expect(deploys.map((each) => each.result)).toEqual([
          { outcome: "started", app: APPS.a, sequence: 1 },
          { outcome: "started", app: APPS.a, sequence: 2 },
          { outcome: "started", app: APPS.a, sequence: 3 },
          { outcome: "started", app: APPS.a, sequence: 4 },
          { outcome: "started", app: APPS.b, sequence: 1 },
        ])
        expect(stepOrigins(seen)).toEqual([...SALT_ORIGINS])
        expect(saltsShared(SALT_DEPLOYS, seen)).toBe(false)
        expect(
          seen.map((each) => (each.built ? each.word?.secret : undefined))
        ).toEqual([true, true, true, false, true])
        // The salts the runner gave, by core's buildSalt: the first two alike, every other its own, none without a secret.
        const [one, two, three, none, other] = deploys.map((each) => each.salt)
        expect(two).toBe(one)
        expect(none).toBeUndefined()
        expect(new Set([one, three, other]).size).toBe(3)
      },
      30 * MINUTE
    )
  }
)
