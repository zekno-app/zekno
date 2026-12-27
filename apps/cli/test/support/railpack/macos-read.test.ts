/**
 * The readers of check R16's macOS side (macos-read.ts;
 * specs/016-build-from-source, T218). nettop's rows are as nettop printed
 * them on this Mac on 2026-12-01 (`nettop -L 2 -s 1 -n -x`, a loopback
 * connection of a test's own). fs_usage's lines are written in the form its
 * manual and memory give, not yet seen from a run: fs_usage needs root.
 */
import { describe, expect, test } from "bun:test"

import {
  fsLine,
  macSeen,
  namesFrom,
  readFsUsage,
  readNettop,
} from "./macos-read"

const NETTOP = [
  "time,,interface,state,bytes_in,bytes_out,rx_dupe,rx_ooo,re-tx,rtt_avg,rcvsize,tx_win,tc_class,tc_mgt,cc_algo,P,C,R,W,arch,",
  "00:57:39.591288,bun.35746,,,0,0,0,0,0,,,,,,,,,,,,",
  "00:57:39.591257,tcp4 127.0.0.1:55079<->127.0.0.1:55080,lo0,Established,0,0,0,0,0,1.00 ms,408300,408320,BE,-,cubic,-,-,-,-,so,",
  "00:57:39.591212,tcp4 127.0.0.1:55079<->*:*,lo0,Listen,,,,,,,,,,-,cubic,-,-,-,-,so,",
  "time,,interface,state,bytes_in,bytes_out,rx_dupe,rx_ooo,re-tx,rtt_avg,rcvsize,tx_win,tc_class,tc_mgt,cc_algo,P,C,R,W,arch,",
  "00:57:40.590846,bun.35746,,,0,0,0,0,0,,,,,,,,,,,,",
  "00:57:40.590812,tcp4 127.0.0.1:55079<->127.0.0.1:55080,lo0,Closing,0,0,0,0,0,1.00 ms,408300,408320,BE,-,cubic,-,-,-,-,so,",
  "00:58:23.538842,mise-2026.11.12.39741,,,0,2,0,0,0,,,,,,,,,,,,",
  "00:58:23.538844,tcp4 10.0.0.2:50000<->104.20.42.82:443,en0,Established,0,0,0,0,0,1.00 ms,408300,408320,BE,-,cubic,-,-,-,-,so,",
].join("\n")

const W = (call: string, middle: string, process: string) =>
  `12:00:00.123456  ${call.padEnd(18)}${middle.padEnd(60)}  0.000012   ${process}`

const FS = [
  W("open", "F=3        (R_____)  /usr/lib/libSystem.B.dylib", "railpack.1001"),
  W(
    "posix_spawn",
    "/private/tmp/railpack/mise/mise-2026.11.12",
    "railpack.1001"
  ),
  W("mkdir", "/private/tmp/railpack/mise/cache", "railpack.1002"),
  W(
    "open",
    "F=5        (_WC_T__)  /private/tmp/railpack/mise/lock-node",
    "mise-2026.11.12.2001"
  ),
  W("execve", "/bin/sh", "mise-2026.11.12.2001"),
  W(
    "open",
    "F=4        (_WC_T__)  /private/tmp/zekno-check-r16-x-exec",
    "sh.3001"
  ),
  W("unlink", "[ 2]  /private/tmp/gone", "sh.3001"),
  W("connect", "F=6", "mise-2026.11.12.2001"),
  W("open", "F=9        (_WC_T__)  /Users/a/Library/x", "mds_stores.4001"),
  "12:00:00.200000  execve  /bin/ls  zsh.5001",
  "not a line of fs_usage",
].join("\n")

describe("nettop", () => {
  test("each socket once, with the process row above it and its last state", () => {
    expect(readNettop(NETTOP)).toEqual([
      {
        process: "bun",
        pid: 35746,
        socket: "tcp4",
        local: "127.0.0.1:55079",
        remote: "127.0.0.1:55080",
        state: "Closing",
      },
      {
        process: "bun",
        pid: 35746,
        socket: "tcp4",
        local: "127.0.0.1:55079",
        remote: "*:*",
        state: "Listen",
      },
      {
        process: "mise-2026.11.12",
        pid: 39741,
        socket: "tcp4",
        local: "10.0.0.2:50000",
        remote: "104.20.42.82:443",
        state: "Established",
      },
    ])
  })
})

