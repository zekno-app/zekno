/**
 * The driver of check L11 (specs/016-build-from-source, T165;
 * `support/upload-driver.ts`), on what runs no deploy: its arguments, the
 * folder it writes for each app, and that it names the runner, the server
 * and the destination as the proofs do. Importing it runs nothing.
 */
import { describe, expect, test } from "bun:test"

import { PROOF_DESTINATION, RUNNER_PATH, SERVER_NAME } from "./linux-proof"
import {
  DRIVER_DESTINATION,
  DRIVER_RUNNER_PATH,
  DRIVER_SERVER,
  driverFiles,
  readDriverArgs,
} from "./upload-driver"

const BASE = `busybox@sha256:${"7".repeat(64)}`

describe("the driver of L11", () => {
  test("names the runner, the server and the destination as the proofs do", () => {
    expect(DRIVER_RUNNER_PATH).toBe(RUNNER_PATH)
    expect(DRIVER_SERVER).toBe(SERVER_NAME)
    expect(DRIVER_DESTINATION).toBe(PROOF_DESTINATION)
  })

  test("takes the base by digest and each app with its size; anything else is refused", () => {
    expect(
      readDriverArgs([
        BASE,
        "proof-l11-10mb=10000000",
        "proof-l11-100mb=100000000",
      ])
    ).toEqual({
      base: BASE,
      deploys: [
        { app: "proof-l11-10mb", bytes: 10_000_000 },
        { app: "proof-l11-100mb", bytes: 100_000_000 },
      ],
    })
    for (const argv of [
      [],
      ["busybox:1.36.1", "proof-a=1"],
      [BASE],
      [BASE, "web=10"],
      [BASE, "proof-a=0"],
      [BASE, "proof-a=999999999"],
      [BASE, "proof-a=10", "proof-a=20"],
      [BASE, "proof-a=1e6"],
    ])
      expect(() => readDriverArgs(argv)).toThrow()
  })

  test("writes a Dockerfile from the base that copies data.bin and keeps running, and a settings file that builds it", () => {
    const files = driverFiles(BASE)
    expect(Object.keys(files).sort()).toEqual(["Dockerfile", "zekno.app.json"])
    expect(files.Dockerfile).toBe(
      `FROM ${BASE}\nCOPY data.bin /data.bin\nCMD ["sleep", "86400"]\n`
    )
    expect(JSON.parse(files["zekno.app.json"]!)).toEqual({
      zekno: 1,
      services: {
        web: { build: { builder: "dockerfile", dockerfile: "Dockerfile" } },
      },
    })
  })
})
