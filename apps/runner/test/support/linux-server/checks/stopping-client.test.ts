/**
 * `stopping-client.ts` (specs/016-build-from-source, T160; item 27 (a), as
 * check L5 settled it on 2026-11-28): the silent step's pack; the client a
 * killed runner left, read from its arguments, only in the form RB7 starts
 * it on a server with `/usr/bin/timeout`; and the list args.ts builds for
 * the check's build, which the client's must equal. Pure.
 */
import { describe, expect, test } from "bun:test"

import { clientCommand, dockerfileArgs } from "../../../../src/builder/args"
import { BASE } from "../../real-build"
import { KEEP_RUNNING } from "./reuse-runner"
import {
  expectedList,
  silentFiles,
  timeoutClientOf,
  workOf,
} from "./stopping-client"

const APP = "check-stopping"
const KEY = "e".repeat(64)
const WORK = "/var/lib/zekno-unpacked/0123456789abcdef01234567"

const list = (policyReset = true) =>
  expectedList({
    app: APP,
    key: KEY,
    network: "default",
    context: "default",
    policyReset,
    work: WORK,
  })

describe("the silent step", () => {
  test("prints nothing for its seconds, its token in the step so no cache serves it", () => {
    const [dockerfile] = silentFiles(BASE, "abcdef012345", 300)
    expect(new TextDecoder().decode(dockerfile!.data)).toBe(
      `FROM ${BASE}\nRUN : abcdef012345 && sleep 300\n${KEEP_RUNNING}\n`
    )
    expect(() => silentFiles(BASE, "a b", 300)).toThrow(
      "is not a check's token"
    )
    expect(() => silentFiles(BASE, "abcdef012345", 0)).toThrow("whole seconds")
  })
})

describe("the client a killed runner left", () => {
  test("is read in the form RB7 starts it under /usr/bin/timeout, the list after docker unchanged", () => {
    const command = clientCommand(list(), {
      timeout: "/usr/bin/timeout",
      seconds: 27,
    })
    expect(timeoutClientOf(command)).toEqual({
      seconds: 27,
      docker: command[4]!,
      list: list(),
    })
    expect(command.slice(0, 4)).toEqual(["/usr/bin/timeout", "-k", "2", "27"])
    // On a server without /usr/bin/timeout the client has no such form.
    expect(
      timeoutClientOf(clientCommand(list(), { timeout: null, seconds: 27 }))
    ).toBeUndefined()
  })

  test("any other command is not that client", () => {
    const rest = ["docker", ...list()]
    for (const head of [
      ["timeout", "-k", "2", "30"],
      ["/usr/bin/timeout", "-k", "5", "30"],
      ["/usr/bin/timeout", "-s", "2", "30"],
      ["/usr/bin/timeout", "-k", "2", "0"],
      ["/usr/bin/timeout", "-k", "2", "30s"],
    ])
      expect(timeoutClientOf([...head, ...rest])).toBeUndefined()
    expect(
      timeoutClientOf([
        "/usr/bin/timeout",
        "-k",
        "2",
        "30",
        "docker",
        "compose",
        "up",
      ])
    ).toBeUndefined()
    expect(timeoutClientOf([])).toBeUndefined()
  })

  test("its work folder is the folder of its metadata file", () => {
    expect(workOf(list())).toBe(WORK)
    expect(workOf(["buildx", "build", "-"])).toBeUndefined()
    expect(workOf(["--metadata-file", "/x/other.json"])).toBeUndefined()
  })
})

describe("the list the client must hold", () => {
  test("is args.ts's for the check's build: the default network, no variable, not fresh, --policy reset=true where buildx has it", () => {
    expect(list(true)).toEqual(
      dockerfileArgs({
        app: APP,
        build: {
          key: KEY,
          builder: {
            name: "dockerfile",
            dockerfile: "Dockerfile",
            target: null,
          },
          args: [],
          network: "default",
          fresh: null,
        },
        sequence: 9,
        context: "default",
        policyReset: true,
        work: WORK,
      })
    )
    expect(list(true)).toContain("reset=true")
    expect(list(false)).not.toContain("reset=true")
    expect(list().slice(-6)).toEqual([
      ...["--tag", `zekno.invalid/${APP}:${KEY}`],
      ...["--metadata-file", `${WORK}/meta.json`],
      "--progress=rawjson",
      "-",
    ])
    expect(() =>
      expectedList({
        app: APP,
        key: "k1",
        network: "default",
        context: "default",
        policyReset: true,
        work: WORK,
      })
    ).toThrow("A built image is named by an app")
  })
})
