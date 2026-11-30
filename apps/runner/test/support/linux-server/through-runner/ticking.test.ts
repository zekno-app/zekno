/**
 * `ticking.ts` (specs/016-build-from-source, T161 and T162): the app's pack,
 * the reading of its ticks since a moment, and the reads in the stand-in,
 * against a stand-in for `inStandIn`. No process starts here.
 */
import { describe, expect, test } from "bun:test"

import type { InStandIn } from "../build-runs/rb7"
import {
  runningNow,
  stillOf,
  stillRunning,
  stillWords,
  TICKING,
  tickingFiles,
} from "./ticking"

const BASE = `busybox@sha256:${"a".repeat(64)}`
const TOKEN = "0123456789abcdef"

describe("the ticking app", () => {
  test("its pack: the base, the token in a step of its own, the command that writes to /data/ticks each second", () => {
    const [dockerfile, ...more] = tickingFiles(BASE, TOKEN)
    expect(more).toEqual([])
    expect(dockerfile!.name).toBe("Dockerfile")
    expect(new TextDecoder().decode(dockerfile!.data)).toBe(
      `FROM ${BASE}\nRUN : ${TOKEN}\n${TICKING}\n`
    )
    expect(TICKING).toContain("date +%s >> /data/ticks; sleep 1")
    expect(() => tickingFiles(BASE, "Not A Token")).toThrow(
      "is not a check's token"
    )
  })

  test("since a moment: the same container or not, how long, the longest gap, the last tick", () => {
    const was = { container: "c1", from: 100 }
    expect(
      stillOf(was, "c1", 110, [95, 100, 101, 102, 103, 106, 108, 110])
    ).toEqual({ same: true, now: 110, seconds: 10, gap: 3, last: 110 })
    expect(stillOf(was, "c2", 104, [99])).toEqual({
      same: false,
      now: 104,
      seconds: 4,
      gap: 4,
      last: undefined,
    })
    expect(
      stillWords({ same: true, now: 110, seconds: 10, gap: 1, last: 110 })
    ).toBe("the same container, writing for 10 s, the longest gap 1 s")
  })

  test("the reads: the app's one running container by its Compose labels, then its clock and ticks", async () => {
    const calls: string[] = []
    const run: InStandIn = async (args) => {
      calls.push(args.join(" "))
      if (args[1] === "ps") return { code: 0, stdout: "c1\n", stderr: "" }
      return { code: 0, stdout: "120\n118\n119\n120\n", stderr: "" }
    }
    const was = await runningNow(run, "check-tick")
    expect(was).toEqual({ container: "c1", from: 120 })
    expect(calls[0]).toContain(
      "--filter label=com.docker.compose.project=zekno-check-tick"
    )
    expect(calls[1]).toContain("docker exec c1 sh -c")
    expect(
      await stillRunning(run, "check-tick", { ...was, from: 118 })
    ).toEqual({ same: true, now: 120, seconds: 2, gap: 1, last: 120 })
  })
})
