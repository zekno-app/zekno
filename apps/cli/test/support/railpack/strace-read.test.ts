/**
 * The reader of check R16's trace (strace-read.ts; specs/016-build-from-source,
 * T218), on a trace written here in the form strace's manual gives for
 * `-f -o <file> -yy -x`: a run that starts `timeout`, which starts Railpack,
 * which downloads a program into /tmp/railpack, asks DNS, connects, and
 * starts what it downloaded; calls cut in two by another process; a
 * relative path read against the working folder; reads that change nothing.
 */
import { describe, expect, test } from "bun:test"

import { callsOf, readTrace } from "./strace-read"

/** A DNS query for `name` of type `code`, as `-x` prints its bytes. */
function query(name: string, code: number): string {
  const labels = name
    .split(".")
    .flatMap((label) => [label.length, ...new TextEncoder().encode(label)])
  const bytes = [0x12, 0x34, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0]
  bytes.push(...labels, 0, 0, code, 0, 1)
  return bytes
    .map((byte) => `\\x${byte.toString(16).padStart(2, "0")}`)
    .join("")
}

const HOME = "/tmp/zekno-check-railpack-0a1b2c3d/railpack/home"
const RUN = "/tmp/zekno-check-railpack-0a1b2c3d"
const MISE = "/tmp/railpack/mise/mise-2026.11.12"

const TRACE = [
  `100   execve("/usr/bin/timeout", ["/usr/bin/timeout", "-k", "2", "120", "${RUN}/program/railpack", "prepare"], 0x7ffd /* 8 vars */) = 0`,
  `100   clone(child_stack=NULL, flags=CLONE_CHILD_CLEARTID|CLONE_CHILD_SETTID|SIGCHLD, child_tidptr=0x7f) = 101`,
  `101   execve("${RUN}/program/railpack", ["${RUN}/program/railpack", "prepare"], 0x7ffd /* 8 vars */) = 0`,
  `101   openat(AT_FDCWD</>, "/etc/hosts", O_RDONLY|O_CLOEXEC) = 3</etc/hosts>`,
  `101   socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 4<UDP:[5001]>`,
  `101   connect(4<UDP:[5001]>, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("127.0.0.11")}, 16) = 0`,
  `101   write(4<UDP:[172.18.0.2:40000->127.0.0.11:53]>, "${query("github.com", 1)}", 28) = 28`,
  `101   connect(5<TCP:[5002]>, {sa_family=AF_INET, sin_port=htons(443), sin_addr=inet_addr("140.82.121.4")}, 16) = -1 EINPROGRESS (Operation now in progress)`,
  `101   mkdirat(AT_FDCWD, "/tmp/railpack", 0755) = 0`,
  `101   mkdirat(AT_FDCWD, "/tmp/railpack/mise", 0755) = 0`,
  `101   openat(AT_FDCWD, "${MISE}.tmp", O_WRONLY|O_CREAT|O_TRUNC|O_CLOEXEC, 0755 <unfinished ...>`,
  `102   futex(0x1, FUTEX_WAKE_PRIVATE, 1 <unfinished ...>`,
  `101   <... openat resumed>) = 6<${MISE}.tmp>`,
  `102   <... futex resumed>) = 1`,
  `101   renameat(AT_FDCWD, "${MISE}.tmp", AT_FDCWD, "${MISE}") = 0`,
  `101   fchmodat(AT_FDCWD, "${MISE}", 0755) = 0`,
  `101   chdir("${RUN}/railpack/code") = 0`,
  `101   openat(AT_FDCWD, "package.json", O_RDONLY|O_CLOEXEC) = 7</x/package.json>`,
  `101   clone3({flags=CLONE_VM|CLONE_VFORK|CLONE_CLEAR_SIGHAND, exit_signal=SIGCHLD, stack=0x1, stack_size=0x9000}, 88 <unfinished ...>`,
  `103   execve("${MISE}", ["${MISE}", "--version"], 0x7ffd /* 9 vars */) = 0`,
  `101   <... clone3 resumed>) = 103`,
  `103   mkdirat(AT_FDCWD, "lock-dir", 0700) = 0`,
  `103   symlinkat("${RUN}/railpack/code/package.json", AT_FDCWD</tmp/railpack/mise/state/tracked-configs>, "6e07") = 0`,
  `103   connect(8<UNIX:[9001]>, {sa_family=AF_UNIX, sun_path="/var/run/nscd/socket"}, 110) = -1 ENOENT (No such file or directory)`,
  `103   sendmmsg(9<UDP:[172.18.0.2:40001->127.0.0.11:53]>, [{msg_hdr={msg_name=NULL, msg_namelen=0, msg_iov=[{iov_base="${query("mise.jdx.dev", 1)}", iov_len=30}], msg_iovlen=1, msg_controllen=0, msg_flags=0}, msg_len=30}, {msg_hdr={msg_name=NULL, msg_namelen=0, msg_iov=[{iov_base="${query("mise.jdx.dev", 28)}", iov_len=30}], msg_iovlen=1, msg_controllen=0, msg_flags=0}, msg_len=30}], 2, MSG_NOSIGNAL) = 2`,
  `103   execve("/usr/local/sbin/sh", ["sh", "-c", "x"], 0x7ffd /* 9 vars */) = -1 ENOENT (No such file or directory)`,
  `103   openat(AT_FDCWD, "/root/x", O_WRONLY|O_CREAT, 0644) = -1 EACCES (Permission denied)`,
  `103   +++ exited with 0 +++`,
  `101   --- SIGCHLD {si_signo=SIGCHLD, si_code=CLD_EXITED, si_pid=103} ---`,
  "not a line of strace",
  `101   exit_group(0)                     = ?`,
].join("\n")

