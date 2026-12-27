/**
 * User Story 3, the CLI's side: whether each app is running, on Home, on the
 * app screen and in `zekno status`; and an app's logs, on the logs screen
 * and in `zekno logs` (tasks T038 to T042).
 *
 * This file: what is running, read again while the app is open: reads that get
 * no answer, answers too large, and SSH. The tests are in seven files:
 * state-logs.test.tsx (whether an app is running), state-logs-home.test.tsx
 * (Home and the app screen), state-logs-screen.test.tsx (the logs screen),
 * state-logs-runner.test.tsx (logs against a real runner),
 * state-logs-again.test.tsx and state-logs-again-limits.test.tsx (what is read
 * again while the app is open), and state-logs-command.test.tsx (`zekno logs`).
 */
import { afterEach, describe, expect, test } from "bun:test"
import { SESSION_FRAME_BYTES } from "@workspace/core"
import { chmodSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { isAlive, tempDir } from "../../../runner/test/support/helpers"
import { loadStart } from "../../src/app/effects/profile"
import {
  acceptedFor,
  needsAnswer,
  noAnswer,
  statesFor,
} from "../../src/app/effects/servers"
import type { Terminal } from "../../src/app/hand-over"
import { TOO_LARGE } from "../../src/server/session"
import { COMPOSE_V1, machine } from "../support/helpers"
import { withSsh } from "../support/stand-in-server"
import {
  closeOpened,
  psRow,
  service,
  openApp,
  lyingRunner,
  VERSION,
  frame,
  realStatus,
  deployed,
  disk,
} from "./state-logs-helpers"

afterEach(closeOpened)

describe("what is running, read again while the app is open", () => {
  test("a read that gets no answer in time is given up: its session is closed, and the server is shown as not reached (L8)", async () => {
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
    // 300 milliseconds here instead of the 20 seconds the app gives a read.
    const app = openApp(m, await loadStart(m.deps), undefined, m.deps, {
      readLimitMs: 300,
    })
    await app.effects.checkServers()
    const dev = () => app.state.team!.servers[0]!
    expect(dev().apps[0]?.state).toBe("running")
    m.docker.psHangs()
    const asked = Date.now()
    app.store.dispatch({ type: "tick" })
    await app.until(
      () => dev().reachable === false,
      "the read to be given up",
      3000
    )
    expect(Date.now() - asked).toBeLessThan(2000)
    expect(dev().problem).toBe(noAnswer("dev", 300))
    expect(dev().apps[0]?.state).toBe("unknown")
    const [runner] = readFileSync(log, "utf8").trim().split("\n").map(Number)
    await app.until(
      () => !isAlive(runner!) && !isAlive(m.docker.psPid()!),
      "the runner and Docker to stop",
      2000
    )
    expect(app.failures).toEqual([])
  })

  test("the read when the app starts, and after u, has the limit too once the connection is up: a runner that says its version and then nothing", async () => {
    const m = await deployed("demo")
    // It answers `version`, then reads every other request and never answers it.
    const dir = tempDir("silent")
    const script = join(dir, "runner")
    writeFileSync(
      script,
      `#!/bin/sh\necho $$ > "${dir}/pid"\nwhile IFS= read -r line; do case "$line" in *'"command":"version"'*) printf '%s' '${VERSION.trim()}'; echo ;; esac; done\n`
    )
    chmodSync(script, 0o755)
    m.deps.localRunner = ["sh", script]
    const app = openApp(m, await loadStart(m.deps), undefined, m.deps, {
      readLimitMs: 300,
    })
    const dev = () => app.state.team!.servers[0]!
    const asked = Date.now()
    // The deliberate connection when the app starts: no limit while it connects, the read's limit once it is up.
    await Promise.race([app.effects.checkServers(), Bun.sleep(2500)])
    expect(dev()).toMatchObject({
      reachable: false,
      problem: noAnswer("dev", 300),
    })
    expect(Date.now() - asked).toBeLessThan(2500)
    const pid = Number(readFileSync(join(dir, "pid"), "utf8"))
    await app.until(
      () => !isAlive(pid),
      "the silent runner to be stopped",
      2000
    )
    expect(app.failures).toEqual([])
  })

  test("a runner that answers with more than an answer can hold: the server is not reached, and only apps this machine knows are kept (L3)", async () => {
    const m = await deployed("web")
    const status = await realStatus(m)
    const huge = frame({
      result: {
        apps: Object.fromEntries(
          Array.from({ length: 50_000 }, (_, n) => [
            `app-${n}`,
            { services: [] },
          ])
        ),
      },
    })
    expect(huge.length).toBeGreaterThan(SESSION_FRAME_BYTES.state)
    m.deps.localRunner = lyingRunner({ version: VERSION, status, state: huge })
    const app = openApp(m, await loadStart(m.deps))
    await app.effects.checkServers()
    expect(app.state.team?.servers[0]).toMatchObject({
      reachable: false,
      problem: TOO_LARGE,
    })
    // An answer within the limits: only the apps this machine has a history for are kept.
    const many = Object.fromEntries(
      Array.from({ length: 500 }, (_, n) => [
        `other-${n}`,
        { services: [service("x", "running")] },
      ])
    )
    expect(
      statesFor({ ...many, web: { services: [service("web", "running")] } }, [
        "web",
        "gone",
      ])
    ).toEqual({ web: "running" })
    const answer = JSON.parse(status).result
    expect(
      acceptedFor(
        {
          ...answer,
          lastSequence: { ...answer.lastSequence, other: 3, zero: 0 },
        },
        ["web", "zero", "gone"]
      )
    ).toEqual({ web: 1 })
    expect(app.failures).toEqual([])
  })

  test("the app opening an app's screen reads its state; nothing is written to disk by the reads", async () => {
    const m = await deployed("demo")
    m.docker.ps(
      "demo",
      `${psRow("web", "running")}\n${psRow("db", "exited")}\n`
    )
    const before = disk(m)
    const app = openApp(m, await loadStart(m.deps))
    app.press({ kind: "right" }, { kind: "enter" })
    await app.until(
      () => app.state.team?.servers[0]?.apps[0]?.state === "partly running",
      "demo's state"
    )
    expect(app.draw().split("\n")[2]!.trimEnd()).toMatch(
      /● partly running deploy 1$/
    )
    expect(disk(m)).toEqual(before)
  })

  test("over SSH, one session per server is kept and read every tick; it is connected to again in batch mode only, after 30 seconds, never where SSH would ask (L7)", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    const dir = tempDir("ssh")
    const log = join(dir, "ssh.log")
    const pids = join(dir, "ssh.pids")
    const asks = join(dir, "ask")
    const wrapper = join(dir, "zekno-runner")
    writeFileSync(
      wrapper,
      `#!/bin/sh\nexec env ZEKNO_RUNNER_HOME="${join(dir, "runner-home")}" ZEKNO_DOCKER="${m.docker.path}" "${process.execPath}" "${join(import.meta.dir, "../../../runner/src/main.ts")}" "$@"\n`
    )
    chmodSync(wrapper, 0o755)
    // A stand-in for ssh: notes each call and its process, which becomes the runner's; in batch mode it fails as SSH does where it would ask for a password.
    const ssh = join(dir, "ssh")
    writeFileSync(
      ssh,
      `#!/bin/sh
printf '%s\\n' "$*" >> "${log}"
echo $$ >> "${pids}"
batch=
while [ "$#" -gt 0 ] && [ "$1" != -- ]; do
  if [ "$1" = -o ] && [ "$2" = BatchMode=yes ]; then batch=1; fi
  shift
done
[ "$1" = -- ] || exit 255
if [ -f "${asks}" ] && [ -n "$batch" ]; then echo "$2: Permission denied (publickey,password)." >&2; exit 255; fi
exec sh -c "exec $3"
`
    )
    chmodSync(ssh, 0o755)
    const calls = () => readFileSync(log, "utf8").trim().split("\n")
    const lastProcess = () =>
      Number(readFileSync(pids, "utf8").trim().split("\n").at(-1))
    const session = `deploy@example.test ${wrapper} session`

    await withSsh({ path: ssh }, async () => {
      expect(
        await m.zekno(
          "server",
          "add",
          "prod",
          "--ssh",
          "deploy@example.test",
          "--runner-path",
          wrapper
        )
      ).toBe(0)
      m.compose(COMPOSE_V1)
      expect(await m.zekno("deploy", "--app", "web", "--server", "prod")).toBe(
        0
      )
      m.docker.ps("web", `${psRow("web", "running")}\n`)
      const suspended: string[] = []
      const terminal: Terminal = {
        suspend: async (note) => (suspended.push(note), async () => {}),
      }
      const clock = { now: 0 }
      const app = openApp(m, await loadStart(m.deps), terminal, m.deps, {
        now: () => clock.now,
      })
      const prod = () => app.state.team!.servers[0]!
      const reads = () =>
        app.events.filter((event) => event.type === "app-states").length
      const tick = async () => {
        const before = reads()
        app.store.dispatch({ type: "tick" })
        await app.until(() => reads() > before, "a read")
      }
      await app.effects.checkServers()
      expect(prod().apps[0]?.state).toBe("running")
      expect(calls().at(-1)).toBe(
        `-o ServerAliveInterval=30 -o BatchMode=yes -- ${session}`
      )

      // Every tick reads over the session the app kept when it started: no new connection, no new login.
      let made = calls().length
      m.docker.ps("web", `${psRow("web", "exited", 1)}\n`)
      for (let n = 0; n < 3; n++) await tick()
      expect(prod().apps[0]?.state).toBe("stopped")
      expect(calls().length).toBe(made)

      // SSH now needs a password, and the kept session is lost: the server is shown as not reached at once, its state unknown.
      writeFileSync(asks, "")
      process.kill(lastProcess())
      app.store.dispatch({ type: "tick" })
      await app.until(() => prod().reachable === false, "the read to fail")
      expect(prod().apps[0]?.state).toBe("unknown")
      expect(calls().length).toBe(made)
      // It is connected to again 30 seconds later, not sooner: in batch mode, once, and the terminal is never handed over.
      clock.now += 29_000
      app.store.dispatch({ type: "tick" })
      await Bun.sleep(300)
      expect(calls().length).toBe(made)
      clock.now += 1_000
      app.store.dispatch({ type: "tick" })
      await app.until(
        () => prod().problem === needsAnswer("deploy@example.test", "prod"),
        "the connection in batch mode to fail"
      )
      // Marked as needing an answer, not as a server that could not be reached.
      expect(prod().asks).toBe(true)
      expect(suspended).toEqual([])
      expect(calls().slice(made)).toEqual([
        `-o ServerAliveInterval=30 -o BatchMode=yes -- ${session}`,
      ])
      // Where SSH would ask, it is not tried again in the background, however long it has been: no connection at all.
      made = calls().length
      clock.now += 300_000
      for (let n = 0; n < 3; n++) app.store.dispatch({ type: "tick" })
      app.press({ kind: "right" }, { kind: "enter" })
      await Bun.sleep(300)
      expect(calls().length).toBe(made)

      // Connecting on purpose may ask, and is answered; its session is kept, and ticks read over it.
      app.press({ kind: "escape" })
      await app.effects.checkServers()
      expect(suspended).toHaveLength(1)
      expect(prod().reachable).toBe(true)
      rmSync(asks)
      made = calls().length
      m.docker.ps("web", `${psRow("web", "running")}\n`)
      await tick()
      expect(prod().apps[0]?.state).toBe("running")
      expect(calls().length).toBe(made)

      // That session is lost too: after the wait the background connects again, in batch mode, and keeps the new session.
      process.kill(lastProcess())
      app.store.dispatch({ type: "tick" })
      await app.until(() => prod().reachable === false, "the read to fail")
      clock.now += 30_000
      await tick()
      expect(prod()).toMatchObject({ reachable: true, problem: undefined })
      expect(prod().apps[0]?.state).toBe("running")
      expect(calls().slice(made)).toEqual([
        `-o ServerAliveInterval=30 -o BatchMode=yes -- ${session}`,
      ])
      expect(suspended).toHaveLength(1)
      const kept = lastProcess()
      expect(isAlive(kept)).toBe(true)
      await app.effects.close()
      expect(isAlive(kept)).toBe(false)
      expect(app.failures).toEqual([])
    })
  }, 60_000)
})
