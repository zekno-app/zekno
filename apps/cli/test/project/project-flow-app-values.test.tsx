/**
 * zekno.json in use: what single commands and the app take from a folder's
 * project file, whoever wrote it. This file: the app in a project folder, with
 * missing values before a deploy and with servers and apps the link names. The
 * tests are in nine files: project-flow.test.tsx (single commands in a linked
 * folder), project-flow-unsigned.test.tsx (a file not signed by the team),
 * project-flow-copy.test.tsx (a signed file copied into another folder),
 * project-flow-signed.test.tsx (the happy paths), project-flow-app.test.tsx,
 * project-flow-app-values.test.tsx and project-flow-app-other.test.tsx (the app
 * in a project folder), and project-flow-screens.test.tsx and
 * project-flow-screens-questions.test.tsx (the two screens and the reducer's
 * part).
 */
import { afterEach, describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { linkedElsewhere } from "../../src/app/effects/links"
import { loadStart } from "../../src/app/effects/profile"
import { NOT_DEPLOYED } from "../../src/app/state/questions"
import { top } from "../../src/app/state/reading"
import { filesUnder, ready } from "../support/helpers"
import {
  COMPOSE_TWO,
  COMPOSE_PLAIN,
  linkHere,
  deployed,
  fileOf,
  lastLine,
  words,
} from "./project-flow-helpers"
import {
  closeOpened,
  openApp,
  onHome,
  ended,
  skipValues,
  setValue,
} from "./project-flow-app-helpers"

afterEach(closeOpened)

describe("the app in a project folder", () => {
  test("missing values are listed before a deploy, each set with the hidden prompt, then the deploy goes on with them", async () => {
    const DATABASE = "postgres://only-the-runner-reads-this"
    const SESSION = "session-value-never-shown"
    const { m, app } = await onHome(COMPOSE_TWO, (m) =>
      linkHere(m, { app: "demo", server: "dev" })
    )
    app.type("d")
    await app.until(() => top(app.state).name === "set-secret", "the list")
    expect(top(app.state)).toMatchObject({
      server: "dev",
      app: "demo",
      missing: ["DATABASE_URL", "SESSION_KEY"],
      file: "compose.yaml",
      at: 0,
      question: "value",
    })
    const seen: string[] = []
    const look = () => seen.push(JSON.stringify(app.state), app.draw())
    look()
    let screen = words(app.draw())
    expect(screen).toContain("› dev › demo › set a secret 1 of 2")
    expect(screen).toContain(
      "! compose.yaml expects 2 values that are not set yet."
    )
    expect(screen).toContain(
      "Set them now, or press esc and deploy without them."
    )
    expect(screen).toMatch(/❯ DATABASE_URL +not set SESSION_KEY +not set/)
    expect(screen).toContain("? Value ›")
    expect(screen).toContain("hidden as you type")
    expect(screen).toContain("enter save esc cancel")
    // $HOME is reserved and ${PORT:-80} has a default: neither is listed.
    expect(screen).not.toContain("HOME")
    expect(screen).not.toContain("PORT")

    await setValue(app, DATABASE)
    look()
    screen = words(app.draw())
    expect(top(app.state)).toMatchObject({
      at: 1,
      done: ["DATABASE_URL"],
      question: "value",
    })
    expect(screen).toContain("2 of 2")
    expect(screen).toContain(
      "! compose.yaml expects 1 value that is not set yet."
    )
    expect(screen).toContain("Set it now, or press esc and deploy without it.")
    expect(screen).toMatch(/DATABASE_URL +set ❯ SESSION_KEY +not set/)

    await setValue(app, SESSION)
    await ended(app)
    look()
    expect(app.state.deploy).toMatchObject({
      sequence: 2,
      outcome: "started",
      secretNames: ["DATABASE_URL", "SESSION_KEY"],
    })
    const env = m.docker.calls().at(-1)!.env
    expect(env.DATABASE_URL).toBe(DATABASE)
    expect(env.SESSION_KEY).toBe(SESSION)
    for (const frame of seen) {
      expect(frame).not.toContain(DATABASE)
      expect(frame).not.toContain(SESSION)
    }
    for (const file of filesUnder(m.home)) {
      expect(file.content).not.toContain(DATABASE)
      expect(file.content).not.toContain(SESSION)
    }
    expect(readFileSync(join(m.project, "zekno.json"), "utf8")).not.toContain(
      "only-the-runner"
    )
    expect(app.failures).toEqual([])
  })

  test("esc at the prompt returns to the list and signs nothing; esc on the list asks; n deploys nothing, y deploys without them", async () => {
    const { m, app } = await onHome(COMPOSE_TWO, (m) =>
      linkHere(m, { app: "demo", server: "dev" })
    )
    const ups = m.docker.calls().length
    app.type("d")
    await app.until(() => top(app.state).name === "set-secret", "the list")
    expect(lastLine(app.draw())).toBe("enter save  esc cancel")
    app.press({ kind: "escape" })
    expect(top(app.state)).toMatchObject({
      name: "set-secret",
      question: undefined,
    })
    expect(lastLine(app.draw())).toBe(
      "↑↓ move  enter set  esc deploy without them"
    )
    await Bun.sleep(100)
    expect(app.state.deploy).toBeUndefined()

    app.press({ kind: "escape" })
    expect(app.state.question).toEqual({
      kind: "skip-values",
      server: "dev",
      app: "demo",
      names: ["DATABASE_URL", "SESSION_KEY"],
    })
    const asked = app.draw()
    expect(words(asked)).toContain("Deploy demo to dev without 2 values?")
    expect(lastLine(asked)).toBe("y deploy  n do not deploy")
    app.type("n")
    expect(top(app.state).name).toBe("home")
    expect(app.state.notice).toEqual({ tone: "info", text: NOT_DEPLOYED })
    expect(words(app.draw())).toContain(NOT_DEPLOYED)
    await Bun.sleep(100)
    expect(app.state.deploy).toBeUndefined()
    expect(m.docker.calls()).toHaveLength(ups)

    // Esc on the question is no as well.
    app.type("d")
    await app.until(
      () => top(app.state).name === "set-secret",
      "the list again"
    )
    app.press({ kind: "escape" }, { kind: "escape" }, { kind: "escape" })
    expect(top(app.state).name).toBe("home")
    expect(app.state.notice?.text).toBe(NOT_DEPLOYED)

    app.type("d")
    await app.until(
      () => top(app.state).name === "set-secret",
      "the list once more"
    )
    skipValues(app)
    await ended(app)
    expect(app.state.deploy).toMatchObject({ sequence: 2, outcome: "started" })
    expect(m.docker.calls()).toHaveLength(ups + 1)
    expect(m.docker.calls().at(-1)!.env.DATABASE_URL).toBeUndefined()
    expect(app.failures).toEqual([])
  })

  test("what is signed is the text whose names were listed: an edit while the list is open is not deployed", async () => {
    const { m, app } = await onHome(COMPOSE_TWO, (m) =>
      linkHere(m, { app: "demo", server: "dev" })
    )
    app.type("d")
    await app.until(() => top(app.state).name === "set-secret", "the list")
    m.compose(COMPOSE_PLAIN.replace("web:1", "edited-meanwhile:1"))
    skipValues(app)
    await ended(app)
    expect(deployed(m, "demo")).toBe(COMPOSE_TWO)
  })

  test("a value already set is not listed; with every value set there is no list", async () => {
    const { m, app } = await onHome(COMPOSE_TWO, async (m) => {
      await linkHere(m, { app: "demo", server: "dev" })
      m.typing("set-before")
      expect(await m.zekno("secret", "set", "DATABASE_URL")).toBe(0)
    })
    app.type("d")
    await app.until(() => top(app.state).name === "set-secret", "the list")
    expect(top(app.state)).toMatchObject({ missing: ["SESSION_KEY"] })
    await setValue(app, "now-set")
    await ended(app)
    app.press({ kind: "escape" })
    app.type("d")
    await app.until(
      () => app.state.deploy?.sequence === 3 && !app.state.deploy.running,
      "deploy 3 with no list"
    )
    expect(m.docker.calls().at(-1)!.env).toMatchObject({
      DATABASE_URL: "set-before",
      SESSION_KEY: "now-set",
    })
  })

  test("in a folder that is not linked: first the question, then the list", async () => {
    const { m, app } = await onHome(COMPOSE_TWO)
    app.type("d")
    await app.until(() => app.state.question !== undefined, "the question")
    app.press({ kind: "enter" })
    await app.until(() => top(app.state).name === "set-secret", "the list")
    expect(existsSync(join(m.project, "zekno.json"))).toBe(true)
    skipValues(app)
    await ended(app)
    expect(app.state.deploy).toMatchObject({ sequence: 2, outcome: "started" })
  })

  test("on a server with no apps yet, d deploys the app the folder is linked to", async () => {
    const m = await ready()
    expect(
      await m.zekno(
        "server",
        "add",
        "staging",
        "--local",
        "--home",
        tempDir("staging")
      )
    ).toBe(0)
    m.compose(COMPOSE_PLAIN)
    await linkHere(m, { app: "fresh", server: "staging" })
    expect(
      await m.zekno(
        "server",
        "add",
        "empty",
        "--local",
        "--home",
        tempDir("empty")
      )
    ).toBe(0)
    const app = openApp(m, await loadStart(m.deps))
    expect(top(app.state)).toEqual({
      name: "home",
      pane: "servers",
      server: 1,
      app: 0,
    })
    // Another server with no apps is not the folder's: nothing is deployed there.
    app.press({ kind: "down" })
    app.type("d")
    await app.until(() => app.state.notice !== undefined, "a line")
    expect(app.state.notice).toEqual({
      tone: "info",
      text: linkedElsewhere({ app: "fresh", server: "staging" }),
    })
    expect(app.state.deploy).toBeUndefined()
    app.press({ kind: "up" })
    app.type("d")
    await ended(app)
    expect(app.state.deploy).toMatchObject({
      server: "staging",
      app: "fresh",
      sequence: 1,
      outcome: "started",
    })
    expect(app.failures).toEqual([])
  })

  test("a zekno.json naming a server that is no longer connected supplies nothing: d says so, asks nothing and deploys nothing", async () => {
    const m = await ready()
    expect(await m.zekno("deploy", "--app", "demo", "--server", "dev")).toBe(0)
    // Accepted while prod was connected; prod has since been taken off this machine's profile.
    expect(
      await m.zekno(
        "server",
        "add",
        "prod",
        "--local",
        "--home",
        tempDir("prod")
      )
    ).toBe(0)
    await linkHere(m, { app: "web", server: "prod" })
    m.tamper("profile.json", (profile) => ({
      ...profile,
      servers: profile.servers.filter(
        (server: { name: string }) => server.name !== "prod"
      ),
    }))
    const ups = m.docker.calls().length
    const app = openApp(m, await loadStart(m.deps))
    app.press({ kind: "right" })
    app.type("d")
    await app.until(
      () => app.state.notice?.text.includes("not connected") === true,
      "the line"
    )
    expect(app.state.notice).toEqual({
      tone: "error",
      text: `${fileOf(m)} names a server "prod" that is not connected to this machine.`,
    })
    expect(app.state.question).toBeUndefined()
    await Bun.sleep(100)
    expect(app.state.deploy).toBeUndefined()
    expect(m.docker.calls()).toHaveLength(ups)
    expect(app.failures).toEqual([])
  })

  test("a folder linked to an app its server does not have yet: d deploys it as a first deploy, whichever row is marked, and replaces nothing", async () => {
    const { app } = await onHome(COMPOSE_PLAIN, async (m) => {
      expect(
        await m.zekno("deploy", "--app", "billing", "--server", "dev")
      ).toBe(0)
      expect(await m.zekno("link", "--app", "fresh", "--server", "dev")).toBe(0)
    })
    // The linked app is not on the server yet, so it has no row to select: another app is marked.
    const before = app.state.team!.servers[0]!.apps.map((row) => [
      row.name,
      row.deploy,
    ])
    expect(before.map(([name]) => name)).not.toContain("fresh")
    expect(before.length).toBeGreaterThan(0)
    app.type("d")
    await ended(app)
    expect(app.state.deploy).toMatchObject({
      server: "dev",
      app: "fresh",
      sequence: 1,
      outcome: "started",
    })
    // The apps that were there were not touched: each still has the deploy it had.
    const after = app.state.team!.servers[0]!.apps.map((row) => [
      row.name,
      row.deploy,
    ])
    for (const row of before) expect(after).toContainEqual(row)
    expect(after.map(([name]) => name)).toContain("fresh")
    expect(app.failures).toEqual([])
  })
})
