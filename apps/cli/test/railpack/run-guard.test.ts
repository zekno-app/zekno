/**
 * What pick 1's guard around `railpack prepare` holds after the run
 * (specs/016-build-from-source, contracts/cli.md CL10, "mise's folder, around
 * each run"; security-review.md part 3, S3-1, S3-2 and S3-6): every program
 * Railpack started is stopped with it, before mise's folder is cleared and the
 * lock released; one zekno at a time runs Railpack on the machine, whatever
 * profile folder each uses; and after I33 nothing is left at `mise-<version>`.
 * A stand-in `railpack`, a shell script this test writes, in a temporary
 * folder in place of `/tmp/railpack`; nothing runs the real Railpack or mise,
 * and nothing reaches the network. Every process a stand-in starts is gone
 * before its test ends.
 */
import { describe, expect, test } from "bun:test"
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { SentEntry } from "../../src/pack/entries"
import { seenOf } from "../../src/pack/spool"
import { RailpackStop, type RailpackLine } from "../../src/railpack/lines"
import { RAILPACK_LOCK, tryRailpackLock } from "../../src/railpack/lock"
import {
  MACHINE_LOCK,
  runRailpack,
  type RunInput,
} from "../../src/railpack/run"
import { sha256 } from "./stand-ins"

const COMMITTED = join(
  import.meta.dir,
  "../../../runner/test/support/linux-server/fixtures/node-railpack/plan.macos.json"
)
const MISE_BYTES = new TextEncoder().encode("the checked mise\n".repeat(64))
const NAME = "mise-2026.11.12"
const temporary = (label: string) =>
  mkdtempSync(join(tmpdir(), `zekno-guard-${label}-`))

function app(): readonly SentEntry[] {
  const root = temporary("app")
  writeFileSync(join(root, "package.json"), '{"name":"shop"}\n')
  return [
    {
      name: "package.json",
      kind: "file",
      mode: 0o644,
      size: lstatSync(join(root, "package.json")).size,
      path: join(root, "package.json"),
      seen: seenOf(lstatSync(join(root, "package.json"), { bigint: true })),
    },
  ]
}

/** A run of a stand-in whose behaviour is `script`: `$mise` is mise's folder, `$at` the test's, `$plan` where a plan goes. */
function world(script: string, change: Partial<RunInput> = {}) {
  const at = temporary("world")
  const folder = join(at, "railpack")
  const mise = join(folder, "mise")
  const program = join(at, "railpack-stand-in")
  writeFileSync(
    program,
    [
      "#!/bin/sh",
      `mise='${mise}'`,
      `at='${at}'`,
      `committed='${COMMITTED}'`,
      'plan=""; prev=""',
      'for a in "$@"; do [ "$prev" = "--plan-out" ] && plan="$a"; prev="$a"; done',
      script,
      "",
    ].join("\n"),
    { mode: 0o755 }
  )
  const run = join(at, "run")
  mkdirSync(run, { mode: 0o700 })
  const input: RunInput = {
    tools: {
      railpack: program,
      mise: {
        version: "2026.11.12",
        sha256: sha256(MISE_BYTES),
        bytes: MISE_BYTES,
      },
    },
    home: join(at, "home"),
    run,
    entries: app(),
    variables: [],
    service: "web",
    folder,
    watchMs: 20,
    lookMs: 20,
    ...change,
  }
  return { at, mise, input }
}

async function stopOf(promise: Promise<unknown>): Promise<RailpackLine> {
  try {
    await promise
  } catch (error) {
    if (error instanceof RailpackStop) return error.line
    throw error
  }
  throw new Error("it did not stop")
}

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/** Kills what a stand-in left, whatever the test found, so nothing of it outlives the test. */
function sweep(at: string): void {
  for (const name of ["child.pid"]) {
    const path = join(at, name)
    if (!existsSync(path)) continue
    const pid = Number(readFileSync(path, "utf8").trim())
    if (Number.isSafeInteger(pid) && pid > 0)
      try {
        process.kill(pid, "SIGKILL")
      } catch {
        // Gone already.
      }
  }
}

/** A program the stand-in starts in the background, holding none of its output, that writes into mise's folder 1.5 seconds later. */
const LATE_WRITER =
  '( sleep 1.5; mkdir -p "$mise/state"; echo planted > "$mise/state/trusted-configs" ) </dev/null >/dev/null 2>&1 & echo $! > "$at/child.pid"'

