/**
 * zekno.json in use: what single commands and the app take from a folder's
 * project file, whoever wrote it. This file: the app in a project folder, when
 * d is pressed on another app or server than the link names. The tests are in
 * nine files: project-flow.test.tsx (single commands in a linked folder),
 * project-flow-unsigned.test.tsx (a file not signed by the team),
 * project-flow-copy.test.tsx (a signed file copied into another folder),
 * project-flow-signed.test.tsx (the happy paths), project-flow-app.test.tsx,
 * project-flow-app-values.test.tsx and project-flow-app-other.test.tsx (the app
 * in a project folder), and project-flow-screens.test.tsx and
 * project-flow-screens-questions.test.tsx (the two screens and the reducer's
 * part).
 */
import { afterEach, describe, expect, test } from "bun:test"
import { readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { acceptedLinks } from "../../src/project/accepted"
import { loadStart } from "../../src/app/effects/profile"
import type { AppKey } from "../../src/app/keys"
import { NOT_DEPLOYED } from "../../src/app/state/questions"
import { top } from "../../src/app/state/reading"
import { ready } from "../support/helpers"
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
} from "./project-flow-app-helpers"

afterEach(closeOpened)

describe("the app in a project folder", () => {
  /**
   * A machine with demo and billing on dev, this folder linked to demo, and
   * the app open on Home with demo selected. Every read of the keychain and
   * every runner started from then on is counted: the app verifying the
   * profile when it opened is one read.
   */
  async function linkedToDemo(compose = COMPOSE_PLAIN) {
    let keychain = 0
    let started = 0
    const { m, app } = await onHome(compose, async (m) => {
      expect(
        await m.zekno("deploy", "--app", "billing", "--server", "dev")
      ).toBe(0)
      expect(await m.zekno("link", "--app", "demo", "--server", "dev")).toBe(0)
      const get = m.keyStore.get
      m.keyStore.get = (name) => (keychain++, get(name))
      const reach = m.deps.connect
      m.deps.connect = (...args) => (started++, reach(...args))
    })
    return { m, app, keychain: () => keychain, started: () => started }
  }

  /** Keys at a terminal arrive one event apart: the press before has finished by the next. */
  const nextKey = () => Bun.sleep(10)

  test("d on another app of a linked folder asks first, naming the link and the app; nothing is read, signed or sent before y", async () => {
    const { m, app, keychain, started } = await linkedToDemo()
    const read = keychain()
    const link = readFileSync(join(m.project, "zekno.json"), "utf8")
    const accepted = acceptedLinks(m.home)
    const ups = m.docker.calls().length
    // billing was deployed last, so it is listed first; demo, the folder's own, is selected.
    expect(app.state.team!.servers[0]!.apps.map((row) => row.name)).toEqual([
      "billing",
      "demo",
    ])
    expect(top(app.state)).toMatchObject({ name: "home", pane: "apps", app: 1 })
    app.press({ kind: "up" })
    app.type("d")
    expect(app.state.question).toEqual({
      kind: "deploy-elsewhere",
      server: "dev",
      app: "billing",
      linked: { server: "dev", app: "demo" },
    })
    const asked = app.draw()
    expect(asked).toContain("╭─ This folder is linked to demo on dev ─")
    expect(words(asked)).toContain(
      "You selected billing. Deploy this folder to billing? It replaces what billing runs now."
    )
    expect(words(asked)).toContain("y deploy to billing n do not deploy")
    expect(lastLine(asked)).toBe("y deploy to billing  n do not deploy")
    await nextKey()
    // Enter, q and other keys answer nothing.
    for (const k of [
      { kind: "enter" },
      { kind: "text", text: "q" },
      { kind: "text", text: "d" },
      { kind: "down" },
    ] as AppKey[])
      app.press(k)
    expect(app.state.question?.kind).toBe("deploy-elsewhere")
    expect(app.state.exiting).toBe(false)

    // n: nothing deployed, and said so.
    app.type("n")
    expect(app.state.question).toBeUndefined()
    expect(top(app.state).name).toBe("home")
    expect(app.state.notice).toEqual({ tone: "info", text: NOT_DEPLOYED })
    expect(words(app.draw())).toContain(NOT_DEPLOYED)
    // esc: the same.
    app.type("d")
    expect(app.state.question?.kind).toBe("deploy-elsewhere")
    await nextKey()
    app.press({ kind: "escape" })
    expect(app.state.question).toBeUndefined()
    expect(app.state.notice).toEqual({ tone: "info", text: NOT_DEPLOYED })
    await Bun.sleep(150)
    expect(app.state.deploy).toBeUndefined()
    expect(keychain()).toBe(read)
    expect(started()).toBe(0)
    expect(m.docker.calls()).toHaveLength(ups)

    // y: the folder's Compose file, as read when d was pressed, goes to billing; an edit after that is not deployed.
    const FOLDER = COMPOSE_PLAIN.replace("web:1", "from-this-folder:1")
    m.compose(FOLDER)
    app.type("d")
    expect(app.state.question?.kind).toBe("deploy-elsewhere")
    m.compose(COMPOSE_PLAIN.replace("web:1", "edited-meanwhile:1"))
    await nextKey()
    expect(keychain()).toBe(read)
    app.type("y")
    await ended(app)
    expect(app.state.deploy).toMatchObject({
      server: "dev",
      app: "billing",
      sequence: 2,
      outcome: "started",
    })
    expect(deployed(m, "billing")).toBe(FOLDER)
    expect(keychain()).toBeGreaterThan(read)
    // demo, the link and what this machine accepted are as they were; nothing was written.
    expect(
      app.state.team!.servers[0]!.apps.find((row) => row.name === "demo")
        ?.deploy
    ).toBe(1)
    expect(readFileSync(join(m.project, "zekno.json"), "utf8")).toBe(link)
    expect(acceptedLinks(m.home)).toEqual(accepted)
    expect(app.state.linked).toEqual({
      server: "dev",
      app: "demo",
      compose: "compose.yaml",
    })
    expect(app.failures).toEqual([])
  })

  test("the same question over the app screen; on the folder's own app, d deploys at once", async () => {
    const { m, app, keychain } = await linkedToDemo()
    const ups = m.docker.calls().length
    app.press({ kind: "up" }, { kind: "enter" })
    await app.until(
      () => app.state.appView?.app === "billing",
      "billing's history"
    )
    // Opening the app screen verified the profile; from here nothing more is read before y.
    const read = keychain()
    app.type("d")
    expect(app.state.question).toEqual({
      kind: "deploy-elsewhere",
      server: "dev",
      app: "billing",
      linked: { server: "dev", app: "demo" },
    })
    expect(lastLine(app.draw())).toBe("y deploy to billing  n do not deploy")
    await nextKey()
    app.press({ kind: "escape" })
    expect(top(app.state)).toMatchObject({ name: "app", app: "billing" })
    expect(app.state.notice?.text).toBe(NOT_DEPLOYED)
    expect(words(app.draw())).toContain(NOT_DEPLOYED)
    await Bun.sleep(100)
    expect(m.docker.calls()).toHaveLength(ups)
    expect(keychain()).toBe(read)

    // demo, the folder's own: no question.
    app.press({ kind: "escape" }, { kind: "down" })
    app.type("d")
    expect(app.state.question).toBeUndefined()
    await ended(app)
    expect(app.state.deploy).toMatchObject({
      server: "dev",
      app: "demo",
      sequence: 2,
      outcome: "started",
    })
    expect(app.failures).toEqual([])
  })

  test("another server: the question names it, and y deploys the folder to the app selected there, its missing values listed first", async () => {
    const m = await ready()
    const stagingHome = tempDir("staging")
    expect(
      await m.zekno(
        "server",
        "add",
        "staging",
        "--local",
        "--home",
        stagingHome
      )
    ).toBe(0)
    expect(await m.zekno("deploy", "--app", "web", "--server", "staging")).toBe(
      0
    )
    expect(await m.zekno("deploy", "--app", "demo", "--server", "dev")).toBe(0)
    m.compose(COMPOSE_TWO)
    expect(await m.zekno("link", "--app", "demo", "--server", "dev")).toBe(0)
    const app = openApp(m, await loadStart(m.deps))
    expect(top(app.state)).toMatchObject({ name: "home", server: 0, app: 0 })
    app.press({ kind: "left" }, { kind: "down" }, { kind: "right" })
    app.type("d")
    expect(app.state.question).toEqual({
      kind: "deploy-elsewhere",
      server: "staging",
      app: "web",
      linked: { server: "dev", app: "demo" },
    })
    const asked = app.draw()
    expect(asked).toContain("╭─ This folder is linked to demo on dev ─")
    expect(words(asked)).toContain(
      "You selected web on staging. Deploy this folder to web on staging? It replaces what web runs now."
    )
    expect(lastLine(asked)).toBe("y deploy to web  n do not deploy")
    await nextKey()
    app.type("y")
    // The values the folder's file expects, for web on staging.
    await app.until(() => top(app.state).name === "set-secret", "the list")
    expect(top(app.state)).toMatchObject({
      server: "staging",
      app: "web",
      missing: ["DATABASE_URL", "SESSION_KEY"],
      file: "compose.yaml",
    })
    skipValues(app)
    await ended(app)
    expect(app.state.deploy).toMatchObject({
      server: "staging",
      app: "web",
      sequence: 2,
      outcome: "started",
    })
    expect(
      readFileSync(join(stagingHome, "apps", "web", "compose.yaml"), "utf8")
    ).toBe(COMPOSE_TWO)
    // demo on dev, the folder's own, was not touched.
    expect(
      m.docker.calls().filter((call) => call.args.includes("zekno-demo"))
    ).toHaveLength(1)
    expect(app.failures).toEqual([])
  })

  test("a zekno.json whose Compose file leads outside its folder is refused at d, and nothing is signed", async () => {
    const { m, app } = await onHome(COMPOSE_PLAIN, async (m) => {
      // Accepted with its Compose file in place; then swapped for a link out of the folder.
      m.compose(COMPOSE_PLAIN, "linked.yaml")
      await linkHere(m, { app: "demo", server: "dev", compose: "linked.yaml" })
      rmSync(join(m.project, "linked.yaml"))
      const outside = join(tempDir("outside"), "private.yaml")
      writeFileSync(outside, COMPOSE_PLAIN)
      symlinkSync(outside, join(m.project, "linked.yaml"))
    })
    app.type("d")
    await app.until(() => app.state.notice !== undefined, "a line")
    expect(app.state.notice).toEqual({
      tone: "error",
      text: `linked.yaml, named by ${fileOf(m)}, leads outside the folder that holds it. zekno does not follow it there.`,
    })
    expect(app.state.deploy).toBeUndefined()
    expect(m.docker.calls()).toHaveLength(1)
  })
})
