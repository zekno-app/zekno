/**
 * `zekno doctor` (specs/006-cli-small-features, User Story 4,
 * contracts/doctor.md, mock-ups 5 and 6): each check and each result, the
 * broken setups of quickstart.md ("SC-004"), `--server`, `--json`, the plain
 * lines and the drawn report, and the newer-release check on its first line.
 *
 * Servers are stand-in servers behind stand-in `ssh`s, reached through one
 * router that sends each destination to its own, with the real runner and the
 * stand-in Docker. Every run of `doctor` here also checks that nothing
 * changed (SC-005): every file of the profile folder, the project folder and
 * each stand-in server, with its mode, is byte for byte what it was, and
 * every connection was a read in SSH's batch mode.
 *
 * This file: the sentences, everything in order, and the broken setups. Each
 * check is in doctor-checks.test.ts and doctor-checks-runner.test.ts; the
 * report's forms and the newer release in doctor-report.test.ts.
 */
import { describe, expect, test } from "bun:test"
import { RUNNER_PROTOCOL } from "@workspace/core"
import { readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { readCompose } from "../../src/project/compose-read"
import { freeText, sessionSentence } from "../../src/ops/doctor"
import { profileStore } from "../../src/profile/profile"
import { findProject } from "../../src/project/file"
import { shownPath } from "../../src/project/shown"
import { doctorCounts, SERVERS_SKIPPED } from "../../src/ui/types"
import { CLI_VERSION } from "../../src/version/version"
import { machine } from "../support/helpers"
import { realRunner, reportingRunner } from "../support/stand-in-server"
import {
  OWN,
  HELD_LINE,
  HELD_WARNINGS,
  PATH,
  COMPOSE,
  ROOMY,
  doctor,
  baseline,
  BASELINE,
  PROD_NOT_CHECKED,
  changed,
  type Fleet,
} from "./doctor-helpers"

describe("the sentences of contracts/doctor.md", () => {
  test("D30, the free space, and D43", () => {
    expect(doctorCounts(1, 1)).toBe("1 problem, 1 warning.")
    expect(doctorCounts(0, 0)).toBe("No problems, no warnings.")
    expect(doctorCounts(0, 2)).toBe("No problems, 2 warnings.")
    expect(doctorCounts(3, 1)).toBe("3 problems, 1 warning.")
    expect(SERVERS_SKIPPED).toBe(
      "No server was checked, because the profile could not be verified."
    )
    expect(freeText(ROOMY)).toBe("133 GB")
    expect(freeText(100_000)).toBe("102 MB")
    expect(freeText(1)).toBe("1 MB")
    expect(
      sessionSentence(
        new Error(
          "The runner did not answer as expected. Check that it is installed and reachable."
        )
      )
    ).toBe("did not answer as expected")
    expect(
      sessionSentence(
        new Error("The connection to the runner ended before it answered.")
      )
    ).toBe("The connection to the runner ended before it answered")
  })
})

describe("everything in order, and the broken setups of quickstart.md (SC-004)", () => {
  test("everything in order: every check good, status 0; the versions are this zekno's and the runner's own (FR-032, SC-008)", async () => {
    const { f } = await baseline()
    expect(await doctor(f)).toEqual({ code: 0, out: BASELINE, err: [] })
  }, 60_000)

  test("1. no profile at all: Key, with what to run; nothing else is checked; status 1", async () => {
    const m = machine()
    const f = {
      m,
      remotes: {},
      route: () => {},
      run: <T>(work: () => Promise<T>) => work(),
      calls: () => [],
    } as unknown as Fleet
    expect(await doctor(f)).toEqual({
      code: 1,
      out: [
        HELD_LINE,
        "this machine\tkey\tproblem\tno team on this machine\tRun zekno deploy in a project folder, or zekno init",
        "this machine\tprofile\tnot checked",
        SERVERS_SKIPPED,
        `1 problem, ${HELD_WARNINGS}.`,
      ],
      err: [],
    })
  })

  test("2 to 12: each broken thing is its line, with its next step; every other line is as before", async () => {
    const { f, prod } = await baseline()
    const { m } = f
    const runner = realRunner(m.docker.path)
    const keyName = profileStore(m.home).load().keyName
    const zeknoJson = join(m.project, "zekno.json")
    const profileJson = join(m.home, "profile.json")
    const restore = (path: string, text: string | Buffer) => () =>
      writeFileSync(path, text)
    const remove = (path: string) => () => rmSync(path, { force: true })
    const missing = (() => {
      try {
        readCompose({ kind: "project", link: findProject(m.project)! })
      } catch {
        // Not now: the file is there.
      }
      rmSync(join(m.project, "compose.yaml"))
      try {
        readCompose({ kind: "project", link: findProject(m.project)! })
        return "read"
      } catch (error) {
        return (error as Error).message
      } finally {
        m.compose(COMPOSE)
      }
    })()
    const skipped = (key: string[], profile: string[]) => [
      `this machine\tzekno\tgood\t${CLI_VERSION}, installs runner ${OWN}`,
      ...key,
      ...profile,
      "this machine\tfolder\tnot checked",
      SERVERS_SKIPPED,
      "1 problem, no warnings.",
    ]

    const cases: {
      name: string
      brk: () => Promise<() => unknown> | (() => unknown)
      out: string[]
      code: number
    }[] = [
      {
        name: "2. the keychain entry removed",
        brk: async () => {
          const entry = (await m.keyStore.get(keyName))!
          await m.keyStore.delete(keyName)
          return () => m.keyStore.set(keyName, entry)
        },
        out: skipped(
          [
            "this machine\tkey\tproblem\tnot in the system keychain\tRestore the keychain from a backup: the key is kept nowhere else",
          ],
          ["this machine\tprofile\tnot checked"]
        ),
        code: 1,
      },
      {
        name: "3. a team list in profile.json changed",
        brk: () => {
          const text = readFileSync(profileJson, "utf8")
          const json = JSON.parse(text)
          json.rosters = json.rosters.slice(0, 1)
          writeFileSync(profileJson, JSON.stringify(json))
          return restore(profileJson, text)
        },
        out: skipped(
          ["this machine\tkey\tgood\tin your system keychain"],
          [
            `this machine\tprofile\tproblem\tcould not be verified\tRestore ${shownPath(m.home)} from a copy you trust: zekno does not repair it`,
          ]
        ),
        code: 1,
      },
      {
        name: "4. a zekno.json not signed by the team",
        brk: () => {
          const text = readFileSync(zeknoJson)
          writeFileSync(zeknoJson, '{ "app": "demo", "server": "prod" }\n')
          return restore(zeknoJson, text)
        },
        out: changed(
          {
            3: [
              "this machine\tfolder\tproblem\tzekno.json is not signed by your team\tRun zekno link --app <name> --server <name> --force to link this folder yourself",
            ],
          },
          "1 problem, no warnings."
        ),
        code: 1,
      },
      {
        name: "5. a linked folder whose compose.yaml was deleted",
        brk: () => {
          rmSync(join(m.project, "compose.yaml"))
          return () => m.compose(COMPOSE)
        },
        out: changed(
          {
            3: [
              `this machine\tfolder\tproblem\tlinked to demo on prod, compose.yaml cannot be read\t${missing}`,
            ],
          },
          "1 problem, no warnings."
        ),
        code: 1,
      },
      {
        name: "6. a server that is down",
        brk: () => {
          prod.stand.down()
          return remove(join(dirname(prod.stand.path), "down"))
        },
        out: changed(
          {
            4: [
              "prod\treachable\tproblem\tcould not be reached over SSH\tCheck with: ssh deploy@203.0.113.7 true",
              ...PROD_NOT_CHECKED,
            ],
            5: [""],
            6: [""],
            7: [""],
          },
          "1 problem, no warnings."
        ),
        code: 1,
      },
      {
        name: "7. a server where SSH would ask",
        brk: () => {
          prod.stand.ask()
          return remove(join(dirname(prod.stand.path), "ask"))
        },
        out: changed(
          {
            4: [
              "prod\treachable\tproblem\tSSH needs an answer\tOpen zekno and press enter on prod",
              ...PROD_NOT_CHECKED,
            ],
            5: [""],
            6: [""],
            7: [""],
          },
          "1 problem, no warnings."
        ),
        code: 1,
      },
      {
        name: "8. a server without Docker Compose",
        brk: () => {
          prod.server.noCompose()
          return remove(join(prod.server.root, "state", "no-compose"))
        },
        out: changed(
          {
            5: [
              "prod\tdocker\tproblem\tnot found with Compose\tInstall Docker with its Compose plugin on prod",
            ],
          },
          "1 problem, no warnings."
        ),
        code: 1,
      },
      {
        name: "9. an older runner",
        brk: () => {
          writeFileSync(
            prod.server.runnerPath,
            reportingRunner(m.docker.path, "0.0.9", RUNNER_PROTOCOL)
          )
          return restore(prod.server.runnerPath, runner)
        },
        out: changed(
          {
            6: [
              `prod\trunner\twarning\t0.0.9, older than this zekno's ${OWN}\tRun zekno server update prod`,
            ],
          },
          "No problems, 1 warning."
        ),
        code: 0,
      },
      {
        name: "10. the runner removed from its path",
        brk: () => {
          rmSync(prod.server.runnerPath)
          return () => prod.server.installed(runner)
        },
        out: changed(
          {
            6: [
              `prod\trunner\tproblem\tnot found at ${PATH}\tPut the runner back at that path, as apps/runner/README.md describes`,
            ],
          },
          "1 problem, no warnings."
        ),
        code: 1,
      },
      {
        name: "11. a nearly full disk",
        brk: () => {
          prod.server.df(100_000)
          return () => prod.server.df(ROOMY)
        },
        out: changed(
          {
            7: [
              "prod\tdisk\tproblem\t102 MB free\tFree some space on prod: updating the runner needs 256 MiB",
            ],
          },
          "1 problem, no warnings."
        ),
        code: 1,
      },
      {
        name: "12. a newer runner that speaks a newer protocol",
        brk: () => {
          writeFileSync(
            prod.server.runnerPath,
            reportingRunner(m.docker.path, "0.2.0", RUNNER_PROTOCOL + 1)
          )
          return restore(prod.server.runnerPath, runner)
        },
        out: changed(
          {
            6: [
              `prod\trunner\tproblem\t0.2.0, newer than this zekno's ${OWN}, and speaks a newer protocol\tUpdate zekno before you deploy to prod`,
            ],
          },
          "1 problem, no warnings."
        ),
        code: 1,
      },
    ]
    for (const { name, brk, out, code } of cases) {
      const calls = f.calls().length
      const undo = await brk()
      const done = await doctor(f)
      await undo()
      expect({ name, ...done }).toEqual({ name, code, out, err: [] })
      // With the profile not verified, no server was contacted at all.
      if (out.includes(SERVERS_SKIPPED))
        expect({ name, calls: f.calls().length }).toEqual({ name, calls })
    }
    // Put back, everything is in order again.
    expect((await doctor(f)).out).toEqual(BASELINE)
  }, 120_000)
})
