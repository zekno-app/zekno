/**
 * The names, commands and readings of the gated real-Docker set
 * (real-build.ts; specs/016-build-from-source, T102): what the set would
 * run in the stand-in and what it makes of what the stand-in prints. No
 * process starts here, Docker least of all.
 */
import { describe, expect, test } from "bun:test"
import { LIMITS } from "@workspace/core"

import { loadPins } from "./linux-server/pins"
import {
  appFiles,
  archOf,
  BASE,
  cachedStageSteps,
  deployText,
  failingFiles,
  FILL_SCRIPT,
  FILLER_BYTES,
  framesOf,
  HOME,
  leftoverWhy,
  longestGap,
  prepareScript,
  recordsIn,
  removalCalls,
  removeScript,
  ROOT,
  runnerCommand,
  SMALL,
  SMALL_BYTES,
  START,
  strayOf,
  UNPACKED,
} from "./real-build"

const empty = { containers: [], networks: [], volumes: [], images: [] }

describe("the runner's command and its session", () => {
  test("the runner placed by `up`, with an environment of its own: its folder, the proxy's test ports, nothing of the shell", () => {
    expect(runnerCommand("session")).toEqual([
      ...["env", "-i"],
      "PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
      "HOME=/root",
      `DOCKER_CONFIG=${ROOT}/docker`,
      `ZEKNO_RUNNER_HOME=${HOME}`,
      "ZEKNO_PROXY_TEST=18080:18443",
      "/usr/local/bin/zekno-runner",
      "session",
    ])
  })

  test("a deploy's session text: a `pack` for each piece, in order, then the deploy", () => {
    const input = { rosters: [], envelope: { payload: "p" }, records: [] }
    const text = deployText(input, [
      new Uint8Array([1, 2]),
      new Uint8Array([3]),
    ])
    expect(text.split("\n")).toEqual([
      JSON.stringify({
        command: "pack",
        input: { envelope: { payload: "p" }, piece: "AQI" },
      }),
      JSON.stringify({
        command: "pack",
        input: { envelope: { payload: "p" }, piece: "Aw" },
      }),
      JSON.stringify({ command: "deploy", input }),
      "",
    ])
    expect(deployText(input)).toBe(
      `${JSON.stringify({ command: "deploy", input })}\n`
    )
  })

  test("frames: each result in order, the events, and any line that is not a JSON object", () => {
    const frames = framesOf(
      [
        '{"result":{"staged":"aa"}}',
        '{"event":"build","key":"k","state":"building"}',
        "",
        "not json",
        "[1]",
        '{"result":{"outcome":"started"}}',
      ].join("\n")
    )
    expect(frames).toEqual({
      results: [{ staged: "aa" }, { outcome: "started" }],
      events: [{ event: "build", key: "k", state: "building" }],
      unreadable: ["not json", "[1]"],
    })
  })
})

