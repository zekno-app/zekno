/**
 * The runner's refusals and what old and new programs say
 * (specs/016-build-from-source, design/lines.md parts C, F and E; boards
 * `BuildRunner` and `BuildNewLines`; tasks T143, T154): each sentence written
 * with lines.md's example values (`prod-1`, runner 0.1.1, Docker 28.5, the
 * build plugin 0.30.1, 1.4 GB free of the 3 GB a build needs) and pinned word
 * for word against its row, read from lines.md itself
 * (test/support/build-rows.ts); at a stand-in terminal 100 columns wide and
 * with no terminal; and the lines kept (F6, F7, F11, F12, F13, F14) as they
 * are today. R12a, F4a, G34a and B15's refusal ship with plan item 11 (a),
 * E20 with item 17 (c), as checks L2 and L9 settled them on 2026-11-28.
 */
import { describe, expect, test } from "bun:test"

import { explain, explainDeploy, UNSUPPORTED } from "../../src/cli/errors"
import { chooseFormat } from "../../src/ops/deploy-format"
import {
  buildPluginOld,
  runnerOlder,
  updateBuildPlugin,
  updateRunner,
} from "../../src/ops/doctor-words"
import { runnerWarning } from "../../src/ops/server"
import {
  BuildStop,
  exitStatusOf,
  lineText,
  type LineOf,
} from "../../src/shared/build-lines"
import { E20 } from "../../src/shared/build-failed-words"
import {
  F1,
  F4,
  F4a,
  R11,
  R12,
  R12a,
  R13,
  R14,
} from "../../src/shared/build-words"
import { C7 } from "../../src/shared/deploy-words"
import { freeGigabytes, gigabytes } from "../../src/shared/sizes"
import { plainUi } from "../../src/ui/plain/plain"
import { pins, pinsRefusal } from "../support/build-rows"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"
import { shows, terminal } from "../support/terminal"

const R14_LINE: LineOf<"R14"> = {
  id: "R14",
  server: "prod-1",
  free: 1_400_000_000,
  floor: 3 * 1024 * 1024 * 1024,
}

describe("the runner's refusals, R11 to R14 and R12a (T143, T154)", () => {
  test("each word for word, in 014's R-line pattern: no backticks, `Nothing of ... ran.`", () => {
    pins("R11", R11)
    pins("R12", R12)
    pins("R12a", R12a)
    pins("R13", R13)
    pins("R14", R14(R14_LINE))
    for (const said of [R11, R12, R12a, R13, R14(R14_LINE)]) {
      fitsOneLine(said)
      keepsTheHabits(said)
      expect(said).not.toContain("`")
      expect(said).toMatch(/ Nothing of (it|this deploy) ran\. /)
    }
  })

  test("lineText says them, each ends the run with exit status 1", () => {
    expect(lineText({ id: "R11" })).toBe(R11)
    expect(lineText({ id: "R12" })).toBe(R12)
    expect(lineText({ id: "R12a" })).toBe(R12a)
    expect(lineText({ id: "R13" })).toBe(R13)
    expect(lineText(R14_LINE)).toBe(R14(R14_LINE))
    for (const id of ["R11", "R12", "R12a", "R13", "R14"] as const)
      expect(exitStatusOf(id)).toBe(1)
  })

  test("R11 to R13 are what the runner's word says to a deploy of either format and to a `pack` (CO10)", () => {
    expect(explain("pack_mismatch")).toBe(R11)
    expect(explain("docker_too_old")).toBe(R12)
    expect(explain("no_build_plugin")).toBe(R13)
    for (const format of [1, 2] as const) {
      expect(explainDeploy("pack_mismatch", format)).toBe(R11)
      expect(explainDeploy("docker_too_old", format)).toBe(R12)
      expect(explainDeploy("no_build_plugin", format)).toBe(R13)
    }
  })

  test("R14's sizes in decimal GB: the floor whole, as zekno doctor writes it, the free space to one place, never up to the floor", () => {
    expect(gigabytes(3 * 1024 * 1024 * 1024)).toBe("3 GB")
    expect(freeGigabytes(1_400_000_000)).toBe("1.4 GB")
    expect(freeGigabytes(2_999_999_999)).toBe("2.9 GB")
    expect(freeGigabytes(1_000_000_000)).toBe("1 GB")
    expect(freeGigabytes(0)).toBe("0 GB")
    // To an upload too: `pack` answers low_disk in the same words (item 23).
    expect(R14({ ...R14_LINE, free: 2_999_999_999 })).toStartWith(
      "prod-1 has 2.9 GB of free disk, below the 3 GB a build needs."
    )
  })

  test("R14 never says free disk at or above the floor it calls too low: from 3.0 GB up to a 3 GiB floor (3.22 GB), both to one place, the floor rounded up", () => {
    expect(R14({ ...R14_LINE, free: 3_000_000_000 })).toStartWith(
      "prod-1 has 3.0 GB of free disk, below the 3.3 GB a build needs."
    )
    expect(R14({ ...R14_LINE, free: 3_100_000_000 })).toStartWith(
      "prod-1 has 3.1 GB of free disk, below the 3.3 GB a build needs."
    )
    expect(R14({ ...R14_LINE, free: R14_LINE.floor - 1 })).toStartWith(
      "prod-1 has 3.2 GB of free disk, below the 3.3 GB a build needs."
    )
    // To an upload, the free disk less the piece fell below: up to 8 MiB past the floor.
    expect(
      R14({ ...R14_LINE, free: R14_LINE.floor + 8 * 1024 * 1024 - 1 })
    ).toStartWith("prod-1 has 3.2 GB of free disk, below the 3.3 GB")
  })
})

