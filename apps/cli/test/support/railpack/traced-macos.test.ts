/**
 * `railpack prepare` watched by fs_usage and nettop (traced-macos.ts;
 * specs/016-build-from-source, T218), with watchers and a run written here:
 * nothing is started, no sudo is asked. The order: both watchers start, the
 * run waits for fs_usage's first line, runs, waits 1.5 seconds, then both
 * are stopped, fs_usage by SIGINT and, if it goes on, by pkill under sudo.
 */
import { describe, expect, test } from "bun:test"

import type { Prepared } from "./prepare-run"
import {
  fsUsageArgs,
  nettopArgs,
  prepareWatched,
  type Watch,
  type WatchDeps,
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
  prepare?: () => Promise<Prepared>
) {
  const events: string[] = []
  let now = 0
  const made: WatchDeps = {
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
    async prepare(_program, _app, tmp) {
      events.push(`prepare in ${tmp}`)
      return prepare ? prepare() : PREPARED
    },
    async sleep(ms) {
      events.push(`sleep ${ms}`)
      now += ms
    },
    now: () => now,
  }
  return { made, events }
}

describe("the watchers' commands", () => {
  test("fs_usage under sudo -n, every process but itself, files, programs and network, wide, its own limit; nettop as this user, once a second, no names", () => {
    expect(fsUsageArgs()).toEqual([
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
    ])
    expect(nettopArgs()).toEqual([
      "/usr/bin/nettop",
      "-L",
      "0",
      "-s",
      "1",
      "-n",
      "-x",
    ])
  })
})

describe("the run", () => {
  test("starts both, runs once fs_usage printed, waits a last sample, stops fs_usage by SIGINT and nettop by SIGTERM", async () => {
    const fsUsage = fake(11, "12:00:00.1 open /x 0.1 railpack.1\n", ["SIGINT"])
    const nettop = fake(12, "time,,\n", ["SIGTERM"])
    const { made, events } = deps({ fs_usage: fsUsage, nettop })
    const run = await prepareWatched(new Uint8Array(), [], "/tmp/t", made)
    expect(events).toEqual([
      "start /usr/bin/nettop -L 0",
      "start /usr/bin/sudo -n /usr/bin/fs_usage",
      "prepare in /tmp/t",
      "sleep 1500",
      "sleep 10000",
      "sleep 10000",
    ])
    expect(fsUsage.sent).toEqual(["SIGINT"])
    expect(nettop.sent).toEqual(["SIGTERM"])
    expect(run).toEqual({
      prepared: PREPARED,
      fsUsage: {
        text: "12:00:00.1 open /x 0.1 railpack.1\n",
        printed: 34,
        status: 0,
        errors: "",
      },
      nettop: { text: "time,,\n", printed: 7, status: -1, errors: "" },
    })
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
