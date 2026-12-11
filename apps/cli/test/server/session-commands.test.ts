/**
 * A runner that does not speak sessions gets the one-shot commands, and one
 * command starts one runner process (FR-034). The session itself is in
 * session.test.ts.
 */
import { describe, expect, spyOn, test } from "bun:test"
import {
  RunnerAppStatesSchema,
  RunnerReportSchema,
  RunnerStatusSchema,
  RunnerVersionSchema,
} from "@workspace/core"
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  RUNNER_MAIN,
  runner,
  tempDir,
} from "../../../runner/test/support/helpers"
import { prepareDeploy, sendDeploy } from "../../src/ops/deploy"
import { openSession, TOO_OLD } from "../../src/server/session"
import {
  connect,
  LOCAL_FIRST_ANSWER_MS,
  type Transport,
} from "../../src/server/transport"
import { olderState } from "../../../runner/test/support/deploy-v2"
import { COMPOSE_V1, COMPOSE_V2, machine, ready } from "../support/helpers"
import { where, counted, words, local, serverIdOf } from "./session-helpers"

describe("a runner that does not speak sessions gets the one-shot commands", () => {
  /** A feature 003 runner: `session` is not one of its commands, so it exits with status 2. */
  const older = (log: string, docker: string) => [
    "sh",
    "-c",
    `for word; do :; done; echo "$$ $word" >> "$0"; if [ "$word" = session ]; then echo 'Usage: zekno-runner <setup|sync|apply|status>' >&2; exit 2; fi; exec "$@"`,
    log,
    "env",
    `ZEKNO_DOCKER=${docker}`,
    process.execPath,
    RUNNER_MAIN,
  ]

  test("a runner that exits with status 2 for `session` is used one command at a time, and the session says so", async () => {
    const m = await ready()
    const log = join(m.project, "starts.log")
    const s = await openSession(
      connect(local(m.runnerHome), older(log, m.docker.path))
    )
    expect(s.mode).toBe("one-shot")
    expect(s.runner).toBeUndefined()
    expect((await s.request("status", RunnerStatusSchema)).serverId).toBe(
      serverIdOf(m.home)
    )
    // State and logs exist only in a session.
    await expect(s.request("state", RunnerAppStatesSchema)).rejects.toThrow(
      TOO_OLD
    )
    await expect(
      s.request("logs", RunnerReportSchema, { input: { app: "web", tail: 1 } })
    ).rejects.toThrow(TOO_OLD)
    await expect(s.request("version", RunnerVersionSchema)).rejects.toThrow(
      TOO_OLD
    )
    expect(await s.close()).toBeUndefined()
    expect(words(log)).toEqual(["session", "status"])

    // Deploys work exactly as they did with that runner, and the operation reports how it got there.
    // Such a runner held its apps in a state from before version 2 (specs/014-deploy-v2, research R23 (c)): web at 1 here.
    olderState(m.runnerHome, { web: 1 })
    m.deps.localRunner = older(log, m.docker.path)
    expect(await m.zekno("deploy", ...where)).toBe(0)
    expect(m.lastOut()).toBe(
      "Deploy 2 of web is running on dev with no secrets."
    )
    const result = await sendDeploy(
      m.deps,
      await prepareDeploy(m.deps, { app: "web", server: "dev" })
    )
    expect(result).toMatchObject({
      outcome: "started",
      sequence: 3,
      format: 1,
      mode: "one-shot",
    })
    expect(words(log).slice(2)).toEqual([
      "session",
      "status",
      "apply",
      "session",
      "status",
      "apply",
    ])
  })

  test("something that answers only once its input closes is given the one-shot commands", async () => {
    const m = await ready()
    const real = await runner(m.runnerHome, m.docker.path, "status")
    const answering = [
      "sh",
      "-c",
      `cat >/dev/null; printf '%s\\n' '${JSON.stringify(real.json)}'`,
    ]
    const s = await openSession({
      ...connect(local(m.runnerHome), answering),
      firstAnswerMs: 50,
    })
    expect(s.mode).toBe("one-shot")
    expect(await s.request("status", RunnerStatusSchema)).toEqual(
      real.json as never
    )
  })

  test("a runner that speaks sessions but is slow to start is started once more and given as long as it needs", async () => {
    const m = await ready()
    const log = join(m.project, "starts.log")
    const s = await openSession({
      ...connect(
        local(m.runnerHome),
        counted(log, m.docker.path, "sleep 0.3;")
      ),
      firstAnswerMs: 100,
    })
    expect(s.mode).toBe("session")
    expect((await s.request("status", RunnerStatusSchema)).serverId).toBe(
      serverIdOf(m.home)
    )
    expect(await s.close()).toBe(0)
    expect(words(log)).toEqual(["session", "session"])
  })

  test("only a runner on this machine has a limit on its first answer", () => {
    expect(connect(local(), []).firstAnswerMs).toBe(LOCAL_FIRST_ANSWER_MS)
    expect(
      connect(
        {
          kind: "ssh",
          destination: "me@example.test",
          runnerPath: "zekno-runner",
        },
        []
      ).firstAnswerMs
    ).toBeUndefined()
  })
})