describe("what old and new programs say, F1, F4 and F4a (T143, T154)", () => {
  const f1 = F1({ id: "F1", server: "prod-1", version: "0.1.1" })
  const f4 = F4({ id: "F4", server: "prod-1", engine: "28.5" })
  const f4a = F4a({ id: "F4a", server: "prod-1", buildx: "0.30.1" })

  test("each word for word, its first sentence on one line, ending Nothing was signed.", () => {
    pinsRefusal("F1", f1)
    pinsRefusal("F4", f4)
    pinsRefusal("F4a", f4a)
    for (const said of [f1, f4, f4a]) {
      fitsOneLine(said)
      keepsTheHabits(said)
      expect(said).toEndWith("Nothing was signed.")
    }
    for (const id of ["F1", "F4", "F4a"] as const)
      expect(exitStatusOf(id)).toBe(1)
  })

  test("F1 to a runner run one request at a time leaves the version out, as 015's B10 does", () => {
    expect(F1({ id: "F1", server: "prod-1", version: undefined })).toBe(
      "The runner on prod-1 is too old to build from source. Run `zekno server update prod-1`, then run `zekno deploy` again. Nothing was signed."
    )
  })

  test("chooseFormat stops a deploy that builds with F1's words; one that does not build goes on (F6, as in feature 015)", () => {
    const runner = { version: "0.1.1", protocol: 5 }
    let stop: unknown
    try {
      chooseFormat({
        server: "prod-1",
        mode: "session",
        runner,
        carried: "0.1.2-dev.1",
        builds: true,
      })
    } catch (error) {
      stop = error
    }
    expect(stop).toBeInstanceOf(BuildStop)
    expect((stop as BuildStop).message).toBe(f1)
    expect(
      chooseFormat({
        server: "prod-1",
        mode: "session",
        runner,
        carried: "0.1.2-dev.1",
        builds: false,
      })
    ).toEqual({ format: 2 })
  })
})

describe("the lines kept (T143): F7, F11, F12, F13 and F14 as today", () => {
  test("F11 is 014's R7, said for `unsupported_version`, and for `malformed` from a runner below protocol 6", () => {
    pins("F11", UNSUPPORTED)
    expect(explainDeploy("unsupported_version", 2)).toBe(UNSUPPORTED)
    expect(lineText({ id: "F11" })).toBe(UNSUPPORTED)
    expect(exitStatusOf("F11")).toBe(1)
  })

  test("F7 is 014's C7, F12 today's invalid_state", () => {
    pins("F7", C7("prod-1", "0.1.2-dev.1", "0.1.1"))
    pins("F12", explain("invalid_state"))
    pins("F12", explainDeploy("invalid_state", 2))
  })

  test("F13 and F14, runner 0.1.1 to this zekno's 0.1.2-dev.1", () => {
    pins(
      "F13",
      runnerWarning(
        "prod-1",
        "0.1.1",
        { relation: "older", missing: "some", newerProtocol: false },
        "0.1.2-dev.1"
      )!
    )
    pins("F14", runnerOlder("0.1.1", "0.1.2-dev.1"))
    pins("F14", updateRunner("prod-1"))
  })
})

describe("G34a, the doctor's Builds line for a build plugin below 0.34.1 (T154)", () => {
  test("its detail after the label, padded to the detail's column, and its next step", () => {
    pins("G34a", `✖ ${"Builds".padEnd(15)}${buildPluginOld("0.30.1")}`)
    pins("G34a", updateBuildPlugin("prod-1"))
    keepsTheHabits(buildPluginOld("0.30.1"))
  })
})

describe("E20, a build that named an image under zekno.invalid (T154)", () => {
  const e20 = E20({
    id: "E20",
    service: "web",
    server: "prod-1",
    app: "shop",
    running: 6,
  })

  test("the lead with which deploy runs, and its line of what to do, word for word", () => {
    pins("E20", `✖ ${e20.lead}`)
    pins("E20", e20.next)
    // The lead's first sentence alone is bold and fits one line with its mark; the whole lead fits 100 columns too.
    fitsOneLine(e20.lead)
    expect(`✖ ${e20.lead}`.length).toBeLessThanOrEqual(100)
    keepsTheHabits(`${e20.lead} ${e20.next}`)
    expect(exitStatusOf("E20")).toBe(1)
  })

  test("lineText gives the whole lead, the result line of the app's failed build (J6); nothing running yet says E2's words", () => {
    expect(
      lineText({
        id: "E20",
        service: "web",
        server: "prod-1",
        app: "shop",
        running: 6,
      })
    ).toBe(e20.lead)
    expect(
      E20({
        id: "E20",
        service: "web",
        server: "prod-1",
        app: "shop",
        running: null,
      }).lead
    ).toBe(
      "The build of web named an image built for another app, so it failed. shop has no deploy running yet."
    )
    pins(
      "E2",
      "✖ The build of web failed on prod-1. shop has no deploy running yet."
    )
  })
})

