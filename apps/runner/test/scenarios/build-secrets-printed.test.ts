/**
 * Step 1b, a step that prints the build secrets it reads, against the real
 * runner program in a session and the stand-in for Docker, whose `RUN`
 * step prints each secret its client was given, `<NAME>: <value>`, as a
 * step that reads one through `--mount=type=secret` and prints it would
 * (specs/016-build-from-source, security review S2-2 part (a), decided on
 * 2026-11-30; lines.md K38 (b); contracts/runner.md RB9; contracts/core.md
 * CO11):
 *
 * - the build client is given each value, and every `build_line` the
 *   runner sends holds `[hidden <NAME>]` in its place;
 * - the value reaches no event, no answer, nothing the session printed or
 *   wrote on standard error, so nothing a relay or the zekno that sent the
 *   deploy receives, and no file under `<home>` or the work folders;
 * - the same when the step fails after printing, with its `build_error`.
 *
 * The values are markers made for each test. Real Docker: check L12
 * (`test/linux-checks/secret-reads.test.ts`).
 */
import { afterEach, describe, expect, test } from "bun:test"
import { randomBytes } from "node:crypto"

import { APP, ready, type Ready } from "../support/build-checks"
import {
  deployWith,
  holding,
  linesOf,
  statesOf,
} from "../support/build-deploys"
import { GREETING } from "../support/deploy-v2"
import { session } from "../support/helpers"
import { cleanUp } from "../support/team-locks"

afterEach(cleanUp)

const TEST_MS = 60_000

/** A value made for one test: it must reach the client's environment and nothing the runner sends. */
const marker = (label: string) =>
  `zekno-s2-2-${label}-${randomBytes(12).toString("hex")}`

/** Sends a deploy on a session of its own; gives everything a relay and the runner's log could read. */
async function sendOn(w: Ready, input: unknown) {
  const s = session(w.home, w.docker.path, {
    ZEKNO_RUNNER_UNPACKED: w.unpacked,
  })
  const { events, result } = await s.request({ command: "deploy", input })
  const output = s.output()
  const closed = await s.close()
  expect(closed.code).toBe(0)
  return { events, result, output, stderr: closed.stderr }
}

/** A build line's text after its number and time. */
const textOf = (line: string) => line.replace(/^#\d+ (?:\d+\.\d+ )?/, "")

/** `value` in nothing the session gave or wrote, and in no file of the runner's. */
function nowhere(
  w: Ready,
  seen: Awaited<ReturnType<typeof sendOn>>,
  value: string
) {
  expect(JSON.stringify(seen.events)).not.toContain(value)
  expect(JSON.stringify(seen.result)).not.toContain(value)
  expect(seen.output).not.toContain(value)
  expect(seen.stderr).not.toContain(value)
  expect(holding(w.home, value)).toEqual([])
  expect(holding(w.unpacked, value)).toEqual([])
}

describe("a step that prints a build secret (S2-2 (a))", () => {
  test(
    "the client gets each value; every build line holds [hidden <NAME>] in its place, and no value reaches an event, the answer, the session's output or a file",
    async () => {
      const w = await ready()
      const npm = marker("npm")
      const sentry = marker("sentry")
      const sent = await deployWith(w, {
        values: { GREETING, NPM_TOKEN: npm, SENTRY_AUTH_TOKEN: sentry },
        builds: [{ secrets: ["NPM_TOKEN", "SENTRY_AUTH_TOKEN"] }],
      })
      const [key] = sent.keys as [string]
      w.docker.script({ build: { printsSecrets: true } })
      const seen = await sendOn(w, sent.input)
      expect(seen.result).toEqual({ outcome: "started", app: APP, sequence: 2 })
      expect(statesOf(seen.events)).toEqual([
        { event: "build", key, state: "building" },
        { event: "build", key, state: "built" },
      ])

      // The stand-in's step was given both values, and printed them.
      const [build] = w.docker.model().builds
      expect(build!.env.ZEKNO_BUILD_SECRET_0).toBe(npm)
      expect(build!.env.ZEKNO_BUILD_SECRET_1).toBe(sentry)
      const lines = linesOf(seen.events).map(textOf)
      expect(lines).toContain("NPM_TOKEN: [hidden NPM_TOKEN]")
      expect(lines).toContain("SENTRY_AUTH_TOKEN: [hidden SENTRY_AUTH_TOKEN]")
      expect(lines).toContain("added 42 packages in 3s")
      nowhere(w, seen, npm)
      nowhere(w, seen, sentry)
    },
    TEST_MS
  )

  test(
    "a step that prints the secret, then fails: build_failed step_failed, its build_error and lines hold no value",
    async () => {
      const w = await ready()
      const npm = marker("failing")
      const sent = await deployWith(w, {
        values: { GREETING, NPM_TOKEN: npm },
        builds: [{ secrets: ["NPM_TOKEN"] }],
      })
      const [key] = sent.keys as [string]
      w.docker.script({ build: { printsSecrets: true, fail: "step" } })
      const seen = await sendOn(w, sent.input)
      expect(seen.result).toEqual({
        outcome: "build_failed",
        app: APP,
        sequence: 2,
        build: { key, reason: "step_failed" },
      })
      expect(w.docker.model().builds[0]!.env.ZEKNO_BUILD_SECRET_0).toBe(npm)
      expect(linesOf(seen.events).map(textOf)).toContain(
        "NPM_TOKEN: [hidden NPM_TOKEN]"
      )
      const failed = seen.events.filter(
        (event) => event.event === "build_error"
      )
      expect(failed).toEqual([
        {
          event: "build_error",
          key,
          step: "[build 3/3] RUN npm ci",
          error:
            'process "/bin/sh -c npm ci" did not complete successfully: exit code: 1',
        },
      ])
      nowhere(w, seen, npm)
    },
    TEST_MS
  )

  test(
    "a build that reads no secret: its lines as the step printed them",
    async () => {
      const w = await ready()
      const sent = await deployWith(w, { builds: [{}] })
      w.docker.script({ build: { printsSecrets: true } })
      const seen = await sendOn(w, sent.input)
      expect(seen.result).toEqual({ outcome: "started", app: APP, sequence: 2 })
      const lines = linesOf(seen.events).map(textOf)
      expect(lines.some((line) => line.includes("[hidden "))).toBe(false)
      expect(lines).toContain("added 42 packages in 3s")
    },
    TEST_MS
  )
})
