import { describe, expect, test } from "bun:test"

import { LIMITS, parseMessage } from "../../src/index"
import { setup } from "../support/helpers"

const code = (result: { ok: boolean; error?: { code: string } }) =>
  result.ok ? "accepted" : result.error!.code

describe("User Story 5: one description of every message", () => {
  test("session messages: requests, frames, state and logs", async () => {
    const core = await import("../../src/index")
    expect(
      parseMessage(core.RunnerVersionSchema, {
        version: "0.1.0",
        protocol: core.RUNNER_PROTOCOL,
      }).ok
    ).toBe(true)
    expect(
      code(
        parseMessage(core.RunnerVersionSchema, { version: "0.1", protocol: 2 })
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(core.RunnerVersionSchema, {
          version: "0.1.0; rm -rf /",
          protocol: 2,
        })
      )
    ).toBe("malformed")

    for (const command of core.SESSION_COMMANDS)
      expect(parseMessage(core.SessionRequestSchema, { command }).ok).toBe(true)
    expect(
      parseMessage(
        core.SessionRequestSchema,
        JSON.stringify({ command: "logs", input: { app: "web", tail: 10 } })
      ).ok
    ).toBe(true)
    expect(
      code(parseMessage(core.SessionRequestSchema, { command: "exec" }))
    ).toBe("malformed")
    expect(
      code(
        parseMessage(core.SessionRequestSchema, { command: "status", extra: 1 })
      )
    ).toBe("malformed")

    // A frame is an event or a result, never both and nothing else.
    expect(
      parseMessage(core.SessionFrameSchema, {
        event: "progress",
        line: " Container web-1  Started",
      }).ok
    ).toBe(true)
    expect(
      parseMessage(core.SessionFrameSchema, {
        event: "log",
        service: "web",
        time: "2026-11-13T16:56:04.136118801Z",
        line: "started",
      }).ok
    ).toBe(true)
    expect(
      parseMessage(core.SessionFrameSchema, { result: { outcome: "ok" } }).ok
    ).toBe(true)
    expect(
      code(
        parseMessage(core.SessionFrameSchema, {
          event: "progress",
          line: "x".repeat(4097),
        })
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(core.SessionFrameSchema, {
          event: "log",
          service: "web",
          time: "yesterday",
          line: "x",
        })
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(core.SessionFrameSchema, {
          event: "log",
          service: "we b",
          time: "2026-11-13T16:56:04Z",
          line: "x",
        })
      )
    ).toBe("malformed")
    expect(
      code(parseMessage(core.SessionFrameSchema, { event: "shell", line: "x" }))
    ).toBe("malformed")
    expect(
      code(
        parseMessage(core.SessionFrameSchema, {
          event: "progress",
          line: "x",
          result: {},
        })
      )
    ).toBe("malformed")

    const states = {
      apps: {
        web: {
          services: [
            { service: "web", state: "running", exitCode: 0, health: "" },
            { service: "worker", state: "exited", exitCode: 3, health: "" },
          ],
        },
      },
    }
    expect(parseMessage(core.RunnerAppStatesSchema, states).ok).toBe(true)
    expect(
      code(
        parseMessage(core.RunnerAppStatesSchema, {
          apps: {
            web: {
              services: [
                {
                  service: "web",
                  state: "running",
                  exitCode: 0,
                  health: "",
                  labels: "com.docker…",
                },
              ],
            },
          },
        })
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(core.RunnerAppStatesSchema, {
          apps: { "../etc": { services: [] } },
        })
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(core.RunnerAppStatesSchema, {
          apps: {
            web: {
              services: [
                { service: "web", state: "on fire", exitCode: 0, health: "" },
              ],
            },
          },
        })
      )
    ).toBe("malformed")

    expect(
      parseMessage(core.RunnerLogsRequestSchema, { app: "web", tail: 200 }).ok
    ).toBe(true)
    expect(
      parseMessage(core.RunnerLogsRequestSchema, {
        app: "web",
        tail: 200,
        follow: false,
      }).ok
    ).toBe(true)
    expect(
      parseMessage(core.RunnerLogsRequestSchema, {
        app: "web",
        tail: 200,
        follow: true,
      }).ok
    ).toBe(true)
    expect(
      code(
        parseMessage(core.RunnerLogsRequestSchema, {
          app: "web",
          tail: 200,
          follow: "false",
        })
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(core.RunnerLogsRequestSchema, {
          app: "web",
          tail: 200,
          follow: 0,
        })
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(core.RunnerLogsRequestSchema, {
          app: "web",
          tail: 200,
          since: "1h",
        })
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(core.RunnerLogsRequestSchema, { app: "web", tail: 100000 })
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(core.RunnerLogsRequestSchema, {
          app: "web; cat /etc/passwd",
          tail: 1,
        })
      )
    ).toBe("malformed")
  })

  test("a runner's answers have bounds: apps, secrets and services, and the longest frame of each request", async () => {
    const core = await import("../../src/index")
    const { server, trust } = await setup()
    const name = (prefix: string, n: number) =>
      `${prefix}${String(n).padStart(4, "0")}`.padEnd(63, "x")
    const apps = (count: number) =>
      Object.fromEntries(
        Array.from({ length: count }, (_, n) => [
          name("a", n),
          Number.MAX_SAFE_INTEGER,
        ])
      )
    const secrets = (count: number) =>
      Object.fromEntries(
        Array.from({ length: count }, (_, n) => [
          `${name("a", n % 1024)}/${name("S", n).padEnd(128, "_")}`,
          { version: Number.MAX_SAFE_INTEGER, removed: false },
        ])
      )
    const status = (lastSequence: object, held: object) => ({
      serverId: server.serverId,
      serverPublicKey: server.publicKey,
      team: {
        teamId: trust.teamId,
        version: Number.MAX_SAFE_INTEGER,
        hash: trust.hash,
      },
      lastSequence,
      secrets: held,
    })
    // The most a runner holds is accepted; one more app or secret is not a runner's answer.
    const largest = status(
      apps(LIMITS.appsPerServer),
      secrets(LIMITS.secretsPerServer)
    )
    expect(parseMessage(core.RunnerStatusSchema, largest).ok).toBe(true)
    expect(
      code(
        parseMessage(
          core.RunnerStatusSchema,
          status(apps(LIMITS.appsPerServer + 1), {})
        )
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(
          core.RunnerStatusSchema,
          status({}, secrets(LIMITS.secretsPerServer + 1))
        )
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(
          core.RunnerStatusSchema,
          status(
            {},
            { [`web/${"A".repeat(129)}`]: { version: 1, removed: false } }
          )
        )
      )
    ).toBe("malformed")

    const service = (n: number) => ({
      service: name("s", n),
      state: "restarting",
      exitCode: 255,
      health: "unhealthy",
    })
    const states = (count: number, each: number) => ({
      apps: Object.fromEntries(
        Array.from({ length: count }, (_, n) => [
          name("a", n),
          { services: Array.from({ length: each }, (_, s) => service(s)) },
        ])
      ),
    })
    const fullest = states(
      LIMITS.appsPerServer,
      LIMITS.servicesPerServer / LIMITS.appsPerServer
    )
    expect(parseMessage(core.RunnerAppStatesSchema, fullest).ok).toBe(true)
    expect(
      code(
        parseMessage(
          core.RunnerAppStatesSchema,
          states(LIMITS.appsPerServer + 1, 0)
        )
      )
    ).toBe("malformed")
    expect(
      code(
        parseMessage(
          core.RunnerAppStatesSchema,
          states(
            LIMITS.servicesPerServer / LIMITS.servicesPerApp + 1,
            LIMITS.servicesPerApp
          )
        )
      )
    ).toBe("malformed")

    // The longest frame each request can bring, written out, is at most two thirds of its limit, and every limit is far below a message's.
    const written = (value: unknown) =>
      new TextEncoder().encode(JSON.stringify(value)).length
    const wide = "\u0001".repeat(16384)
    const longest = {
      version: written({
        result: { version: "1000.1000.1000", protocol: 1_000_000 },
      }),
      status: written({ result: largest }),
      state: written({ result: fullest }),
      apply: written({ event: "progress", line: wide.slice(0, 4096) }),
      logs: written({
        event: "log",
        service: "s".repeat(63),
        time: "2026-11-14T21:52:03.123456789+00:00",
        line: wide,
      }),
    } as const
    for (const [command, bytes] of Object.entries(longest)) {
      expect(bytes * 1.5).toBeLessThan(
        core.SESSION_FRAME_BYTES[command as keyof typeof longest]
      )
    }
    for (const limit of Object.values(core.SESSION_FRAME_BYTES))
      expect(limit).toBeLessThanOrEqual(LIMITS.messageBytes / 8)
  })
})
