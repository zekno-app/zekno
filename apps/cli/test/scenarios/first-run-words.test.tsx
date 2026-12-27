/**
 * The first run of zekno and adding a server: in the app, over SSH, and by the
 * commands; split by subject. This file: what the screens say of each step and
 * of a runner of another version. What Home says is in
 * first-run-words-home.test.tsx; the rest in first-run.test.tsx,
 * first-run-ssh.test.tsx, first-run-questions.test.tsx and
 * first-run-commands.test.tsx.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { compareRunnerVersions, RUNNER_PROTOCOL } from "@workspace/core"

import { addRows } from "../../src/app/screens/add-server"
import { initialState, update } from "../../src/app/state/state"
import type { State } from "../../src/app/state/types"
import {
  compareVersions,
  foundDetail,
  runnerRelation,
  runnerWarning,
} from "../../src/ops/server"
import { megabytes } from "../../src/shared/sizes"
import { ORDERED_VERSIONS } from "../../../../packages/core/test/fixtures/versions"
import { closeOpened, SIZE } from "./first-run-helpers"

// ---------------------------------------------------------------------------
// Pure pieces

afterEach(closeOpened)

describe("what the screens say", () => {
  test("each step's words before, during and after, and what was found", () => {
    const rows = (
      steps: NonNullable<State["adding"]>["steps"],
      running = true,
      local = false
    ) =>
      addRows(
        { destination: "d@h", name: "prod", local, steps, lines: [], running },
        "prod",
        local
      ).map(
        (row) =>
          `${row.state} ${row.label}${row.detail ? ` (${row.detail})` : ""}`
      )
    expect(rows({}, false)).toEqual([
      "pending Connect over SSH",
      "pending Find Docker with Compose",
      "pending Install the runner",
      "pending Set the runner up for your team",
      "pending Add prod to the signed team list",
    ])
    expect(
      rows({
        connect: { state: "done", detail: "0.8s" },
        docker: { state: "done", detail: "v5.6.0" },
      })
    ).toEqual([
      "done Connected over SSH (0.8s)",
      "done Docker with Compose found (v5.6.0)",
      "active Installing the runner",
      "pending Set the runner up for your team",
      "pending Add prod to the signed team list",
    ])
    expect(
      rows(
        {
          connect: { state: "done" },
          docker: { state: "done" },
          runner: { state: "done", detail: "version 0.1.0", found: true },
          set_up: { state: "failed" },
        },
        false
      )
    ).toEqual([
      "done Connected over SSH",
      "done Docker with Compose found",
      "done Runner found (version 0.1.0)",
      "failed Set the runner up for your team",
      "pending Add prod to the signed team list",
    ])
    expect(rows({ connect: { state: "done" } }, true, true)).toEqual([
      "done Runner started on this machine",
      "active Setting the runner up for your team",
      "pending Add prod to the signed team list",
    ])
    expect(megabytes(27_400_000)).toBe("27 MB")
    expect(megabytes(10)).toBe("1 MB")
    expect(foundDetail("0.1.0", "0.1.0")).toBe("version 0.1.0")
    expect(foundDetail("0.1.0-dev.1", "0.1.0-dev.1")).toBe(
      "version 0.1.0-dev.1"
    )
    expect(foundDetail("0.0.9", "0.1.0")).toBe("version 0.0.9, out of date")
    expect(foundDetail("0.1.0-dev.2", "0.1.0")).toBe(
      "version 0.1.0-dev.2, out of date"
    )
    expect(foundDetail("0.1.1", "0.1.0")).toBe(
      "version 0.1.1, newer than this zekno"
    )
    expect(foundDetail("0.1.0", "0.1.0-dev.10")).toBe(
      "version 0.1.0, newer than this zekno"
    )
    expect(foundDetail(undefined, "0.1.0")).toBe(
      "no version reported, out of date"
    )
  })

  test("only the add's own failure marks where it stopped; another effect's failure leaves it running", () => {
    const started = update(initialState({ kind: "no-team" }, SIZE), {
      type: "add-started",
      destination: "d@h",
      name: "prod",
      local: false,
    }).state
    expect(
      update(started, {
        type: "failed",
        notice: { tone: "error", text: "Something else." },
      }).state.adding?.running
    ).toBe(true)
    const failed = update(started, {
      type: "failed",
      notice: { tone: "error", text: "No." },
      from: "add-server",
    }).state.adding
    expect(failed).toMatchObject({
      running: false,
      steps: { connect: { state: "failed" } },
    })
  })

  test("a runner is out of date when it has no sessions or an older version", () => {
    expect(compareVersions("0.1.0", "0.1.1")).toBeLessThan(0)
    expect(compareVersions("0.10.0", "0.1.1")).toBeGreaterThan(0)
    expect(compareVersions("0.1.0-dev.2", "0.1.0-dev.10")).toBeLessThan(0)
    expect(compareVersions("0.1.0-dev.10", "0.1.0")).toBeLessThan(0)
    expect(compareVersions("1.0.0-dev.1", "0.10.0")).toBeGreaterThan(0)
    expect(compareVersions("0.1.0-dev.1", "0.1.0-dev.1")).toBe(0)
  })

  test("a runner's relation to the one this zekno carries, for each row of contracts/versions.md, 'The relation'", () => {
    const P = RUNNER_PROTOCOL
    // Does not speak sessions, so reports no version: older, and state and logs need it updated.
    expect(runnerRelation("one-shot", undefined, "0.1.0")).toEqual({
      relation: "older",
      missing: "state and logs",
      newerProtocol: false,
    })
    // Reports a version before this zekno's: with a lower protocol some of what this zekno does needs it; with the same, nothing.
    expect(
      runnerRelation("session", { version: "0.0.9", protocol: P - 1 }, "0.1.0")
    ).toEqual({ relation: "older", missing: "some", newerProtocol: false })
    expect(
      runnerRelation("session", { version: "0.0.9", protocol: P }, "0.1.0")
    ).toEqual({ relation: "older", missing: "nothing", newerProtocol: false })
    // Exactly this zekno's.
    expect(
      runnerRelation("session", { version: "0.1.0", protocol: P }, "0.1.0")
    ).toEqual({ relation: "same", missing: "nothing", newerProtocol: false })
    // After this zekno's: it works with the same protocol; with a higher one, zekno is updated before deploying.
    expect(
      runnerRelation("session", { version: "0.1.1", protocol: P }, "0.1.0")
    ).toEqual({ relation: "newer", missing: "nothing", newerProtocol: false })
    expect(
      runnerRelation("session", { version: "1.0.0", protocol: P + 1 }, "0.1.0")
    ).toEqual({ relation: "newer", missing: "nothing", newerProtocol: true })
    // A dev version is older than the plain one with the same three numbers, and the plain one newer than it.
    expect(
      runnerRelation(
        "session",
        { version: "0.1.0-dev.1", protocol: P },
        "0.1.0"
      ).relation
    ).toBe("older")
    expect(
      runnerRelation(
        "session",
        { version: "0.1.0", protocol: P },
        "0.1.0-dev.1"
      ).relation
    ).toBe("newer")
    expect(
      runnerRelation(
        "session",
        { version: "0.1.0-dev.2", protocol: P },
        "0.1.0-dev.10"
      ).relation
    ).toBe("older")
    // Every pair of the ordered list: the relation is the order of packages/core.
    for (const there of ORDERED_VERSIONS) {
      for (const carried of ORDERED_VERSIONS) {
        const order = compareRunnerVersions(there, carried)
        const relation = runnerRelation(
          "session",
          { version: there, protocol: P },
          carried
        ).relation
        expect({ there, carried, relation }).toEqual({
          there,
          carried,
          relation: order < 0 ? "older" : order > 0 ? "newer" : "same",
        })
      }
    }
  })

  test("what server add and status say of a runner of another version: W1 to W5 of contracts/versions.md, with D1 or D2, and nothing for the same", () => {
    const P = RUNNER_PROTOCOL
    const say = (
      version: string | undefined,
      protocol: number,
      carried: string
    ) =>
      runnerWarning(
        "prod",
        version,
        runnerRelation(
          version === undefined ? "one-shot" : "session",
          version === undefined ? undefined : { version, protocol },
          carried
        ),
        carried
      )
    const update = "run `zekno server update prod`."
    // W1: no version, so older; a runner that reports none is said to be neither a development release nor not.
    const w1 = (carried: string) =>
      `The runner on prod does not report its version, so it is older than this zekno's ${carried}. Deploys still work. Running state and logs need the newer runner: ${update}`
    expect(say(undefined, P, "0.1.0")).toBe(w1("0.1.0"))
    expect(say(undefined, P, "0.1.0-dev.1")).toBe(w1("0.1.0-dev.1"))
    // W2: older, the same protocol.
    expect(say("0.0.9", P, "0.1.0")).toBe(
      `The runner on prod is version 0.0.9, older than this zekno's 0.1.0. Everything works with it. To bring it to 0.1.0, ${update}`
    )
    // W3: older, a lower protocol.
    expect(say("0.0.9", P - 1, "0.1.0")).toBe(
      `The runner on prod is version 0.0.9, older than this zekno's 0.1.0. Deploys still work. Some of what this zekno does needs the newer runner: ${update}`
    )
    // W4: newer, the same protocol.
    expect(say("0.2.0", P, "0.1.0")).toBe(
      "The runner on prod is version 0.2.0, newer than this zekno's 0.1.0. It works with this zekno. Update zekno to match it; `zekno server update` never replaces a newer runner."
    )
    // W5: newer, a higher protocol.
    expect(say("0.2.0", P + 1, "0.1.0")).toBe(
      "The runner on prod is version 0.2.0, newer than this zekno's 0.1.0, and speaks a newer protocol. Update zekno before you deploy to prod."
    )
    // The contract's two examples: a zekno from main on a server that runs a dev release (W2, D1), and the reverse (W4, D2).
    expect(say("0.1.0-dev.1", P, "0.1.0")).toBe(
      `The runner on prod is version 0.1.0-dev.1, older than this zekno's 0.1.0. Everything works with it. To bring it to 0.1.0, ${update} Version 0.1.0-dev.1 is a development release.`
    )
    expect(say("0.1.0", P, "0.1.0-dev.2")).toBe(
      "The runner on prod is version 0.1.0, newer than this zekno's 0.1.0-dev.2. It works with this zekno. Update zekno to match it; `zekno server update` never replaces a newer runner. This zekno carries a development release."
    )
    // D1 and D2 after W3 and W5 too; neither when both or neither is a development release.
    expect(say("0.1.0-dev.1", P - 1, "0.1.0")).toEndWith(
      "needs the newer runner: run `zekno server update prod`. Version 0.1.0-dev.1 is a development release."
    )
    expect(say("0.2.0", P + 1, "0.1.0-dev.1")).toEndWith(
      "Update zekno before you deploy to prod. This zekno carries a development release."
    )
    expect(say("0.1.0-dev.1", P, "0.1.0-dev.2")).toEndWith(
      `To bring it to 0.1.0-dev.2, ${update}`
    )
    expect(say("0.1.1", P, "0.1.0")).toEndWith("never replaces a newer runner.")
    // Nothing for the same version, whatever its protocol.
    for (const version of ORDERED_VERSIONS) {
      expect(say(version, P, version)).toBeUndefined()
      expect(say(version, P + 1, version)).toBeUndefined()
    }
    // No dash a person reads.
    for (const sentence of [
      say(undefined, P, "0.1.0"),
      say("0.0.9", P - 1, "0.1.0"),
      say("0.2.0", P + 1, "0.1.0-dev.1"),
    ])
      expect(sentence).not.toMatch(/[—–]/)
  })
})
