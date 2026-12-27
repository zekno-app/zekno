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
 * This file: a runner that stops answering, the disk, what the runner is asked,
 * a server on this machine and four servers at a time. The other checks are in
 * doctor-checks.test.ts; the rest in doctor.test.ts and doctor-report.test.ts.
 */
import { describe, expect, test } from "bun:test"
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import {
  realRunner,
  stallingRunner,
  stillRunning,
} from "../support/stand-in-server"
import {
  OWN,
  HELD_LINE,
  HELD_WARNINGS,
  NEWEST_ON_MAIN,
  ROOMY,
  github,
  script,
  fleet,
  doctor,
  report,
  baseline,
  BASELINE,
} from "./doctor-helpers"

describe("each check, and each result (contracts/doctor.md, The checks)", () => {
  test("a runner that answers as one from before sessions, then never answers status (security review S2): the limit holds, and no process is left", async () => {
    // On this machine.
    const f = await fleet()
    expect(await f.m.zekno("server", "add", "dev", "--local")).toBe(0)
    f.m.deps.fetch = github(NEWEST_ON_MAIN).fetch
    const pids = join(tempDir("pids"), "pids")
    const stalling = join(tempDir("stalling"), "zekno-runner")
    writeFileSync(stalling, stallingRunner(pids))
    chmodSync(stalling, 0o755)
    f.m.deps.localRunner = [stalling]
    let started = Date.now()
    let done = await report(f, { limitMs: 1000 })
    expect(Date.now() - started).toBeLessThan(4000)
    expect(existsSync(pids)).toBe(true)
    expect(done.servers[0]!.checks[2]).toMatchObject({
      check: "runner",
      result: "problem",
      detail: "did not answer within 20 seconds",
    })
    expect(await stillRunning(pids)).toEqual([])

    // Over SSH: the check script answers, then the runner at the path stalls.
    const prod = await f.add("prod", "deploy@203.0.113.7")
    prod.server.df(ROOMY)
    const remote = join(tempDir("pids"), "pids")
    writeFileSync(prod.server.runnerPath, stallingRunner(remote))
    started = Date.now()
    done = await report(f, { limitMs: 3000 })
    expect(Date.now() - started).toBeLessThan(10_000)
    expect(existsSync(remote)).toBe(true)
    expect(done.servers[1]!.checks.slice(0, 3)).toMatchObject([
      { check: "reachable", result: "good" },
      { check: "docker", result: "good" },
      {
        check: "runner",
        result: "problem",
        detail: "did not answer within 20 seconds",
      },
    ])
    expect(await stillRunning(remote)).toEqual([])
  }, 45_000)

  test("Disk: free space that cannot be read (D45), and little room left (D46); a user with no home folder (D49)", async () => {
    const { f, prod } = await baseline()
    prod.server.remove("df")
    let done = await report(f)
    expect(done.servers[0]!.checks[3]).toMatchObject({
      result: "warning",
      detail: "free space could not be read",
      next: "Check with: ssh deploy@203.0.113.7 df -Pk",
    })
    prod.server.df(500_000)
    done = await report(f)
    expect(done.servers[0]!.checks[3]).toMatchObject({
      result: "warning",
      detail: "512 MB free",
      next: "Free some space on prod before the next deploy",
    })
    const env = prod.server.env()
    f.route(
      prod.destination,
      script(`dest=
next=
for word in "$@"; do if [ -n "$next" ]; then command=$word; fi; [ -n "$dest" ] && next=1; [ "$word" = -- ] && dest=1; done
cd "${prod.server.home}" || exit 255
exec env -i HOME= PATH="${env.PATH}" TMPDIR="${env.TMPDIR}" LC_ALL=C /bin/sh -c "$command"
`)
    )
    done = await report(f)
    expect(done.servers[0]!.checks).toEqual([
      {
        check: "reachable",
        label: "Reachable",
        result: "good",
        detail: "over SSH",
      },
      {
        check: "docker",
        label: "Docker",
        result: "good",
        detail: "Compose 2.40.3",
      },
      {
        check: "runner",
        label: "Runner",
        result: "problem",
        detail: "the user zekno logs in as has no home folder",
        next: "Log in as a user with a home folder",
      },
      {
        check: "disk",
        label: "Disk",
        result: "problem",
        detail: "the user zekno logs in as has no home folder",
        next: "Log in as a user with a home folder",
      },
    ])
  }, 60_000)

  test("the runner is asked its version, its status and which apps have builds, and nothing else", async () => {
    const { f, prod } = await baseline()
    const real = join(dirname(prod.server.runnerPath), "real-runner")
    writeFileSync(real, realRunner(f.m.docker.path))
    chmodSync(real, 0o755)
    const input = join(tempDir("input"), "lines")
    // A runner that writes down each line it is sent, before the real runner reads it.
    writeFileSync(
      prod.server.runnerPath,
      `#!/bin/sh
if [ "$1" = session ]; then
  while IFS= read -r line; do printf '%s\\n' "$line" >> "${input}"; printf '%s\\n' "$line"; done | "${real}" session
  exit $?
fi
exec "${real}" "$@"
`
    )
    expect(await doctor(f)).toEqual({ code: 0, out: BASELINE, err: [] })
    // Protocol 4: `status` with the routes in force (015, CL6); protocol 6: `builds` with no input, no built app (016, CL9).
    expect(readFileSync(input, "utf8").trim()).toBe(
      '{"command":"version"}\n{"command":"status","input":{"routes":true}}\n{"command":"builds","input":{}}'
    )
  }, 60_000)

  test("a server on this machine: on this machine, its runner's version never compared, Docker and Disk not checked", async () => {
    const f = await fleet()
    expect(await f.m.zekno("server", "add", "dev", "--local")).toBe(0)
    f.m.deps.fetch = github(NEWEST_ON_MAIN).fetch
    expect(await doctor(f)).toEqual({
      code: 0,
      out: [
        HELD_LINE,
        "this machine\tkey\tgood\tin your system keychain",
        "this machine\tprofile\tgood\tverified, team list v2",
        "dev\treachable\tgood\ton this machine",
        "dev\tdocker\tnot checked",
        `dev\trunner\tgood\t${OWN}, on this machine`,
        "dev\tdisk\tnot checked",
        `No problems, ${HELD_WARNINGS}.`,
      ],
      err: [],
    })
  }, 60_000)

  test("at most four servers are checked at the same time, and the report keeps profile.json's order", async () => {
    const f = await fleet()
    const times = join(tempDir("times"), "times")
    const names: string[] = []
    for (let index = 0; index < 6; index++) {
      const name = `s${index}`
      const remote = await f.add(name, `deploy@192.0.2.${index + 1}`, {
        runnerPath: true,
      })
      names.push(name)
      // Each connection notes when it starts and ends, and takes a moment, so that what runs at the same time overlaps.
      f.route(
        remote.destination,
        script(
          `printf 'start\\n' >> "${times}"\nsleep 0.3\n"${remote.stand.path}" "$@"\ncode=$?\nprintf 'end\\n' >> "${times}"\nexit $code\n`
        )
      )
    }
    const done = await report(f)
    expect(done.servers.map((server) => server.name)).toEqual(names)
    let now = 0
    let most = 0
    for (const event of readFileSync(times, "utf8").trim().split("\n")) {
      now += event === "start" ? 1 : -1
      most = Math.max(most, now)
    }
    expect(most).toBeLessThanOrEqual(4)
    expect(most).toBeGreaterThanOrEqual(2)
  }, 120_000)
})
