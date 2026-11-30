/**
 * `railpack prepare` under strace in the stand-in (traced-linux.ts;
 * specs/016-build-from-source, T218), checked by the exact commands it sends
 * to a stand-in written here: nothing runs Docker. The lines it leaves in
 * the stand-in are checked with this machine's own `grep -E`, as the
 * stand-in's runs it.
 */
import { afterAll, describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type {
  Answer,
  RunOptions,
} from "../../../../runner/test/support/linux-server/host/host-docker"
import { prepareArgs, prepareEnv, runPaths } from "./prepare-run"
import {
  LEFT_OUT,
  prepareTraced,
  straceArgs,
  straceVersion,
  TRACE_LIMIT,
} from "./traced-linux"

const folders: string[] = []
afterAll(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true })
})
const bytes = (text: string) => new TextEncoder().encode(text)
const ok = (stdout = ""): Answer => ({ code: 0, stdout, stderr: "" })

/** A stand-in that answers each command of a run, and keeps what it was sent. */
function standIn(answers: { sizes?: Answer } = {}) {
  const calls: { args: readonly string[]; stdin?: string }[] = []
  let listed = 0
  const run = async (
    args: readonly string[],
    options?: RunOptions
  ): Promise<Answer> => {
    const stdin =
      options?.stdin && "file" in options.stdin
        ? readFileSync(options.stdin.file, "utf8")
        : undefined
    calls.push({ args, stdin })
    const script = String(args[2] ?? "")
    if (script.includes("find"))
      return ok(listed++ === 0 ? "" : "/tmp/railpack\0/tmp/railpack/mise\0")
    if (script.includes("env -i"))
      return { code: 0, stdout: "out\n", stderr: "err\n" }
    if (script.includes("wc -l")) return answers.sizes ?? ok("31\n4096\n2048\n")
    if (args[0] === "head") return ok('100  execve("/a", ["/a"], 0x1) = 0\n')
    if (script.includes('head -c "$2"')) return ok('{"plan":1}')
    if (script.includes("for path")) return ok("/tmp/zekno-check-r16-x-exec\n")
    return ok()
  }
  return { run, calls }
}

describe("strace's options and the lines left in the stand-in", () => {
  test("the task's trace=process,file,network, with write, writev and fchdir, every process, sockets decorated, strings in \\x", () => {
    expect(straceArgs("/r/trace/strace.txt")).toEqual([
      "/usr/bin/strace",
      "-f",
      "-qq",
      "-yy",
      "-x",
      "-s",
      "1024",
      "-e",
      "trace=process,file,network,write,writev,fchdir",
      "-o",
      "/r/trace/strace.txt",
      "--",
    ])
  })

  test("grep -E leaves out bytes written to files and pipes and the ends of such calls; a UDP socket's bytes and every other call stay", () => {
    const lines = [
      '101   write(6</tmp/railpack/mise/mise>, "\\x7fELF"..., 32768) = 32768',
      '101   write(1<pipe:[123]>, "Railpack", 8) = 8',
      '101   write(7<TCP:[1.1.1.1:5->2.2.2.2:443]>, "\\x16\\x03", 2) = 2',
      '101   write(9<UNIX:[77]>, "x", 1) = 1',
      '101   recvfrom(7<TCP:[1.1.1.1:5->2.2.2.2:443]>, "data", 4096, 0, NULL, NULL) = 4',
      "101   <... write resumed>) = 32768",
      '101   write(4<UDP:[172.18.0.2:40000->127.0.0.11:53]>, "\\x12\\x34", 28) = 28',
      '101   sendto(5<UDPv6:[::1:1->::1:53]>, "\\x12", 28, MSG_NOSIGNAL, NULL, 0) = 28',
      '101   openat(AT_FDCWD, "/tmp/railpack", O_RDONLY) = 3</tmp/railpack>',
      '101   execve("/bin/sh", ["sh"], 0x1 /* 1 var */) = 0',
    ]
    const kept = [6, 7, 8, 9]
    const pattern = new RegExp(LEFT_OUT)
    expect(
      lines.flatMap((line, at) => (pattern.test(line) ? [] : [at]))
    ).toEqual(kept)
    const folder = mkdtempSync(join(tmpdir(), "zekno-check-r16-grep-"))
    folders.push(folder)
    writeFileSync(join(folder, "trace"), `${lines.join("\n")}\n`)
    const grep = Bun.spawnSync(
      ["grep", "-v", "-E", "-e", LEFT_OUT, join(folder, "trace")],
      { env: { PATH: "/usr/bin:/bin", LANG: "C" } }
    )
    expect(grep.stdout.toString()).toBe(
      `${kept.map((at) => lines[at]).join("\n")}\n`
    )
  })
})

