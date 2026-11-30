/**
 * Checks L6 and L7, asserting through the runner (specs/016-build-from-
 * source, T161; FR-031a, FR-040, FR-043a, FR-089b; contracts/runner.md RB6,
 * RB9 and RB16; quickstart.md US3, "job memory, L6", and US9). They run only
 * in the Linux stand-in `gate.ts` names; without ZEKNO_LINUX_SERVER the
 * file prints its one skip line. `jobs.ts` says which runs on the leg
 * run-checks.ts started: L6 in `memory`, the stand-in held to 1 GB; L7 in
 * `checks` at the floor on both stores (its disk part; its kept images part
 * is `kept-images.test.ts`).
 *
 * Through the runner itself (`through-runner/`), each check with a runner of
 * its own, set up for a team made in the run, every deploy signed in the
 * test, every pack FROM the fixtures' base by digest:
 *
 * - L6: the ticking app deployed first; then a deploy whose one step prints
 *   a marker made in the run and asks for 1.6 GB. It ends `build_failed`
 *   with `out_of_memory`; the marker reached the client in the builder's
 *   lines, which the record shows (the marker hidden), and no file of the
 *   runner's folder holds it; the app still writes, in the same container;
 *   no image of the failed build is left. Recorded beside: the stand-in's
 *   `memory.events`, whether dockerd answers, and Docker's `OOMKilled` of
 *   the stand-in, read on the machine through `gate.ts`. Nothing is claimed
 *   about a real 1 GB server: the record says it is a stand-in. Run by hand
 *   in a stand-in not held to 1 GB, L6 says so in one line and builds
 *   nothing; in the job `memory` that fails.
 * - L7: a pack of 512 MiB of random bytes (`disk-runner.ts`), its 64 pieces
 *   staged first on a session of their own; then the deploy alone, while a
 *   script in the stand-in samples, each second, `df` of RB6's places:
 *   Docker's root, `/var/lib/containerd` when it exists, the runner's
 *   folder and the work folders' parent. Each place's peak over its start
 *   must stay below the floor (`LIMITS.diskFloorBytes`, 3 GiB, CO16) on both
 *   stores, so a build that starts above the floor cannot use up the disk
 *   (FR-040). What was measured: phase 0's bare builder grew Docker's storage
 *   by at most 2.50 GiB on the containerd store and 1.50 GiB on overlay2 for
 *   the same build (results/phase-0-mac.md, phase-0-github.md); through the
 *   runner, 2.01 GiB on containerd (results/phase-0-mac.md, 2026-11-28), past
 *   the 2 GiB floor of the time. What was decided: the maintainer raised the
 *   floor to 3 GiB on 2026-11-30 (security review S1-4), and did not take a
 *   floor that grows with the pack's size; FR-040 keeps one fixed number. If
 *   a store's peak reaches the floor again, T161 says what then: stop, and
 *   bring the measurement to the plan before any limit changes.
 *
 * Each prints its record line, `<id> <engine> <store>: ...`, then asserts.
 * Every command runs in the stand-in; each check removes what it and the
 * runner made there, by name, also after a failure.
 */
