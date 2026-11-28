/**
 * The deploy view of plain output for a deploy that builds
 * (specs/016-build-from-source, design/lines.md D10, D17, D19, E18, E19;
 * boards `BuildDeploy`, `BuildFailed`, `BuildFailedWhy`; tasks T144, T145,
 * T153, T154): the builder's lines on standard error as they come, after
 * the server's mark; the live lines a terminal's only; D6 and D19 on
 * standard error; today's result line on standard output, D9 after it on
 * standard error; a failed build's lead on standard error, with its line of
 * what to do, then the step and the error as the server's lines, and nothing
 * on standard output; with `--json` (`say` false) no lead, the server's
 * lines still on standard error.
 */
import { describe, expect, test } from "bun:test"

import { failedPlain } from "../../src/shared/build-failed-words"
import { lineText, type BuildLine } from "../../src/shared/build-lines"
import { plainDeployView, startedSentence } from "../../src/shared/deploy"
import type { BuildFailure, FailedLead } from "../../src/shared/deploy-build"
import { plainUi } from "../../src/ui/plain/plain"

const ENDING = {
  sequence: 7,
  app: "shop",
  server: "prod-1",
  secrets: 2,
  ms: 72_400,
}

/** The plain view, with the server's lines kept on standard error beside zekno's own, as a terminal-less run writes them. */
function view(say: boolean) {
  const out: string[] = []
  const err: string[] = []
  const ui = plainUi(
    (line) => out.push(line),
    (line) => err.push(line),
    (text) => void err.push(text.trimEnd())
  )
  return { out, err, view: plainDeployView(ui, say) }
}

const FAILED = { service: "web", server: "prod-1", app: "shop", running: 6 }

const failureOf = (lead: FailedLead): BuildFailure => ({
  key: "3f9a1c2b7d4e".padEnd(64, "0"),
  reason: "step_failed",
  lead,
  step: "RUN npm ci  (Dockerfile, line 9)",
  error:
    'process "/bin/sh -c npm ci" did not complete successfully: exit code: 1',
  lines: ["#9 [build 4/7] RUN npm ci", "#9 ERROR"],
  total: 2,
})

describe("while it runs, and once it started (D10, D17, D19)", () => {
  test("each builder's line on standard error as it comes, after `remote:`; the live lines are a terminal's; today's result line on standard output, D9 after it", async () => {
    const v = view(true)
    const lines: BuildLine[] = [
      { id: "D2", sent: 6e6, total: 18e6 },
      { id: "D17", line: "#9 [build 4/7] RUN npm ci" },
      { id: "D17", line: "#9 DONE 38.1s" },
      { id: "D4", line: "never drawn here" },
      { id: "D17", line: "#11 [build 6/7] RUN npm run build" },
    ]
    for (const line of lines) v.view.build?.(line)
    const d9: BuildLine = {
      id: "D9",
      service: "web",
      port: 3000,
      server: "prod-1",
    }
    await v.view.end({ outcome: "started", ...ENDING, unreached: [d9] })
    expect({ out: v.out, err: v.err }).toEqual({
      out: [startedSentence(ENDING)],
      err: [
        "remote: #9 [build 4/7] RUN npm ci",
        "remote: #9 DONE 38.1s",
        "remote: #11 [build 6/7] RUN npm run build",
        lineText(d9),
      ],
    })
    expect(v.out).toEqual([
      "Deploy 7 of shop is running on prod-1 with 2 secrets.",
    ])
  })

  test("D6 and D19 on standard error; any other line, such as B30, a warning there too", async () => {
    const v = view(true)
    const d19: BuildLine = {
      id: "D19",
      server: "prod-1",
      app: "blog",
      seconds: 240,
      limit: 1800,
    }
    const d6: BuildLine = { id: "D6", service: "web", deploy: 6 }
    v.view.build?.(d19)
    v.view.build?.(d6)
    await v.view.end({ outcome: "started", ...ENDING })
    expect(v.err).toEqual([
      "prod-1 is building blog. zekno sent the code of this deploy and waits up to 26 minutes for that build to end.",
      lineText(d6),
    ])
  })

  test("D15, said at a terminal while the build goes on, is a warning; any other stop says nothing here", async () => {
    const v = view(true)
    await v.view.end({
      outcome: "error",
      line: { id: "D15", server: "prod-1", service: "web", deploy: 7 },
    })
    expect(v.err).toEqual([
      "Ctrl-C does not stop this deploy: prod-1 goes on building web, and starts deploy 7 if the build succeeds. Run `zekno status` to see how it ends.",
    ])
    const stopped = view(true)
    await stopped.view.end({ outcome: "error", line: { id: "D14" } })
    expect({ out: stopped.out, err: stopped.err }).toEqual({ out: [], err: [] })
  })
})

describe("a failed build with no terminal (E18) and with --json (E19)", () => {
  test("E1: the builder's lines as they came, then the lead, then the step and the error as the server's lines; nothing on standard output, no E6", async () => {
    const v = view(true)
    const failure = failureOf({ id: "E1", ...FAILED })
    for (const line of failure.lines) v.view.build?.({ id: "D17", line })
    await v.view.end({ outcome: "build_failed", ...ENDING, failure })
    expect({ out: v.out, err: v.err }).toEqual({
      out: [],
      err: [
        "remote: #9 [build 4/7] RUN npm ci",
        "remote: #9 ERROR",
        "The build of web failed on prod-1. shop still runs deploy 6.",
        "remote: step   RUN npm ci  (Dockerfile, line 9)",
        'remote: error  process "/bin/sh -c npm ci" did not complete successfully: exit code: 1',
      ],
    })
  })

  test("E7 to E13 and E20: the lead and its line of what to do, one line, backticks kept", async () => {
    for (const lead of [
      { id: "E9", ...FAILED, limit: 1800 },
      { id: "E20", ...FAILED },
    ] as FailedLead[]) {
      const v = view(true)
      await v.view.end({
        outcome: "build_failed",
        ...ENDING,
        failure: { ...failureOf(lead), step: null, error: null },
      })
      expect(v.err).toEqual([failedPlain(lead)])
      expect(v.out).toEqual([])
    }
  })

  test("with --json: no lead, the builder's lines and the step and the error still on standard error", async () => {
    const v = view(false)
    const failure = failureOf({ id: "E1", ...FAILED })
    v.view.build?.({ id: "D17", line: "#9 ERROR" })
    await v.view.end({ outcome: "build_failed", ...ENDING, failure })
    expect({ out: v.out, err: v.err }).toEqual({
      out: [],
      err: [
        "remote: #9 ERROR",
        "remote: step   RUN npm ci  (Dockerfile, line 9)",
        'remote: error  process "/bin/sh -c npm ci" did not complete successfully: exit code: 1',
      ],
    })
  })
})