describe("strace's version", () => {
  test("dpkg's version of the package and strace's own first line", async () => {
    const calls: (readonly string[])[] = []
    const version = await straceVersion(async (args) => {
      calls.push(args)
      return args[0] === "dpkg-query"
        ? ok("strace\t6.8-0ubuntu2\n")
        : ok(
            "strace -- version 6.8\nCopyright (c) 1991-2024 The strace developers\n"
          )
    })
    expect(version).toEqual({
      installed: "6.8-0ubuntu2",
      says: "strace -- version 6.8",
    })
    expect(calls).toEqual([
      ["dpkg-query", "-W", "strace"],
      ["/usr/bin/strace", "-V"],
    ])
  })
})

describe("the run", () => {
  test("CL10's run with strace between env -i and timeout; the trace read with the left-out lines left; the markers looked for; everything added removed", async () => {
    const { run, calls } = standIn()
    const markers = [
      "/tmp/zekno-check-r16-x-exec",
      "/tmp/zekno-check-r16-x-build",
    ]
    const made = await prepareTraced(
      run,
      bytes("program"),
      [{ path: "package.json", bytes: bytes("{}") }],
      markers
    )
    const root =
      /^(\/tmp\/zekno-check-railpack-[0-9a-f]{8})\/program\/railpack$/.exec(
        String(calls[1]!.args[4])
      )![1]!
    const paths = runPaths(root)
    const trace = `${root}/trace/strace.txt`
    const kept = `${root}/trace/kept.txt`
    expect(made).toMatchObject({
      code: 0,
      output: "out\nerr\n",
      plan: bytes('{"plan":1}'),
      added: 2,
      root,
      home: paths.home,
      trace: '100  execve("/a", ["/a"], 0x1) = 0\n',
      traceLines: 31,
      traceBytes: 4096,
      keptBytes: 2048,
      written: new Set(["/tmp/zekno-check-r16-x-exec"]),
    })
    const put =
      'umask 077 && mkdir -p "$(dirname "$1")" && cat > "$1" && chmod "$2" "$1"'
    const listing = [
      "sh",
      "-c",
      'if [ -e "$1" ]; then find "$1" -print0; fi',
      "sh",
      "/tmp/railpack",
    ]
    expect(calls.map((call) => [call.args, call.stdin])).toEqual([
      [listing, undefined],
      [["sh", "-c", put, "sh", paths.program, "700"], "program"],
      [["sh", "-c", put, "sh", `${paths.code}/package.json`, "644"], "{}"],
      [
        [
          "mkdir",
          "-p",
          "-m",
          "700",
          paths.home,
          `${paths.home}/tmp`,
          `${root}/trace`,
        ],
        undefined,
      ],
      [
        [
          "sh",
          "-c",
          'cd "$1" || exit 125; shift; exec env -i "$@"',
          "sh",
          paths.home,
          ...Object.entries(prepareEnv(paths.home)).map(
            ([k, v]) => `${k}=${v}`
          ),
          ...straceArgs(trace),
          "/usr/bin/timeout",
          "-k",
          "2",
          "120",
          paths.program,
          ...prepareArgs(paths),
        ],
        undefined,
      ],
      [
        [
          "sh",
          "-c",
          'if [ ! -f "$1" ]; then exit 3; fi; wc -l < "$1"; wc -c < "$1"; grep -v -E -e "$3" "$1" > "$2"; [ $? -le 1 ] || exit 4; wc -c < "$2"',
          "sh",
          trace,
          kept,
          LEFT_OUT,
        ],
        undefined,
      ],
      [["head", "-c", String(TRACE_LIMIT), kept], undefined],
      [
        [
          "sh",
          "-c",
          'if [ -f "$1" ]; then exec head -c "$2" "$1"; else exit 3; fi',
          "sh",
          paths.plan,
          String(1024 * 1024 + 1),
        ],
        undefined,
      ],
      [
        [
          "sh",
          "-c",
          'for path do if [ -e "$path" ]; then printf "%s\\n" "$path"; fi; done',
          "sh",
          ...markers,
        ],
        undefined,
      ],
      [listing, undefined],
      [["rm", "-rf", "--", "/tmp/railpack"], undefined],
      [["rm", "-f", "--", ...markers], undefined],
      [["rm", "-rf", "--", root], undefined],
    ])
  })

  test("no trace to read fails with one line, and still removes what the run added", async () => {
    const { run, calls } = standIn({
      sizes: { code: 3, stdout: "", stderr: "" },
    })
    await expect(
      prepareTraced(run, bytes("program"), [], ["/tmp/zekno-check-r16-x-exec"])
    ).rejects.toThrow("strace wrote no trace that could be read")
    expect(calls.slice(-3).map((call) => call.args.slice(0, 2))).toEqual([
      ["rm", "-rf"],
      ["rm", "-f"],
      ["rm", "-rf"],
    ])
  })
})
