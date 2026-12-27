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
 * This file: each check of this machine, the folder, the connection and the
 * runner's answer. The runner that stops answering, the disk and what is asked
 * are in doctor-checks-runner.test.ts; the rest in doctor.test.ts and
 * doctor-report.test.ts.
 */
import { describe, expect, test } from "bun:test"
import { RUNNER_PROTOCOL } from "@workspace/core"
import {
  existsSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { doctorJson } from "../../src/commands/doctor"
import { runDoctor } from "../../src/ops/doctor"
import { profileStore } from "../../src/profile/profile"
import { shownPath } from "../../src/project/shown"
import { CLI_VERSION } from "../../src/version/version"
import { twin } from "../support/helpers"
import {
  olderRunner,
  realRunner,
  reportingRunner,
} from "../support/stand-in-server"
import {
  OWN,
  COMPOSE,
  github,
  script,
  fleet,
  report,
  baseline,
} from "./doctor-helpers"

describe("each check, and each result (contracts/doctor.md, The checks)", () => {
  test("zekno: a build with no checksum warns with D2; a newer release warns with D50, also over D2 (mock-up 6)", async () => {
    const { f } = await baseline()
    const release = f.m.deps.release!
    f.m.deps.release = {
      ...release,
      files: { "linux-x64": { sha256: null }, "linux-arm64": { sha256: null } },
    }
    let done = await report(f)
    expect(done.machine[0]).toEqual({
      check: "zekno",
      label: "zekno",
      result: "warning",
      detail: `${CLI_VERSION}, installs runner ${OWN}`,
      next: `This build holds no checksum for runner ${OWN}, so it cannot install a runner`,
    })
    f.m.deps.fetch = github("9.0.0").fetch
    done = await report(f)
    expect(done.machine[0]!.next).toBe(
      "A newer release exists: 9.0.0. Update zekno to get it."
    )
  }, 60_000)

  test("Key: the keychain cannot be read (D5), the entry is in another form (D9); profile.json cannot be read (D11)", async () => {
    const { f } = await baseline()
    const { m } = f
    const keyStore = m.deps.keyStore
    const keyName = profileStore(m.home).load().keyName
    m.deps.keyStore = {
      ...keyStore,
      get: async () => Promise.reject(new Error("the keychain is locked")),
    }
    let done = await report(f)
    expect(done.machine[1]).toMatchObject({
      result: "problem",
      detail: "the system keychain could not be read",
      next: "Unlock the keychain, or let zekno read it, and run zekno doctor again",
    })
    expect(done.machine[2]!.result).toBe("not checked")
    m.deps.keyStore = { ...keyStore, get: async () => "not a key" }
    done = await report(f)
    expect(done.machine[1]).toMatchObject({
      result: "problem",
      detail: "the keychain entry is not in a form this zekno reads",
      next: "Use the zekno that made this key, or a newer one",
    })
    m.deps.keyStore = keyStore
    expect((await keyStore.get(keyName)) !== null).toBe(true)

    const profileJson = join(m.home, "profile.json")
    const text = readFileSync(profileJson, "utf8")
    writeFileSync(profileJson, "{ not json")
    done = await report(f)
    writeFileSync(profileJson, text)
    expect(done.machine[1]!.result).toBe("not checked")
    expect(done.machine[2]).toEqual({
      check: "profile",
      label: "Profile",
      result: "problem",
      detail: "profile.json cannot be read",
      next: `Restore ${shownPath(m.home)} from a copy you trust: zekno does not repair it`,
      reason: `The profile at ${profileJson} is not readable.`,
    })
    expect(done.serversSkipped).toBe(true)
    // In --json the Profile line carries the reason.
    expect(JSON.stringify(doctorJson(done))).toContain(
      `"reason":"The profile at ${profileJson} is not readable."`
    )
  }, 60_000)

  test("This folder: not linked (D15), linked and not used here (D16), a server not connected (D20), a file that cannot be used (D22), an empty Compose file (D24)", async () => {
    const { f } = await baseline()
    const { m } = f
    // Signed by the team and not used on this machine yet: a second machine of the same member.
    const other = await twin(m)
    other.deps.cwd = m.project
    other.deps.fetch = m.deps.fetch
    const second = await f.run(() => runDoctor(other.deps))
    expect(second.machine[3]).toMatchObject({
      result: "warning",
      detail: "linked to demo on prod by Ada, not used here yet",
      next: "Run zekno link here to use it",
    })
    expect(existsSync(join(other.home, "links.json"))).toBe(false)

    const profileJson = join(m.home, "profile.json")
    const text = readFileSync(profileJson, "utf8")
    writeFileSync(
      profileJson,
      JSON.stringify({ ...JSON.parse(text), servers: [] })
    )
    let done = await report(f)
    writeFileSync(profileJson, text)
    expect(done.machine[3]).toMatchObject({
      result: "problem",
      detail: "zekno.json names prod, which is not connected here",
      next: "Connect it, or link this folder again with zekno link --force",
    })

    const zeknoJson = join(m.project, "zekno.json")
    const linked = readFileSync(zeknoJson)
    rmSync(zeknoJson)
    done = await report(f)
    expect(done.machine[3]).toMatchObject({
      result: "good",
      detail: "not linked, compose.yaml is readable",
    })
    writeFileSync(join(m.project, "compose.yaml"), "  \n")
    done = await report(f)
    expect(done.machine[3]).toMatchObject({
      result: "problem",
      detail: "compose.yaml cannot be read",
    })
    expect(done.machine[3]!.next).toMatch(
      /^The Compose file at \S+\/compose\.yaml is empty\.$/
    )
    m.compose(COMPOSE)
    const elsewhere = join(tempDir("elsewhere"), "zekno.json")
    writeFileSync(elsewhere, linked)
    symlinkSync(elsewhere, zeknoJson)
    done = await report(f)
    expect(done.machine[3]).toMatchObject({
      result: "problem",
      detail: "zekno.json cannot be used",
    })
    expect(done.machine[3]!.next).toEndWith(
      "is a symbolic link. zekno reads zekno.json only as a file of its own, never through a link."
    )
    rmSync(zeknoJson)
    writeFileSync(zeknoJson, linked)
    // With no zekno.json and no compose.yaml, there is no line at all.
    const bare = await fleet()
    expect((await report(bare)).machine.map((line) => line.check)).toEqual([
      "zekno",
      "key",
      "profile",
    ])
  }, 60_000)

  test("Reachable: no answer within the limit (D27), and a login shell that prints something of its own (D28)", async () => {
    const { f, prod } = await baseline()
    f.route(prod.destination, script("exec sleep 30\n"))
    const started = Date.now()
    let done = await report(f, { limitMs: 200 })
    expect(Date.now() - started).toBeLessThan(10_000)
    expect(done.servers[0]!.checks).toEqual([
      {
        check: "reachable",
        label: "Reachable",
        result: "problem",
        detail: "did not answer within 20 seconds",
        next: "Check with: ssh deploy@203.0.113.7 true",
      },
      { check: "docker", label: "Docker", result: "not checked", detail: "" },
      { check: "runner", label: "Runner", result: "not checked", detail: "" },
      { check: "disk", label: "Disk", result: "not checked", detail: "" },
    ])
    f.route(
      prod.destination,
      script(`echo 'Welcome to prod!'\nexec "${prod.stand.path}" "$@"\n`)
    )
    done = await report(f)
    expect(done.servers[0]!.checks[0]).toMatchObject({
      result: "problem",
      detail: "answered, but not as zekno expects",
      next: "Check that the login shell on prod prints nothing of its own",
    })
  }, 60_000)

  test("Runner: one that does not report its version (D35), a newer one (D36), one that answers as another server (D41), one that does not answer (D43)", async () => {
    const { f, prod } = await baseline()
    const { m } = f
    const runner = realRunner(m.docker.path)
    writeFileSync(prod.server.runnerPath, olderRunner(m.docker.path))
    let done = await report(f)
    expect(done.servers[0]!.checks[2]).toMatchObject({
      result: "warning",
      detail: `does not report its version, older than this zekno's ${OWN}`,
      next: "Run zekno server update prod",
    })
    writeFileSync(
      prod.server.runnerPath,
      reportingRunner(m.docker.path, "0.2.0", RUNNER_PROTOCOL)
    )
    done = await report(f)
    expect(done.servers[0]!.checks[2]).toMatchObject({
      result: "warning",
      detail: `0.2.0, newer than this zekno's ${OWN}`,
      next: "Update zekno to match it",
    })
    writeFileSync(prod.server.runnerPath, "#!/bin/sh\nexit 1\n")
    done = await report(f)
    expect(done.servers[0]!.checks[2]).toMatchObject({
      result: "problem",
      detail: "did not answer as expected",
      next: "Run zekno server update prod to replace it",
    })
    writeFileSync(prod.server.runnerPath, runner)

    const staging = await f.add("staging", "deploy@198.51.100.4")
    f.route(prod.destination, staging.stand.path)
    done = await report(f)
    expect(done.servers[0]!.checks[2]).toMatchObject({
      result: "problem",
      detail: "answered as a different server than the one connected as prod",
      next: "Check that deploy@203.0.113.7 is the server you added as prod",
    })
  }, 90_000)
})