describe("at a terminal, and with no terminal (board `BuildRunner`)", () => {
  const f4a = F4a({ id: "F4a", server: "prod-1", buildx: "0.30.1" })
  const b15 = lineText({ id: "B15", service: "web", line: 1, server: "prod-1" })

  test("each as a refusal: `✖`, its first sentence on one line, the rest under it set in by two, commands without their backticks", async () => {
    const t = terminal(100, 30)
    t.ui.error(R11)
    t.ui.error(R14(R14_LINE))
    t.ui.error(f4a)
    t.ui.error(b15)
    await shows(
      t,
      "✖ The Dockerfile of web asks for another Dockerfile version with # syntax= (line 1)."
    )
    expect(t.lines()).toEqual([
      "✖ What this deploy sent to build does not match what it signed.",
      "  Nothing of it ran. Run zekno deploy again.",
      "✖ prod-1 has 1.4 GB of free disk, below the 3 GB a build needs.",
      "  Nothing of this deploy ran. Free some space on prod-1, then run zekno deploy again.",
      "✖ prod-1 runs Docker's build plugin 0.30.1, and building needs 0.34.1 or newer.",
      "  Update Docker's build plugin on prod-1, then run zekno deploy again. Nothing was signed.",
      "✖ The Dockerfile of web asks for another Dockerfile version with # syntax= (line 1).",
      "  prod-1 builds only with the version built into its Docker. Remove that line, then deploy again.",
      "  Nothing was signed.",
    ])
    await t.ui.close()
  })

  test("with no terminal: one line each on standard error, its backticks kept", () => {
    const err: string[] = []
    const out: string[] = []
    const ui = plainUi(
      (line) => out.push(line),
      (line) => err.push(line)
    )
    for (const said of [R12a, f4a, b15]) ui.error(said)
    expect(err).toEqual([
      "The server's Docker build plugin is older than 0.34.1, too old to build. Nothing of this deploy ran. Update it on that server; zekno doctor shows its version.",
      "prod-1 runs Docker's build plugin 0.30.1, and building needs 0.34.1 or newer. Update Docker's build plugin on prod-1, then run `zekno deploy` again. Nothing was signed.",
      "The Dockerfile of web asks for another Dockerfile version with # syntax= (line 1). prod-1 builds only with the version built into its Docker. Remove that line, then deploy again. Nothing was signed.",
    ])
    expect(out).toEqual([])
  })

  /** The other rows of the board, R12a among them, in the board's order. */
  const OTHERS = [
    R12,
    R12a,
    R13,
    F1({ id: "F1", server: "prod-1", version: "0.1.1" }),
    F4({ id: "F4", server: "prod-1", engine: "28.5" }),
    UNSUPPORTED,
  ]

  test("R12, R12a, R13, F1, F4 and F11 at a terminal: the first sentence alone after `✖`, the rest under it", async () => {
    const t = terminal(100, 30)
    for (const said of OTHERS) t.ui.error(said)
    await shows(
      t,
      "✖ The runner on that server does not carry out everything this deploy asks for."
    )
    expect(t.lines()).toEqual([
      "✖ The server's Docker is older than 29.5, too old to build.",
      "  Nothing of this deploy ran. Update Docker on that server; zekno doctor shows its version.",
      "✖ The server's Docker build plugin is older than 0.34.1, too old to build.",
      "  Nothing of this deploy ran. Update it on that server; zekno doctor shows its version.",
      "✖ The server's Docker has no build plugin, so it cannot build.",
      "  Nothing of this deploy ran. Run zekno doctor to see what to install.",
      "✖ The runner on prod-1 is version 0.1.1, too old to build from source.",
      "  Run zekno server update prod-1, then run zekno deploy again. Nothing was signed.",
      "✖ prod-1 runs Docker 28.5, and building needs Docker 29.5 or newer.",
      "  Update Docker on prod-1, then run zekno deploy again. Nothing was signed.",
      "✖ The runner on that server does not carry out everything this deploy asks for.",
      "  Nothing of it ran. Run zekno status to compare its version with this zekno's.",
    ])
    await t.ui.close()
  })

  test("the same with no terminal: one line each on standard error, as written", () => {
    const err: string[] = []
    const out: string[] = []
    const ui = plainUi(
      (line) => out.push(line),
      (line) => err.push(line)
    )
    for (const said of OTHERS) ui.error(said)
    expect(err).toEqual(OTHERS)
    expect(err[3]).toBe(
      "The runner on prod-1 is version 0.1.1, too old to build from source. Run `zekno server update prod-1`, then run `zekno deploy` again. Nothing was signed."
    )
    expect(out).toEqual([])
  })
})
