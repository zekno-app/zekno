/**
 * Checks L12 and L13, asserting through the runner of step 1b
 * (specs/016-build-from-source, T205; FR-037, FR-037c, FR-031b; SC-021;
 * plan step 1b item 5; quickstart.md US12, "Linux stand-in, GitHub (L12)"
 * and "GitHub (L13)"). They run only in the Linux stand-in `gate.ts`
 * names; without ZEKNO_LINUX_SERVER the file prints its one skip line. Each
 * asks `jobs.ts` whether it runs on this leg: both in `checks` at the floor
 * and the newest, on both stores.
 *
 * Through the runner itself (`through-runner/`), each check with a runner
 * of its own, set up for a team made in the run, every deploy signed in the
 * test with a secret `NPM_TOKEN` whose value is a marker made in the run
 * (`secret-runner.ts`):
 *
 * - L12: a step reads the mounted secret and prints only whether its hash
 *   is the marker's. The deploy starts, the step read the value as given,
 *   and the marker is in none of the image's files (`docker export` of the
 *   running container), its history, its metadata (`docker image
 *   inspect`), Docker's root, the containerd's data (the build cache), the
 *   check's folder (the runner's own among it) or the work folders' parent,
 *   once the runner removed Docker's record of the build; nor in the deploy
 *   as signed, what the session was given or what it printed: what a relay
 *   reads (SC-021). Then, after that search, a second deploy whose step
 *   prints the value it reads: it starts, its build lines hold
 *   `[hidden NPM_TOKEN]` in the value's place, and the value is in nothing
 *   a relay reads (security review S2-2 (a), decided on 2026-11-30). What
 *   that step printed stays in Docker's storage (L10), so nothing is
 *   searched after it.
 * - L13: a `# syntax=` line naming a frontend the check's registry serves,
 *   in a build that reads the secret. zekno's H20 refuses it before signing
 *   by core's `syntaxLinesOf`, which finds it; handed one signed in the
 *   test, the runner refuses it `unsupported_version` before the number: no
 *   number used, no request for the frontend in the registry's log, nothing
 *   pulled, and the marker in neither the registry's log nor dockerd's. A
 *   pull afterwards shows the log does hold a request when one is made, and
 *   the same build without the line takes number 1.
 *
 * Each prints its record line, `<id> <engine> <store>: ...`, never the
 * marker, then asserts. Every command runs in the stand-in. Each check
 * removes, by name, also after a failure, what it and the runner made.
 */
import { describe, expect, test } from "bun:test"
import { syntaxLinesOf } from "@workspace/core"

import { GREETING } from "../support/deploy-v2"
import { BASE, UNPACKED } from "../support/real-build"
import { must } from "../support/real-build-calls"
import { gate } from "../support/linux-server/gate"
import { runsHere } from "../support/linux-server/jobs/jobs"
import { record } from "../support/linux-server/jobs/record"
import {
  CONTAINERD_ROOT,
  DOCKERD_LOG,
  dockerRoot,
  foundWords,
  newMarker,
  searchStandIn,
  sha256Hex,
  type Found,
} from "../support/linux-server/build-runs/marker-search"
import { hide } from "../support/linux-server/build-runs/rawjson-logs"
import {
  newRunToken,
  removeImages,
  type InStandIn,
} from "../support/linux-server/build-runs/rb7"
import {
  inRegistry,
  REGISTRY_FILES,
  requestWords,
  smallImage,
  startRegistry,
  stopRegistry,
} from "../support/linux-server/build-runs/registry"
import {
  MARK,
  printedWords,
  printingFiles,
  readingFiles,
  SECRET,
  stepReadWords,
  syntaxFiles,
} from "../support/linux-server/checks/secret-runner"
import { firstLine } from "../support/linux-server/host/host-lists"
import {
  appContainer,
  recordCount,
  refFiles,
  stateNow,
} from "../support/linux-server/through-runner/calls"
import {
  lastNumberOf,
  tagOf,
} from "../support/linux-server/through-runner/places"
import {
  throughRunner,
  type RunnerWorld,
} from "../support/linux-server/through-runner/world"

const open = gate("L12 and L13")
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
const L12 = {
  root: "/tmp/zekno-check-secret-read-runner",
  app: "check-secret-read",
}
const L13 = {
  root: "/tmp/zekno-check-secret-syntax-runner",
  app: "check-secret-syntax",
}
const FRONTEND = "check/secret-frontend"
const FRONTEND_REF = inRegistry(`${FRONTEND}:1`)
const SOURCE = "zekno-check-secret-syntax-source:1"

