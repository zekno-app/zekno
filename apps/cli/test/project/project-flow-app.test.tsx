/**
 * zekno.json in use: what single commands and the app take from a folder's
 * project file, whoever wrote it. This file: the app in a project folder, as it
 * opens and at the first deploy of a folder. The tests are in nine files:
 * project-flow.test.tsx (single commands in a linked folder),
 * project-flow-unsigned.test.tsx (a file not signed by the team),
 * project-flow-copy.test.tsx (a signed file copied into another folder),
 * project-flow-signed.test.tsx (the happy paths), project-flow-app.test.tsx,
 * project-flow-app-values.test.tsx and project-flow-app-other.test.tsx (the app
 * in a project folder), and project-flow-screens.test.tsx and
 * project-flow-screens-questions.test.tsx (the two screens and the reducer's
 * part).
 */
import { afterEach, describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { acceptedLinks } from "../../src/project/accepted"
import { loadStart } from "../../src/app/effects/profile"
import { top } from "../../src/app/state/reading"
import { initialState } from "../../src/app/state/state"
import { ready } from "../support/helpers"
import {
  COMPOSE_PLAIN,
  link,
  linkHere,
  fileOf,
  draw,
  words,
} from "./project-flow-helpers"
import {
  closeOpened,
  signerOfFolder,
  openApp,
  onHome,
  ended,
} from "./project-flow-app-helpers"

afterEach(closeOpened)

describe("the app in a project folder", () => {
  test("reads the keychain once as it opens, and once for its first deploy, which signs; zekno.json is judged against the team list it opened with", async () => {
    const m = await ready()
    m.compose(COMPOSE_PLAIN)
    await linkHere(m, { app: "demo", server: "dev" })
    let reads = 0
    const get = m.keyStore.get
    m.keyStore.get = (key) => (reads++, get(key))
    const app = openApp(m, await loadStart(m.deps))
    expect(app.state.linked).toEqual({
      server: "dev",
      app: "demo",
      compose: "compose.yaml",
    })
    expect(reads).toBe(1)
    app.type("d")
    await app.until(() => app.state.deploy !== undefined, "the deploy to start")
    await ended(app)
    expect(app.state.deploy?.outcome).toBe("started")
    expect(reads).toBe(2)
    expect(app.failures).toEqual([])
  })

  test("opens focused on the linked server and app, says the folder is linked, and names its Compose file", async () => {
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
    for (const app of ["demo", "web"])
      expect(await m.zekno("deploy", "--app", app, "--server", "staging")).toBe(
        0
      )
    await linkHere(m, { app: "demo", server: "staging" })
    const start = await loadStart(m.deps)
    expect(start).toMatchObject({
      kind: "team",
      linked: { server: "staging", app: "demo", compose: "compose.yaml" },
    })
    const state = initialState(start, { columns: 100, rows: 30 })
    // web was deployed last, so it is listed first; demo is selected all the same.
    expect(top(state)).toEqual({
      name: "home",
      pane: "apps",
      server: 1,
      app: 1,
    })
    const screen = words(draw(state))
    expect(screen).toContain("Apps on staging")
    expect(screen).toContain(
      "This folder is linked to demo on staging by zekno.json."
    )
    expect(draw(state)).toMatch(/file +compose\.yaml/)
  })

  test("a zekno.json that cannot be used is said on Home, and the app opens all the same", async () => {
    const m = await ready()
    link(m, "{ nope")
    const broken = await loadStart(m.deps)
    expect(broken).toMatchObject({
      kind: "team",
      problem: `${fileOf(m)} is not valid JSON.`,
    })
    const screen = draw(initialState(broken, { columns: 100, rows: 30 }))
    expect(screen).toContain("✖ ")
    expect(words(screen)).toContain("is not valid JSON.")
    link(m, { app: "web", server: "prod" })
    const foreign = await loadStart(m.deps)
    expect(foreign).toMatchObject({
      kind: "team",
      problem:
        "zekno.json here is not signed by your team, so zekno does not use it. It names web on prod.",
    })
    expect(
      foreign.kind === "team" && (foreign.linked ?? foreign.firstUse)
    ).toBeUndefined()
    // From a folder below, the file is named by its path.
    mkdirSync(join(m.project, "sub"))
    expect(
      await loadStart({ ...m.deps, cwd: join(m.project, "sub") })
    ).toMatchObject({
      problem: `${fileOf(m)} is not signed by your team, so zekno does not use it. It names web on prod.`,
    })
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
    const unknown = await loadStart(m.deps)
    expect(unknown).toMatchObject({
      kind: "team",
      problem: `${fileOf(m)} names a server "prod" that is not connected to this machine.`,
    })
    expect(unknown.kind === "team" && unknown.linked).toBeUndefined()
  })

  test("the first deploy of a folder that is not linked asks to remember it; enter writes zekno.json and deploys", async () => {
    const { m, app } = await onHome(COMPOSE_PLAIN)
    app.type("d")
    await app.until(() => app.state.question !== undefined, "the question")
    expect(app.state.question).toEqual({
      kind: "remember-folder",
      server: "dev",
      app: "demo",
      compose: "compose.yaml",
    })
    const screen = app.draw()
    const said = words(screen)
    expect(said).toContain("Remember this folder?")
    expect(said).toContain(
      "Write zekno.json here, so this folder always deploys demo to dev."
    )
    expect(said).toContain(
      '{ "app": "demo", "server": "dev", "compose": "compose.yaml" }'
    )
    expect(said).toContain("It holds no secret and is safe to commit.")
    expect(said).toContain(
      "enter write it and deploy n deploy without it esc cancel"
    )
    // Nothing is written or signed while the question is open.
    expect(existsSync(join(m.project, "zekno.json"))).toBe(false)
    expect(m.docker.calls()).toHaveLength(1)

    app.press({ kind: "enter" })
    await ended(app)
    expect(app.state.deploy).toMatchObject({
      app: "demo",
      server: "dev",
      sequence: 2,
      outcome: "started",
    })
    const written = join(m.project, "zekno.json")
    expect(JSON.parse(readFileSync(written, "utf8"))).toMatchObject({
      app: "demo",
      server: "dev",
      compose: "compose.yaml",
      signed: { payloadType: "zekno.link.v1" },
    })
    expect(statSync(written).mode & 0o777).toBe(0o644)
    // Written by a "yes" here: signed with this member's key, and recorded as used on this machine.
    expect(await signerOfFolder(m)).toMatchObject({ name: "Ada" })
    expect(acceptedLinks(m.home).map((entry) => entry.path)).toEqual([
      fileOf(m),
    ])
    expect(app.state.linked).toEqual({
      server: "dev",
      app: "demo",
      compose: "compose.yaml",
    })
    app.press({ kind: "escape" })
    expect(words(app.draw())).toContain(
      "This folder is linked to demo on dev by zekno.json."
    )

    // Linked now: the next deploy does not ask.
    app.type("d")
    await app.until(
      () => app.state.deploy?.sequence === 3 && !app.state.deploy.running,
      "deploy 3"
    )
    expect(app.state.question).toBeUndefined()
    expect(app.failures).toEqual([])
  })

  test("n deploys without writing it and is not asked again while the app is open; esc cancels and nothing is signed", async () => {
    const { m, app } = await onHome(COMPOSE_PLAIN)
    app.type("d")
    await app.until(() => app.state.question !== undefined, "the question")
    app.press({ kind: "escape" })
    expect(app.state.question).toBeUndefined()
    await Bun.sleep(100)
    expect(app.state.deploy).toBeUndefined()
    expect(m.docker.calls()).toHaveLength(1)

    app.type("d")
    await app.until(
      () => app.state.question !== undefined,
      "the question again"
    )
    app.type("n")
    await ended(app)
    expect(app.state.deploy).toMatchObject({ sequence: 2, outcome: "started" })
    expect(existsSync(join(m.project, "zekno.json"))).toBe(false)

    app.press({ kind: "escape" })
    app.type("d")
    await app.until(
      () => app.state.deploy?.sequence === 3 && !app.state.deploy.running,
      "deploy 3"
    )
    expect(app.state.question).toBeUndefined()
    expect(existsSync(join(m.project, "zekno.json"))).toBe(false)
    expect(app.failures).toEqual([])
  })
})