describe("fs_usage", () => {
  test("a wide line: the call, flags, error, path and process; a short one with no time taken; others are counted", () => {
    expect(
      fsLine(
        W("open", "F=5        (_WC_T__)  /tmp/a b", "mise-2026.11.12.2001")
      )
    ).toEqual({
      call: "open",
      path: "/tmp/a b",
      flags: "_WC_T__",
      process: "mise-2026.11.12",
    })
    expect(fsLine(W("unlink", "[ 2]  /tmp/gone", "sh.3001"))).toEqual({
      call: "unlink",
      path: "/tmp/gone",
      flags: "",
      errno: "2",
      process: "sh",
    })
    expect(fsLine("12:00:00.200000  execve  /bin/ls  zsh.5001")).toEqual({
      call: "execve",
      path: "/bin/ls",
      flags: "",
      process: "zsh",
    })
    const read = readFsUsage(FS)
    expect(read.lines).toHaveLength(10)
    expect(read.unread).toBe(1)
  })

  test("the names: railpack, then each program a process of those names started, over and over", () => {
    const { lines } = readFsUsage(FS)
    expect([...namesFrom(lines, ["railpack"])].sort()).toEqual([
      "mise-2026.11.12",
      "railpack",
      "sh",
    ])
  })

  test("a path fs_usage prints from the system's root with no slash, as GitHub's macOS did for the mise Railpack started (2026-12-11): its program's name is followed, and its changes are counted under the slash", () => {
    const text = [
      W(
        "posix_spawn",
        "private/tmp/railpack/mise/mise-2026.11.12",
        "railpack.1001"
      ),
      W(
        "open",
        "F=5        (_WC_T__)  private/tmp/railpack/mise/lock-node",
        "mise-2026.11.12.2001"
      ),
      W("mkdir", "private/var/folders/x/cache", "mise-2026.11.12.2001"),
      W("open", "F=7        (_WC_T__)  notes.txt", "mise-2026.11.12.2001"),
      W("connect", "F=6", "mise-2026.11.12.2001"),
    ].join("\n")
    const { lines } = readFsUsage(text)
    const names = namesFrom(lines, ["railpack"])
    expect([...names].sort()).toEqual(["mise-2026.11.12", "railpack"])
    const { seen, theirs, network } = macSeen(lines, [], names)
    expect(theirs).toBe(5)
    expect(network).toBe(1)
    expect(seen.programs).toEqual([
      {
        path: "/private/tmp/railpack/mise/mise-2026.11.12",
        argv: [],
        result: "0",
      },
    ])
    // A name with no folder before it is the process's own folder's: not placed, so not listed.
    expect(seen.changes).toEqual([
      {
        call: "open",
        path: "/private/tmp/railpack/mise/lock-node",
        made: false,
      },
      { call: "mkdir", path: "/private/var/folders/x/cache", made: true },
    ])
  })

  test("what the processes of those names did: programs, names changed, network calls, and their sockets from nettop", () => {
    const { lines } = readFsUsage(FS)
    const names = namesFrom(lines, ["railpack"])
    const { seen, theirs, network } = macSeen(lines, readNettop(NETTOP), names)
    expect(theirs).toBe(8)
    expect(network).toBe(1)
    expect(seen.programs).toEqual([
      {
        path: "/private/tmp/railpack/mise/mise-2026.11.12",
        argv: [],
        result: "0",
      },
      { path: "/bin/sh", argv: [], result: "0" },
    ])
    expect(seen.changes).toEqual([
      { call: "mkdir", path: "/private/tmp/railpack/mise/cache", made: true },
      {
        call: "open",
        path: "/private/tmp/railpack/mise/lock-node",
        made: false,
      },
      {
        call: "open",
        path: "/private/tmp/zekno-check-r16-x-exec",
        made: false,
      },
    ])
    expect(seen.contacts).toEqual([
      { transport: "tcp4", address: "104.20.42.82:443", result: "Established" },
    ])
    expect(seen.questions).toEqual([])
  })
})