describe("one command, one runner process (FR-034)", () => {
  test("`server add`, `deploy`, `status` and `rollback` each start the runner on this machine once", async () => {
    const m = machine()
    const log = join(m.project, "starts.log")
    m.deps.localRunner = counted(log, m.docker.path)
    // This test is about requests sharing a process. A first answer that is
    // late on a busy machine costs one more process and nothing else, so the
    // runner is given as long as it needs here.
    m.deps.connect = (target, localRunner): Transport => ({
      ...connect(target, localRunner),
      firstAnswerMs: undefined,
    })
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    m.compose(COMPOSE_V1)
    const commands = [
      ["server", "add", "dev", "--local"],
      ["deploy", ...where],
      ["status", "--server", "dev"],
      ["deploy", ...where],
      ["rollback", ...where],
    ]
    for (const command of commands) {
      const before = words(log).length
      expect(await m.zekno(...command)).toBe(0)
      expect(words(log).slice(before)).toEqual(["session"])
    }
    expect(m.lastOut()).toBe(
      "Deploy 3 of web is running on dev with no secrets."
    )
  })

  test("over SSH, each command opens one connection: the destination after `--`, and only the runner path and a fixed word as the remote command", async () => {
    const m = machine()
    expect(await m.zekno("init", "--name", "Ada")).toBe(0)
    const dir = tempDir("ssh")
    const sshLog = join(dir, "ssh.log")
    const wrapper = join(dir, "zekno-runner")
    writeFileSync(
      wrapper,
      `#!/bin/sh\nexec env ZEKNO_RUNNER_HOME="${join(dir, "runner-home")}" ZEKNO_DOCKER="${m.docker.path}" "${process.execPath}" "${RUNNER_MAIN}" "$@"\n`
    )
    chmodSync(wrapper, 0o755)
    // A stand-in for ssh: notes how it was called, then runs the remote command with a shell, as the server would.
    const fakeSsh = join(dir, "ssh")
    writeFileSync(
      fakeSsh,
      `#!/bin/sh\nprintf '%s\\n' "$*" >> "${sshLog}"\nwhile [ "$#" -gt 0 ] && [ "$1" != "--" ]; do shift; done\n[ "$1" = "--" ] || exit 255\nexec sh -c "$3"\n`
    )
    chmodSync(fakeSsh, 0o755)
    const calls = () =>
      existsSync(sshLog) ? readFileSync(sshLog, "utf8").trim().split("\n") : []

    const spawn = Bun.spawn
    const spy = spyOn(Bun, "spawn").mockImplementation(((
      argv: string[],
      options: never
    ) =>
      spawn(
        argv[0] === "ssh" ? [fakeSsh, ...argv.slice(1)] : argv,
        options
      )) as never)
    try {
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
      expect(calls()).toEqual([
        `-o ServerAliveInterval=30 -- deploy@example.test ${wrapper} session`,
      ])
      m.compose(COMPOSE_V2)
      expect(await m.zekno("deploy", "--app", "web", "--server", "prod")).toBe(
        0
      )
      expect(m.lastOut()).toBe(
        "Deploy 1 of web is running on prod with no secrets."
      )
      expect(await m.zekno("status", "--server", "prod")).toBe(0)
      expect(calls()).toEqual(
        Array(3).fill(
          `-o ServerAliveInterval=30 -- deploy@example.test ${wrapper} session`
        )
      )
    } finally {
      spy.mockRestore()
    }
  })
})
