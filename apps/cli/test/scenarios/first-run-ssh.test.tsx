/**
 * The first run of zekno and adding a server: in the app, over SSH, and by the
 * commands; split by subject. This file: adding a server over SSH in the app.
 * The rest is in first-run.test.tsx, first-run-questions.test.tsx,
 * first-run-commands.test.tsx, first-run-words.test.tsx and
 * first-run-words-home.test.tsx.
 */
import { afterEach, describe, expect, test } from "bun:test"
import {
  createTeam as startTeam,
  createSigner,
  generateMemberKeyPair,
} from "@workspace/core"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { runner } from "../../../runner/test/support/helpers"
import { top } from "../../src/app/state/reading"
import { initialState, update } from "../../src/app/state/state"
import type { State } from "../../src/app/state/types"
import { openTeam } from "../../src/cli/context"
import { RUNNER_PATHS } from "../../src/server/install/checks"
import { RUNNER_RELEASE } from "../../src/version/runner-release"
import { megabytes } from "../../src/shared/sizes"
import { COMPOSE_V1, filesUnder, machine } from "../support/helpers"
import {
  olderRunner,
  realRunner,
  sshStandIn,
  standInServer,
  withSsh,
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
  OWN,
  releaseOf,
  named,
  added,
  profileServers,
} from "./first-run-helpers"

afterEach(closeOpened)