describe("the builds", () => {
  test("every build starts from the base pins.json names by digest", () => {
    expect(BASE).toBe(loadPins().images.fixtures.image)
    expect(BASE).toMatch(/@sha256:[0-9a-f]{64}$/)
    const dockerfiles = [
      appFiles("v1"),
      failingFiles("step", "amd64"),
      failingFiles("sleep", "amd64"),
      failingFiles("processor", "amd64"),
    ].map((files) =>
      new TextDecoder().decode(files.find((f) => f.name === "Dockerfile")!.data)
    )
    for (const text of dockerfiles) {
      expect(text).toContain(`FROM `)
      expect(text).toContain(BASE)
      // Item 11 (a): no `# syntax=` line, ever.
      expect(text).not.toMatch(/#\s*syntax\s*=/i)
    }
  })

  test("the app writes every second and answers on 8080; each version is new code", () => {
    expect(START).toContain("date +%s >> /data/ticks; sleep 1")
    expect(START).toContain("httpd -f -p 8080 -h /app/www")
    const page = (version: string) =>
      new TextDecoder().decode(
        appFiles(version).find((f) => f.name === "www/index.html")!.data
      )
    expect(page("v1")).toBe("hello v1\n")
    expect(page("v2")).not.toBe(page("v1"))
  })

  test("the wrong processor: the base for the other one, with no step to run", () => {
    expect(archOf("x86_64\n")).toBe("amd64")
    expect(archOf("aarch64")).toBe("arm64")
    expect(() => archOf("riscv64")).toThrow("riscv64")
    for (const [server, other] of [
      ["amd64", "arm64"],
      ["arm64", "amd64"],
    ] as const) {
      const text = new TextDecoder().decode(
        failingFiles("processor", server)[0]!.data
      )
      expect(text).toBe(
        `FROM --platform=linux/${other} ${BASE}\nCOPY note.txt /note.txt\n`
      )
      expect(text).not.toContain("RUN")
    }
  })

  test("cached steps: a stage's steps other than FROM, never [internal]", () => {
    const lines = [
      "#1 [internal] load build definition from Dockerfile",
      "#1 CACHED",
      "#4 [build 1/3] FROM docker.io/library/busybox@sha256:aa",
      "#4 CACHED",
      "#5 [build 2/3] COPY . /app",
      "#5 0.1 something it printed",
      "#5 CACHED",
      "#6 [build 3/3] RUN true",
      "#6 DONE 0.1s",
    ]
    expect(cachedStageSteps(lines)).toEqual(["[build 2/3] COPY . /app"])
    expect(
      cachedStageSteps(lines.filter((line) => line !== "#5 CACHED"))
    ).toEqual([])
  })
})

describe("what the set reads", () => {
  test("the longest stretch without a tick, both ends counted, ticks out of order sorted as numbers", () => {
    expect(longestGap([10, 11, 12, 13], 10, 13)).toBe(1)
    expect(longestGap([13, 9, 10, 12, 11], 10, 13)).toBe(1)
    expect(longestGap([10, 11, 15, 16], 10, 16)).toBe(4)
    expect(longestGap([], 10, 14)).toBe(4)
    // Ticks before and after the window do not count.
    expect(longestGap([1, 2, 30], 10, 12)).toBe(2)
  })

  test("stray tags: those the state names for the app in neither images nor drop", () => {
    const state = {
      builds: {
        "real-build": {
          images: [{ key: "a" }],
          drop: [{ key: "b" }],
        },
      },
    }
    expect(
      strayOf(
        [
          "zekno.invalid/real-build:c",
          "zekno.invalid/real-build:a",
          "zekno.invalid/real-build:b",
        ],
        state,
        "real-build"
      )
    ).toEqual(["zekno.invalid/real-build:c"])
    expect(
      strayOf(["zekno.invalid/real-build:a"], { builds: {} }, "real-build")
    ).toEqual(["zekno.invalid/real-build:a"])
  })

  test("Docker's records: one JSON object a line, or one array", () => {
    expect(recordsIn("")).toBe(0)
    expect(recordsIn('{"ref":"a"}\n{"ref":"b"}\n')).toBe(2)
    expect(recordsIn('[{"ref":"a"}]')).toBe(1)
  })
})

describe("what the set makes and removes", () => {
  test("the small filesystem: the floor and 256 MiB, mode 700, under the set's folder; the filler brings it under the floor", () => {
    expect(SMALL_BYTES).toBe(LIMITS.diskFloorBytes + 256 * 1024 * 1024)
    expect(SMALL_BYTES - FILLER_BYTES).toBeLessThan(LIMITS.diskFloorBytes)
    expect(HOME.startsWith(`${SMALL}/`)).toBe(true)
    const script = prepareScript()
    expect(script).toContain(
      `mount -t tmpfs -o size=${SMALL_BYTES},mode=0700 zekno-check-real-build ${SMALL}`
    )
    expect(script.startsWith("set -eu\n")).toBe(true)
    expect(script).toContain(
      `if [ -e ${UNPACKED} ]; then echo there; else echo none; fi`
    )
    expect(FILL_SCRIPT).toBe(
      `set -eu\nhead -c ${FILLER_BYTES} /dev/zero > ${SMALL}/filler`
    )
  })

  test("the removal: the work folders' parent only when the set made it", () => {
    expect(removeScript(true)).not.toContain(UNPACKED)
    expect(removeScript(false)).toContain(`rm -rf ${UNPACKED}`)
    for (const made of [true, false]) {
      expect(removeScript(made)).toContain(`umount ${SMALL}`)
      expect(removeScript(made)).toContain(`rm -rf ${ROOT}`)
    }
  })

  test("the removal by name: the app's project, the proxy, the images the runner made and nothing else", () => {
    expect(removalCalls(["zekno.invalid/real-build:k1"])).toEqual([
      ...[["docker", "compose", "-p", "zekno-real-build", "down"]].map(
        (head) => [...head, "--remove-orphans", "--timeout", "1"]
      ),
      ["docker", "rm", "--force", "zekno-proxy"],
      ["docker", "image", "rm", "zekno.invalid/real-build:k1"],
      ["docker", "network", "rm", "zekno-route-real-build"],
      ["docker", "network", "rm", "zekno-proxy"],
      ["docker", "volume", "rm", "zekno-proxy-data", "zekno-proxy-config"],
    ])
    expect(() => removalCalls(["busybox:1"])).toThrow(
      "not an image the runner made"
    )
  })

  test("what the set would make, there already, is said; anything else is left alone", () => {
    expect(leftoverWhy(empty)).toBeUndefined()
    expect(
      leftoverWhy({
        ...empty,
        containers: ["zekno-check-abc-server", "web-1"],
        images: ["busybox:<none> sha256:aa"],
      })
    ).toBeUndefined()
    expect(
      leftoverWhy({
        containers: ["zekno-proxy"],
        networks: ["zekno-route-real-build"],
        volumes: ["zekno-proxy-data"],
        images: ["zekno.invalid/real-build:k sha256:bb"],
      })
    ).toBe(
      "the stand-in has zekno-proxy, zekno-proxy-data, zekno-route-real-build, zekno.invalid/real-build:k sha256:bb already, which the set would make and remove"
    )
  })

  test("ports 3000 and 3100 are never used", () => {
    const everything = [
      runnerCommand("session").join(" "),
      START,
      prepareScript(),
      ...appFiles("v1").map((f) => new TextDecoder().decode(f.data)),
    ].join("\n")
    expect(everything).not.toMatch(/\b3000\b|\b3100\b/)
  })
})
