/**
 * The lock on Railpack's folder (specs/016-build-from-source, contracts/cli.md
 * CL10, "mise's folder, around each run", step 1; tasks T237; pick 1), in a
 * temporary profile folder, never `~/.zekno`: one zekno at a time; the mark
 * `<pid>:<token>` linked into place; removed only by its holder; taken over
 * from a process that is gone or a file more than 10 minutes old; a second
 * zekno waits, said once (I34), with no bound.
 */
import { describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  RAILPACK_LOCK,
  takeRailpackLock,
  tryRailpackLock,
} from "../../src/railpack/lock"

const home = () => mkdtempSync(join(tmpdir(), "zekno-lock-"))

/** A process number that was used and is gone. */
async function gonePid(): Promise<number> {
  const child = Bun.spawn(["/bin/sh", "-c", "exit 0"])
  await child.exited
  return child.pid
}

describe("the Railpack lock (T237)", () => {
  test("taken once: its mark is this process and a token, mode 600; a second try finds it held; released, it is gone", () => {
    const at = home()
    const release = tryRailpackLock(at)!
    expect(release).toBeDefined()
    const path = join(at, RAILPACK_LOCK)
    expect(readFileSync(path, "utf8")).toMatch(
      new RegExp(`^${process.pid}:[0-9a-f]{32}$`)
    )
    expect(statSync(path).mode & 0o777).toBe(0o600)
    expect(tryRailpackLock(at)).toBeUndefined()
    release()
    expect(existsSync(path)).toBe(false)
    // Nothing else is left in the profile folder.
    expect(readdirSync(at)).toEqual([])
    const again = tryRailpackLock(at)!
    expect(again).toBeDefined()
    again()
  })

  test("removed only by its holder: a lock that is no longer its own mark is left", () => {
    const at = home()
    const release = tryRailpackLock(at)!
    const path = join(at, RAILPACK_LOCK)
    writeFileSync(path, `${process.pid}:another`)
    release()
    expect(readFileSync(path, "utf8")).toBe(`${process.pid}:another`)
  })

  test("taken over when the process it names is gone", async () => {
    const at = home()
    writeFileSync(join(at, RAILPACK_LOCK), `${await gonePid()}:old`)
    const release = tryRailpackLock(at)!
    expect(release).toBeDefined()
    expect(readFileSync(join(at, RAILPACK_LOCK), "utf8")).toStartWith(
      `${process.pid}:`
    )
    release()
  })

  test("taken over when the file is more than 10 minutes old, whoever it names; held when younger, or when it cannot be read as a mark", () => {
    const at = home()
    const path = join(at, RAILPACK_LOCK)
    writeFileSync(path, `${process.pid}:mine-but-old`)
    expect(tryRailpackLock(at)).toBeUndefined()
    writeFileSync(path, "not a mark")
    expect(tryRailpackLock(at)).toBeUndefined()
    const old = (Date.now() - 11 * 60 * 1000) / 1000
    utimesSync(path, old, old)
    const release = tryRailpackLock(at)!
    expect(release).toBeDefined()
    release()
  })

  test("a second zekno waits, says so once, and takes it once the first lets go", async () => {
    const at = home()
    const first = tryRailpackLock(at)!
    let waits = 0
    const started = Date.now()
    setTimeout(first, 300)
    const second = await takeRailpackLock(at, {
      waiting: () => waits++,
      lookMs: 20,
    })
    expect(waits).toBe(1)
    expect(Date.now() - started).toBeGreaterThanOrEqual(250)
    second()
    // Free at once: no wait is said.
    const third = await takeRailpackLock(at, { waiting: () => waits++ })
    expect(waits).toBe(1)
    third()
  })
})
