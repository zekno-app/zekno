import { afterAll, expect, test } from "bun:test"

import { ready } from "../support/helpers"
import { realDocker } from "../support/real-docker-switch"
import { wire } from "../support/wire"

/**
 * One run with real Docker and a real container. It runs only with
 * ZEKNO_REAL_DOCKER=1 (test/support/real-docker-switch.ts) and starts no
 * Docker command without it. It only uses an image that is already on this
 * machine, so it never downloads anything, and it removes what it started.
 */
const IMAGE = "caddy:2.11.9"
const app = `e2e-${process.pid}`

async function docker(...args: string[]) {
  const child = Bun.spawn(["docker", ...args], {
    stdout: "pipe",
    stderr: "pipe",
  })
  return {
    code: await child.exited,
    out: (await new Response(child.stdout).text()).trim(),
  }
}

const available = await realDocker("the real-Docker run", async () => {
  const answers = await (async () => {
    try {
      return (
        (await docker("info", "--format", "{{.ServerVersion}}")).code === 0 &&
        (await docker("image", "inspect", IMAGE)).code === 0
      )
    } catch {
      return false
    }
  })()
  if (!answers)
    console.log(
      `Skipping the real-Docker run: Docker is not running or ${IMAGE} is not present.`
    )
  return answers
})

afterAll(async () => {
  if (available)
    await docker("compose", "-p", `zekno-${app}`, "down", "--timeout", "1")
})

test.skipIf(!available)(
  "SC-002: a real container starts with the secret in its environment",
  async () => {
    const m = await ready({ realDocker: true })
    m.compose(
      `services:\n  web:\n    image: ${IMAGE}\n    command: ["sh", "-c", "sleep 300"]\n    environment:\n      - GREETING\n`
    )
    m.typing("hello from a real container")
    expect(
      await m.zekno(
        "secret",
        "set",
        "GREETING",
        "--app",
        app,
        "--server",
        "dev"
      )
    ).toBe(0)

    const started = performance.now()
    expect(await m.zekno("deploy", "--app", app, "--server", "dev")).toBe(0)
    console.log(
      `deploy with real Docker: ${Math.round(performance.now() - started)} ms`
    )
    expect(m.lastOut()).toBe(
      `Deploy 1 of ${app} is running on dev with 1 secret.`
    )

    const printed = await docker(
      "compose",
      "-p",
      `zekno-${app}`,
      "exec",
      "-T",
      "web",
      "printenv",
      "GREETING"
    )
    expect(printed.out).toBe("hello from a real container")

    // A second deploy with nothing changed (specs/014-deploy-v2, tasks T041): no record is sent again,
    // and the container is started with the secret from the record the runner keeps.
    const w = wire(m.deps)
    expect(await m.zekno("deploy", "--app", app, "--server", "dev")).toBe(0)
    expect(m.lastOut()).toBe(
      `Deploy 2 of ${app} is running on dev with 1 secret.`
    )
    const [again] = w.requests("deploy") as { input: { records: unknown[] } }[]
    expect(again!.input.records).toEqual([])
    const printedAgain = await docker(
      "compose",
      "-p",
      `zekno-${app}`,
      "exec",
      "-T",
      "web",
      "printenv",
      "GREETING"
    )
    expect(printedAgain.out).toBe("hello from a real container")
  },
  120_000
)
