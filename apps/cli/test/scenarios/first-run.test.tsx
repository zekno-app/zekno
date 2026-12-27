/**
 * The first run of zekno and adding a server: in the app, over SSH, and by the
 * commands; split by subject. This file: the first run with no team yet, the
 * runner on this machine, and a release with a dev version. Adding a server
 * over SSH is in first-run-ssh.test.tsx; SSH's questions in
 * first-run-questions.test.tsx; the two commands in
 * first-run-commands.test.tsx; what the screens say in first-run-words.test.tsx
 * and first-run-words-home.test.tsx.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { THIS_MACHINE } from "../../src/app/effects/add-server"
import { loadStart } from "../../src/app/effects/profile"
import { top } from "../../src/app/state/reading"
import { initialState, update } from "../../src/app/state/state"
import { openTeam, type OpDeps } from "../../src/cli/context"
import { NO_RELEASE } from "../../src/server/install/failures"
import { type RunnerRelease } from "../../src/version/runner-release"
import { megabytes } from "../../src/shared/sizes"
import { COMPOSE_V1, filesUnder, machine } from "../support/helpers"
import {
  releasedRunner,
  sshStandIn,
  standInServer,
  withSsh,
  type StandInServer,
} from "../support/stand-in-server"
import {
  closeOpened,
  SIZE,
  text,
  draw,
  words,
  lastLine,
  panel,
  fits,
  openApp,
  named,
  added,
  profileServers,
} from "./first-run-helpers"

afterEach(closeOpened)

describe("first run (board 'First run: no team yet')", () => {
  test("the logo, what zekno does, the three steps with the first current, the name question and where the key is kept", () => {
    const state = initialState({ kind: "no-team" }, SIZE)
    const typed = [..."ada"].reduce(
      (current, char) => update(current, text(char)).state,
      state
    )
    const screen = draw(typed)
    const lines = screen.split("\n")
    expect(lines[0]).toMatch(/^ welcome +pre-alpha, unaudited$/)
    expect(screen).toContain("▀▀▀█ ▄▀▀▄ █ ▄▀")
    expect(screen).toContain("Deploy to servers you own.")
    expect(screen).toContain(
      "Secrets are encrypted and deploys are signed on this machine."
    )
    expect(screen).toMatch(/1 Your key +2 A server +3 First deploy/)
    expect(screen).toContain("╭─ Create your signing key ─")
    expect(words(screen)).toContain(
      "Every deploy and every secret is signed with this key. Your servers refuse anything it did not sign."
    )
    expect(screen).toContain("? Your name › ada")
    expect(screen).toContain("Shown to teammates next to what you sign.")
    expect(screen).toContain(
      "The key goes into your system keychain. It is never written to a file."
    )
    expect(screen).toContain(
      "If you lose this machine's keychain, the key cannot be recovered."
    )
    expect(lastLine(screen)).toBe("enter create the key  esc quit")
    fits(screen, 100, 30)
    const small = draw(typed, 80, 24)
    fits(small, 80, 24)
    expect(small).toContain(
      "If you lose this machine's keychain, the key cannot be recovered."
    )
    // With a line about a failure below it, it still fits.
    fits(
      draw(
        update(typed, {
          type: "failed",
          notice: {
            tone: "error",
            text: "The system keychain is not available, so no signing key was created.",
          },
        }).state,
        80,
        24
      ),
      80,
      24
    )
  })

  test("the key is created through the same operation as `zekno init`, in the keychain only, and step 2 follows", async () => {
    const m = machine()
    const app = await named(m)
    expect(m.keyStore.size()).toBe(1)
    const team = await openTeam(m.deps)
    expect(team.profile.memberName).toBe("Ada")
    expect(app.state.team).toMatchObject({
      member: "Ada",
      version: 1,
      code: team.teamCode,
      servers: [],
    })
    expect(app.state.stack.map((screen) => screen.name)).toEqual([
      "home",
      "add-server",
    ])
    const screen = app.draw()
    expect(screen.split("\n")[2]).toMatch(
      /› add a server +✔ Your key +2 A server +3 First deploy/
    )
    expect(screen).toContain(team.teamCode)
    // The key is in no file of the profile folder.
    const secret = JSON.parse((await m.keyStore.get(team.profile.keyName))!)
      .secretKey as string
    for (const file of filesUnder(m.home))
      expect(file.content).not.toContain(secret)
    // And `zekno init` still refuses a second team.
    expect(await m.zekno("init", "--name", "Eve")).toBe(1)
    expect(m.lastErr()).toContain("A team already exists on this machine")
  })

  test("a keychain that refuses: the name can be tried again, and no profile is written", async () => {
    const m = machine()
    const deps: OpDeps = {
      ...m.deps,
      keyStore: {
        ...m.keyStore,
        set: async () => Promise.reject(new Error("denied")),
      },
    }
    const app = openApp(m, await loadStart(m.deps), undefined, deps)
    app.type("Ada")
    app.press({ kind: "enter" })
    await app.until(() => app.state.notice !== undefined, "the failure")
    expect(app.state.notice).toEqual({
      tone: "error",
      text: "The system keychain is not available, so no signing key was created.",
    })
    expect(top(app.state)).toEqual({
      name: "welcome",
      value: "Ada",
      creating: false,
    })
    expect(existsSync(join(m.home, "profile.json"))).toBe(false)
  })
})

describe("adding the runner on this machine, for trying zekno out", () => {
  test("from no profile to a connected local runner through the reducer and effects", async () => {
    const m = machine()
    const app = await named(m)
    const seen: string[] = []
    app.store.subscribe(() => seen.push(app.draw()))
    const finished = await added(app, THIS_MACHINE, "dev")
    expect(app.failures).toEqual([])
    expect(top(app.state)).toMatchObject({ name: "home", server: 0 })
    expect(app.state.team?.servers.map((server) => server.name)).toEqual([
      "dev",
    ])
    expect(app.state.adding).toMatchObject({
      local: true,
      running: false,
      steps: {
        connect: { state: "done" },
        set_up: { state: "done" },
        added: { state: "done" },
      },
    })
    // The code was read on the finished screen, so Home's line does not repeat it.
    expect(app.state.notice).toEqual({
      tone: "success",
      text: "Connected dev and added it to the signed team list.",
    })
    expect(profileServers(m)).toEqual([
      {
        name: "dev",
        serverId: expect.any(String),
        target: { kind: "local", home: join(m.home, "runner", "dev") },
      } as never,
    ])
    // The server code was shown with its sentence once setup had finished, and stayed, every step ticked, until enter.
    const code = app.state.adding?.serverCode
    expect(code).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4})+$/)
    const withCode = seen.find((screen) => screen.includes(code!))
    expect(panel(withCode!, "Server code")).toContain(
      `${code} Identifies this server's key. Teammates compare it before they trust the server.`
    )
    expect(withCode).toContain("Runner started on this machine")
    expect(panel(finished!, "Server code")).toContain(
      `${code} Identifies this server's key.`
    )
    for (const step of [
      "✔ Runner started on this machine",
      "✔ Runner set up for your team",
      "✔ Added dev to the signed team list",
    ])
      expect(finished).toContain(step)
    fits(finished!, 100, 30)
    // A deploy goes to it.
    m.compose(COMPOSE_V1)
    expect(await m.zekno("deploy", "--app", "web", "--server", "dev")).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// Installing a dev release (specs/005-runner-release, User Story 1)

describe("a release with a dev version, as a zekno built from dev carries it", () => {
  /** What a zekno built from dev holds: the dev version, and the stand-in release's checksum for x64. */
  function devRelease(server: StandInServer, docker: string): RunnerRelease {
    return {
      version: "0.1.0-dev.1",
      files: {
        "linux-x64": {
          sha256: server.release(releasedRunner(docker, "0.1.0-dev.1")),
        },
        "linux-arm64": { sha256: null },
      },
    }
  }

  test("zekno server add installs it over one connection, says so, and the server is in the team list", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    const server = standInServer()
    m.deps.release = devRelease(server, m.docker.path)
    const ssh = sshStandIn(server)
    await withSsh(ssh, async () => {
      expect(
        await m.zekno("server", "add", "prod", "--ssh", "deploy@example.test")
      ).toBe(0)
    })
    const sha = m.deps.release.files["linux-x64"].sha256
    expect(ssh.calls()).toEqual([
      `-o ServerAliveInterval=30 -- deploy@example.test sh -s -- add 0.1.0-dev.1 release x64 ${sha}`,
    ])
    expect(m.out).toContain(
      "Installed the runner 0.1.0-dev.1 at ~/.local/bin/zekno-runner. It matched the checksum this zekno holds."
    )
    expect(readFileSync(server.runnerPath, "utf8")).toBe(
      releasedRunner(m.docker.path, "0.1.0-dev.1")
    )
    expect(profileServers(m).map((entry) => entry.name)).toEqual(["prod"])
    const team = await openTeam(m.deps)
    expect(team.trust.servers.map((entry) => entry.name)).toEqual(["prod"])
  }, 60_000)

  test("the same from the app's add-server screen", async () => {
    const m = machine()
    const server = standInServer()
    m.deps.release = devRelease(server, m.docker.path)
    const ssh = sshStandIn(server)
    await withSsh(ssh, async () => {
      const app = await named(m)
      await added(app, "deploy@example.test", "prod")
      expect(app.failures).toEqual([])
      expect(top(app.state).name).toBe("home")
      const sha = m.deps.release!.files["linux-x64"].sha256
      expect(ssh.calls()).toEqual([
        `-o ServerAliveInterval=30 -- deploy@example.test sh -s -- add 0.1.0-dev.1 release x64 ${sha}`,
      ])
      expect(app.state.adding?.steps.runner).toEqual({
        state: "done",
        detail: `${megabytes(releasedRunner(m.docker.path, "0.1.0-dev.1").length)}, checksum verified`,
      })
      expect(app.state.team?.servers.map((entry) => entry.name)).toEqual([
        "prod",
      ])
    })
    expect(profileServers(m).map((entry) => entry.name)).toEqual(["prod"])
  }, 60_000)

  test("with no checksum for it, it says it has no published runner, and changes nothing (FR-007)", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    const server = standInServer()
    server.release(releasedRunner(m.docker.path, "0.1.0-dev.1"))
    m.deps.release = {
      version: "0.1.0-dev.1",
      files: { "linux-x64": { sha256: null }, "linux-arm64": { sha256: null } },
    }
    const profile = readFileSync(join(m.home, "profile.json"), "utf8")
    const ssh = sshStandIn(server)
    await withSsh(ssh, async () => {
      expect(
        await m.zekno("server", "add", "prod", "--ssh", "deploy@example.test")
      ).toBe(1)
    })
    expect(m.lastErr()).toBe(NO_RELEASE)
    expect(ssh.calls()).toEqual([
      "-o ServerAliveInterval=30 -- deploy@example.test sh -s -- add 0.1.0-dev.1 release",
    ])
    expect(readFileSync(join(m.home, "profile.json"), "utf8")).toBe(profile)
    expect(existsSync(server.runnerPath)).toBe(false)
    expect(server.calls("curl")).toEqual([])
  }, 60_000)
})
