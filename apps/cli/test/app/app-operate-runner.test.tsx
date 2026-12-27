/**
 * The app's screens for operating a server: Home, one app, a deploy in progress
 * and setting a secret, drawn from a state and run against a real runner; split
 * by subject. This file: deploys from the app against a real runner. Secrets
 * and a server that cannot be reached, against one, are in
 * app-operate-secrets.test.tsx; the drawn screens in app-operate.test.tsx,
 * app-operate-narrow.test.tsx and app-operate-deploy.test.tsx.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { J10_RAILPACK } from "../../src/app/build-words"
import { COMPOSE_FILE } from "../../src/app/effects/deploys"
import { top } from "../../src/app/state/reading"
import { COMPOSE_V1, COMPOSE_V2 } from "../support/helpers"

import {
  closeOpened,
  onHome,
  deployKey,
  openDemo,
  ended,
} from "./app-operate-runner-helpers"

afterEach(closeOpened)

describe("operating against a real runner", () => {
  test("d deploys the folder from Home: each stage in order, the result, and Home and the history brought up to date", async () => {
    const { m, app } = await onHome()
    expect(app.state.team?.servers[0]?.apps).toMatchObject([
      { name: "demo", deploy: 1, outcome: "started", state: "unknown" },
    ])
    const stages: string[] = []
    app.store.subscribe(() => {
      const stage = app.state.deploy?.stage
      if (stage && stages.at(-1) !== stage) stages.push(stage)
    })
    await deployKey(app)
    await ended(app)
    expect(top(app.state)).toEqual({ name: "deploy", output: false })
    expect(stages).toEqual(["checked", "signed", "sent", "starting", "started"])
    expect(app.state.deploy).toMatchObject({
      server: "dev",
      app: "demo",
      sequence: 2,
      outcome: "started",
      replaces: 1,
      secretNames: [],
    })
    expect(app.state.deploy?.from).toEndWith(`/${COMPOSE_FILE}`)
    expect(m.docker.calls()).toHaveLength(2)
    const screen = app.draw()
    expect(screen).toMatch(/✔ Checked +✔ Signed +✔ Sent +✔ Started/)
    expect(screen).toMatch(/✔ demo is live on dev in \d+\.\ds/)
    await app.until(
      () => app.state.team?.servers[0]?.apps[0]?.deploy === 2,
      "Home to show deploy 2"
    )
    expect(app.state.team?.servers[0]?.reachable).toBe(true)
    app.press({ kind: "escape" })
    expect(app.draw()).toMatch(/❯ demo +2 +● unknown +just now/)
    expect(app.failures).toEqual([])
  })

  test("an app that does not start: ✖ Starting, what Docker reported, and that the number is used; the next deploy takes the next number", async () => {
    const { m, app } = await onHome()
    m.docker.failWith(1)
    m.docker.upPrints({
      stderr: "pull access denied for example/web, repository does not exist\n",
    })
    await deployKey(app)
    await ended(app)
    expect(app.state.deploy).toMatchObject({
      sequence: 2,
      outcome: "start_failed",
    })
    const screen = app.draw()
    expect(screen).toMatch(/✔ Checked +✔ Signed +✔ Sent +✖ Starting/)
    expect(screen).toContain(
      "✖ dev accepted deploy 2, but the app did not start."
    )
    expect(screen).toContain("Number 2 is used, so the next deploy will be 3.")
    expect(screen).toContain("╭─ Docker said ─")
    expect(screen).toContain(
      "pull access denied for example/web, repository does not exist"
    )

    m.docker.failWith(0)
    app.press({ kind: "escape" })
    await app.until(
      () => app.state.team?.servers[0]?.apps[0]?.outcome === "start_failed",
      "Home to show the failed deploy"
    )
    await deployKey(app)
    await app.until(
      () => app.state.deploy?.sequence === 3 && !app.state.deploy.running,
      "deploy 3"
    )
    expect(app.state.deploy?.outcome).toBe("started")
  })

  test("esc leaves a deploy that carries on, and its result arrives as a line on the screen below", async () => {
    const { m, app } = await onHome()
    m.docker.holdUp()
    await deployKey(app)
    await app.until(m.docker.upStarted, "Docker to start")
    app.press({ kind: "escape" })
    expect(top(app.state).name).toBe("home")
    expect(app.state.deploy?.running).toBe(true)
    // Home works meanwhile, but d and r wait for the deploy.
    app.press({ kind: "left" }, { kind: "right" })
    app.type("d")
    expect(top(app.state).name).toBe("home")
    m.docker.releaseUp()
    await ended(app)
    expect(top(app.state).name).toBe("home")
    expect(app.draw()).toMatch(/✔ demo is live on dev in \d+\.\ds/)
    expect(m.docker.calls()).toHaveLength(2)
  })

  test("q during a deploy says what it waits for, and closes when the deploy ends", async () => {
    const { m, app } = await onHome()
    m.docker.holdUp()
    await deployKey(app)
    await app.until(m.docker.upStarted, "Docker to start")
    app.type("q")
    expect(app.state.quitting).toBe(true)
    expect(app.state.exiting).toBe(false)
    expect(app.draw()).toContain("waiting for deploy 2 to finish")
    m.docker.releaseUp()
    await app.until(() => app.state.exiting, "the app to close")
    expect(app.state.deploy?.outcome).toBe("started")
  })

  test("r on the app screen deploys the selected earlier deploy again under the next number; r on Home the one before the latest", async () => {
    const { m, app } = await onHome(async (m) => {
      m.compose(COMPOSE_V2)
      expect(await m.zekno("deploy", "--app", "demo", "--server", "dev")).toBe(
        0
      )
    })
    await openDemo(app)
    expect(app.state.appView?.deploys.map((deploy) => deploy.sequence)).toEqual(
      [2, 1]
    )
    app.press({ kind: "down" })
    app.type("r")
    await ended(app)
    expect(app.state.deploy).toMatchObject({
      sequence: 3,
      outcome: "started",
      from: "what deploy 1 ran",
      replaces: 2,
    })
    expect(
      readFileSync(join(m.runnerHome, "apps/demo/compose.yaml"), "utf8")
    ).toBe(COMPOSE_V1)
    app.press({ kind: "escape" })
    await app.until(
      () => app.state.appView?.deploys[0]?.sequence === 3,
      "the history to show deploy 3"
    )
    expect(app.draw()).toMatch(/3 +✔ started, a rollback to 1/)

    app.press({ kind: "escape" })
    expect(top(app.state).name).toBe("home")
    app.type("r")
    await app.until(
      () => app.state.deploy?.sequence === 4 && !app.state.deploy.running,
      "deploy 4"
    )
    expect(app.state.deploy).toMatchObject({
      outcome: "started",
      from: "what deploy 2 ran",
    })
    expect(
      readFileSync(join(m.runnerHome, "apps/demo/compose.yaml"), "utf8")
    ).toBe(COMPOSE_V2)
  })

  test("with no compose.yaml and no Dockerfile in a folder that is not linked, d says J10's step-2 form: zekno deploy sets it up; nothing is signed", async () => {
    const { m, app } = await onHome(undefined, { linked: false })
    writeFileSync(join(m.project, "other.yaml"), COMPOSE_V1)
    rmSync(join(m.project, "compose.yaml"))
    app.type("d")
    await app.until(() => app.state.notice !== undefined, "a line")
    expect(app.state.notice).toEqual({ tone: "error", text: J10_RAILPACK })
    expect(app.state.deploy).toBeUndefined()
    expect(m.docker.calls()).toHaveLength(1)
  })
})
