/**
 * `zekno doctor`'s This folder line for a folder linked from a settings file
 * that builds (specs/016-build-from-source, design/lines.md G33 to G39, the
 * board `BuildStatus`, "zekno doctor, a server that holds a built app"):
 * the line is good, `zekno.app.json is readable`. The settings file is no
 * Compose file written by hand, so C8 (a Compose file that asks Docker to
 * build) is never said of it; a compose.yaml that builds still gets C8.
 * Found by the walkthrough of step 1 (T185). A temporary `ZEKNO_HOME` and
 * `memoryKeyStore()`.
 */
import { describe, expect, test } from "bun:test"
import { rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { runDoctor } from "../../src/ops/doctor"
import { readCompose } from "../../src/project/compose-read"
import { ready } from "../support/helpers"

/** A settings file whose one service, web, is built with its Dockerfile. */
const BUILT = `${JSON.stringify(
  { zekno: 1, services: { web: { build: { builder: "dockerfile" } } } },
  null,
  2
)}\n`

describe("This folder, linked from a settings file that builds", () => {
  test("good: the settings file is readable, and no C8 is said of it", async () => {
    const m = await ready()
    rmSync(join(m.project, "compose.yaml"))
    writeFileSync(join(m.project, "Dockerfile"), "FROM alpine:3.20\n")
    writeFileSync(join(m.project, "zekno.app.json"), BUILT)
    expect(await m.zekno("link", "--app", "shop", "--server", "dev")).toBe(0)
    const report = await runDoctor(m.deps)
    expect(report.machine.find((line) => line.check === "folder")).toEqual({
      check: "folder",
      label: expect.any(String),
      result: "good",
      detail: "linked to shop on dev, zekno.app.json is readable",
    })
  }, 60_000)

  test("readCompose gives a linked settings file's text as it is; a compose.yaml that builds is still C8", async () => {
    const m = await ready()
    writeFileSync(join(m.project, "zekno.app.json"), BUILT)
    const link = {
      app: "shop",
      server: "dev",
      compose: "zekno.app.json",
      folder: m.project,
      path: join(m.project, "zekno.json"),
      sha256: "",
    }
    expect(readCompose({ kind: "project", link }).text).toBe(BUILT)
    writeFileSync(
      join(m.project, "compose.yaml"),
      "services:\n  web:\n    build: .\n"
    )
    expect(() => readCompose({ kind: "default", folder: m.project })).toThrow(
      "compose.yaml asks Docker to build web."
    )
  }, 60_000)
})
