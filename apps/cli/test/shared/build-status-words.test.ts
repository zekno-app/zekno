/**
 * The words of `zekno status` and `zekno rollback` for an app built from
 * source (specs/016-build-from-source, design/lines.md part G and its
 * section "Written after the approval of 2026-11-27"; board `BuildStatus`;
 * tasks T147, and T153's forms): each sentence written with lines.md's
 * example values (`shop` on `prod-1`, `web`, deploys 7 and 8, Docker 29.8.2
 * with BuildKit 0.31.1, the base `node:22-slim`) and pinned word for word
 * against its row, read from lines.md itself (test/support/build-rows.ts).
 * Each stop's first sentence fits one line of 100 columns beside its mark,
 * and each stop ends the run with exit status 1.
 */
import { describe, expect, test } from "bun:test"
import { BUILD_REASONS, type BuildRecord } from "@workspace/core"

import {
  exitStatusOf,
  lineText,
  type LineOf,
} from "../../src/shared/build-lines"
import {
  baseShown,
  G28,
  G29,
  G30,
  G30Parts,
  G32Built,
  G32Failed,
  G43,
  G44,
  imageShown,
} from "../../src/shared/build-status-words"
import { pins, pinsRefusal, spanWith } from "../support/build-rows"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"

/** lines.md's example digests: the image's, `3f9a1c2b7d4e…`, and the base's, `4c2e…9a1f`. */
const CONFIG = `sha256:3f9a1c2b7d4e${"0".repeat(52)}`
const BASE = `docker.io/library/node:22-slim@sha256:4c2e${"5".repeat(56)}9a1f`

/** lines.md's example record of `web`'s build, built on 26 November at 10:28 UTC. */
const RECORD: BuildRecord = {
  key: "a".repeat(64),
  manifest: `sha256:${"b".repeat(64)}`,
  config: CONFIG,
  builder: "dockerfile",
  railpack: null,
  docker: { engine: "29.8.2", buildx: "0.34.1", buildkit: "0.31.1" },
  reader: { kind: "dockerfile", version: "0.31.1" },
  cache: true,
  bases: [BASE],
  arch: "amd64",
  built: "2026-11-26T10:28:00Z",
}

/** The lines under the app, as lines.md writes them: set in by two. */
const setIn = (text: string): string => `  ${text}`

describe("zekno status under a built app (G28 to G30)", () => {
  test("G28: the service and how it was built, its time as an app's deploy history says it", () => {
    // 10:28 in this machine's time zone, read at noon the same day.
    const built = new Date(2026, 10, 26, 10, 28).toISOString()
    const line: LineOf<"G28"> = {
      id: "G28",
      service: "web",
      built,
      builder: "dockerfile",
    }
    const noon = new Date(2026, 10, 26, 12, 0)
    pins("G28", setIn(G28(line, noon)))
    expect(G28(line, new Date(2026, 10, 27, 9, 0))).toBe(
      "web  built yesterday 10:28 with Dockerfile"
    )
    // Said at this moment: a build of now was built today.
    const said = lineText({ ...line, built: new Date().toISOString() })
    expect(said).toStartWith("web  built today ")
    expect(said).toEndWith(" with Dockerfile")
  })

  test("G29: the record as the server's word; the image by its config digest's first 12 hex digits, the base by Docker's short name", () => {
    const line: LineOf<"G29"> = { id: "G29", server: "prod-1", record: RECORD }
    pins("G29", setIn(G29(line)))
    expect(lineText(line)).toBe(G29(line))
    expect(imageShown(RECORD)).toBe("3f9a1c2b7d4e")
    expect(baseShown(BASE)).toBe("node:22-slim@sha256:4c2e…9a1f")
    keepsTheHabits(G29(line))
  })

  test("G29's forms with no row: no cache used, no base, several bases, bases of other registries", () => {
    const said = (change: Partial<BuildRecord>) =>
      G29({ id: "G29", server: "prod-1", record: { ...RECORD, ...change } })
    const head =
      "prod-1 says: image 3f9a1c2b7d4e, Docker 29.8.2 with BuildKit 0.31.1"
    expect(said({ cache: false })).toBe(
      `${head}, base node:22-slim@sha256:4c2e…9a1f`
    )
    expect(said({ cache: false, bases: [] })).toBe(head)
    const hex = "1".repeat(64)
    expect(
      said({
        bases: [
          `docker.io/acme/tools:2@sha256:${hex}`,
          `ghcr.io/acme/base@sha256:${hex}`,
          BASE,
        ],
      })
    ).toBe(
      `${head}, cache used, bases acme/tools:2@sha256:1111…1111, ghcr.io/acme/base@sha256:1111…1111 and node:22-slim@sha256:4c2e…9a1f`
    )
    // Docker keeps `library/` in a name of two parts.
    expect(baseShown(`docker.io/library/a/b@sha256:${hex}`)).toBe(
      "library/a/b@sha256:1111…1111"
    )
  })

  test("G30: how the latest build ended, out of memory and the runner restarted, the deploy then the reason after ✖", () => {
    const words = {
      out_of_memory: "out of memory",
      runner_restarted: "the runner restarted",
    }
    for (const ended of ["out_of_memory", "runner_restarted"] as const) {
      const line: LineOf<"G30"> = { id: "G30", deploy: 8, ended }
      // Each reason to its own words, never the other reason's.
      expect(setIn(G30(line)!)).toBe(spanWith("G30", words[ended]))
      expect(lineText(line)).toBe(G30(line)!)
      const parts = G30Parts(line)!
      expect(`${parts.deploy}  ✖ ${parts.ended}`).toBe(G30(line)!)
    }
    expect(G30Parts({ id: "G30", deploy: 8, ended: "out_of_memory" })).toEqual({
      deploy: "deploy 8",
      ended: "build failed: out of memory",
    })
  })

  test("G30 has words for every reason since the approval of 2026-11-30; a connection this machine lost is said by its id (FR-092)", () => {
    // The other seven reasons' words: test/shared/build-forms.test.ts, pinned against lines.md's "Written on 2026-11-28".
    for (const ended of BUILD_REASONS) {
      const line: LineOf<"G30"> = { id: "G30", deploy: 8, ended }
      expect(lineText(line)).toStartWith("deploy 8  ✖ build failed: ")
      expect(G30Parts(line)).toBeDefined()
    }
    const dropped: LineOf<"G30"> = { id: "G30", deploy: 8, ended: "dropped" }
    expect(lineText(dropped)).toBe("G30")
    expect(G30Parts(dropped)).toBeUndefined()
    expect(exitStatusOf("G30")).toBeUndefined()
  })
})

