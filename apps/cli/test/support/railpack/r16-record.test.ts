/**
 * R16 held to T221's record (T246): the programs, the names changed and the
 * names asked of a run as zekno runs it; anything new is said, as are the
 * placed mise changed or a download beside it, and a marker of the app.
 */
import { describe, expect, test } from "bun:test"

import { r16Faults, RECORDED_HOSTS, recordedProgram } from "./r16-record"
import type { Seen } from "./traced-words"

const ROOT = "/tmp/zekno-check-railpack-0a1b2c3d"
const MISE = "/tmp/railpack/mise/mise-2026.11.12"
const run = { root: ROOT, mise: "2026.11.12", written: new Set<string>() }

const program = (path: string, ...args: string[]) => ({
  path,
  argv: [path, ...args],
  result: "0",
})

/** The run as T221 recorded it, R16 floor containerd, node-railpack. */
const RECORDED: Seen = {
  programs: [
    program(
      "/usr/bin/timeout",
      "-k",
      "2",
      "120",
      `${ROOT}/program/railpack`,
      "prepare",
      "--plan-out",
      `${ROOT}/railpack/plan.json`
    ),
    program(`${ROOT}/program/railpack`, "prepare", "--plan-out", "x"),
    program(MISE, "--version"),
    program(
      MISE,
      "--cd",
      `${ROOT}/railpack/code`,
      "list",
      "--current",
      "--json"
    ),
    program(MISE, "latest", "node@22.12.0"),
    { path: "/usr/local/sbin/mise", argv: ["mise"], result: "ENOENT" },
  ],
  changes: [
    { call: "mkdirat", path: "/tmp/railpack/mise/cache", made: true },
    { call: "openat", path: "/tmp/railpack/mise/lock-node", made: false },
    { call: "openat", path: `${ROOT}/railpack/plan.json`, made: false },
  ],
  contacts: [],
  questions: RECORDED_HOSTS.map((name) => ({ name, type: "A" })),
}

describe("R16 against T221's record", () => {
  test("the run as recorded holds: a program tried and not started is not counted", () => {
    expect(r16Faults(RECORDED, run)).toEqual([])
  })

  test("each program by its words: timeout around the run, the run's railpack, the placed mise's three", () => {
    expect(recordedProgram(program(MISE, "latest", "node@22"), run)).toBe(false)
    expect(recordedProgram(program(MISE, "install", "node"), run)).toBe(false)
    expect(
      recordedProgram(
        program("/tmp/railpack/mise/mise-2026.1.1", "--version"),
        run
      )
    ).toBe(false)
    expect(
      recordedProgram(
        program("/usr/bin/timeout", "-k", "2", "120", "/bin/sh"),
        run
      )
    ).toBe(false)
  })

  test("anything new is said: a program, a name changed outside /tmp/railpack, a host, a marker", () => {
    const seen: Seen = {
      ...RECORDED,
      programs: [
        ...RECORDED.programs,
        program("/bin/sh", "-c", "npm run build"),
      ],
      changes: [
        ...RECORDED.changes,
        { call: "openat", path: "/root/.cache/x", made: false },
      ],
      questions: [
        ...RECORDED.questions,
        { name: "registry.npmjs.org", type: "A" },
      ],
    }
    expect(
      r16Faults(seen, {
        ...run,
        written: new Set(["/tmp/zekno-check-r16-1-exec"]),
      })
    ).toEqual([
      "a program the record does not hold: /bin/sh -c npm run build",
      "a name changed outside /tmp/railpack: /root/.cache/x [openat]",
      "a name asked the record does not hold: registry.npmjs.org",
      "a program of the app ran: /tmp/zekno-check-r16-1-exec was written",
    ])
  })

  test("the placed mise changed, or mise downloaded beside it, is said (pick 1)", () => {
    const seen: Seen = {
      ...RECORDED,
      changes: [
        {
          call: "openat",
          path: "/tmp/railpack/mise/mise-temp-4047913950",
          made: false,
        },
        { call: "renameat", path: MISE, made: false },
      ],
    }
    expect(r16Faults(seen, run)).toEqual([
      "mise was downloaded beside the placed one: /tmp/railpack/mise/mise-temp-4047913950 [openat]",
      `the placed mise was changed: ${MISE} [renameat]`,
    ])
  })
})
