/**
 * `railpack prepare` watched by fs_usage and nettop (traced-macos.ts;
 * specs/016-build-from-source, T218), with watchers and a run written here:
 * nothing is started, no sudo is asked. The order: both watchers start, the
 * run waits for fs_usage's first line, runs, waits 1.5 seconds, then
 * fs_usage is stopped by SIGINT and, if it goes on, by pkill under sudo, and
 * nettop is left to end by itself once its samples are printed.
 */
import { describe, expect, test } from "bun:test"

import type { Prepared } from "./prepare-run"
import {
  fsUsageArgs,
  NETTOP_SAMPLES,
  nettopArgs,
  prepareWatched,
  WATCH_LIMIT,
  type Watch,
  type WatchDeps,
  type Watched,
  watchedWords,
} from "./traced-macos"

type Fake = Watch & { sent: string[]; end(status: number): void }

function fake(pid: number, output: string, endsOn: string[]): Fake {
  let end: (status: number) => void = () => {}
  const ended = new Promise<number>((resolve) => (end = resolve))
  const sent: string[] = []
  return {
    pid,
    output: () => output,
    printed: () => output.length,
    errors: () => "",
    ended,
    sent,
    end: (status) => end(status),
    signal(name) {
      sent.push(name)
      if (endsOn.includes(name)) end(name === "SIGINT" ? 0 : -1)
      return true
    },
  }
}

const PREPARED: Prepared = {
  code: 0,
  seconds: 1,
  output: "",
  plan: undefined,
  added: 0,
}

function deps(
  watchers: Record<string, Fake>,
  prepare?: () => Promise<Prepared>,
  slept?: (ms: number) => void
) {
  const events: string[] = []
  let now = 0
  const made: WatchDeps = {
    pid: 4242,
    start(args) {
      events.push(`start ${args.slice(0, 3).join(" ")}`)
      const key =
        args.includes("pkill") || args.includes("/usr/bin/pkill")
          ? "pkill"
          : args[0] === "/usr/bin/sudo"
            ? "fs_usage"
            : "nettop"
      return watchers[key]!
    },
    async prepare(_program, _app, tmp, mise) {
      events.push(
        `prepare in ${tmp}${mise ? ` with mise ${mise.version}` : ""}`
      )
      return prepare ? prepare() : PREPARED
    },
    async sleep(ms) {
      events.push(`sleep ${ms}`)
      now += ms
      slept?.(ms)
    },
    now: () => now,
  }
  return { made, events }
}

describe("the watchers' commands", () => {
  test("fs_usage under sudo -n, every process but itself and the one that reads it, files, programs and network, wide, its own limit; nettop as this user, six samples a second apart, no names", () => {
    expect(fsUsageArgs(4242)).toEqual([
      "/usr/bin/sudo",
      "-n",
      "/usr/bin/fs_usage",
      "-e",
      "-w",
      "-f",
      "filesys",
      "-f",
      "exec",
      "-f",
      "network",
      "-t",
      "180",
      "4242",
    ])
    expect(NETTOP_SAMPLES).toBe(6)
    expect(nettopArgs()).toEqual([
      "/usr/bin/nettop",
      "-L",
      "6",
      "-s",
      "1",
      "-n",
      "-x",
    ])
  })
})

describe("how a watcher ended, for the record", () => {
  const ended = (over: Partial<Watched>): Watched => ({
    text: "",
    printed: 0,
    status: 0,
    errors: "",
    ...over,
  })

  test("what it printed and how it ended; past the limit, how much was kept; not ended, said so", () => {
    expect(watchedWords("fs_usage", ended({ printed: 12 }))).toBe(
      "fs_usage printed 12 bytes and ended with 0"
    )
    expect(watchedWords("fs_usage", ended({ printed: WATCH_LIMIT + 1 }))).toBe(
      `fs_usage printed ${WATCH_LIMIT + 1} bytes, the first ${WATCH_LIMIT} kept, and ended with 0`
    )
    expect(
      watchedWords("nettop", ended({ printed: 7, status: undefined }))
    ).toBe("nettop printed 7 bytes and had not ended")
  })

  test("one that printed nothing says the first line of its errors, cut to 200 characters, or that it gave none", () => {
    expect(
      watchedWords(
        "nettop",
        ended({ status: -1, errors: "\n  nettop: no window \nmore\n" })
      )
    ).toBe(
      "nettop printed 0 bytes and ended with -1; on standard error it said: nettop: no window"
    )
    expect(
      watchedWords("nettop", ended({ status: -1, errors: "e".repeat(300) }))
    ).toBe(
      `nettop printed 0 bytes and ended with -1; on standard error it said: ${"e".repeat(200)}...`
    )
    expect(watchedWords("nettop", ended({ status: -1 }))).toBe(
      "nettop printed 0 bytes and ended with -1; it wrote nothing on standard error either"
    )
  })
})