describe("a program Railpack started is stopped with it (S3-1)", () => {
  test("at the cut (I35): nothing writes in mise's folder after it was cleared", async () => {
    const { at, mise, input } = world(`${LATE_WRITER}; exec sleep 30`, {
      limitMs: 1000,
    })
    try {
      expect(await stopOf(runRailpack(input))).toMatchObject({ id: "I35" })
      const pid = Number(readFileSync(join(at, "child.pid"), "utf8").trim())
      await Bun.sleep(2000)
      expect(alive(pid)).toBe(false)
      expect(readdirSync(mise)).toEqual([NAME])
    } finally {
      sweep(at)
    }
  }, 10_000)

  test("after a run that made its plan and left a program running", async () => {
    const { at, mise, input } = world(
      `${LATE_WRITER}; cp "$committed" "$plan"; exit 0`
    )
    try {
      const prepared = await runRailpack(input)
      expect(prepared.plan.length).toBeGreaterThan(0)
      const pid = Number(readFileSync(join(at, "child.pid"), "utf8").trim())
      await Bun.sleep(2000)
      expect(alive(pid)).toBe(false)
      expect(readdirSync(mise)).toEqual([NAME])
    } finally {
      sweep(at)
    }
  }, 10_000)

  test("when the placed mise changed (I33)", async () => {
    const { at, mise, input } = world(
      `${LATE_WRITER}; printf x >> "$mise/${NAME}"; exec sleep 30`
    )
    try {
      expect(await stopOf(runRailpack(input))).toEqual({
        id: "I33",
        gone: false,
      })
      const pid = Number(readFileSync(join(at, "child.pid"), "utf8").trim())
      await Bun.sleep(2000)
      expect(alive(pid)).toBe(false)
      expect(existsSync(join(mise, "state"))).toBe(false)
    } finally {
      sweep(at)
    }
  }, 10_000)
})

describe("after I33, nothing is left at mise-<version> (S3-6)", () => {
  test("a file put in place of the checked mise is removed with the rest", async () => {
    const { mise, input } = world(
      `rm -f "$mise/${NAME}"; printf 'downloaded, unchecked' > "$mise/${NAME}"; chmod 755 "$mise/${NAME}"; cp "$committed" "$plan"`
    )
    expect(await stopOf(runRailpack(input))).toEqual({ id: "I33", gone: false })
    expect(readdirSync(mise)).toEqual([])
  })

  test("a run with no change keeps the checked mise for the next run", async () => {
    const { mise, input } = world('cp "$committed" "$plan"')
    await runRailpack(input)
    expect(readdirSync(mise)).toEqual([NAME])
  })
})

describe("one zekno at a time on the machine, whatever its profile folder (S3-2)", () => {
  test("a second zekno with another profile folder waits for the first, said once (I34)", async () => {
    const first = world('cp "$committed" "$plan"; sleep 0.5')
    const second = world('cp "$committed" "$plan"')
    let waits = 0
    const order: string[] = []
    await Promise.all([
      runRailpack(first.input).then(() => order.push("first")),
      (async () => {
        await Bun.sleep(150)
        await runRailpack({
          ...second.input,
          // Another ZEKNO_HOME, the same /tmp/railpack.
          folder: first.input.folder,
          waiting: () => waits++,
        })
        order.push("second")
      })(),
    ])
    expect(second.input.home).not.toBe(first.input.home)
    expect(waits).toBe(1)
    expect(order).toEqual(["first", "second"])
    // Both locks are released after.
    expect(existsSync(join(first.input.folder!, MACHINE_LOCK))).toBe(false)
    expect(existsSync(join(first.input.home, RAILPACK_LOCK))).toBe(false)
    expect(existsSync(join(second.input.home, RAILPACK_LOCK))).toBe(false)
  }, 10_000)

  test("the machine's lock is in Railpack's own folder, beside mise's, which is cleared without touching it", async () => {
    const { input } = world(
      'cp "$committed" "$plan"; ls -A "$mise/.." > "$at/seen"'
    )
    await runRailpack(input)
    const seen = readFileSync(join(input.run, "..", "seen"), "utf8")
    expect(seen.split("\n")).toContain(MACHINE_LOCK)
    // Held while Railpack ran; free after.
    const release = tryRailpackLock(input.folder!, undefined, MACHINE_LOCK)
    expect(release).toBeDefined()
    release!()
  })
})
