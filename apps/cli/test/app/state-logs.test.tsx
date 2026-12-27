/**
 * User Story 3, the CLI's side: whether each app is running, on Home, on the
 * app screen and in `zekno status`; and an app's logs, on the logs screen
 * and in `zekno logs` (tasks T038 to T042).
 *
 * This file: whether an app is running. The tests are in seven files:
 * state-logs.test.tsx (whether an app is running), state-logs-home.test.tsx
 * (Home and the app screen), state-logs-screen.test.tsx (the logs screen),
 * state-logs-runner.test.tsx (logs against a real runner),
 * state-logs-again.test.tsx and state-logs-again-limits.test.tsx (what is read
 * again while the app is open), and state-logs-command.test.tsx (`zekno logs`).
 */
import { afterEach, describe, expect, test } from "bun:test"
import { PassThrough, Writable } from "node:stream"

import { statesFor } from "../../src/app/effects/servers"
import { stateCell } from "../../src/commands/status"
import { openTeam } from "../../src/cli/context"
import { readStatus, runStateOf, stateOf } from "../../src/ops/status"
import { inkUi } from "../../src/ui/ink/ink"
import {
  closeOpened,
  psRow,
  service,
  counting,
  lyingRunner,
  VERSION,
  frame,
  realStatus,
  deployed,
} from "./state-logs-helpers"

afterEach(closeOpened)

