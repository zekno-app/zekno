/**
 * The first run of zekno and adding a server: in the app, over SSH, and by the
 * commands; split by subject. This file: `zekno server add --ssh` and `zekno
 * server update`. The rest is in first-run.test.tsx, first-run-ssh.test.tsx,
 * first-run-questions.test.tsx, first-run-words.test.tsx and
 * first-run-words-home.test.tsx.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { compareRunnerVersions, RUNNER_PROTOCOL } from "@workspace/core"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { olderState } from "../../../runner/test/support/deploy-v2"
import { loadStart } from "../../src/app/effects/profile"
import type { AppEvent } from "../../src/app/state/events"
import { RUNNER_PATHS } from "../../src/server/install/checks"
import { NO_RELEASE } from "../../src/server/install/failures"
import { RUNNER_RELEASE } from "../../src/version/runner-release"
import { plainUi } from "../../src/ui/plain/plain"
import { yesOrNo } from "../../src/ui/ink/yes-or-no"
import { ORDERED_VERSIONS } from "../../../../packages/core/test/fixtures/versions"
import { COMPOSE_V1, filesUnder, machine } from "../support/helpers"
import {
  olderRunner,
  realRunner,
  releasedRunner,
  reportingRunner,
  sha256,
  sshStandIn,
  standInServer,
  withSsh,
} from "../support/stand-in-server"
import {
  closeOpened,
  lastLine,
  OWN,
  releaseOf,
  openApp,
  named,
  added,
  profileServers,
} from "./first-run-helpers"

// ---------------------------------------------------------------------------
// The single commands

afterEach(closeOpened)

describe("`zekno server add --ssh` and `zekno server update`", () => {
  test("server add installs from a release, and says where; a second team server finds it there", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    const server = standInServer()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    const ssh = sshStandIn(server)
    await withSsh(ssh, async () => {
      expect(
        await m.zekno("server", "add", "prod", "--ssh", "deploy@example.test")
      ).toBe(0)
    })
    expect(m.out).toContain(
      `Installed the runner ${OWN} at ${RUNNER_PATHS.user}. It matched the checksum this zekno holds.`
    )
    expect(m.out).toContain('Connected "prod" and added it to the team list.')
    expect(m.err).toEqual([])
    expect(ssh.calls()).toHaveLength(1)
  }, 60_000)

  test("with no published checksum and no runner there, it stops with that sentence, and changes nothing", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    const server = standInServer()
    server.release(realRunner(m.docker.path))
    m.deps.release = {
      version: RUNNER_RELEASE.version,
      files: { "linux-x64": { sha256: null }, "linux-arm64": { sha256: null } },
    }
    await withSsh(sshStandIn(server), async () => {
      expect(
        await m.zekno("server", "add", "prod", "--ssh", "deploy@example.test")
      ).toBe(1)
    })
    expect(m.lastErr()).toBe(NO_RELEASE)
    expect(profileServers(m)).toEqual([])
    expect(existsSync(server.runnerPath)).toBe(false)
    expect(server.calls("curl")).toEqual([])
  }, 60_000)

  test("--runner-file sends a local runner and checks it on arrival; a runner path installs nothing", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    const server = standInServer()
    const file = join(m.project, "zekno-runner-linux-x64")
    await Bun.write(file, realRunner(m.docker.path))
    // The version the file sent answers with; no checksum is needed for it.
    m.deps.release = {
      version: OWN,
      files: { "linux-x64": { sha256: null }, "linux-arm64": { sha256: null } },
    }
    const ssh = sshStandIn(server)
    await withSsh(ssh, async () => {
      expect(
        await m.zekno(
          "server",
          "add",
          "prod",
          "--ssh",
          "deploy@example.test",
          "--runner-file",
          file
        )
      ).toBe(0)
    })
    expect(m.out).toContain(
      `Installed the runner ${OWN} at ${RUNNER_PATHS.user}. It matched the file this zekno sent.`
    )
    expect(readFileSync(server.runnerPath, "utf8")).toBe(
      realRunner(m.docker.path)
    )
    // The file went on the installer's connection; the session needed a second.
    expect(ssh.calls()).toEqual([
      `-o ServerAliveInterval=30 -- deploy@example.test sh -s -- add ${OWN} file ${sha256(realRunner(m.docker.path))}`,
      `-o ServerAliveInterval=30 -- deploy@example.test ${RUNNER_PATHS.user} session`,
    ])
    expect(server.calls("curl")).toEqual([])
    // --runner-file goes with --ssh only, and not with --runner-path.
    expect(
      await m.zekno("server", "add", "x", "--local", "--runner-file", file)
    ).toBe(2)
    expect(
      await m.zekno(
        "server",
        "add",
        "x",
        "--ssh",
        "a@b",
        "--runner-path",
        "zekno-runner",
        "--runner-file",
        file
      )
    ).toBe(2)
    expect(
      await m.zekno(
        "server",
        "add",
        "x",
        "--ssh",
        "a@b",
        "--runner-file",
        join(m.project, "missing")
      )
    ).toBe(1)
    expect(m.lastErr()).toBe("There is no runner file at that path.")
  }, 60_000)

  test("server update asks at a terminal, needs --yes without one, and never updates unasked", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    const server = standInServer()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    const older = olderRunner(m.docker.path)
    server.installed(older)
    const ssh = sshStandIn(server)
    // An older runner is said exactly once on standard error, by server add and by status, also with --json.
    const said = (from: number) =>
      m.err.slice(from).filter((line) => line.startsWith("The runner on prod "))
    const w1 = `The runner on prod does not report its version, so it is older than this zekno's ${OWN}. Deploys still work. Running state and logs need the newer runner: run \`zekno server update prod\`.`
    await withSsh(ssh, async () => {
      let from = m.err.length
      expect(
        await m.zekno("server", "add", "prod", "--ssh", "deploy@example.test")
      ).toBe(0)
      expect(m.out).toContain(
        `Using the runner already at ${RUNNER_PATHS.user}.`
      )
      expect(said(from)).toEqual([w1])
      from = m.err.length
      expect(await m.zekno("status", "--server", "prod")).toBe(0)
      expect(said(from)).toEqual([w1])
      from = m.err.length
      const out = m.out.length
      expect(await m.zekno("status", "--server", "prod", "--json")).toBe(0)
      expect(m.out.slice(out).join("\n")).not.toContain("older")
      expect(said(from)).toEqual([w1])

      // No terminal: it never asks, and names --yes.
      expect(await m.zekno("server", "update", "prod")).toBe(1)
      expect(m.lastErr()).toBe(
        "There is no terminal to ask on. Add `--yes` to update the runner on prod."
      )
      // At a terminal: no is no.
      const questions: string[] = []
      const plain = m.deps.ui
      m.deps.ui = {
        ...plain,
        confirm: async (question) => (questions.push(question), false),
      }
      expect(await m.zekno("server", "update", "prod")).toBe(0)
      expect(questions).toEqual([
        `Replace the runner on prod with version ${OWN}? The server downloads it and checks it before it replaces the old one.`,
      ])
      expect(m.lastOut()).toBe("Nothing was changed.")
      expect(readFileSync(server.runnerPath, "utf8")).toBe(older)
      expect(server.calls("curl")).toEqual([])
      // Yes, at a terminal.
      m.deps.ui = { ...plain, confirm: async () => true }
      expect(await m.zekno("server", "update", "prod")).toBe(0)
      expect(m.lastOut()).toBe(
        `Updated the runner on prod to ${OWN}. It matched the checksum this zekno holds.`
      )
      expect(readFileSync(server.runnerPath, "utf8")).toBe(
        realRunner(m.docker.path)
      )
      m.deps.ui = plain
      // --yes without a terminal; already up to date, nothing is downloaded again.
      expect(await m.zekno("server", "update", "prod", "--yes")).toBe(0)
      expect(m.lastOut()).toBe(
        `The runner on prod already has version ${OWN}. Nothing was changed.`
      )
      expect(server.calls("curl")).toHaveLength(1)
      // And it answers as the same server, now with sessions, at this zekno's version: nothing more is said.
      from = m.err.length
      expect(await m.zekno("status", "--server", "prod")).toBe(0)
      expect(m.err.slice(from)).toEqual([])
    })
    // A runner on this machine is not updated this way.
    expect(await m.zekno("server", "add", "dev", "--local")).toBe(0)
    expect(await m.zekno("server", "update", "dev", "--yes")).toBe(1)
    expect(m.lastErr()).toBe(
      "dev is a runner on this machine. It comes with zekno itself, so there is nothing to update."
    )

    // The runner's path in the profile file is not signed. An update replaces only a file named
    // zekno-runner, so an edited profile cannot point it at another program on the server: it is
    // refused before anything is asked or sent.
    const profilePath = join(m.deps.home, "profile.json")
    const profile = JSON.parse(readFileSync(profilePath, "utf8")) as {
      servers: { name: string; target: { runnerPath?: string } }[]
    }
    profile.servers.find(
      (server) => server.name === "prod"
    )!.target.runnerPath = "/usr/sbin/sshd"
    writeFileSync(profilePath, JSON.stringify(profile))
    const calls = ssh.calls().length
    const asked: string[] = []
    m.deps.ui = {
      ...m.deps.ui,
      confirm: async (question) => (asked.push(question), true),
    }
    await withSsh(ssh, async () => {
      expect(await m.zekno("server", "update", "prod", "--yes")).toBe(1)
      expect(await m.zekno("server", "update", "prod")).toBe(1)
    })
    expect(m.lastErr()).toBe(
      "zekno only replaces a runner whose file is named zekno-runner. The runner for prod is at /usr/sbin/sshd. Replace that one by hand."
    )
    expect(asked).toEqual([])
    expect(ssh.calls()).toHaveLength(calls)
  }, 90_000)

  test("server add and status say W2 to W5 of contracts/versions.md, with D1 or D2, once on standard error, by the version and protocol the runner reports; nothing for the same", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    const server = standInServer()
    const P = RUNNER_PROTOCOL
    const carrying = (version: string) =>
      (m.deps.release = {
        version,
        files: {
          "linux-x64": { sha256: null },
          "linux-arm64": { sha256: null },
        },
      })
    const said = (from: number) =>
      m.err.slice(from).filter((line) => line.startsWith("The runner on prod "))
    const update = "run `zekno server update prod`."
    await withSsh(sshStandIn(server), async () => {
      // A zekno built from dev on a server that runs the prod release of the same numbers: W4, then D2.
      const w4 =
        "The runner on prod is version 0.1.0, newer than this zekno's 0.1.0-dev.2. It works with this zekno. Update zekno to match it; `zekno server update` never replaces a newer runner. This zekno carries a development release."
      server.installed(reportingRunner(m.docker.path, "0.1.0", P))
      carrying("0.1.0-dev.2")
      let from = m.err.length
      expect(
        await m.zekno("server", "add", "prod", "--ssh", "deploy@example.test")
      ).toBe(0)
      expect(said(from)).toEqual([w4])
      from = m.err.length
      expect(await m.zekno("status", "--server", "prod")).toBe(0)
      expect(said(from)).toEqual([w4])

      for (const [runner, protocol, carried, sentence] of [
        // A zekno built from main on a server that runs the dev release: W2, then D1.
        [
          "0.1.0-dev.1",
          P,
          "0.1.0",
          `The runner on prod is version 0.1.0-dev.1, older than this zekno's 0.1.0. Everything works with it. To bring it to 0.1.0, ${update} Version 0.1.0-dev.1 is a development release.`,
        ],
        [
          "0.1.0",
          P - 1,
          "0.2.0",
          `The runner on prod is version 0.1.0, older than this zekno's 0.2.0. Deploys still work. Some of what this zekno does needs the newer runner: ${update}`,
        ],
        [
          "0.2.0",
          P + 1,
          "0.1.0",
          "The runner on prod is version 0.2.0, newer than this zekno's 0.1.0, and speaks a newer protocol. Update zekno before you deploy to prod.",
        ],
        ["0.1.0", P, "0.1.0", undefined],
      ] as const) {
        server.installed(reportingRunner(m.docker.path, runner, protocol))
        carrying(carried)
        from = m.err.length
        expect(await m.zekno("status", "--server", "prod")).toBe(0)
        expect({ runner, protocol, carried, said: said(from) }).toEqual({
          runner,
          protocol,
          carried,
          said: sentence === undefined ? [] : [sentence],
        })
      }
    })
  }, 90_000)

  test("in the app, a newer runner: adding it says so once, and in a later run its notice comes once however often it is read", async () => {
    const m = machine()
    const server = standInServer()
    server.installed(reportingRunner(m.docker.path, "0.1.0", RUNNER_PROTOCOL))
    m.deps.release = {
      version: "0.1.0-dev.2",
      files: { "linux-x64": { sha256: null }, "linux-arm64": { sha256: null } },
    }
    const W4 =
      "The runner on prod is version 0.1.0, newer than this zekno's 0.1.0-dev.2. It works with this zekno. Update zekno to match it; `zekno server update` never replaces a newer runner. This zekno carries a development release."
    const notices = (events: AppEvent[]) =>
      events.flatMap((event) => (event.type === "notice" ? [event.notice] : []))
    await withSsh(sshStandIn(server), async () => {
      const app = await named(m)
      await added(app, "deploy@203.0.113.7", "prod")
      expect(app.failures).toEqual([])
      expect(app.state.adding?.steps.runner).toEqual({
        state: "done",
        detail: "version 0.1.0, newer than this zekno",
        found: true,
      })
      expect(app.state.notice).toEqual({
        tone: "warning",
        text: "Connected prod. Its runner is newer than this zekno: update zekno to match it.",
      })
      // The kept session's first read does not say it again.
      await app.until(
        () => app.events.some((event) => event.type === "app-states"),
        "the first read of prod"
      )
      expect(notices(app.events)).toEqual([])
      expect(app.state.team?.servers[0]?.runner).toEqual({
        version: "0.1.0",
        relation: "newer",
        missing: "nothing",
      })
      expect(app.draw()).toMatch(/│ {3}! newer runner +│/)
      expect(lastLine(app.draw())).not.toContain("u update runner")
      app.type("u")
      expect(app.state.question).toBeUndefined()
      await app.effects.close()

      // The next time the app runs: once, at the first read, and not at the next.
      const again = openApp(m, await loadStart(m.deps))
      await again.effects.checkServers()
      await again.effects.checkServers()
      expect(again.failures).toEqual([])
      expect(notices(again.events)).toEqual([{ tone: "warning", text: W4 }])
      expect(again.state.notice).toEqual({ tone: "warning", text: W4 })
    })
  }, 60_000)

  test("server update replaces an older runner and leaves every file of its folder, and their modes, as they were; a newer runner is not touched", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    m.compose(COMPOSE_V1)
    const server = standInServer()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    server.installed(olderRunner(m.docker.path))
    const ssh = sshStandIn(server)
    const where = ["--app", "web", "--server", "prod"]
    await withSsh(ssh, async () => {
      expect(
        await m.zekno("server", "add", "prod", "--ssh", "deploy@example.test")
      ).toBe(0)
      // The older runner holds a team, a deploy and a secret, in a state from before version 2 (research R23 (c)).
      olderState(server.folder, { web: 1 })
      m.typing("hello")
      expect(await m.zekno("secret", "set", "GREETING", ...where)).toBe(0)
      expect(await m.zekno("deploy", ...where)).toBe(0)
      const folder = filesUnder(server.folder)
      expect(folder.length).toBeGreaterThan(0)
      const folderMode = server.mode(server.folder)

      expect(await m.zekno("server", "update", "prod", "--yes")).toBe(0)
      expect(m.lastOut()).toBe(
        `Updated the runner on prod to ${OWN}. It matched the checksum this zekno holds.`
      )
      expect(readFileSync(server.runnerPath, "utf8")).toBe(
        realRunner(m.docker.path)
      )
      expect(filesUnder(server.folder)).toEqual(folder)
      expect(server.mode(server.folder)).toBe(folderMode)
      expect(server.leftovers()).toEqual([])

      // A zekno that carries an older version than the runner there now: the runner is newer, and nothing is changed.
      const older = ORDERED_VERSIONS.filter(
        (version) => compareRunnerVersions(version, OWN) < 0
      ).at(-1)!
      m.deps.release = {
        version: older,
        files: {
          "linux-x64": {
            sha256: server.release(releasedRunner(m.docker.path, older)),
          },
          "linux-arm64": { sha256: null },
        },
      }
      const downloads = server.calls("curl").length
      expect(await m.zekno("server", "update", "prod", "--yes")).toBe(1)
      expect(m.lastErr()).toBe(
        `The runner on prod is newer than the ${older} this zekno carries, so it was left as it is. Update zekno instead.`
      )
      expect(readFileSync(server.runnerPath, "utf8")).toBe(
        realRunner(m.docker.path)
      )
      expect(server.mode(server.runnerPath)).toBe(0o755)
      expect(filesUnder(server.folder)).toEqual(folder)
      expect(server.calls("curl")).toHaveLength(downloads)
      expect(server.leftovers()).toEqual([])
    })
  }, 90_000)

  test("a yes-or-no question at a terminal is no unless y", () => {
    expect(yesOrNo("y", {})).toBe(true)
    expect(yesOrNo("Y", {})).toBe(true)
    expect(yesOrNo("n", {})).toBe(false)
    expect(yesOrNo("", { return: true })).toBe(false)
    expect(yesOrNo("", { escape: true })).toBe(false)
    expect(yesOrNo("c", { ctrl: true })).toBe(false)
    expect(yesOrNo("x", {})).toBeUndefined()
    expect(yesOrNo("yes", {})).toBeUndefined()
    const plain = plainUi(
      () => {},
      () => {}
    )
    expect(
      plain.confirm("Sure?", "There is no terminal to ask on.")
    ).rejects.toThrow("There is no terminal to ask on.")
  })
})
