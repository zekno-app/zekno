/**
 * `proxies-runner.ts` (specs/016-build-from-source, T162): L8's calls with
 * the runner's Docker configuration, its pack, and the step's output read
 * back from build lines. A stand-in function answers for the stand-in;
 * nothing here runs Docker.
 */
import { describe, expect, test } from "bun:test"

import { linesBetween } from "../build-runs/rawjson-logs"
import type { InStandIn } from "../build-runs/rb7"
import {
  ENV_BEGIN,
  ENV_END,
  proxyFindings,
  proxyMarkers,
} from "./client-config"
import {
  configIn,
  proxyFiles,
  stepOutputOf,
  withDockerConfig,
} from "./proxies-runner"

const FOLDER = "/tmp/zekno-check-registry-runner/docker"
const BASE = `127.0.0.1:5000/check/base@sha256:${"c".repeat(64)}`
const TOKEN = "0123456789abcdef0123456789abcdef"

describe("L8 through the runner", () => {
  test("each call with the runner's Docker configuration, a folder of the check's only", async () => {
    const calls: { args: readonly string[]; stdin?: unknown }[] = []
    const run: InStandIn = async (args, options) => {
      calls.push({ args, stdin: options?.stdin })
      return { code: 0, stdout: "", stderr: "" }
    }
    const asRunner = withDockerConfig(run, FOLDER)
    await asRunner(["docker", "login", "127.0.0.1:5000"], {
      stdin: { text: "pw" },
    })
    expect(calls).toEqual([
      {
        args: [
          "env",
          `DOCKER_CONFIG=${FOLDER}`,
          "docker",
          "login",
          "127.0.0.1:5000",
        ],
        stdin: { text: "pw" },
      },
    ])
    expect(configIn(FOLDER)).toBe(`${FOLDER}/config.json`)
    expect(() => withDockerConfig(run, "/root/.docker")).toThrow(
      "is not a folder under /tmp/zekno-check-*"
    )
  })

  test("the pack: the private base by digest, the step that prints its environment, kept running", () => {
    const [dockerfile, ...more] = proxyFiles(BASE, TOKEN)
    expect(more).toEqual([])
    expect(new TextDecoder().decode(dockerfile!.data)).toBe(
      `FROM ${BASE}\nRUN : ${TOKEN} && echo ${ENV_BEGIN} && env && echo ${ENV_END}\nCMD ["sleep", "86400"]\n`
    )
    expect(() => proxyFiles("busybox:1", TOKEN)).toThrow(
      "is not a base in the check's registry"
    )
  })

  test("the step's output from build lines: each text after its number and time; the environment between its two lines", () => {
    const markers = proxyMarkers("0a1b2c3d")
    const lines = [
      `#6 [2/2] RUN : ${TOKEN} && echo ${ENV_BEGIN} && env && echo ${ENV_END}`,
      `#6 0.101 ${ENV_BEGIN}`,
      "#6 0.102 HOME=/root",
      "#6 0.102 http_proxy=",
      `#6 0.103 ${ENV_END}`,
      "#6 DONE 0.2s",
    ]
    const output = stepOutputOf(lines)
    expect(output.split("\n").slice(1, 5)).toEqual([
      ENV_BEGIN,
      "HOME=/root",
      "http_proxy=",
      ENV_END,
    ])
    const env = linesBetween(output, ENV_BEGIN, ENV_END)
    expect(env).toEqual(["HOME=/root", "http_proxy="])
    expect(proxyFindings(output, env!, markers)).toEqual({
      markers: [],
      valued: [],
      empty: 1,
    })
    const leaked = stepOutputOf([
      `#6 0.1 ${ENV_BEGIN}`,
      `#6 0.1 HTTP_PROXY=${markers.httpProxy}`,
      `#6 0.1 ${ENV_END}`,
    ])
    expect(
      proxyFindings(leaked, linesBetween(leaked, ENV_BEGIN, ENV_END)!, markers)
    ).toEqual({ markers: ["httpProxy"], valued: ["HTTP_PROXY"], empty: 0 })
  })
})
