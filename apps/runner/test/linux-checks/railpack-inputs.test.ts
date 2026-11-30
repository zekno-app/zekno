/**
 * Checks R4, R7, R8, R9 and R10 in record mode
 * (specs/016-build-from-source, T220; FR-021a, FR-035, FR-036d, FR-037h;
 * research/map-checks.md part 7; quickstart.md, step 2: US6 "GitHub (R4)",
 * US11 and US12 for Railpack). They run only in the Linux stand-in
 * `gate.ts` names; without ZEKNO_LINUX_SERVER the file prints its one skip
 * line. Each asks `jobs.ts` whether it runs on this leg: all in `checks` at
 * the floor, on both stores.
 *
 * The runner does not build with Railpack yet, so these drive the builder
 * itself with RB8's list (`railpack-inputs/rb8-args.ts`), as phase 0's
 * checks drove it with RB7's before the runner built. The plans come from
 * `railpack prepare` in the stand-in: the Linux program of the archives the
 * pin tool kept (ZEKNO_RAILPACK_ARCHIVES), checked against the committed
 * pin, nothing fetched here, run as contracts/cli.md CL10 runs it, with
 * `--env NAME=value` where a check gives it a variable. Each plan is built
 * as zekno will sign it: its image tags rewritten to the pin's digests, in
 * one form; the frontend is the pinned one, by digest. What each check
 * builds and reads is in `railpack-inputs/observe.ts`.
 *
 * Values are markers made in the run; no record line or error holds one.
 * Nothing is asserted: each record says what the builder did, whatever it
 * was, and T221 copies the records into quickstart.md. A check fails only
 * on its own fault: no kept archives, a command of the stand-in refused,
 * or something it made left behind. Each check removes its images, build
 * records and work folders, also after a failure; after the last, the file
 * removes the build cache the builds made, Railpack's images Docker lists
 * that it did not list before, and the checks' folder.
 */
import { afterAll, describe, test } from "bun:test"

import { gate } from "../support/linux-server/gate"
import { runsHere } from "../support/linux-server/jobs/jobs"
import { record } from "../support/linux-server/jobs/record"
import { newMarker } from "../support/linux-server/build-runs/marker-search"
import { hide } from "../support/linux-server/build-runs/rawjson-logs"
import {
  observeR10,
  observeR4,
  observeR7,
  observeR8,
  observeR9,
  type Values,
} from "../support/linux-server/railpack-inputs/observe"
import {
  cleanUpBuilds,
  cleanUpWorld,
  newMade,
  openWorld,
  ROOT,
  type Made,
  type World,
} from "../support/linux-server/railpack-inputs/world"

const open = gate("R4, R7, R8, R9 and R10")
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000

type Id = "R4" | "R7" | "R8" | "R9" | "R10"

const values: Values = {
  given: newMarker("zekno-r7-prepare"),
  r7: newMarker("zekno-r7-build"),
  r8: [
    newMarker("zekno-r8-one"),
    newMarker("zekno-r8-two"),
    newMarker("zekno-r8-three"),
  ],
  standIn: newMarker("zekno-r10-stand-in"),
  secret: newMarker("zekno-r10-secret"),
}
const HIDDEN = [
  values.given,
  values.r7,
  ...values.r8,
  values.standIn,
  values.secret,
]

/** The checks' world, opened by the first check that runs; a failure to open fails each check with its line. */
let world: Promise<World> | undefined

function worldNow(): Promise<World> {
  if (!open.ready) throw new Error("no stand-in")
  world ??= openWorld(open.inStandIn)
  return world
}

/** Runs a check, records its lines with every value hidden, removes what its builds made whatever happened. */
async function runCheck(
  id: Id,
  observe: (world: World, made: Made, values: Values) => Promise<string[]>
): Promise<void> {
  const made = newMade()
  let opened: World | undefined
  let failure: { error: unknown } | undefined
  try {
    opened = await worldNow()
    for (const line of await observe(opened, made, values))
      record(id, hide(line, HIDDEN))
  } catch (error) {
    failure = { error }
  }
  const left = opened === undefined ? [] : await cleanUpBuilds(opened, made)
  if (failure !== undefined) {
    const error =
      failure.error instanceof Error
        ? failure.error
        : new Error(String(failure.error))
    error.message = hide(`${id}: ${error.message}`, HIDDEN)
    throw error
  }
  if (left.length > 0)
    throw new Error(
      `${id} left in the stand-in: ${hide(left.join("; "), HIDDEN)}`
    )
}

afterAll(async () => {
  if (world === undefined || !open.ready) return
  let opened: World
  try {
    opened = await world
  } catch {
    // The world never opened; its folder may have been made.
    await open.inStandIn(["rm", "-rf", ROOT])
    return
  }
  const left = await cleanUpWorld(opened)
  if (left.length > 0)
    throw new Error(
      `the Railpack checks left in the stand-in: ${hide(left.join("; "), HIDDEN)}`
    )
}, 30 * MINUTE)

describe.skipIf(!open.ready || !runsHere("R4"))(
  "R4: no network and a fresh build with Railpack (record mode)",
  () => {
    test(
      "records whether each reaches Railpack's steps",
      () => runCheck("R4", observeR4),
      40 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !runsHere("R7"))(
  "R7: whether planning needs the plain variables, and how the frontend receives them (record mode)",
  () => {
    test(
      "records the plans with and without API_URL, and what the build step read in each form",
      () => runCheck("R7", observeR7),
      30 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !runsHere("R8"))(
  "R8: a changed plain variable and secrets-hash (record mode)",
  () => {
    test(
      "records whether the build step runs again",
      () => runCheck("R8", observeR8),
      30 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !runsHere("R9"))(
  "R9: two apps' cache-key and their cache folders (record mode)",
  () => {
    test(
      "records whether one app's build reads the other's cache folder",
      () => runCheck("R9", observeR9),
      30 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !runsHere("R10"))(
  "R10: a secret named for a Railpack build (record mode)",
  () => {
    test(
      "records how the frontend would receive it, and whether it or its hash lands in the image, its history or its metadata",
      () => runCheck("R10", observeR10),
      30 * MINUTE
    )
  }
)