describe("the lines", () => {
  test("a call cut in two by another process is joined; exits and signals are no calls; a line of another form is counted", () => {
    const { calls, lines, unread } = callsOf(TRACE)
    expect(lines).toBe(31)
    expect(unread).toBe(1)
    const opened = calls.find(
      (call) => call.name === "openat" && call.text.includes(".tmp")
    )!
    expect(opened).toMatchObject({
      pid: 101,
      value: "6",
      returned: `${MISE}.tmp`,
    })
    expect(calls.find((call) => call.name === "futex")).toMatchObject({
      pid: 102,
      value: "1",
    })
    expect(calls.find((call) => call.name === "exit_group")).toMatchObject({
      value: "?",
    })
  })

  test("a call whose end is not in the trace is kept with no result", () => {
    const { calls, unread } = callsOf(
      [
        `5  write(4<UDP:[1.1.1.1:1->2.2.2.2:53]>, "abc", 3 <unfinished ...>`,
        `5  openat(AT_FDCWD, "/a", O_RDONLY) = 3</a>`,
        `6  <... read resumed>"x", 1) = 1`,
      ].join("\n")
    )
    expect(calls.map((call) => [call.name, call.value])).toEqual([
      ["write", "?"],
      ["openat", "3"],
    ])
    expect(unread).toBe(1)
  })
})

describe("what the run did", () => {
  const trace = readTrace(TRACE, HOME)

  test("every program started, with its arguments, and those that failed", () => {
    expect(
      trace.programs.map((one) => [one.pid, one.path, one.argv, one.result])
    ).toEqual([
      [
        100,
        "/usr/bin/timeout",
        [
          "/usr/bin/timeout",
          "-k",
          "2",
          "120",
          `${RUN}/program/railpack`,
          "prepare",
        ],
        "0",
      ],
      [
        101,
        `${RUN}/program/railpack`,
        [`${RUN}/program/railpack`, "prepare"],
        "0",
      ],
      [103, MISE, [MISE, "--version"], "0"],
      [103, "/usr/local/sbin/sh", ["sh", "-c", "x"], "ENOENT"],
    ])
  })

  test("every name changed, a relative one read against the working folder the process had from its parent; reads and failures are none", () => {
    expect(
      trace.changes.map((one) => [one.pid, one.call, one.path, one.made])
    ).toEqual([
      [101, "mkdirat", "/tmp/railpack", true],
      [101, "mkdirat", "/tmp/railpack/mise", true],
      [101, "openat", `${MISE}.tmp`, false],
      [101, "renameat", `${MISE}.tmp`, false],
      [101, "renameat", MISE, false],
      [101, "fchmodat", MISE, false],
      // 103 came from 101 after its chdir, so lock-dir is in the code folder.
      [103, "mkdirat", `${RUN}/railpack/code/lock-dir`, true],
      [
        103,
        "symlinkat",
        "/tmp/railpack/mise/state/tracked-configs/6e07",
        false,
      ],
    ])
  })

  test("every address reached, by its socket, and every DNS question sent", () => {
    expect(
      trace.contacts.map((one) => [
        one.call,
        one.transport,
        one.address,
        one.result,
      ])
    ).toEqual([
      ["connect", "UDP", "127.0.0.11:53", "0"],
      ["connect", "TCP", "140.82.121.4:443", "0"],
      ["connect", "UNIX", "unix:/var/run/nscd/socket", "ENOENT"],
    ])
    expect(trace.questions.map((one) => [one.pid, one.name, one.type])).toEqual(
      [
        [101, "github.com", "A"],
        [103, "mise.jdx.dev", "A"],
        [103, "mise.jdx.dev", "AAAA"],
      ]
    )
  })

  test("a path with no folder known is kept as ?/<path>", () => {
    const seen = readTrace(
      [
        `1  execve("/a", ["/a"], 0x1 /* 0 vars */) = 0`,
        `9  mkdirat(AT_FDCWD, "orphan", 0700) = 0`,
      ].join("\n"),
      "/home"
    )
    expect(seen.changes.map((one) => one.path)).toEqual(["?/orphan"])
  })

  test("a bound address is said to be the process's own end; a DNS question sent to an address is read too", () => {
    const seen = readTrace(
      [
        `1  bind(3<UDP:[77]>, {sa_family=AF_INET, sin_port=htons(0), sin_addr=inet_addr("0.0.0.0")}, 16) = 0`,
        `1  sendto(3<UDP:[0.0.0.0:41000]>, "${query("ghcr.io", 1)}", 25, MSG_NOSIGNAL, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("127.0.0.11")}, 16) = 25`,
      ].join("\n"),
      "/home"
    )
    expect(seen.contacts.map((one) => [one.transport, one.address])).toEqual([
      ["UDP, bound", "0.0.0.0:0"],
      ["UDP", "127.0.0.11:53"],
    ])
    expect(seen.questions.map((one) => one.name)).toEqual(["ghcr.io"])
  })
})