/** `found` or `not found` in what a call printed. */
async function lookIn(
  run: InStandIn,
  args: readonly string[],
  value: string
): Promise<string> {
  const answer = await must(run, args, { timeoutMs: 5 * MINUTE })
  return `${answer.stdout}${answer.stderr}`.includes(value)
    ? "found"
    : "not found"
}

/** L12: a deploy whose step reads the marker; where it is found afterwards. */
async function readSecret(run: InStandIn, world: RunnerWorld) {
  const value = newMarker("zekno-l12")
  const sent = await world.deploy(
    L12.app,
    readingFiles(BASE, sha256Hex(value), newRunToken()),
    { secrets: [SECRET] },
    { values: { GREETING, [SECRET]: value } }
  )
  const tag = tagOf(L12.app, sent.key)
  const started = sent.result.outcome === "started"
  const image = started
    ? {
        files: await lookIn(
          run,
          ["docker", "export", await appContainer(run, L12.app)],
          value
        ),
        history: await lookIn(
          run,
          [
            ...["docker", "image", "history", "--no-trunc"],
            ...["--format", "{{.CreatedBy}}", tag],
          ],
          value
        ),
        inspect: await lookIn(run, ["docker", "image", "inspect", tag], value),
      }
    : undefined
  const unpacked = await run(["test", "-d", UNPACKED])
  const places = [
    { path: await dockerRoot(run), name: "Docker's root" },
    { path: CONTAINERD_ROOT, name: "the containerd's data" },
    { path: world.places.root, name: "the check's folder" },
    ...(unpacked.code === 0
      ? [{ path: UNPACKED, name: "the work folders' parent" }]
      : []),
  ]
  const found = await searchStandIn(run, value, places)
  const records = {
    before: world.w.records,
    after: await recordCount(run, world.places),
  }
  const refs = await refFiles(run, world.places)
  // Only after the search: what a step prints stays in Docker's storage once its record is removed (L10, S1-5).
  const printing = await world.deploy(
    L12.app,
    printingFiles(BASE, newRunToken()),
    { secrets: [SECRET] },
    { values: { GREETING, [SECRET]: value } }
  )
  return {
    value,
    result: sent.result,
    read: stepReadWords(sent.lines),
    image,
    records,
    refs,
    found,
    words: foundWords(found, places),
    relay: [sent.sent, sent.output, JSON.stringify(sent.events)].some((each) =>
      each.includes(value)
    ),
    printed: {
      result: printing.result,
      words: printedWords(printing.lines, value),
      relay: [printing.sent, printing.output, JSON.stringify(printing.events)]
        .join("\n")
        .includes(value),
    },
  }
}

/** L13: the registry with the frontend, the deploy with the line, the control pull, the same build without the line. */
async function syntaxWithSecret(run: InStandIn, world: RunnerWorld) {
  const value = newMarker("zekno-l13")
  const token = newRunToken()
  const files = syntaxFiles(FRONTEND_REF, BASE, token)
  const registry = await startRegistry(run)
  try {
    const image = await smallImage(run, SOURCE)
    try {
      await registry.push(image.name, `${FRONTEND}:1`)
    } finally {
      await image.remove()
    }
    const mark = await registry.mark()
    const sent = await world.deploy(
      L13.app,
      files,
      { secrets: [SECRET] },
      { values: { GREETING, [SECRET]: value } }
    )
    const asked = await registry.requestsSince(mark, FRONTEND)
    const pulled =
      (
        await run([
          "docker",
          "image",
          "inspect",
          "--format",
          "{{.Id}}",
          FRONTEND_REF,
        ])
      ).code === 0
    const last = lastNumberOf(await stateNow(run, world.places), L13.app)
    const logs = [
      { path: REGISTRY_FILES.log, name: "the registry's log" },
      { path: DOCKERD_LOG, name: "dockerd's log" },
    ]
    const found: Found = await searchStandIn(run, value, logs, 120)
    const control = await registry.mark()
    const pull = await run(["docker", "pull", "--quiet", FRONTEND_REF], {
      timeoutMs: 5 * MINUTE,
    })
    const controlAsked = await registry.requestsSince(control, FRONTEND)
    const left = await removeImages(run, [FRONTEND_REF])
    if (pull.code !== 0)
      throw new Error(`the control's pull failed: ${firstLine(pull)}`)
    if (left.length > 0) throw new Error(`the control left ${left.join(", ")}`)
    const without = await world.deploy(
      L13.app,
      readingFiles(BASE, sha256Hex(value), token),
      { secrets: [SECRET] },
      { values: { GREETING, [SECRET]: value } }
    )
    return {
      value,
      zekno: syntaxLinesOf(new TextDecoder().decode(files[0]!.data)),
      result: sent.result,
      events: sent.events,
      asked,
      pulled,
      last,
      found,
      words: foundWords(found, logs),
      control: controlAsked,
      without: without.result,
    }
  } finally {
    await stopRegistry(run)
  }
}

