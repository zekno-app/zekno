/**
 * `disk-runner.ts` (specs/016-build-from-source, T161): L7's pack through
 * the runner, within the pack's bounds; the script's arguments; and the
 * script itself, run with `/bin/sh` in the machine's temporary folder with
 * stand-ins for `df` and `date`, and a stand-in for the runner's session.
 * Nothing here runs Docker or the runner.
 */
import { LIMITS } from "@workspace/core"
import { describe, expect, test } from "bun:test"
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { file, packOf } from "../../code-packs"
import {
  DISK_FILE_BYTES,
  DISK_FILES,
  diskDockerfile,
  diskFiles,
  diskPackSize,
  grownOf,
  packBytesOf,
  SESSION_DISK_SCRIPT,
  sessionDiskArgs,
} from "./disk-runner"
import { endOf, peaksOf } from "./disk-use"

const BASE = `busybox@sha256:${"ab".repeat(32)}`
const ROOT = "/tmp/zekno-check-disk-runner"
const PLACES = [
  { label: "Docker's root", path: "/var/lib/docker" },
  { label: "the runner's folder", path: `${ROOT}/home` },
]

describe("L7's pack through the runner", () => {
  test("eight files of random bytes beside a Dockerfile that copies them all in and keeps running", () => {
    const asked: number[] = []
    const files = diskFiles(BASE, (bytes) => {
      asked.push(bytes)
      return new Uint8Array(1)
    })
    expect(files.map((each) => each.name)).toEqual([
      "Dockerfile",
      ...Array.from({ length: DISK_FILES }, (_, at) => `blob-${at + 1}`),
    ])
    expect(asked).toEqual(Array.from({ length: 8 }, () => DISK_FILE_BYTES))
    expect(new TextDecoder().decode(files[0]!.data)).toBe(
      `FROM ${BASE}\nCOPY . /data\nCMD ["sleep", "86400"]\n`
    )
    expect(diskDockerfile(BASE)).toBe(new TextDecoder().decode(files[0]!.data))
  })

  test("its size as core's writer makes it, within the pack's bound and 64 pieces, and above 511 MiB", () => {
    // The formula against core's own writer, on small files.
    for (const sizes of [[0], [1], [511, 512, 513], [1000, 7, 4096]]) {
      const files = sizes.map((size, at) =>
        file(`f${at}`, new Uint8Array(size))
      )
      expect(packOf(files).tar.length).toBe(packBytesOf(sizes))
    }
    const { bytes, pieces } = diskPackSize(BASE)
    expect(bytes).toBeLessThanOrEqual(LIMITS.packBytes)
    expect(bytes).toBeGreaterThan(511 * 1024 ** 2)
    expect(pieces).toBe(LIMITS.chunksPerDeploy)
  })

  test("the script's arguments: its files, the places, then -- and the session's command", () => {
    const base = {
      samples: `${ROOT}/samples`,
      input: `${ROOT}/deploy.in`,
      output: `${ROOT}/deploy.out`,
      errors: `${ROOT}/deploy.err`,
      places: PLACES,
      command: ["env", "-i", "zekno-runner", "session"],
    }
    expect(sessionDiskArgs(base)).toEqual([
      ...["sh", "-c", SESSION_DISK_SCRIPT, "sh"],
      ...[`${ROOT}/samples`, `${ROOT}/deploy.in`, `${ROOT}/deploy.out`],
      `${ROOT}/deploy.err`,
      ...["/var/lib/docker", `${ROOT}/home`, "--"],
      ...["env", "-i", "zekno-runner", "session"],
    ])
    expect(() =>
      sessionDiskArgs({ ...base, places: [{ label: "x", path: "a b" }] })
    ).toThrow("is not a place to sample")
    expect(() => sessionDiskArgs({ ...base, places: [] })).toThrow(
      "samples a place"
    )
    expect(() => sessionDiskArgs({ ...base, command: [] })).toThrow(
      "runs the runner's session"
    )
    expect(() => sessionDiskArgs({ ...base, input: "/etc/in" })).toThrow(
      "the session's input"
    )
  })

  test("what a place grew by: its peak over its start, or nothing for a place never sampled", () => {
    expect(grownOf({ start: 10, most: 25 })).toBe(15)
    expect(grownOf({ start: 10 })).toBeUndefined()
    expect(grownOf({})).toBeUndefined()
  })
})

describe("the script, run with /bin/sh", () => {
  test("samples before and after, runs the session on its input with its frames and errors apart, and ends with its status", async () => {
    const dir = mkdtempSync(join(tmpdir(), "zekno-check-disk-runner-"))
    try {
      const shims = join(dir, "shims")
      mkdirSync(shims)
      const shim = (name: string, body: string) => {
        writeFileSync(join(shims, name), `#!/bin/sh\n${body}\n`)
        chmodSync(join(shims, name), 0o755)
      }
      shim("df", 'echo "Filesystem Used Avail"; echo "/dev/shim 1000 5000"')
      shim("date", "echo 1764237600.500000000")
      const input = join(dir, "deploy.in")
      writeFileSync(input, '{"command":"deploy"}\n')
      const [samples, output, errors] = ["samples", "out", "err"].map((name) =>
        join(dir, name)
      )
      const child = Bun.spawn(
        [
          ...["sh", "-c", SESSION_DISK_SCRIPT, "sh", samples!, input, output!],
          ...[errors!, dir, join(dir, "absent"), "--"],
          ...["sh", "-c", "cat; echo said >&2; exit 4"],
        ],
        {
          env: { PATH: `${shims}:/usr/bin:/bin` },
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 20_000,
        }
      )
      const stdout = await new Response(child.stdout).text()
      expect(await child.exited).toBe(0)
      expect(endOf(stdout)).toEqual({ code: 4, seconds: 0 })
      expect(readFileSync(output!, "utf8")).toBe('{"command":"deploy"}\n')
      expect(readFileSync(errors!, "utf8")).toBe("said\n")
      const text = readFileSync(samples!, "utf8")
      const lines = text.trim().split("\n")
      expect(lines.slice(0, 2)).toEqual([
        `1764237600.500000000 ${dir} /dev/shim 1000 5000`,
        `1764237600.500000000 ${join(dir, "absent")} absent`,
      ])
      expect(lines.length % 2).toBe(0)
      expect(
        peaksOf(text, [{ label: "the folder", path: dir }])[0]
      ).toMatchObject({ start: 1000, most: 1000, leastFree: 5000 })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