import { describe, expect, test } from "bun:test"
import { appendFileSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { BASE, framesOf, requestLine, UNPACKED } from "../support/real-build"
import { must } from "../support/real-build-calls"
import {
  CONTAINERD_ROOT,
  dockerRoot,
  newMarker,
  searchStandIn,
} from "../support/linux-server/build-runs/marker-search"
import { hide } from "../support/linux-server/build-runs/rawjson-logs"
import {
  newRunToken,
  type InStandIn,
} from "../support/linux-server/build-runs/rb7"
import { writeInStandIn } from "../support/linux-server/build-runs/stand-in-files"
import {
  diskFiles,
  diskPackSize,
  grownOf,
  sessionDiskArgs,
} from "../support/linux-server/checks/disk-runner"
import {
  bytesWords,
  DISK_FLOOR_BYTES,
  endOf,
  peaksOf,
  peakWords,
  type Place,
} from "../support/linux-server/checks/disk-use"
import {
  hogFiles,
  printedIn,
  printedWords,
} from "../support/linux-server/checks/memory-runner"
import {
  eventsWords,
  heldToOneGb,
  MEMORY_EVENTS,
  MEMORY_MAX,
  memoryEventsOf,
  memoryMaxOf,
  oomKilledWords,
} from "../support/linux-server/checks/memory-use"
import { gate } from "../support/linux-server/gate"
import type { Answer } from "../support/linux-server/host/host-docker"
import { firstLine } from "../support/linux-server/host/host-lists"
import { runsHere } from "../support/linux-server/jobs/jobs"
import { record } from "../support/linux-server/jobs/record"
import {
  builtTags,
  stateNow,
} from "../support/linux-server/through-runner/calls"
import {
  lastBuildOf,
  runnerCommand,
  tagOf,
} from "../support/linux-server/through-runner/places"
import {
  runningNow,
  stillRunning,
  stillWords,
  tickingFiles,
} from "../support/linux-server/through-runner/ticking"
import {
  throughRunner,
  type RunnerWorld,
} from "../support/linux-server/through-runner/world"

const open = gate("L6 and L7")
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
const L6 = { root: "/tmp/zekno-check-memory-runner", app: "check-memory" }
const L7 = { root: "/tmp/zekno-check-disk-runner", app: "check-disk" }
const DISK_PART = "L7 (disk part)"

/** L6: the ticking app, then a step that prints a marker and asks for 1.6 GB, in the stand-in held to 1 GB. */
async function outOfMemory(
  run: InStandIn,
  world: RunnerWorld,
  oomKilled: () => Promise<Answer>
) {
  const first = await world.deploy(
    L6.app,
    tickingFiles(BASE, newRunToken().slice(0, 12))
  )
  const was = await runningNow(run, L6.app)
  const events = async () => {
    const answer = await run(["cat", MEMORY_EVENTS])
    return answer.code === 0 ? memoryEventsOf(answer.stdout) : undefined
  }
  const before = await events()
  const marker = newMarker("zekno-l6")
  const hog = await world.deploy(L6.app, hogFiles(BASE, marker))
  const after = await events()
  // The app is given time to write again after the build's end.
  await Bun.sleep(3000)
  const still = await stillRunning(run, L6.app, was)
  const found = await searchStandIn(
    run,
    marker,
    [{ path: world.places.home, name: "the runner's folder" }],
    120
  )
  const dockerd = await run(
    ["docker", "version", "--format", "{{.Server.Version}}"],
    { timeoutMs: 30_000 }
  )
  return {
    marker,
    first: { result: first.result, key: first.key },
    hog: {
      result: hog.result,
      key: hog.key,
      printed: printedIn(hog.lines, marker),
      words: printedWords(
        hog.lines,
        hog.events.filter((event) => event.event === "build_error"),
        [marker]
      ),
    },
    last: lastBuildOf(await stateNow(run, world.places), L6.app),
    tags: await builtTags(run, L6.app),
    still,
    found,
    events: eventsWords(before, after),
    dockerd:
      dockerd.code === 0
        ? `dockerd answered (${dockerd.stdout.trim()})`
        : `dockerd did not answer: ${firstLine(dockerd)}`,
    killed: oomKilledWords(await oomKilled()),
  }
}

/** L7: the pieces staged, then the deploy alone while the stand-in samples RB6's places. */
async function diskOfBuild(run: InStandIn, world: RunnerWorld) {
  const places: Place[] = [
    { label: "Docker's root", path: await dockerRoot(run) },
    { label: "containerd's root", path: CONTAINERD_ROOT },
    { label: "the runner's folder", path: world.places.home },
    { label: "the work folders' parent", path: UNPACKED },
  ]
  // Made as the runner makes it, so it is sampled from the start; the world removes it when it made it.
  await must(run, ["mkdir", "-p", "-m", "700", UNPACKED])
  const signed = await world.signDeploy(L7.app, {
    builds: [{ files: diskFiles(BASE) }],
  })
  const folder = mkdtempSync(join(tmpdir(), "zekno-check-l7-"))
  let staged: Record<string, unknown>[]
  try {
    const input = join(folder, "packs.in")
    for (const piece of signed.sealed)
      appendFileSync(
        input,
        requestLine("pack", {
          envelope: signed.input.envelope,
          piece: Buffer.from(piece).toString("base64url"),
        })
      )
    const answer = await run(runnerCommand(world.places, "session"), {
      stdin: { file: input },
      timeoutMs: 15 * MINUTE,
    })
    staged = framesOf(answer.stdout).results
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
  const at = `${world.places.root}/disk`
  await writeInStandIn(run, `${at}/deploy.in`, signed.text(false))
  const answer = await run(
    sessionDiskArgs({
      samples: `${at}/samples`,
      input: `${at}/deploy.in`,
      output: `${at}/deploy.out`,
      errors: `${at}/deploy.err`,
      places,
      command: runnerCommand(world.places, "session"),
    }),
    { timeoutMs: 20 * MINUTE }
  )
  const end = endOf(answer.stdout)
  if (answer.code !== 0 || end === undefined)
    throw new Error(
      `the sampled deploy's script failed (exit ${answer.code}): ${firstLine(answer)}`
    )
  const frames = framesOf((await must(run, ["cat", `${at}/deploy.out`])).stdout)
  const result = frames.results.at(-1) ?? {}
  if (typeof result.sequence === "number") world.used(L7.app, result.sequence)
  const samples = (await must(run, ["cat", `${at}/samples`])).stdout
  return {
    pieces: signed.sealed.length,
    staged,
    unreadable: frames.unreadable,
    result,
    key: signed.keys[0]!,
    seconds: end.seconds,
    peaks: peaksOf(samples, places),
  }
}

describe.skipIf(!open.ready)(
  "L6 and L7: a build out of memory beside an app, and the disk a 512 MiB build uses, through the runner (asserts)",
  () => {
    test.skipIf(!runsHere("L6"))(
      "L6: out_of_memory, the builder's lines only with the client, the app still writing (through the runner, in the stand-in held to 1 GB)",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const max = memoryMaxOf((await run(["cat", MEMORY_MAX])).stdout)
        if (!heldToOneGb(max)) {
          const why = `the stand-in is not held to 1 GB (memory.max ${max ?? "unread"}); server.ts up --memory 1g makes one that is`
          if (process.env.ZEKNO_CHECK_JOB === "memory") throw new Error(why)
          console.log(`L6 skipped: ${why}`)
          return
        }
        const seen = await throughRunner(
          run,
          { root: L6.root, apps: [L6.app] },
          (world) => outOfMemory(run, world, open.oomKilled)
        )
        record(
          "L6",
          hide(
            [
              `in the stand-in held to 1 GB, not a real 1 GB server (memory.max ${max})`,
              `the ticking app ${String(seen.first.result.outcome)}`,
              `a step asking for 1.6 GB: ${String(seen.hog.result.outcome)} ${String((seen.hog.result.build as Record<string, unknown> | undefined)?.reason ?? "")}`,
              seen.hog.words,
              `the marker the step printed ${seen.hog.printed ? "reached the client" : "was not in the builder's lines"}, and is in ${seen.found.files.length} files of the runner's folder`,
              `the app: ${stillWords(seen.still)}`,
              `the stand-in's memory.events: ${seen.events}`,
              seen.dockerd,
              seen.killed,
            ].join("; "),
            [seen.marker]
          )
        )
        expect(seen.first.result).toEqual({
          outcome: "started",
          app: L6.app,
          sequence: 1,
        })
        expect(seen.hog.result).toEqual({
          outcome: "build_failed",
          app: L6.app,
          sequence: 2,
          build: { key: seen.hog.key, reason: "out_of_memory" },
        })
        expect(seen.last).toMatchObject({
          sequence: 2,
          outcome: "build_failed",
          reason: "out_of_memory",
        })
        expect(seen.hog.printed).toBe(true)
        expect(seen.found).toEqual({ files: [] })
        expect(seen.still.same).toBe(true)
        expect(seen.still.last).toBeDefined()
        // A tick within the last three seconds of the read: it still writes.
        expect(seen.still.last!).toBeGreaterThanOrEqual(seen.still.now - 3)
        expect(seen.tags).toEqual([tagOf(L6.app, seen.first.key)])
      },
      15 * MINUTE
    )

    test.skipIf(!runsHere("L7"))(
      "L7: each place's peak during a 512 MiB build through the runner stays below the floor (FR-040)",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const seen = await throughRunner(
          run,
          { root: L7.root, apps: [L7.app] },
          (world) => diskOfBuild(run, world)
        )
        const pack = diskPackSize(BASE)
        record(
          DISK_PART,
          [
            `a pack of ${bytesWords(pack.bytes)} of random bytes, FROM the fixtures' base, COPY . /data`,
            `${seen.staged.length} of its ${seen.pieces} pieces staged first`,
            `the deploy alone: ${String(seen.result.outcome)} in ${seen.seconds} s`,
            ...seen.peaks.map((peak) => peakWords(peak)),
            `the floor ${bytesWords(DISK_FLOOR_BYTES)} (LIMITS.diskFloorBytes, CO16)`,
          ].join("; ")
        )
        expect(seen.pieces).toBe(pack.pieces)
        expect(seen.staged).toHaveLength(seen.pieces)
        expect(seen.staged.every((answer) => "staged" in answer)).toBe(true)
        expect(seen.unreadable).toEqual([])
        expect(seen.result).toEqual({
          outcome: "started",
          app: L7.app,
          sequence: 1,
        })
        expect(seen.peaks[0]!.samples).toBeGreaterThan(1)
        for (const peak of seen.peaks) {
          const grown = grownOf(peak)
          if (grown === undefined) continue
          // If this fails, T161: stop, and bring the measurement to the plan before any limit changes.
          // Both stores are held below the 3 GiB floor of 2026-11-30 (security
          // review S1-4): the containerd store grew by 2.01 GiB through the
          // runner on 2026-11-28 and 2.50 GiB for the bare build in phase 0,
          // overlay2 by 1.50 GiB. The stand-in's places share one disk, so
          // each shows the same growth.
          expect({
            place: peak.place.label,
            belowTheFloor: grown < DISK_FLOOR_BYTES,
          }).toEqual({ place: peak.place.label, belowTheFloor: true })
        }
      },
      30 * MINUTE
    )
  }
)
