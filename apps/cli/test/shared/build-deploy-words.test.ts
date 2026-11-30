/**
 * The words of a deploy that builds while it runs (specs/016-build-from-source,
 * design/lines.md part D, and its section "Written after the approval of
 * 2026-11-27"; boards `BuildDeploy` and `BuildNewLines`; tasks T144, T153;
 * those of status and rollback are in build-status-words.test.ts): each sentence written
 * with lines.md's example values (`shop` on `prod-1`, `web` and `worker`,
 * deploys 6 and 7, `blog` building for 4 of its 30 minutes) and pinned word
 * for word against its row, read from lines.md itself
 * (test/support/build-rows.ts). Each stop's first sentence fits one line of
 * 100 columns beside its mark, and each stop ends the run with exit status 1.
 */
import { describe, expect, test } from "bun:test"

import {
  exitStatusOf,
  lineText,
  type LineOf,
} from "../../src/shared/build-lines"
import {
  D14,
  D15,
  D16,
  D19,
  D19Live,
  D2,
  D20,
  D3,
  D5,
  D6,
  D9,
  deployTime,
} from "../../src/shared/build-words"
import { pins, pinsRefusal } from "../support/build-rows"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"

const WAITING: LineOf<"D19"> = {
  id: "D19",
  server: "prod-1",
  app: "blog",
  seconds: 240,
  limit: 1800,
}

describe("D2 to D6: the live line under the stage row (T144)", () => {
  test("D2 and D3, what is sent of what, in MB", () => {
    const d2: LineOf<"D2"> = { id: "D2", sent: 6_000_000, total: 18_000_000 }
    const d3: LineOf<"D3"> = {
      id: "D3",
      server: "prod-1",
      sent: 6_000_000,
      total: 12_000_000,
    }
    pins("D2", D2(d2))
    pins("D3", D3(d3))
    expect(lineText(d2)).toBe(D2(d2))
    expect(lineText(d3)).toBe(D3(d3))
    // Never more sent than the total, and nothing sent yet at the start.
    expect(D2({ id: "D2", sent: 0, total: 18_000_000 })).toBe(
      "sending the code  0 of 18 MB"
    )
    expect(D2({ id: "D2", sent: 18_400_000, total: 18_200_000 })).toBe(
      "sending the code  18 of 18 MB"
    )
  })

  test("D4, the builder's line as it is; D5, the service first, as `zekno logs` sets its column", () => {
    pins("D4", lineText({ id: "D4", line: "#9 [build 4/7] RUN npm ci" }))
    const d5: LineOf<"D5"> = {
      id: "D5",
      service: "web",
      line: "#9 [build 4/7] RUN npm ci",
    }
    pins("D5", D5(d5))
    expect(lineText(d5)).toBe(D5(d5))
  })

  test("D6, a build reused, nothing sent", () => {
    const d6: LineOf<"D6"> = { id: "D6", service: "web", deploy: 6 }
    pins("D6", D6(d6))
    expect(lineText(d6)).toBe(D6(d6))
  })
})

describe("D8: the result's time (T144, choice D-d (b))", () => {
  test("past one minute in minutes and seconds, under one minute today's form", () => {
    expect(deployTime(48_200)).toBe("48.2s")
    expect(deployTime(72_400)).toBe("1m 12s")
    expect(deployTime(4_200)).toBe("4.2s")
    expect(deployTime(60_000)).toBe("1m 0s")
    expect(deployTime(312_600)).toBe("5m 12s")
    pins("D8", `✔ shop is live on prod-1 in ${deployTime(72_400)}`)
  })
})

describe("D9, D15, D16 and D17 (T144)", () => {
  test("D9, under the result of the first deploy of a settings file zekno wrote", () => {
    const d9: LineOf<"D9"> = {
      id: "D9",
      service: "web",
      port: 3000,
      server: "prod-1",
    }
    pins("D9", D9(d9))
    expect(lineText(d9)).toBe(D9(d9))
    expect(exitStatusOf("D9")).toBeUndefined()
  })

  test("D15, a warning after its mark; D16, a stop, exit status 1", () => {
    const d15: LineOf<"D15"> = {
      id: "D15",
      server: "prod-1",
      service: "web",
      deploy: 7,
    }
    pins("D15", `! ${D15(d15)}`)
    expect(lineText(d15)).toBe(D15(d15))
    const d16: LineOf<"D16"> = { ...d15, id: "D16" }
    pins("D16", D16(d16))
    fitsOneLine(D16(d16))
    keepsTheHabits(`${D15(d15)} ${D16(d16)}`)
    expect(lineText(d16)).toBe(D16(d16))
    expect(exitStatusOf("D16")).toBe(1)
  })

  test("D17, the builder's line after the server's mark", () => {
    const d17: LineOf<"D17"> = { id: "D17", line: "#9 [build 4/7] RUN npm ci" }
    pins("D17", `remote: ${lineText(d17)}`)
  })
})

describe("D14, D19 and D20, written after the approval of 2026-11-27 (T153)", () => {
  test("D14, in place of the board's earlier draft", () => {
    pins("D14", D14)
    fitsOneLine(D14)
    expect(lineText({ id: "D14" })).toBe(D14)
    expect(D14).not.toContain("only what prod-1 lacks")
    expect(exitStatusOf("D14")).toBe(1)
  })

  test("D19 at a terminal, its times from the runner's seconds and limit; with no terminal, its line on standard error", () => {
    pins("D19", D19Live(WAITING))
    pins("D19", D19(WAITING))
    expect(lineText(WAITING)).toBe(D19(WAITING))
    // A limit that is not whole minutes is worded in seconds, as 015's B20 words it.
    expect(D19Live({ ...WAITING, seconds: 45, limit: 90 })).toBe(
      "waiting for prod-1 to finish building blog  45 of 90 seconds"
    )
    // With no terminal: up to the time left, in whole minutes rounded up, in seconds under one.
    expect(D19({ ...WAITING, seconds: 245 })).toContain(
      "waits up to 26 minutes"
    )
    expect(D19({ ...WAITING, seconds: 1770 })).toContain(
      "waits up to 30 seconds"
    )
    expect(D19({ ...WAITING, seconds: 1740 })).toContain(
      "waits up to 1 minute "
    )
    expect(exitStatusOf("D19")).toBeUndefined()
  })

  test("D20, a stop, exit status 1, no number used", () => {
    const d20 = D20({ id: "D20", server: "prod-1" })
    pinsRefusal("D20", d20)
    fitsOneLine(d20)
    keepsTheHabits(d20)
    expect(lineText({ id: "D20", server: "prod-1" })).toBe(d20)
    expect(exitStatusOf("D20")).toBe(1)
  })
})