describe("adding a server over SSH (board 'Add a server')", () => {
  test("from no profile to Home: each step with what was found, the runner installed and checked, and one connection for all of it", async () => {
    const m = machine()
    const server = standInServer()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    const ssh = sshStandIn(server)
    await withSsh(ssh, async () => {
      const app = await named(m)
      const seen: State[] = []
      app.store.subscribe(() => seen.push(app.state))
      await added(app, "deploy@203.0.113.7", "prod")
      expect(app.failures).toEqual([])
      expect(top(app.state).name).toBe("home")
      const steps = app.state.adding!.steps
      expect(steps.connect?.detail).toMatch(/^\d+\.\ds$/)
      expect(steps.docker).toEqual({ state: "done", detail: "v2.40.3" })
      expect(steps.runner).toEqual({
        state: "done",
        detail: `${megabytes(realRunner(m.docker.path).length)}, checksum verified`,
      })
      expect(steps.set_up?.state).toBe("done")
      expect(steps.added?.state).toBe("done")
      // The installer's connection became the session: one SSH connection in all.
      expect(ssh.calls()).toEqual([
        `-o ServerAliveInterval=30 -- deploy@203.0.113.7 sh -s -- add ${OWN} release x64 ${m.deps.release!.files["linux-x64"].sha256}`,
      ])
      expect(profileServers(m)[0]?.target).toEqual({
        kind: "ssh",
        destination: "deploy@203.0.113.7",
        runnerPath: RUNNER_PATHS.user,
      })
      expect(server.mode(server.runnerPath)).toBe(0o755)
      expect(app.state.team?.servers[0]).toMatchObject({
        name: "prod",
        reachable: true,
        runner: { version: OWN, relation: "same", missing: "nothing" },
      })

      // The board, drawn as it was while the runner was being set up.
      const settingUp = seen.find(
        (state) => state.adding?.steps.runner && !state.adding.steps.set_up
      )!
      const screen = draw(settingUp)
      expect(screen.split("\n")[2]).toMatch(
        /› add a server +✔ Your key +2 A server +3 First deploy$/
      )
      expect(screen).toMatch(/✔ SSH destination +deploy@203\.0\.113\.7/)
      expect(screen).toMatch(/✔ Name it +prod/)
      expect(screen).toMatch(/✔ Connected over SSH +\d+\.\ds/)
      expect(screen).toMatch(/✔ Docker with Compose found +v2\.40\.3/)
      expect(screen).toMatch(/✔ Runner installed +\d+ MB, checksum verified/)
      expect(screen).toMatch(/[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏] Setting the runner up for your team/)
      expect(screen).toContain("○ Add prod to the signed team list")
      expect(words(screen)).toContain(
        "You do not need to log in to the server. The runner is downloaded by the server itself and checked before it is installed."
      )
      expect(panel(screen, "Team code")).toContain(
        `${(await openTeam(m.deps)).teamCode} Identifies your team. A server checks it before it agrees to obey your team.`
      )
      expect(panel(screen, "Server code")).toContain(
        "Appears when setup finishes. Identifies this server's key. Teammates compare it before they trust the server."
      )
      expect(lastLine(screen)).toBe("o show details  esc cancel")
      fits(screen, 100, 30)
      fits(
        draw(
          update(settingUp, { type: "resize", columns: 80, rows: 24 }).state,
          80,
          24
        ),
        80,
        24
      )

      // A deploy then reaches the runner where the installer put it, over one connection.
      m.compose(COMPOSE_V1)
      expect(await m.zekno("deploy", "--app", "web", "--server", "prod")).toBe(
        0
      )
      expect(ssh.calls().at(-1)).toBe(
        `-o ServerAliveInterval=30 -- deploy@203.0.113.7 ${RUNNER_PATHS.user} session`
      )
    })
  }, 60_000)

  test("o shows what the server printed, cleaned; a step that fails is marked and the details can be fixed", async () => {
    const m = machine()
    const server = standInServer()
    server.noCompose()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    await withSsh(sshStandIn(server), async () => {
      const app = await named(m)
      await added(app, "deploy@203.0.113.7", "prod")
      expect(app.state.notice).toEqual({
        tone: "error",
        text: "Docker with Compose was not found on the server. Install Docker with its Compose plugin there, then try again.",
      })
      expect(top(app.state)).toMatchObject({
        name: "add-server",
        step: "destination",
        destination: "deploy@203.0.113.7",
        serverName: "prod",
      })
      expect(app.state.adding?.steps).toEqual({
        connect: { state: "done", detail: expect.any(String) },
        docker: { state: "failed" },
      } as never)
      const screen = app.draw()
      expect(screen).toContain("✖ Find Docker with Compose")
      expect(profileServers(m)).toEqual([])
    })

    // What the server prints on standard error is kept, cleaned, and shown on `o`.
    const lines = update(
      update(initialState({ kind: "no-team" }, SIZE), {
        type: "add-started",
        destination: "d@h",
        name: "prod",
        local: false,
      }).state,
      { type: "add-line", line: "curl: (6) Could not resolve host" }
    ).state
    const working: State = {
      ...lines,
      stack: [
        {
          name: "add-server",
          step: "working",
          destination: "d@h",
          serverName: "prod",
          output: false,
        },
      ],
    }
    const shown = draw(update(working, text("o")).state)
    expect(shown).toContain("╭─ Details ─")
    expect(shown).toContain("curl: (6) Could not resolve host")
    expect(lastLine(shown)).toBe("o hide details  esc cancel")
  })

  test("a runner set up for this team by an earlier attempt is carried on from, and nothing is downloaded", async () => {
    const m = machine()
    const server = standInServer()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    server.installed(realRunner(m.docker.path))
    await withSsh(sshStandIn(server), async () => {
      const app = await named(m)
      // An earlier attempt got as far as setup, then stopped.
      const team = await openTeam(m.deps)
      expect(
        (
          await runner(server.folder, m.docker.path, "setup", {
            founding: team.profile.rosters[0],
            teamCode: team.teamCode,
          })
        ).code
      ).toBe(0)
      await added(app, "deploy@203.0.113.7", "prod")
      expect(app.failures).toEqual([])
      expect(top(app.state).name).toBe("home")
      expect(app.state.adding?.steps.runner).toEqual({
        state: "done",
        detail: `version ${OWN}`,
        found: true,
      })
      expect(app.state.adding?.steps.set_up).toEqual({
        state: "done",
        detail: "carried on from an earlier attempt",
      })
      expect(server.calls("curl")).toEqual([])
      expect(profileServers(m).map((entry) => entry.name)).toEqual(["prod"])
    })
  }, 60_000)

  test("a runner of another team stops it, and nothing is changed here or there", async () => {
    const m = machine()
    const server = standInServer()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    server.installed(realRunner(m.docker.path))
    const signer = createSigner(generateMemberKeyPair().secretKey)
    const other = await startTeam({ founderName: "Eve", signer })
    signer.destroy()
    expect(
      (
        await runner(server.folder, m.docker.path, "setup", {
          founding: other.envelope,
          teamCode: other.confirmationCode,
        })
      ).code
    ).toBe(0)
    const before = filesUnder(server.folder)
    await withSsh(sshStandIn(server), async () => {
      const app = await named(m)
      const profile = readFileSync(join(m.home, "profile.json"), "utf8")
      await added(app, "deploy@203.0.113.7", "prod")
      expect(app.state.notice).toEqual({
        tone: "error",
        text: "The runner on that server already belongs to a team. It is not overwritten.",
      })
      expect(readFileSync(join(m.home, "profile.json"), "utf8")).toBe(profile)
      expect(filesUnder(server.folder)).toEqual(before)
      expect(server.calls("curl")).toEqual([])
    })
  }, 60_000)

  test("an older runner is reported and used as it is: never updated unasked; u asks, and only then is it updated", async () => {
    const m = machine()
    const server = standInServer()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    const older = olderRunner(m.docker.path)
    server.installed(older)
    const ssh = sshStandIn(server)
    await withSsh(ssh, async () => {
      const app = await named(m)
      await added(app, "deploy@203.0.113.7", "prod")
      expect(app.failures).toEqual([])
      expect(top(app.state).name).toBe("home")
      expect(app.state.adding?.steps.runner).toEqual({
        state: "done",
        detail: "no version reported, out of date",
        found: true,
      })
      expect(app.state.notice?.tone).toBe("warning")
      expect(app.state.notice?.text).toContain(
        "Its runner is older than this zekno: deploys work, and u updates it."
      )
      // Nothing was downloaded and the runner is as it was.
      expect(server.calls("curl")).toEqual([])
      expect(readFileSync(server.runnerPath, "utf8")).toBe(older)
      // Home says so beside the server, and offers u.
      expect(app.state.team?.servers[0]).toMatchObject({
        name: "prod",
        reachable: true,
        runner: { relation: "older", missing: "state and logs" },
      })
      const home = app.draw()
      expect(home).toMatch(/❯ prod +│/)
      expect(home).toMatch(/│ {3}! older runner +│/)
      expect(lastLine(home)).toBe(
        "↑↓ move  ←→ pane  enter open  a add  u update runner  ? help  q quit"
      )

      // u asks first, as on the board; esc leaves it alone.
      app.type("u")
      const asked = app.draw()
      expect(asked).toContain("╭─ The runner on prod is out of date ─")
      expect(asked).toMatch(/on prod +no version reported/)
      // The question names the version this build of zekno carries.
      expect(asked).toContain(`this zekno    ${RUNNER_RELEASE.version}`)
      expect(words(asked)).toContain(
        "Deploys still work. Running state and logs need the newer runner."
      )
      expect(words(asked)).toContain(
        "Updating downloads the runner on prod and checks it before it replaces the old one. Your apps keep running."
      )
      expect(lastLine(asked)).toBe("u update now  esc later")
      app.press({ kind: "escape" })
      expect(app.state.question).toBeUndefined()
      expect(readFileSync(server.runnerPath, "utf8")).toBe(older)

      // u, u: updated by the same verified route, then asked again.
      app.type("u")
      app.type("u")
      await app.until(
        () => app.state.team?.servers[0]?.runner?.relation === "same",
        "the runner to be updated"
      )
      expect(readFileSync(server.runnerPath, "utf8")).toBe(
        realRunner(m.docker.path)
      )
      expect(server.calls("curl")).toHaveLength(1)
      expect(app.draw()).toMatch(/❯ prod +●/)
      expect(app.failures).toEqual([])
    })
  }, 60_000)
})