describe.skipIf(!open.ready || !runsHere("L12"))(
  "L12: a named secret reaches its step and stays out of the image, its history, its metadata, the build cache, Docker's record once removed, the deploy and what a relay reads, through the runner (asserts)",
  () => {
    test(
      "the deploy starts, its step read the value; the marker found nowhere afterwards; a step that prints it gives build lines with [hidden NPM_TOKEN], never the value",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const seen = await throughRunner(
          run,
          { root: L12.root, apps: [L12.app] },
          (world) => readSecret(run, world)
        )
        record(
          "L12",
          hide(
            [
              `the deploy ${String(seen.result.outcome)}`,
              seen.read,
              `the value in the image's files: ${seen.image?.files ?? "not read"}`,
              `in its history: ${seen.image?.history ?? "not read"}`,
              `in docker image inspect: ${seen.image?.inspect ?? "not read"}`,
              `Docker's records ${seen.records.before} before and ${seen.records.after} after, ${seen.refs.length} ref files left`,
              `then the value was ${seen.words}`,
              `in what a relay reads: ${seen.relay ? "found" : "not found"}`,
              `then a step that prints it: the deploy ${String(seen.printed.result.outcome)}, ${seen.printed.words}, the value in what a relay reads: ${seen.printed.relay ? "found" : "not found"}`,
            ].join("; "),
            [seen.value]
          )
        )
        expect(seen.result).toEqual({
          outcome: "started",
          app: L12.app,
          sequence: 1,
        })
        // S2-2 (a): the runner puts its mark in the value's place in every line it passes on.
        expect(seen.printed.result).toEqual({
          outcome: "started",
          app: L12.app,
          sequence: 2,
        })
        expect(seen.printed.words).toBe(
          `the build lines held ${MARK} in its place`
        )
        expect(seen.printed.relay).toBe(false)
        expect(seen.read).toBe("a step read the secret, its value as given")
        expect(seen.image).toEqual({
          files: "not found",
          history: "not found",
          inspect: "not found",
        })
        expect(seen.records.after).toBe(seen.records.before)
        expect(seen.refs).toEqual([])
        // A search cut short says nothing of where the marker is not.
        expect(seen.found.note ?? "").not.toMatch(/time limit/)
        expect(seen.found.files).toEqual([])
        expect(seen.relay).toBe(false)
      },
      20 * MINUTE
    )
  }
)

describe.skipIf(!open.ready || !runsHere("L13"))(
  "L13: a # syntax= line in a build that reads a secret, refused by zekno before signing and by the runner before the number, through the runner (asserts)",
  () => {
    test(
      "core's syntaxLinesOf finds the line; unsupported_version, no number used, no request for the frontend, nothing pulled, the marker in no log; the build without the line takes number 1",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const seen = await throughRunner(
          run,
          { root: L13.root, apps: [L13.app] },
          (world) => syntaxWithSecret(run, world)
        )
        record(
          "L13",
          hide(
            [
              `zekno's reader finds the line at ${seen.zekno.join(", ") || "none"}`,
              `the runner: ${String(seen.result.outcome)} ${String(seen.result.reason ?? "")}, last number ${seen.last}`,
              requestWords(seen.asked, FRONTEND),
              seen.pulled ? "pulled" : "not pulled",
              `the value ${seen.words}`,
              `the control's pull: ${requestWords(seen.control, FRONTEND)}`,
              `the same build without the line: ${String(seen.without.outcome)} ${String(seen.without.sequence ?? "")}`,
            ].join("; "),
            [seen.value]
          )
        )
        expect(seen.zekno).toEqual([1])
        expect(seen.result).toEqual({
          outcome: "refused",
          reason: "unsupported_version",
        })
        expect(seen.events).toEqual([])
        expect(seen.last).toBe(0)
        expect(seen.asked).toEqual([])
        expect(seen.pulled).toBe(false)
        expect(seen.found.note ?? "").not.toMatch(/time limit/)
        expect(seen.found.files).toEqual([])
        expect(seen.control.length).toBeGreaterThan(0)
        expect(seen.without).toEqual({
          outcome: "started",
          app: L13.app,
          sequence: 1,
        })
      },
      20 * MINUTE
    )
  }
)
