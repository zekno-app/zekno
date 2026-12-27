/**
 * The first run of zekno and adding a server: in the app, over SSH, and by the
 * commands; split by subject. This file: SSH's questions inside the app. The
 * rest is in first-run.test.tsx, first-run-ssh.test.tsx,
 * first-run-commands.test.tsx, first-run-words.test.tsx and
 * first-run-words-home.test.tsx.
 */
import { afterEach, describe, expect, test } from "bun:test"

import { loadStart } from "../../src/app/effects/profile"
import { needsAnswer } from "../../src/app/effects/servers"
import {
  handOverNote,
  needsAnswers,
  oneAtATime,
  type Terminal,
} from "../../src/app/hand-over"
import type { AppEvent } from "../../src/app/state/events"
import { top } from "../../src/app/state/reading"
import { RUNNER_PATHS } from "../../src/server/install/checks"
import { machine } from "../support/helpers"
import {
  realRunner,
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
  type Machine,
  type App,
} from "./first-run-helpers"

afterEach(closeOpened)

describe("SSH questions inside the app (research R10)", () => {
  test("whether SSH would have asked: only SSH's own failure, before any answer, for a password or a host key", () => {
    const ask = (exitCode: number, lines: string[], answered = false) =>
      needsAnswers({ exitCode, answered, lines })
    expect(
      ask(255, ["deploy@host: Permission denied (publickey,password)."])
    ).toBe(true)
    expect(ask(255, ["deploy@host: Permission denied (publickey)."])).toBe(true)
    expect(ask(255, ["Host key verification failed."])).toBe(true)
    expect(
      ask(255, ["ssh: connect to host host port 22: Connection refused"])
    ).toBe(false)
    expect(
      ask(255, [
        "ssh: Could not resolve hostname nowhere: nodename nor servname provided",
      ])
    ).toBe(false)
    expect(ask(255, [])).toBe(false)
    expect(ask(1, ["deploy@host: Permission denied (publickey)."])).toBe(false)
    expect(ask(2, ["Host key verification failed."])).toBe(false)
    expect(
      ask(255, ["deploy@host: Permission denied (publickey)."], true)
    ).toBe(false)
    // A banner before SSH's closing line changes nothing: the last line is what counts.
    expect(
      ask(255, [
        "Welcome to prod.",
        "",
        "deploy@host: Permission denied (publickey,password).",
        "",
      ])
    ).toBe(true)
    // The words in what a remote command wrote are not SSH's line, so its request is never sent a second time.
    expect(ask(255, ["sh: ./build.sh: Permission denied"])).toBe(false)
    expect(
      ask(255, [
        "permission denied while trying to connect to the Docker daemon socket",
      ])
    ).toBe(false)
    expect(ask(255, ["Permission denied"])).toBe(false)
    expect(
      ask(255, [
        "deploy@host: Permission denied (publickey).",
        "Error response from daemon: no such container",
      ])
    ).toBe(false)
    expect(
      ask(255, ["Host key verification failed. Or so this line says."])
    ).toBe(false)
    // A long banner first: the last line still decides.
    expect(
      ask(255, [
        ...Array.from({ length: 200 }, () => "banner"),
        "deploy@host: Permission denied (publickey).",
      ])
    ).toBe(true)
    expect(handOverNote("deploy@203.0.113.7")).toBe(
      "SSH needs an answer to reach deploy@203.0.113.7. zekno carries on once it is connected."
    )
  })

  test("batch mode first; when SSH would ask, the terminal is handed over, the request sent again, and taken back at the runner's first answer", async () => {
    const m = machine()
    const server = standInServer()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    const ssh = sshStandIn(server)
    ssh.ask()
    const timeline: string[] = []
    const terminal: Terminal = {
      async suspend(note) {
        timeline.push(`suspend ${note}`)
        return async () => void timeline.push("resume")
      },
    }
    await withSsh(ssh, async () => {
      const app = await named(m, terminal)
      let connected = false
      app.store.subscribe(() => {
        if (app.state.adding?.steps.connect && !connected) {
          connected = true
          timeline.push("connected")
        }
      })
      await added(app, "deploy@203.0.113.7", "prod")
      expect(app.failures).toEqual([])
      expect(top(app.state).name).toBe("home")
      // Asked once in batch mode, which failed; then once without, which went on to the session.
      const install = `deploy@203.0.113.7 sh -s -- add ${OWN} release x64 ${m.deps.release!.files["linux-x64"].sha256}`
      expect(ssh.calls()).toEqual([
        `-o ServerAliveInterval=30 -o BatchMode=yes -- ${install}`,
        `-o ServerAliveInterval=30 -- ${install}`,
      ])
      expect(timeline).toEqual([
        `suspend ${handOverNote("deploy@203.0.113.7")}`,
        "resume",
        "connected",
      ])

      // Home's check of each server goes the same way.
      timeline.length = 0
      await app.effects.checkServers()
      expect(ssh.calls().slice(-2)).toEqual([
        `-o ServerAliveInterval=30 -o BatchMode=yes -- deploy@203.0.113.7 ${RUNNER_PATHS.user} session`,
        `-o ServerAliveInterval=30 -- deploy@203.0.113.7 ${RUNNER_PATHS.user} session`,
      ])
      expect(timeline).toEqual([
        `suspend ${handOverNote("deploy@203.0.113.7")}`,
        "resume",
      ])
      expect(app.state.team?.servers[0]?.reachable).toBe(true)
    })
  }, 60_000)

  test("with a key that needs nothing typed, the terminal is never handed over", async () => {
    const m = machine()
    const server = standInServer()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    const ssh = sshStandIn(server)
    const suspended: string[] = []
    await withSsh(ssh, async () => {
      const app = await named(m, {
        suspend: async (note) => (suspended.push(note), async () => {}),
      })
      await added(app, "deploy@203.0.113.7", "prod")
      expect(top(app.state).name).toBe("home")
    })
    expect(suspended).toEqual([])
    expect(ssh.calls()).toHaveLength(1)
    expect(ssh.calls()[0]).toStartWith(
      "-o ServerAliveInterval=30 -o BatchMode=yes -- deploy@203.0.113.7 sh -s -- add"
    )
  }, 60_000)

  /** A stand-in server reached over the stand-in `ssh`, added from the app with a key that needs nothing typed; that app is closed again. */
  async function addedEarlier(m: Machine) {
    const server = standInServer()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    const ssh = sshStandIn(server)
    await withSsh(ssh, async () => {
      const first = await named(m)
      await added(first, "deploy@203.0.113.7", "prod")
      await first.effects.close()
    })
    return ssh
  }
  const SESSION = `deploy@203.0.113.7 ${RUNNER_PATHS.user} session`
  /** A terminal that notes each hand-over, and gives the terminal back at once. */
  const noting = (suspended: string[]): Terminal => ({
    suspend: async (note) => (suspended.push(note), async () => {}),
  })
  const count = (app: App, type: AppEvent["type"]) =>
    app.events.filter((event) => event.type === type).length
  /** One tick, and the read it starts over the kept session. */
  async function tick(app: App) {
    const before = count(app, "app-states")
    app.store.dispatch({ type: "tick" })
    await app.until(() => count(app, "app-states") > before, "a read")
  }

  test("SSH's question not answered: the server needs an answer, and nothing connects in the background; enter hands over again, and once answered the session is kept", async () => {
    const m = machine()
    const ssh = await addedEarlier(m)
    // SSH now needs a password, and the question it asks on the terminal handed over is not answered.
    ssh.ask()
    ssh.unanswered()
    const suspended: string[] = []
    await withSsh(ssh, async () => {
      const app = openApp(m, await loadStart(m.deps), noting(suspended))
      const prod = () => app.state.team!.servers[0]!
      let made = ssh.calls().length
      await app.effects.checkServers()
      expect(ssh.calls().slice(made)).toEqual([
        `-o ServerAliveInterval=30 -o BatchMode=yes -- ${SESSION}`,
        `-o ServerAliveInterval=30 -- ${SESSION}`,
      ])
      expect(suspended).toEqual([handOverNote("deploy@203.0.113.7")])
      expect(prod()).toMatchObject({
        reachable: false,
        asks: true,
        problem: needsAnswer("deploy@203.0.113.7", "prod"),
      })
      let screen = app.draw()
      expect(screen).toMatch(/❯ prod +! │/)
      expect(screen).toMatch(/│ {3}needs an answer +│/)
      expect(lastLine(screen)).toStartWith("↑↓ move  ←→ pane  enter connect  ")

      // In the background it is not connected to, however many ticks pass.
      made = ssh.calls().length
      for (let n = 0; n < 3; n++) app.store.dispatch({ type: "tick" })
      await Bun.sleep(300)
      expect(ssh.calls()).toHaveLength(made)
      expect(suspended).toHaveLength(1)

      // enter connects on purpose: batch mode, then the terminal handed over. Cancelled again, the mark stays.
      const reached = count(app, "server-reached")
      app.press({ kind: "enter" })
      await app.until(
        () => count(app, "server-reached") > reached,
        "the connection to end"
      )
      expect(ssh.calls().slice(made)).toEqual([
        `-o ServerAliveInterval=30 -o BatchMode=yes -- ${SESSION}`,
        `-o ServerAliveInterval=30 -- ${SESSION}`,
      ])
      expect(suspended).toHaveLength(2)
      expect(prod()).toMatchObject({
        reachable: false,
        asks: true,
        problem: needsAnswer("deploy@203.0.113.7", "prod"),
      })
      expect(top(app.state)).toMatchObject({
        name: "home",
        pane: "servers",
        server: 0,
      })

      // Answered this time: the row turns ●, and state is read.
      ssh.unanswered(false)
      made = ssh.calls().length
      app.press({ kind: "enter" })
      await app.until(() => prod().reachable === true, "the connection")
      expect(ssh.calls().slice(made)).toEqual([
        `-o ServerAliveInterval=30 -o BatchMode=yes -- ${SESSION}`,
        `-o ServerAliveInterval=30 -- ${SESSION}`,
      ])
      expect(suspended).toHaveLength(3)
      expect(prod().asks).toBeUndefined()
      expect(prod().problem).toBeUndefined()
      screen = app.draw()
      expect(screen).toMatch(/❯ prod +● │/)
      expect(screen).not.toContain("needs an answer")
      expect(lastLine(screen)).toStartWith("↑↓ move  ←→ pane  enter open  ")

      // The session is kept: ticks read over it, and ssh, with the runner behind it, is not started again.
      made = ssh.calls().length
      for (let n = 0; n < 3; n++) await tick(app)
      expect(ssh.calls()).toHaveLength(made)
      expect(suspended).toHaveLength(3)
      expect(app.failures).toEqual([])
    })
  }, 60_000)

  test("a server that is simply down is not reached (✖) with SSH's reason: it needs no answer, and nothing is handed over", async () => {
    const m = machine()
    const ssh = await addedEarlier(m)
    ssh.down()
    const suspended: string[] = []
    await withSsh(ssh, async () => {
      const app = openApp(m, await loadStart(m.deps), noting(suspended))
      await app.effects.checkServers()
      const prod = app.state.team!.servers[0]!
      expect(prod).toMatchObject({
        reachable: false,
        problem:
          "deploy@203.0.113.7 could not be reached over SSH. Check with: `ssh deploy@203.0.113.7 true`",
      })
      expect(prod.asks).toBeUndefined()
      expect(suspended).toEqual([])
      const screen = app.draw()
      expect(screen).toMatch(/❯ prod +✖ │/)
      expect(screen).not.toContain("needs an answer")
      expect(lastLine(screen)).toStartWith("↑↓ move  ←→ pane  enter open  ")
      // enter moves to its apps, as on any server: it does not connect.
      const made = ssh.calls().length
      app.press({ kind: "enter" })
      await Bun.sleep(200)
      expect(ssh.calls()).toHaveLength(made)
      expect(top(app.state)).toMatchObject({ pane: "apps" })
    })
  }, 60_000)

  test("adding a server where SSH asks: the session it was added over is kept, so SSH does not ask again, and no ✖ follows", async () => {
    const m = machine()
    const server = standInServer()
    m.deps.release = releaseOf(server, realRunner(m.docker.path))
    const ssh = sshStandIn(server)
    ssh.ask()
    const suspended: string[] = []
    await withSsh(ssh, async () => {
      const app = await named(m, noting(suspended))
      await added(app, "deploy@203.0.113.7", "prod")
      expect(top(app.state).name).toBe("home")
      const install = `deploy@203.0.113.7 sh -s -- add ${OWN} release x64 ${m.deps.release!.files["linux-x64"].sha256}`
      expect(ssh.calls()).toEqual([
        `-o ServerAliveInterval=30 -o BatchMode=yes -- ${install}`,
        `-o ServerAliveInterval=30 -- ${install}`,
      ])
      expect(suspended).toHaveLength(1)
      // Read over the session it was added over, which checked it is the server that was added, on this team.
      await app.until(() => count(app, "app-states") > 0, "the first read")
      const prod = () => app.state.team!.servers[0]!
      expect(prod()).toMatchObject({ name: "prod", reachable: true })
      for (let n = 0; n < 3; n++) await tick(app)
      expect(ssh.calls()).toHaveLength(2)
      expect(suspended).toHaveLength(1)
      expect(prod()).toMatchObject({ reachable: true })
      expect(prod().asks).toBeUndefined()
      expect(app.draw()).toMatch(/❯ prod +● │/)
      expect(app.failures).toEqual([])
    })
  }, 60_000)

  test("one hand-over at a time", async () => {
    const order: string[] = []
    let open = 0
    const terminal = oneAtATime({
      async suspend(note) {
        open++
        order.push(`suspend ${note} (${open} open)`)
        await Bun.sleep(20)
        return async () => {
          open--
          order.push(`resume ${note}`)
        }
      },
    })
    await Promise.all(
      ["a", "b", "c"].map(async (note) => {
        const takeBack = await terminal.suspend(note)
        await Bun.sleep(10)
        await takeBack()
      })
    )
    expect(order).toEqual([
      "suspend a (1 open)",
      "resume a",
      "suspend b (1 open)",
      "resume b",
      "suspend c (1 open)",
      "resume c",
    ])
  })
})
