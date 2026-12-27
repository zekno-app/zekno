/**
 * The app's screens for operating a server: Home, one app, a deploy in progress
 * and setting a secret, drawn from a state and run against a real runner; split
 * by subject. This file: secrets set and removed in the app against a real
 * runner, and a server that cannot be reached. Deploys against one are in
 * app-operate-runner.test.tsx; the drawn screens in app-operate.test.tsx,
 * app-operate-narrow.test.tsx and app-operate-deploy.test.tsx.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { loadStart } from "../../src/app/effects/profile"
import { hiddenPromptOpen, top } from "../../src/app/state/reading"
import { type OpDeps } from "../../src/cli/context"
import {
  connect,
  type ConnectOptions,
  type Target,
} from "../../src/server/transport"
import { filesUnder, ready } from "../support/helpers"
import { pane } from "./app-operate-helpers"

import {
  closeOpened,
  openApp,
  onHome,
  deployKey,
  openDemo,
  ended,
} from "./app-operate-runner-helpers"

afterEach(closeOpened)

describe("operating against a real runner", () => {
  test("a secret set in the app: typed into the hidden prompt, stored, marked as after the deploy, and its value is never in the state or on screen", async () => {
    const VALUE = "s3cr3t-value-only-the-runner-may-read"
    const { m, app } = await onHome()
    await openDemo(app)
    app.type("s")
    app.type("API_KEY")
    app.press({ kind: "enter" })
    expect(hiddenPromptOpen(app.state)).toBe(true)

    const seen: string[] = []
    const look = () => seen.push(JSON.stringify(app.state), app.draw())
    look()
    for (const char of VALUE) {
      app.hidden(char)
      look()
    }
    app.hidden("\r", { return: true })
    look()
    await app.until(
      () => top(app.state).name === "app",
      "the value to be stored"
    )
    look()
    expect(app.state.notice).toEqual({
      tone: "success",
      text: "Set API_KEY, version 1, for demo on dev. It takes effect on the next deploy.",
    })
    await app.until(
      () => app.state.appView?.secrets.length === 1,
      "the secrets to be read again"
    )
    expect(app.state.appView?.secrets).toEqual([
      { name: "API_KEY", version: 1, removed: false, afterDeploy: true },
    ])
    look()
    expect(app.draw()).toMatch(/API_KEY +version 1/)
    expect(pane(app.draw(), "Secrets")).toContain(
      "! API_KEY was set after deploy 1. It takes effect on the next deploy."
    )

    for (const frame of seen) {
      expect(frame).not.toContain(VALUE)
      expect(frame).not.toContain("only-the-runner")
    }
    for (const file of filesUnder(m.home))
      expect(file.content).not.toContain(VALUE)
    m.out.length = 0
    expect(
      await m.zekno("secret", "ls", "--app", "demo", "--server", "dev")
    ).toBe(0)
    expect(m.out).toEqual(["API_KEY\tversion 1"])

    // The next deploy carries it to the runner, and only the runner opens it.
    await deployKey(app)
    await ended(app)
    expect(m.docker.calls().at(-1)!.env.API_KEY).toBe(VALUE)
    app.press({ kind: "escape" })
    await app.until(
      () => app.state.appView?.secrets[0]?.afterDeploy === false,
      "the note to go"
    )
    expect(app.draw()).not.toContain("was set after deploy")
    expect(app.failures).toEqual([])
  })

  test("the hidden prompt's rules: several lines refused with the pointer to --stdin, empty not stored, Ctrl-C cancels the prompt only, esc goes back", async () => {
    const { m, app } = await onHome()
    await openDemo(app)
    app.type("s")
    app.type("TOKEN")
    app.press({ kind: "enter" })

    app.hidden("first line\rsecond line")
    expect(app.state.notice).toEqual({
      tone: "error",
      text: "That value has more than one line. Pipe it in and add `--stdin`.",
    })
    expect(hiddenPromptOpen(app.state)).toBe(true)

    app.hidden("\r", { return: true })
    await app.until(
      () =>
        app.state.notice?.text === "No value was given, so nothing was set.",
      "the empty value to be refused"
    )
    expect(hiddenPromptOpen(app.state)).toBe(true)

    // Control keys never become part of the value; Ctrl-C closes the prompt, not the app.
    app.hidden("half")
    app.hidden("c", { ctrl: true })
    expect(app.state.exiting).toBe(false)
    expect(app.state.quitting).toBe(false)
    expect(top(app.state)).toMatchObject({
      name: "set-secret",
      question: "name",
      secretName: "TOKEN",
    })
    // What was typed before Ctrl-C is gone: the next value starts empty.
    app.press({ kind: "enter" })
    app.hidden("whole")
    app.hidden("\r", { return: true })
    await app.until(
      () => app.state.appView?.secrets.length === 1,
      "the value to be stored"
    )
    expect(top(app.state).name).toBe("app")

    app.type("s")
    app.type("OTHER")
    app.press({ kind: "enter" })
    app.hidden("", { escape: true })
    expect(top(app.state).name).toBe("app")

    m.out.length = 0
    expect(
      await m.zekno("secret", "ls", "--app", "demo", "--server", "dev")
    ).toBe(0)
    expect(m.out).toEqual(["TOKEN\tversion 1"])
    // What was stored is "whole": the runner gets it with the next deploy.
    await deployKey(app)
    await ended(app)
    expect(m.docker.calls().at(-1)!.env.TOKEN).toBe("whole")
  })

  test("x removes a secret after a confirm; esc keeps it", async () => {
    const { m, app } = await onHome(async (m) => {
      m.typing("kept-or-removed")
      expect(
        await m.zekno(
          "secret",
          "set",
          "API_KEY",
          "--app",
          "demo",
          "--server",
          "dev"
        )
      ).toBe(0)
      expect(await m.zekno("deploy", "--app", "demo", "--server", "dev")).toBe(
        0
      )
    })
    await openDemo(app)
    app.press({ kind: "tab" })
    app.type("x")
    expect(app.state.question).toEqual({
      kind: "remove-secret",
      server: "dev",
      app: "demo",
      name: "API_KEY",
    })
    expect(app.draw()).toContain("╭─ Remove API_KEY? ─")
    app.press({ kind: "escape" })
    expect(app.state.question).toBeUndefined()

    app.type("x")
    app.press({ kind: "enter" })
    await app.until(
      () => app.state.appView?.secrets[0]?.removed === true,
      "the secret to show as removed"
    )
    expect(app.state.notice).toEqual({
      tone: "success",
      text: "Removed API_KEY from demo on dev. It takes effect on the next deploy.",
    })
    const screen = app.draw()
    expect(screen).toMatch(/API_KEY +removed/)
    expect(pane(screen, "Secrets")).toContain(
      "! API_KEY was removed after deploy 2. It takes effect on the next deploy."
    )
    m.out.length = 0
    expect(
      await m.zekno("secret", "ls", "--app", "demo", "--server", "dev")
    ).toBe(0)
    expect(m.lastOut()).toBe("demo on dev has no secrets.")
  })

  test("a server that cannot be reached is marked while the others answer, and nothing waits for a slow one", async () => {
    const m = await ready()
    expect(await m.zekno("server", "add", "gone", "--local")).toBe(0)
    expect(await m.zekno("server", "add", "slow", "--local")).toBe(0)
    expect(await m.zekno("deploy", "--app", "demo", "--server", "gone")).toBe(0)
    const homes = Object.fromEntries(
      JSON.parse(
        readFileSync(join(m.home, "profile.json"), "utf8")
      ).servers.map((server: { name: string; target: { home: string } }) => [
        server.name,
        server.target.home,
      ])
    )
    // `gone` is a connection that fails at once, `slow` one that says nothing for two seconds.
    const deps: OpDeps = {
      ...m.deps,
      connect: (target: Target, runner: string[], options?: ConnectOptions) => {
        const home = target.kind === "local" ? target.home : undefined
        if (home === homes.gone)
          return connect(target, ["sh", "-c", "exit 255", "sh"], options)
        if (home === homes.slow)
          return connect(target, ["sh", "-c", "sleep 2", "sh"], options)
        return connect(target, runner, options)
      },
    }
    const app = openApp(m, await loadStart(deps), deps)
    const checked = app.effects.checkServers()
    const reachable = () =>
      Object.fromEntries(
        app.state.team!.servers.map((server) => [server.name, server.reachable])
      )
    await app.until(
      () => reachable().dev === true && reachable().gone === false,
      "dev and gone to be known"
    )
    expect(reachable().slow).toBeUndefined()
    // Keys work while slow is still being asked.
    app.press({ kind: "down" })
    const screen = app.draw()
    expect(screen).toMatch(/❯ gone +✖/)
    expect(screen).toMatch(/ {3}dev +●/)
    expect(screen).toMatch(/❯ demo +1 +● unknown/)
    expect(pane(screen, "Apps on gone")).toContain(
      "✖ gone could not be reached. Numbers are from this machine's history."
    )
    expect(pane(screen, "Apps on gone")).toContain(
      "The runner did not answer as expected. Check that it is installed and reachable."
    )
    await checked
    expect(reachable()).toEqual({ dev: true, gone: false, slow: false })
    expect(app.failures).toEqual([])
  }, 15_000)
})