describe("whether an app is running (data-model.md)", () => {
  test("running when every service is, stopped when none is, partly running otherwise; no services at all is stopped", () => {
    expect(
      runStateOf([service("web", "running"), service("db", "running")])
    ).toBe("running")
    expect(runStateOf([service("web", "exited"), service("db", "dead")])).toBe(
      "stopped"
    )
    expect(
      runStateOf([service("web", "running"), service("db", "restarting")])
    ).toBe("partly running")
    expect(runStateOf([])).toBe("stopped")
  })

  test("unknown when the runner was not asked or left the app out; only the runner's own entries count", () => {
    expect(stateOf(undefined, "web")).toBe("unknown")
    expect(stateOf({}, "web")).toBe("unknown")
    expect(
      stateOf({ web: { services: [service("web", "running")] } }, "web")
    ).toBe("running")
    // A name every object has by default is not an entry of the runner's.
    expect(stateOf({}, "constructor")).toBe("unknown")
    expect(statesFor(undefined)).toEqual({})
    expect(
      statesFor({
        web: { services: [] },
        api: { services: [service("api", "running")] },
      })
    ).toEqual({ web: "stopped", api: "running" })
  })

  test("read with what the server holds, over one session: running, partly running, stopped, and unknown where Docker could not be asked", async () => {
    const m = await deployed("web", "api", "worker", "gone")
    m.docker.ps(
      "web",
      `${psRow("web", "running")}\n${psRow("db", "running")}\n`
    )
    m.docker.ps(
      "api",
      `${psRow("api", "running")}\n${psRow("db", "exited", 137)}\n`
    )
    m.docker.ps("worker", `${psRow("worker", "exited", 1)}\n`)
    // Docker fails for this one, and the runner leaves it out: not known, which is not stopped.
    m.docker.ps("gone", "", 1)
    const starts = counting(m)
    const team = await openTeam(m.deps)
    const result = await readStatus(m.deps, {
      team,
      server: team.profile.servers[0]!,
    })
    expect(starts()).toBe(1)
    expect(Object.keys(result.status.lastSequence).sort()).toEqual([
      "api",
      "gone",
      "web",
      "worker",
    ])
    expect(stateOf(result.states, "web")).toBe("running")
    expect(stateOf(result.states, "api")).toBe("partly running")
    expect(stateOf(result.states, "worker")).toBe("stopped")
    expect(stateOf(result.states, "gone")).toBe("unknown")
    expect(result.states?.api?.services).toEqual([
      service("api", "running"),
      { service: "db", state: "exited", exitCode: 137, health: "" },
    ])
  })

  test("`zekno status` adds the state cell: plain words when piped, the board's ● and colour at a terminal; --json adds `apps`", async () => {
    const m = await deployed("web", "api", "worker")
    m.docker.ps("web", `${psRow("web", "running")}\n`)
    m.docker.ps("api", `${psRow("api", "running")}\n${psRow("db", "exited")}\n`)
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    // In Home's order: the latest deploy first.
    expect(m.out).toEqual([
      "dev: team list version 2",
      "worker\tdeploy 1\tstopped",
      "api\tdeploy 1\tpartly running",
      "web\tdeploy 1\trunning",
    ])
    expect(m.err).toEqual([])

    m.out.length = 0
    expect(await m.zekno("status", "--server", "dev", "--json")).toBe(0)
    const json = JSON.parse(m.lastOut())
    expect(json.apps).toEqual({
      web: { state: "running", services: [service("web", "running")] },
      api: {
        state: "partly running",
        services: [service("api", "running"), service("db", "exited")],
      },
      worker: { state: "stopped", services: [] },
    })
    expect(json.lastSequence).toEqual({ web: 1, api: 1, worker: 1 })

    // At a terminal: the cell is drawn with its symbol, as on the board.
    let written = ""
    const stdout = Object.assign(
      new Writable({
        write(chunk, _encoding, done) {
          written += String(chunk)
          done()
        },
      }),
      { columns: 100, rows: 40 }
    )
    const ui = inkUi({
      stdout: stdout as unknown as NodeJS.WriteStream,
      stdin: new PassThrough() as unknown as NodeJS.ReadStream,
    })
    ui.table([
      ["web", "deploy 1", stateCell("running")],
      ["worker", "deploy 1", stateCell("stopped")],
    ])
    // A line from the server waits until it is drawn, and so everything before it is too.
    await ui.remote("end")
    await ui.close()
    const plain = written.replace(/\x1b\[[0-9;]*m/g, "")
    expect(plain).toMatch(/web +deploy 1 +● running/)
    expect(plain).toMatch(/worker +deploy 1 +● stopped/)
    // The colour goes with the symbol and the word, never instead of them.
    expect(stateCell("running")).toEqual({
      text: "running",
      mark: "●",
      tone: "success",
    })
    expect(stateCell("stopped")).toEqual({
      text: "stopped",
      mark: "●",
      tone: "danger",
    })
    expect(stateCell("partly running")).toEqual({
      text: "partly running",
      mark: "●",
      tone: "warning",
    })
    expect(stateCell("unknown")).toEqual({
      text: "unknown",
      mark: "●",
      tone: "quiet",
    })
  })

  test("a runner from before sessions is never asked: every state is unknown, and status still works", async () => {
    const m = await deployed("web")
    const real = m.deps.localRunner
    m.deps.localRunner = [
      "sh",
      "-c",
      'for word; do :; done; [ "$word" = session ] && exit 2; exec "$@"',
      "sh",
      ...real,
    ]
    expect(await m.zekno("status", "--server", "dev")).toBe(0)
    expect(m.out).toEqual([
      "dev: team list version 2",
      "web\tdeploy 1\tunknown",
    ])
  })

  test("a runner that lies about what is running: names that are not apps here, impossible exit codes, too many services", async () => {
    const m = await deployed("web")
    const status = await realStatus(m)
    const answer = async (state: unknown) => {
      m.deps.localRunner = lyingRunner({
        version: VERSION,
        status,
        state: frame({ result: state }),
      })
      m.out.length = 0
      expect(await m.zekno("status", "--server", "dev")).toBe(0)
      return m.out[1]
    }
    // Apps this server never ran are not shown; the one it did is.
    const many = Object.fromEntries(
      Array.from({ length: 300 }, (_, n) => [
        `other-${n}`,
        { services: [service("x", "running")] },
      ])
    )
    expect(
      await answer({
        apps: { ...many, web: { services: [service("web", "running")] } },
      })
    ).toBe("web\tdeploy 1\trunning")
    // Anything outside the message's definition makes the whole answer unknown, never half-believed.
    expect(
      await answer({
        apps: {
          web: {
            services: [{ ...service("web", "running"), exitCode: 99999 }],
          },
        },
      })
    ).toBe("web\tdeploy 1\tunknown")
    expect(
      await answer({
        apps: {
          web: {
            services: Array.from({ length: 257 }, (_, n) =>
              service(`s${n}`, "running")
            ),
          },
        },
      })
    ).toBe("web\tdeploy 1\tunknown")
    expect(
      await answer({
        apps: { web: { services: [service("\x1b[2Jweb", "running")] } },
      })
    ).toBe("web\tdeploy 1\tunknown")
    expect(
      await answer({
        apps: {
          web: {
            services: [
              { ...service("web", "running"), state: "\x1b]52;c;ZXZpbA==\x07" },
            ],
          },
        },
      })
    ).toBe("web\tdeploy 1\tunknown")
    // The most services the definition allows are taken, and the state is still one word.
    expect(
      await answer({
        apps: {
          web: {
            services: Array.from({ length: 256 }, (_, n) =>
              service(`s${n}`, "running")
            ),
          },
        },
      })
    ).toBe("web\tdeploy 1\trunning")
    // A refusal for state leaves what the server holds as it was read.
    expect(await answer({ outcome: "refused", reason: "invalid_state" })).toBe(
      "web\tdeploy 1\tunknown"
    )
  })
})
