/**
 * User Story 3, the CLI's side: whether each app is running, on Home, on the
 * app screen and in `zekno status`; and an app's logs, on the logs screen
 * and in `zekno logs` (tasks T038 to T042).
 *
 * This file: what is running, read again while the app is open: sessions and
 * their closing. The tests are in seven files: state-logs.test.tsx (whether an
 * app is running), state-logs-home.test.tsx (Home and the app screen),
 * state-logs-screen.test.tsx (the logs screen), state-logs-runner.test.tsx
 * (logs against a real runner), state-logs-again.test.tsx and
 * state-logs-again-limits.test.tsx (what is read again while the app is open),
 * and state-logs-command.test.tsx (`zekno logs`).
 */
import { afterEach, describe, expect, test } from "bun:test"
import {
  chmodSync,
  existsSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"

import { isAlive, tempDir, waitFor } from "../../../runner/test/support/helpers"
import { loadStart } from "../../src/app/effects/profile"
import {
  closeOpened,
  psRow,
  openApp,
  counting,
  VERSION,
  frame,
  realStatus,
  deployed,
} from "./state-logs-helpers"

afterEach(closeOpened)

describe("what is running, read again while the app is open", () => {
  test("Home shows each app's state once its server has answered; reads of one server never overlap", async () => {
    const m = await deployed("demo", "api")
    m.docker.ps("demo", `${psRow("web", "running")}\n`)
    m.docker.ps("api", `${psRow("api", "exited", 1)}\n`)
    const starts = counting(m)
    const app = openApp(m, await loadStart(m.deps))
    await app.effects.checkServers()
    expect(starts()).toBe(1)
    expect(
      app.state.team?.servers[0]?.apps.map((row) => [row.name, row.state])
    ).toEqual([
      ["api", "stopped"],
      ["demo", "running"],
    ])
    expect(app.draw()).toMatch(/demo +1 +● running/)

    // A slow server: while one read is waiting, ticks start no other. Reads go over the session
    // kept since the app started, so no tick starts a runner at all (L7; each tick used to start one).
    m.docker.psHangs()
    app.store.dispatch({ type: "tick" })
    await waitFor(() => m.docker.psPid() !== undefined, "Docker to be asked")
    for (let tick = 0; tick < 5; tick++) app.store.dispatch({ type: "tick" })
    await Bun.sleep(300)
    expect(starts()).toBe(1)
    // Docker answers again: the read ends, and the next tick reads once more.
    const stateOfApp = (name: string) =>
      app.state.team?.servers[0]?.apps.find((row) => row.name === name)?.state
    rmSync(join(dirname(m.docker.path), "ps-hang"))
    m.docker.ps("api", `${psRow("api", "running")}\n`)
    process.kill(m.docker.psPid()!)
    // Docker was stopped while asked about demo, so the runner left demo out: not known, not stopped.
    await app.until(
      () => stateOfApp("demo") === "unknown" && stateOfApp("api") === "running",
      "the slow read to end"
    )
    app.store.dispatch({ type: "tick" })
    await app.until(() => stateOfApp("demo") === "running", "the next read")
    expect(starts()).toBe(1)
    await app.effects.close()
    expect(app.failures).toEqual([])
  }, 20_000)

  test("one session per server: ticks start no runner, the app screen reads its own server, and closing the app leaves no process (L7)", async () => {
    const m = await deployed("demo")
    expect(await m.zekno("server", "add", "other", "--local")).toBe(0)
    m.docker.ps("demo", `${psRow("web", "running")}\n`)
    const log = join(m.project, "runner.pids")
    m.deps.localRunner = [
      "sh",
      "-c",
      'echo $$ >> "$0"; exec "$@"',
      log,
      ...m.deps.localRunner,
    ]
    const pids = () =>
      existsSync(log)
        ? readFileSync(log, "utf8").trim().split("\n").map(Number)
        : []
    const app = openApp(m, await loadStart(m.deps))
    await app.effects.checkServers()
    expect(pids()).toHaveLength(2)
    const reads = (server?: string) =>
      app.events.filter(
        (event) =>
          event.type === "app-states" &&
          (server === undefined || event.server === server)
      ).length
    for (let tick = 0; tick < 10; tick++) {
      const before = reads()
      app.store.dispatch({ type: "tick" })
      await app.until(() => reads() === before + 2, "both servers to be read")
    }
    expect(pids()).toHaveLength(2)
    expect(app.state.team?.servers.map((server) => server.reachable)).toEqual([
      true,
      true,
    ])
    expect(app.state.team?.servers[0]?.apps[0]).toMatchObject({
      name: "demo",
      state: "running",
      accepted: 1,
    })
    // The app screen reads its own server only, also when it opens.
    app.press({ kind: "right" }, { kind: "enter" })
    await app.until(() => reads("dev") === 12, "the app screen's read")
    app.store.dispatch({ type: "tick" })
    await app.until(() => reads("dev") === 13, "a tick on the app screen")
    expect(reads("other")).toBe(11)
    expect(pids()).toHaveLength(2)
    for (const pid of pids()) expect(isAlive(pid)).toBe(true)
    await app.effects.close()
    for (const pid of pids()) expect(isAlive(pid)).toBe(false)
    expect(app.failures).toEqual([])
  })

  test("closed at once, as on a signal, every kept session's process is stopped at once, even one that would not end by itself", async () => {
    const m = await deployed("web")
    const status = await realStatus(m)
    const dir = tempDir("stubborn")
    for (const [command, lines] of Object.entries({
      version: VERSION,
      status,
      state: frame({ result: { apps: {} } }),
    }))
      writeFileSync(join(dir, command), lines)
    // It answers, and once its input closes it stays, as a runner behind a connection that hangs would.
    const script = join(dir, "runner")
    writeFileSync(
      script,
      `#!/bin/sh\necho $$ > "${dir}/pid"\nwhile IFS= read -r line; do\n  case "$line" in\n    *'"command":"version"'*) cat "${dir}/version" ;;\n    *'"command":"status"'*) cat "${dir}/status" ;;\n    *'"command":"state"'*) cat "${dir}/state" ;;\n  esac\ndone\nexec sleep 30\n`
    )
    chmodSync(script, 0o755)
    m.deps.localRunner = ["sh", script]
    const app = openApp(m, await loadStart(m.deps))
    await app.effects.checkServers()
    expect(app.state.team?.servers[0]?.reachable).toBe(true)
    const pid = Number(readFileSync(join(dir, "pid"), "utf8"))
    const closing = Date.now()
    const closed = app.effects.close({ now: true })
    await waitFor(() => !isAlive(pid), "the runner to be stopped", 500)
    await closed
    expect(Date.now() - closing).toBeLessThan(500)
    expect(app.failures).toEqual([])
  })

  test("a lost session is connected to again once 30 seconds have passed, not before; meanwhile the server is shown as not reached (L7)", async () => {
    const m = await deployed("demo")
    m.docker.ps("demo", `${psRow("web", "running")}\n`)
    const log = join(m.project, "runner.pids")
    m.deps.localRunner = [
      "sh",
      "-c",
      'echo $$ >> "$0"; exec "$@"',
      log,
      ...m.deps.localRunner,
    ]
    const pids = () => readFileSync(log, "utf8").trim().split("\n").map(Number)
    const clock = { now: 1_000_000 }
    const app = openApp(m, await loadStart(m.deps), undefined, m.deps, {
      now: () => clock.now,
    })
    await app.effects.checkServers()
    const dev = () => app.state.team!.servers[0]!
    expect(dev().apps[0]?.state).toBe("running")
    process.kill(pids()[0]!)
    app.store.dispatch({ type: "tick" })
    await app.until(() => dev().reachable === false, "the read to fail")
    expect(dev().apps[0]).toMatchObject({
      state: "unknown",
      accepted: undefined,
    })
    expect(app.draw()).toMatch(/❯ demo +1 +● unknown/)
    for (const wait of [1_000, 15_000, 29_999]) {
      clock.now = 1_000_000 + wait
      app.store.dispatch({ type: "tick" })
    }
    await Bun.sleep(300)
    expect(pids()).toHaveLength(1)
    clock.now = 1_000_000 + 30_000
    app.store.dispatch({ type: "tick" })
    await app.until(
      () => dev().reachable === true && dev().apps[0]?.state === "running",
      "the server to be read again"
    )
    for (let tick = 0; tick < 3; tick++) app.store.dispatch({ type: "tick" })
    await Bun.sleep(300)
    expect(pids()).toHaveLength(2)
    expect(app.failures).toEqual([])
  })
})
