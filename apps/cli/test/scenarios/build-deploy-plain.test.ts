/**
 * `zekno deploy` with no terminal and with `--json` for a deploy that builds
 * (specs/016-build-from-source, design/lines.md D17, E18, E19; boards
 * `BuildDeploy`, `BuildFailed`, `BuildFailedWhy`; tasks T144, T145): the
 * builder's lines on standard error after `remote:` as they come, today's
 * result line alone on standard output; a failed build's lead on standard
 * error, then its step and error as `remote:` lines, nothing on standard
 * output, exit status 1; with `--json`, the one object with the outcome and
 * the build's key and reason, and no lead. A scripted stand-in runner
 * answers `builder`, `builds` and `deploy` (test/support/build-events.ts);
 * the rest is this repository's runner with the stand-in for Docker. A
 * temporary `ZEKNO_HOME` and `memoryKeyStore()`.
 */
import { describe, expect, test } from "bun:test"

import { plainUi } from "../../src/ui/plain/plain"
import {
  answer,
  built,
  building,
  folderWith,
  type Machine,
  server,
  WHERE,
} from "../support/build-events"

const TEST_MS = 90_000

/** The machine's plain interface, with the server's lines kept on standard error beside zekno's own. */
function withRemote(m: Machine): void {
  m.deps.ui = {
    ...plainUi(
      (line) => m.out.push(line),
      (line) => m.err.push(line),
      (text) => void m.err.push(text.trimEnd())
    ),
    askSecret: m.deps.ui.askSecret,
  }
}

describe("zekno deploy with no terminal, for a deploy that builds", () => {
  test(
    "D17: the builder's lines on standard error as they come; standard output keeps today's result line",
    async () => {
      const m = await folderWith({ web: built() })
      server(m, (signed) => [
        ...building(signed.keys[0]!, [
          "#9 [build 4/7] RUN npm ci",
          "#9 DONE 38.1s",
        ]),
        answer(signed, { outcome: "started" }),
      ])
      withRemote(m)
      m.out.length = 0
      m.err.length = 0
      expect(await m.zekno("deploy", ...WHERE)).toBe(0)
      expect(m.out).toEqual([
        expect.stringMatching(
          /^Deploy \d+ of shop is running on dev with no secrets\.$/
        ),
      ])
      const remote = m.err.filter((line) => line.startsWith("remote: "))
      expect(remote).toEqual([
        "remote: #9 [build 4/7] RUN npm ci",
        "remote: #9 DONE 38.1s",
      ])
    },
    TEST_MS
  )

  test(
    "E18: the lead on standard error after the builder's lines, then the step and the error as `remote:` lines; nothing on standard output, exit status 1",
    async () => {
      const m = await folderWith({ web: built() })
      server(
        m,
        (signed) => {
          const key = signed.keys[0]!
          return [
            { event: "build", key, state: "building" },
            { event: "build_line", key, line: "#9 ERROR: exit code: 1" },
            {
              event: "build_error",
              key,
              step: "RUN npm ci  (Dockerfile, line 9)",
              error: "exit code: 1",
            },
            { event: "build", key, state: "failed" },
            answer(signed, {
              outcome: "build_failed",
              build: { key, reason: "step_failed" },
            }),
          ]
        },
        { running: 6, number: () => 6 }
      )
      withRemote(m)
      m.out.length = 0
      m.err.length = 0
      expect(await m.zekno("deploy", ...WHERE)).toBe(1)
      expect(m.out).toEqual([])
      expect(m.err.slice(-4)).toEqual([
        "remote: #9 ERROR: exit code: 1",
        "The build of web failed on dev. shop still runs deploy 6.",
        "remote: step   RUN npm ci  (Dockerfile, line 9)",
        "remote: error  exit code: 1",
      ])

      // E19: with --json, the one object, the outcome and the build's key and reason as the report carries them.
      m.out.length = 0
      m.err.length = 0
      expect(await m.zekno("deploy", ...WHERE, "--json")).toBe(1)
      expect(m.out).toHaveLength(1)
      const json = JSON.parse(m.out[0]!) as {
        outcome: string
        build: { key: string; reason: string }
        server: string
      }
      expect(json).toMatchObject({
        outcome: "build_failed",
        build: { reason: "step_failed" },
        app: "shop",
        server: "dev",
      })
      expect(json.build.key).toMatch(/^[0-9a-f]{64}$/)
      // No lead with --json; the server's lines still on standard error.
      expect(m.err).not.toContain(
        "The build of web failed on dev. shop still runs deploy 6."
      )
      expect(m.err).toContain("remote: #9 ERROR: exit code: 1")
    },
    TEST_MS
  )
})
