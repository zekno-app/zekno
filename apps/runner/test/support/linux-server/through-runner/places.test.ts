/**
 * `places.ts` (specs/016-build-from-source, T158 to T160): a check's places
 * under its own folder, the runner's command with its environment and
 * nothing of the shell's, the names the runner makes for a check's apps,
 * found when they are there before and removed by name after, and the
 * readings of the runner's state. Pure; nothing here runs Docker.
 */
import { describe, expect, test } from "bun:test"

import {
  RUNNER,
  STAND_IN_PATH,
  UNPACKED,
  type Inventory,
} from "../../real-build"
import {
  appsOf,
  inventoryChanges,
  lastBuildOf,
  lastNumberOf,
  leftoverWhy,
  placesOf,
  prepareScript,
  removalCalls,
  removeScript,
  runnerCommand,
  tagOf,
} from "./places"

const ROOT = "/tmp/zekno-check-syntax-runner"
const KEY = "a".repeat(64)
const empty: Inventory = {
  containers: [],
  networks: [],
  volumes: [],
  images: [],
}

describe("a check's places", () => {
  test("are under its own folder, each named", () => {
    expect(placesOf(ROOT)).toEqual({
      root: ROOT,
      home: `${ROOT}/home`,
      docker: `${ROOT}/docker`,
      reads: `${ROOT}/reads`,
      readsBuildx: `${ROOT}/reads/buildx`,
      sessions: `${ROOT}/sessions`,
    })
    for (const root of [
      "/tmp",
      "/tmp/zekno-check-",
      "/tmp/zekno-check-a/b",
      "/var/lib/docker",
      "/tmp/zekno-check-A",
    ])
      expect(() => placesOf(root)).toThrow("is not a check's folder")
  })

  test("the runner runs with an environment of its own: its folder, its Docker configuration, the proxy's test ports", () => {
    expect(runnerCommand(placesOf(ROOT), "session")).toEqual([
      ...["env", "-i", `PATH=${STAND_IN_PATH}`, "HOME=/root"],
      `DOCKER_CONFIG=${ROOT}/docker`,
      `ZEKNO_RUNNER_HOME=${ROOT}/home`,
      "ZEKNO_PROXY_TEST=18080:18443",
      RUNNER,
      "session",
    ])
    expect(RUNNER).toBe("/usr/local/bin/zekno-runner")
  })

  test("a check's apps are check-..., each once", () => {
    expect(appsOf(["check-a", "check-b"])).toEqual(["check-a", "check-b"])
    expect(() => appsOf([])).toThrow("at least one app")
    expect(() => appsOf(["web"])).toThrow("is not an app a check names")
    expect(() => appsOf(["check-a-"])).toThrow("is not an app a check names")
    expect(() => appsOf(["check-a", "check-a"])).toThrow("named twice")
  })

  test("the folder is made empty, and removed with the work folders' parent only when the check made it", () => {
    const places = placesOf(ROOT)
    expect(prepareScript(places).split("\n")).toEqual([
      "set -eu",
      `rm -rf ${ROOT}`,
      `mkdir -p ${ROOT}/home ${ROOT}/docker ${ROOT}/reads/buildx ${ROOT}/sessions`,
      `chmod 700 ${ROOT} ${ROOT}/home`,
      `if [ -e ${UNPACKED} ]; then echo there; else echo none; fi`,
    ])
    expect(removeScript(places, true)).toBe(`set -eu\nrm -rf ${ROOT}`)
    expect(removeScript(places, false)).toBe(
      `set -eu\nrm -rf ${ROOT}\nrm -rf ${UNPACKED}`
    )
  })
})

describe("what the runner makes for a check's apps", () => {
  test("is found when it is there already, and nothing else is", () => {
    expect(leftoverWhy(empty, ["check-a"])).toBeUndefined()
    expect(
      leftoverWhy(
        {
          containers: [
            "zekno-check-a-web-1",
            "zekno-check-ab-web-1",
            "zekno-proxy",
            "zekno-other-web-1",
          ],
          networks: ["zekno-check-a_default", "bridge"],
          volumes: ["zekno-proxy-data"],
          images: [`${tagOf("check-a", KEY)} sha256:1`, "busybox:1 sha256:2"],
        },
        ["check-a"]
      )
    ).toBe(
      `the stand-in has zekno-check-a-web-1, zekno-check-a_default, zekno.invalid/check-a:${KEY} sha256:1 already, which the check would make and remove`
    )
  })

  test("is removed by name: each Compose project, then each image by its tag; another image is refused", () => {
    expect(
      removalCalls(["check-a", "check-b"], [tagOf("check-b", KEY)])
    ).toEqual([
      [
        "docker",
        "compose",
        "-p",
        "zekno-check-a",
        "down",
        "--remove-orphans",
        "--timeout",
        "1",
      ],
      [
        "docker",
        "compose",
        "-p",
        "zekno-check-b",
        "down",
        "--remove-orphans",
        "--timeout",
        "1",
      ],
      ["docker", "image", "rm", `zekno.invalid/check-b:${KEY}`],
    ])
    expect(() => removalCalls(["check-a"], ["busybox:1"])).toThrow(
      "is not an image the runner made for the check"
    )
    expect(() => removalCalls(["check-a"], [tagOf("check-ab", KEY)])).toThrow(
      "is not an image the runner made for the check"
    )
  })

  test("what changed in the stand-in's lists is named, sorted", () => {
    expect(inventoryChanges(empty, empty)).toEqual([])
    expect(
      inventoryChanges(
        { ...empty, images: ["a sha256:1"], networks: ["bridge"] },
        { ...empty, images: ["b sha256:2"], networks: ["bridge"] }
      )
    ).toEqual(["images: + b sha256:2", "images: - a sha256:1"])
  })
})

describe("the runner's state, read", () => {
  test("an app's last number, 0 when none was used", () => {
    const state = { lastSequence: { "check-a": 3 } }
    expect(lastNumberOf(state, "check-a")).toBe(3)
    expect(lastNumberOf(state, "check-b")).toBe(0)
    expect(lastNumberOf({}, "check-a")).toBe(0)
  })

  test("how an app's last deploy that built ended, or null", () => {
    const last = {
      sequence: 2,
      outcome: "build_failed",
      reason: "runner_restarted",
      at: "t",
    }
    expect(lastBuildOf({ builds: { "check-a": { last } } }, "check-a")).toEqual(
      last
    )
    expect(lastBuildOf({ builds: {} }, "check-a")).toBeNull()
    expect(lastBuildOf({}, "check-a")).toBeNull()
  })
})