describe("zekno status with no terminal (G32)", () => {
  /** A line as lines.md writes it, `<TAB>` for each tab. */
  const written = (line: string): string => line.replaceAll("\t", "<TAB>")

  test("a build of the deploy that runs, and a latest build that failed: the app, the service, the deploy, the outcome, then the details", () => {
    const built = G32Built({
      app: "shop",
      service: "web",
      deploy: 7,
      record: RECORD,
    })
    pins("G32", written(built))
    expect(built.split("\t")).toHaveLength(10)
    const failed = G32Failed({
      app: "shop",
      service: "web",
      deploy: 8,
      reason: "out_of_memory",
    })
    pins("G32", written(failed))
  })

  test("forms with no row: a cache not used leaves the last field empty; a service this machine does not know, an empty field", () => {
    expect(
      G32Built({
        app: "shop",
        service: "",
        deploy: 7,
        record: { ...RECORD, cache: false },
      }).split("\t")
    ).toEqual([
      "build",
      "shop",
      "",
      "7",
      "built",
      "dockerfile",
      "2026-11-26T10:28:00Z",
      "3f9a1c2b7d4e",
      "29.8.2",
      "",
    ])
    expect(
      G32Failed({ app: "shop", service: "", deploy: 8, reason: "step_failed" })
    ).toBe("build\tshop\t\t8\tfailed\tstep_failed")
  })
})

describe("zekno rollback to a build the server cannot reuse (G43, G44)", () => {
  const where = (id: "G43" | "G44") => ({
    server: "prod-1",
    deploy: id === "G43" ? 1 : 4,
  })

  test("found by the runner: the first sentence, then `Nothing of this rollback ran.` and the way back (T147)", () => {
    for (const id of ["G43", "G44"] as const) {
      const line = { id, ...where(id), found: "runner" as const }
      const said = lineText(line)
      pinsRefusal(id, said)
      fitsOneLine(said)
      keepsTheHabits(said)
      expect(said).toContain(
        ". Nothing of this rollback ran. To go back to it, deploy that code again from a checkout."
      )
      const values = { ...where(id), found: line.found }
      expect(said).toBe(
        id === "G43" ? G43({ id, ...values }) : G44({ id, ...values })
      )
      expect(exitStatusOf(id)).toBe(1)
    }
  })

  test("found before signing: the way back, then `Nothing was signed.` (T153)", () => {
    for (const id of ["G43", "G44"] as const) {
      const line = { id, ...where(id), found: "before_signing" as const }
      const said = lineText(line)
      pinsRefusal(id, said)
      fitsOneLine(said)
      keepsTheHabits(said)
      expect(said).toEndWith(" Nothing was signed.")
      const values = { ...where(id), found: line.found }
      expect(said).toBe(
        id === "G43" ? G43({ id, ...values }) : G44({ id, ...values })
      )
    }
  })
})
