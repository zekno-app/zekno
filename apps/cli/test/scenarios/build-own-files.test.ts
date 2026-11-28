/**
 * zekno's own files are not the app's code (specs/016-build-from-source,
 * contracts/cli.md CL2; SC-004; lines.md D11; quickstart US1 and US5),
 * against this repository's runner, whose stand-in for Docker builds
 * (test/support/upload-runner.ts). A deploy that builds, then a change to
 * the settings file that is not a build's, made by `zekno domain add` or
 * `zekno settings set`, then a deploy again: no `pack`, no build, the same
 * key signed, the kept image reused. `zekno settings compose` names the
 * image by that key before and after. The settings file and zekno.json are
 * listed in `.git`'s group of B5. A temporary `ZEKNO_HOME` and
 * `memoryKeyStore()`; lines are checked by their id and values.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { builtImageName, type Envelope } from "@workspace/core"

import { composeForFolder } from "../../src/ops/settings"
import { payloadOf } from "../support/build-session"
import {
  buildingMachine,
  built,
  deployFrom,
  type Machine,
  relay,
  writeFolder,
} from "../support/upload-runner"

const WHERE = ["--app", "shop", "--server", "dev"]
/** Two deploys, a build and the runner's steps around them, on a loaded machine. */
const TEST_MS = 120_000

/** The builds the stand-in for Docker ran. */
const buildsRun = (m: Machine) => m.docker.model().builds.length

/** The key of the one build a `deploy` request signed. */
const keyOf = (input: unknown) =>
  payloadOf((input as { envelope: Envelope }).envelope).builds[0]!.key

describe("a change to the settings file that is not a build's sends nothing and builds nothing (SC-004, D11)", () => {
  test.each([
    ["zekno domain add", ["domain", "add", "shop.example.com", "--yes"]],
    ["zekno settings set", ["settings", "set", "web.memory", "512m", "--yes"]],
  ])(
    "%s, then a deploy: no `pack`, no build, the same key, Reused",
    async (_what, change) => {
      const m = await buildingMachine()
      writeFolder(m.project, {
        web: built({}, { networking: { port: 3000 } }),
      })
      expect(await m.zekno("link", ...WHERE)).toBe(0)
      const stand = relay(m.deps)
      const first = await deployFrom(m, { app: "shop" })
      expect(first.result).toMatchObject({ outcome: "started", sequence: 1 })
      expect(stand.commands()).toContain("pack")
      expect(buildsRun(m)).toBe(1)
      expect(first.plan.build!.facts.folders[0]!.rows).toContainEqual({
        id: "B5",
        groups: [{ rule: "zekno", paths: ["zekno.app.json", "zekno.json"] }],
        ignoreFile: null,
      })
      const key = keyOf(stand.inputs("deploy").at(-1))
      const image = builtImageName("shop", key)
      expect((await composeForFolder(m.deps)).text).toContain(image)

      const settings = join(m.project, "zekno.app.json")
      const was = readFileSync(settings, "utf8")
      expect(await m.zekno(...change)).toBe(0)
      expect(readFileSync(settings, "utf8")).not.toBe(was)

      const before = stand.asked.length
      const again = await deployFrom(m, { app: "shop" })
      expect(again.result).toMatchObject({ sequence: 2 })
      const asked = stand.commands().slice(before)
      expect(asked.filter((command) => command === "deploy")).toHaveLength(1)
      expect(asked).not.toContain("pack")
      expect(again.stages).toContain("reused")
      expect(again.stages).not.toContain("building")
      expect(again.lines).toContainEqual({
        id: "D6",
        service: "web",
        deploy: 1,
      })
      expect(buildsRun(m)).toBe(1)
      expect(keyOf(stand.inputs("deploy").at(-1))).toBe(key)
      expect((await composeForFolder(m.deps)).text).toContain(image)
    },
    TEST_MS
  )
})