describe("the run", () => {
  test("starts both, runs once fs_usage printed, waits a last sample, stops fs_usage by SIGINT and lets nettop end by itself, with no signal", async () => {
    const fsUsage = fake(11, "12:00:00.1 open /x 0.1 railpack.1\n", ["SIGINT"])
    const nettop = fake(12, "time,,\n", [])
    const { made, events } = deps(
      { fs_usage: fsUsage, nettop },
      undefined,
      // Its samples are over while the check waits after the run.
      (ms) => ms === 1500 && nettop.end(0)
    )
    const run = await prepareWatched(new Uint8Array(), [], "/tmp/t", made)
    expect(events).toEqual([
      "start /usr/bin/nettop -L 6",
      "start /usr/bin/sudo -n /usr/bin/fs_usage",
      "prepare in /tmp/t",
      "sleep 1500",
      "sleep 10000",
      "sleep 10000",
    ])
    expect(fsUsage.sent).toEqual(["SIGINT"])
    expect(nettop.sent).toEqual([])
    expect(run).toEqual({
      prepared: PREPARED,
      fsUsage: {
        text: "12:00:00.1 open /x 0.1 railpack.1\n",
        printed: 34,
        status: 0,
        errors: "",
      },
      nettop: { text: "time,,\n", printed: 7, status: 0, errors: "" },
      nettopOver: false,
    })
  })

  test("a nettop whose samples were over before the run ended is said so", async () => {
    const fsUsage = fake(11, "x\n", ["SIGINT"])
    const nettop = fake(12, "time,,\n", [])
    const { made } = deps({ fs_usage: fsUsage, nettop }, async () => {
      nettop.end(0)
      await Promise.resolve()
      return PREPARED
    })
    const run = await prepareWatched(new Uint8Array(), [], "/tmp/t", made)
    expect(run.nettopOver).toBe(true)
    expect(nettop.sent).toEqual([])
  })

  test("a nettop that has not ended ten seconds after the run is stopped by SIGTERM, then by SIGKILL", async () => {
    const fsUsage = fake(11, "x\n", ["SIGINT"])
    const nettop = fake(12, "", ["SIGKILL"])
    const { made, events } = deps({ fs_usage: fsUsage, nettop })
    const run = await prepareWatched(new Uint8Array(), [], "/tmp/t", made)
    expect(nettop.sent).toEqual(["SIGTERM", "SIGKILL"])
    expect(events.slice(-4)).toEqual([
      "sleep 10000",
      "sleep 10000",
      "sleep 5000",
      "sleep 5000",
    ])
    expect(run.nettop.status).toBe(-1)
    expect(run.nettopOver).toBe(false)
  })

  test("zekno's mise, when given, is handed to the run, which places it (pick 1)", async () => {
    const fsUsage = fake(11, "12:00:00.1 open /x 0.1 railpack.1\n", ["SIGINT"])
    const nettop = fake(12, "", ["SIGTERM"])
    const { made, events } = deps({ fs_usage: fsUsage, nettop })
    await prepareWatched(new Uint8Array(), [], "/tmp/t", made, {
      version: "2026.11.12",
      bytes: new Uint8Array([1]),
    })
    expect(events[2]).toBe("prepare in /tmp/t with mise 2026.11.12")
  })

  test("waits for fs_usage's first line, at most 5 seconds, before the run", async () => {
    const fsUsage = fake(11, "", ["SIGINT"])
    const nettop = fake(12, "", ["SIGTERM"])
    const { made, events } = deps({ fs_usage: fsUsage, nettop })
    await prepareWatched(new Uint8Array(), [], "/tmp/t", made)
    expect(events.filter((event) => event === "sleep 100")).toHaveLength(50)
    expect(events.indexOf("prepare in /tmp/t")).toBe(52)
  })

  test("an fs_usage that does not end on SIGINT is stopped by pkill under sudo, its children only", async () => {
    const fsUsage = fake(11, "x\n", [])
    const nettop = fake(12, "", ["SIGTERM"])
    const pkill = fake(13, "", [])
    pkill.end(0)
    const { made, events } = deps({ fs_usage: fsUsage, nettop, pkill })
    const run = await prepareWatched(new Uint8Array(), [], "/tmp/t", made)
    expect(events).toContain("start /usr/bin/sudo -n /usr/bin/pkill")
    expect(run.fsUsage.status).toBeUndefined()
  })

  test("an fs_usage that ends before the run (no sudo without a password) fails with its first line, and nettop is stopped", async () => {
    const fsUsage = fake(11, "", [])
    const nettop = fake(12, "", ["SIGTERM"])
    fsUsage.errors = () => "sudo: a password is required\n"
    fsUsage.end(1)
    await Promise.resolve()
    const { made, events } = deps({ fs_usage: fsUsage, nettop })
    await expect(
      prepareWatched(new Uint8Array(), [], "/tmp/t", made)
    ).rejects.toThrow(
      "fs_usage under sudo -n ended before the run (exit 1): sudo: a password is required"
    )
    expect(events).not.toContain("prepare in /tmp/t")
    expect(nettop.sent).toEqual(["SIGTERM"])
  })

  test("a run that fails still stops both watchers, then fails", async () => {
    const fsUsage = fake(11, "x\n", ["SIGINT"])
    const nettop = fake(12, "", ["SIGTERM"])
    const { made } = deps({ fs_usage: fsUsage, nettop }, async () => {
      throw new Error("the run failed")
    })
    await expect(
      prepareWatched(new Uint8Array(), [], "/tmp/t", made)
    ).rejects.toThrow("the run failed")
    expect([fsUsage.sent, nettop.sent]).toEqual([["SIGINT"], ["SIGTERM"]])
  })
})
