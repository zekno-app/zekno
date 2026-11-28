/**
 * `memory-runner.ts` (specs/016-build-from-source, T161): L6's pack through
 * the runner and the words of its record. Nothing here runs Docker.
 */
import { describe, expect, test } from "bun:test"

import { newMarker } from "../build-runs/marker-search"
import { hogFiles, printedIn, printedWords } from "./memory-runner"

const BASE = `busybox@sha256:${"ab".repeat(32)}`

describe("L6 through the runner", () => {
  test("the pack: one step that prints the marker, never holding it, then reads 1.6 GB into one buffer", () => {
    const marker = newMarker("zekno-l6")
    const [dockerfile, ...more] = hogFiles(BASE, marker)
    expect(more).toEqual([])
    const text = new TextDecoder().decode(dockerfile!.data)
    expect(text).not.toContain(marker)
    const [from, step, end] = text.split("\n")
    expect(from).toBe(`FROM ${BASE}`)
    expect(step).toStartWith("RUN printf '%s%s%s\\n' zekno-l6- ")
    expect(step).toEndWith(
      " && dd if=/dev/zero of=/dev/null bs=1600000000 count=1"
    )
    expect(end).toBe("")
    // The step's own command prints the marker before the hog.
    const printed = Bun.spawnSync([
      "sh",
      "-c",
      step!.slice("RUN ".length).replace(/ && dd .*$/, ""),
    ])
    expect(printed.stdout.toString()).toBe(`${marker}\n`)
    expect(() => hogFiles("busybox:1.36.1", marker)).toThrow(
      "not an image by digest"
    )
  })

  test("the record: the builder's last lines and its error, the marker hidden", () => {
    const marker = newMarker("zekno-l6")
    const lines = [
      "#5 [2/2] RUN printf ...",
      `#5 0.104 ${marker}`,
      "#5 0.611 Killed",
      "#5 ERROR: process did not complete successfully: cannot allocate memory",
    ]
    expect(printedIn(lines, marker)).toBe(true)
    expect(printedIn(lines.slice(2), marker)).toBe(false)
    const words = printedWords(
      lines,
      [{ step: "[2/2] RUN printf ...", error: "cannot allocate memory" }],
      [marker]
    )
    expect(words).not.toContain(marker)
    expect(words).toBe(
      "the builder printed 4 lines, the last: #5 [2/2] RUN printf ... / #5 0.104 <hidden> / #5 0.611 Killed / #5 ERROR: process did not complete successfully: cannot allocate memory; build_error [2/2] RUN printf ...: cannot allocate memory"
    )
    expect(printedWords([], [], [marker])).toBe(
      "the builder printed 0 lines, the last: none; no build_error"
    )
  })
})
