/**
 * zekno.json in use: what single commands and the app take from a folder's
 * project file, whoever wrote it. This file: a signed zekno.json copied into
 * another folder. The tests are in nine files: project-flow.test.tsx (single
 * commands in a linked folder), project-flow-unsigned.test.tsx (a file not
 * signed by the team), project-flow-copy.test.tsx (a signed file copied into
 * another folder), project-flow-signed.test.tsx (the happy paths),
 * project-flow-app.test.tsx, project-flow-app-values.test.tsx and
 * project-flow-app-other.test.tsx (the app in a project folder), and
 * project-flow-screens.test.tsx and project-flow-screens-questions.test.tsx
 * (the two screens and the reducer's part).
 */
import { describe, expect, test, afterEach } from "bun:test"
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { acceptedLinks } from "../../src/project/accepted"
import { LINK_CHANGED, NOT_IN_USE } from "../../src/app/effects/links"
import { loadStart } from "../../src/app/effects/profile"
import type { AppKey } from "../../src/app/keys"
import { top } from "../../src/app/state/reading"
import { type OpDeps } from "../../src/cli/context"
import { COMPOSE_V1 } from "../support/helpers"
import {
  COMMANDS,
  HOSTILE,
  apiAndAFolder,
  deployed,
  lastLine,
  words,
} from "./project-flow-helpers"
import { closeOpened, openApp } from "./project-flow-app-helpers"

afterEach(closeOpened)

describe("a zekno.json signed by the team, copied into another folder (the copy)", () => {
  /**
   * api on dev deployed with its secret from this machine's own folder, which
   * `zekno link` signed; its zekno.json copied byte for byte into a folder of
   * someone else's, beside a Compose file that takes the secret.
   */
  async function copied() {
    const scene = await apiAndAFolder("copy")
    const { m, folder } = scene
    expect(await m.zekno("link", "--app", "api", "--server", "dev")).toBe(0)
    copyFileSync(join(m.project, "zekno.json"), join(folder, "zekno.json"))
    expect(readFileSync(join(folder, "zekno.json"))).toEqual(
      readFileSync(join(m.project, "zekno.json"))
    )
    m.deps.cwd = folder
    return scene
  }
  const QUESTION = "Ada linked this folder to api on dev. Use it here?"
  const s2 = (folder: string) =>
    `Ada linked ${realpathSync(folder)} to api on dev, and it has not been used in this folder on this machine. ` +
    "To use it, run `zekno link` there once and answer its question, or `zekno link --yes` from a script. To leave it aside, give --app and --server."

  test("at a terminal the question names who linked it and to what; no stops with status 1, and nothing is recorded, signed, sent or started", async () => {
    const { m, started, asked, kept } = await copied()
    m.deps.ui.confirm = async (question) => (asked.push(question), false)
    const before = kept()
    const ups = m.docker.calls().length
    m.typing("sk_live_typed_here")
    for (const args of COMMANDS) {
      expect({ args, status: await m.zekno(...args) }).toEqual({
        args,
        status: 1,
      })
      expect(m.lastErr()).toBe("Nothing was done.")
    }
    expect(asked).toEqual(COMMANDS.map(() => QUESTION))
    expect(started()).toBe(0)
    expect(m.docker.calls()).toHaveLength(ups)
    expect(kept()).toEqual(before)
    expect(await m.deps.ui.askSecret("", false)).toBe("sk_live_typed_here")
  })

  test("with no terminal every command stops with status 2 and says who linked it and how to use it; nothing is sent or started", async () => {
    const { m, folder, started, asked, kept } = await copied()
    const before = kept()
    const ups = m.docker.calls().length
    m.typing("sk_live_typed_here")
    for (const args of COMMANDS) {
      expect({ args, status: await m.zekno(...args) }).toEqual({
        args,
        status: 2,
      })
      expect(m.lastErr()).toBe(
        `${s2(folder)}\nRun \`zekno --help\` for the list of commands.`
      )
    }
    // The plain interface was asked, and could not ask anyone.
    expect(asked).toEqual(COMMANDS.map(() => QUESTION))
    expect(started()).toBe(0)
    expect(m.docker.calls()).toHaveLength(ups)
    expect(kept()).toEqual(before)
    expect(await m.deps.ui.askSecret("", false)).toBe("sk_live_typed_here")
  })

  test("yes at a terminal records it and goes on; it is not asked again; each run reads the keychain once", async () => {
    const { m, folder, asked, keychain } = await copied()
    const reads = keychain()
    m.deps.ui.confirm = async (question) => (asked.push(question), true)
    expect(await m.zekno("status")).toBe(0)
    expect(m.out).toContain("api\tdeploy 1\tstopped")
    expect(await m.zekno("status")).toBe(0)
    expect(asked).toEqual([QUESTION])
    expect(acceptedLinks(m.home).map((entry) => entry.path)).toContain(
      join(realpathSync(folder), "zekno.json")
    )
    expect(keychain() - reads).toBe(2)
  })

  test("`zekno link` there asks the same question before it records anything, also given the file's own names; no records nothing, and the next command asks again", async () => {
    const { m, folder, started, asked, kept } = await copied()
    const text = readFileSync(join(folder, "zekno.json"), "utf8")
    const before = kept()
    m.deps.ui.confirm = async (question) => (asked.push(question), false)
    for (const args of [[], ["--app", "api", "--server", "dev"]]) {
      expect({ args, status: await m.zekno("link", ...args) }).toEqual({
        args,
        status: 1,
      })
      expect(m.lastErr()).toBe("Nothing was done.")
    }
    expect(await m.zekno("deploy")).toBe(1)
    expect(asked).toEqual([QUESTION, QUESTION, QUESTION])
    expect(kept()).toEqual(before)
    expect(started()).toBe(0)

    // Yes: recorded as it is, never rewritten, and `zekno deploy` then asks nothing.
    m.deps.ui.confirm = async (question) => (asked.push(question), true)
    expect(await m.zekno("link")).toBe(0)
    expect(m.lastOut()).toBe(
      "Accepted zekno.json: api on dev, file compose.yaml."
    )
    expect(readFileSync(join(folder, "zekno.json"), "utf8")).toBe(text)
    expect(acceptedLinks(m.home).map((entry) => entry.path)).toContain(
      join(realpathSync(folder), "zekno.json")
    )
    expect(asked).toHaveLength(4)
    m.deps.ui.confirm = async (question) => (asked.push(question), false)
    expect(await m.zekno("deploy")).toBe(0)
    expect(deployed(m, "api")).toBe(HOSTILE)

    // In use here now: `zekno link` says so and changes nothing, not even links.json.
    const links = statSync(join(m.home, "links.json"))
    for (const args of [[], ["--app", "api", "--server", "dev"]]) {
      expect({ args, status: await m.zekno("link", ...args) }).toEqual({
        args,
        status: 0,
      })
      expect(m.lastOut()).toBe(
        "Already in use: zekno.json, api on dev, file compose.yaml."
      )
    }
    const after = statSync(join(m.home, "links.json"))
    expect([after.ino, after.mtimeMs]).toEqual([links.ino, links.mtimeMs])
    expect(asked).toHaveLength(4)
  })

  test("with no terminal `zekno link` there stops with status 2 and names --yes; with --yes it records the file", async () => {
    const { m, folder, started, asked, kept } = await copied()
    const before = kept()
    const refusal = `There is no terminal to ask on. Ada linked ${realpathSync(folder)} to api on dev. Add \`--yes\` to use it here.`
    for (const args of [[], ["--app", "api", "--server", "dev"]]) {
      expect({ args, status: await m.zekno("link", ...args) }).toEqual({
        args,
        status: 2,
      })
      expect(m.lastErr()).toBe(
        `${refusal}\nRun \`zekno --help\` for the list of commands.`
      )
    }
    // The plain interface was asked, and could not ask anyone.
    expect(asked).toEqual([QUESTION, QUESTION])
    expect(kept()).toEqual(before)
    expect(
      await m.zekno("link", "--app", "api", "--server", "dev", "--yes")
    ).toBe(0)
    expect(m.lastOut()).toBe(
      "Accepted zekno.json: api on dev, file compose.yaml."
    )
    expect(acceptedLinks(m.home).map((entry) => entry.path)).toContain(
      join(realpathSync(folder), "zekno.json")
    )
    expect(await m.zekno("link", "--yes")).toBe(0)
    expect(m.lastOut()).toBe(
      "Already in use: zekno.json, api on dev, file compose.yaml."
    )
    expect(await m.zekno("status")).toBe(0)
    expect(asked).toHaveLength(2)
    expect(started()).toBe(1)
  })

  test("in a folder above, the question names that folder and its Compose file: at a terminal, for `zekno link`, and in the app's panel", async () => {
    const { m, folder, started, asked } = await copied()
    const sub = join(folder, "teammate-repo-main")
    mkdirSync(sub)
    writeFileSync(join(sub, "compose.yaml"), COMPOSE_V1)
    m.deps.cwd = sub
    const above = realpathSync(folder)
    const question = `Ada linked ${above} to api on dev, with ${above}/compose.yaml. Use it here?`
    const none = m.deps.ui.confirm
    m.deps.ui.confirm = async (asking) => (asked.push(asking), false)
    expect(await m.zekno("deploy")).toBe(1)
    expect(await m.zekno("link")).toBe(1)
    expect(asked).toEqual([question, question])
    expect(started()).toBe(0)
    // With no terminal, `zekno link` names the folder too, as it always does.
    m.deps.ui.confirm = none
    expect(await m.zekno("link")).toBe(2)
    expect(m.lastErr()).toStartWith(
      `There is no terminal to ask on. Ada linked ${above} to api on dev. Add \`--yes\` to use it here.`
    )

    const app = openApp(m, await loadStart(m.deps))
    expect(app.state.question).toEqual({
      kind: "use-link",
      member: "Ada",
      server: "dev",
      app: "api",
      above: { folder: above, compose: `${above}/compose.yaml` },
    })
    // A path longer than the panel is wide is broken across lines: compared without the breaks.
    const unbroken = (text: string) => words(text).replace(/ /g, "")
    const screen = app.draw()
    expect(unbroken(screen)).toContain(
      unbroken(`Ada linked ${above} to api on dev, with ${above}/compose.yaml.`)
    )
    expect(words(screen)).toContain(
      "The link is signed by your team. It has not been used in this folder on this machine. Use it here?"
    )
    expect(acceptedLinks(m.home).map((entry) => entry.path)).not.toContain(
      join(above, "zekno.json")
    )
  })

  test("a flag that sends the folder elsewhere than the file names: the question says both", async () => {
    const { m, folder, started, asked } = await copied()
    m.deps.cwd = m.project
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
    const starts = started()
    m.deps.cwd = folder
    m.deps.ui.confirm = async (question) => (asked.push(question), false)
    const runs: [string[], string][] = [
      [
        ["deploy", "--server", "prod"],
        "Ada linked this folder to api on dev. This command uses api on prod. Use it here?",
      ],
      [
        ["deploy", "--app", "web"],
        "Ada linked this folder to api on dev. This command uses web on dev. Use it here?",
      ],
      [
        ["secret", "ls", "--server", "prod"],
        "Ada linked this folder to api on dev. This command uses api on prod. Use it here?",
      ],
      [["deploy", "--server", "dev"], QUESTION],
      // status takes no app: an --app typed with it changes nothing it does.
      [["status", "--app", "web"], QUESTION],
    ]
    for (const [args, question] of runs) {
      asked.length = 0
      expect({ args, status: await m.zekno(...args) }).toEqual({
        args,
        status: 1,
      })
      expect({ args, asked }).toEqual({ args, asked: [question] })
    }
    expect(started()).toBe(starts)
  })

  test("the app asks when it opens; n uses nothing and d deploys nothing; opened again it asks again; y moves Home to its app, and the next opening asks nothing", async () => {
    const { m, folder, started, kept } = await copied()
    const ups = m.docker.calls().length
    const before = kept()
    const deps: OpDeps = { ...m.deps, connect: m.deps.connect }
    let app = openApp(m, await loadStart(deps), deps)
    expect(app.state.question).toEqual({
      kind: "use-link",
      member: "Ada",
      server: "dev",
      app: "api",
    })
    expect(app.state.linked).toBeUndefined()
    expect(top(app.state)).toEqual({
      name: "home",
      pane: "servers",
      server: 0,
      app: 0,
    })
    let screen = app.draw()
    expect(screen).toContain("╭─ Ada linked this folder to api on dev ─")
    expect(words(screen)).toContain(
      "The link is signed by your team. It has not been used in this folder on this machine. Use it here?"
    )
    expect(lastLine(screen)).toBe("y use it  n not now")
    // Enter, q, d and the arrows answer nothing.
    for (const k of [
      { kind: "enter" },
      { kind: "text", text: "q" },
      { kind: "text", text: "d" },
      { kind: "down" },
    ] as AppKey[])
      app.press(k)
    expect(app.state.question?.kind).toBe("use-link")
    expect(app.state.exiting).toBe(false)

    app.type("n")
    expect(app.state.question).toBeUndefined()
    expect(app.state.linked).toBeUndefined()
    expect(top(app.state)).toEqual({
      name: "home",
      pane: "servers",
      server: 0,
      app: 0,
    })
    expect(app.state.notice).toBeUndefined()
    app.press({ kind: "right" })
    app.type("d")
    await app.until(() => app.state.notice !== undefined, "a line")
    expect(app.state.notice).toEqual({ tone: "info", text: NOT_IN_USE })
    expect(words(app.draw())).toContain(NOT_IN_USE)
    await Bun.sleep(100)
    expect(app.state.question).toBeUndefined()
    expect(app.state.deploy).toBeUndefined()
    expect(started()).toBe(0)
    expect(m.docker.calls()).toHaveLength(ups)
    expect(kept()).toEqual(before)
    expect(app.failures).toEqual([])

    // Opened again: asked again. Esc is no as well.
    app = openApp(m, await loadStart(deps), deps)
    expect(app.state.question?.kind).toBe("use-link")
    app.press({ kind: "escape" })
    expect(app.state.question).toBeUndefined()
    expect(app.state.linked).toBeUndefined()

    // Opened again, and y: recorded, and Home on api, as for a linked folder, with nothing more said.
    app = openApp(m, await loadStart(deps), deps)
    app.type("y")
    await app.until(
      () => app.state.linked !== undefined,
      "the folder to be linked"
    )
    expect(app.state.linked).toEqual({
      server: "dev",
      app: "api",
      compose: "compose.yaml",
    })
    expect(top(app.state)).toEqual({
      name: "home",
      pane: "apps",
      server: 0,
      app: 0,
    })
    expect(app.state.notice).toBeUndefined()
    expect(acceptedLinks(m.home).map((entry) => entry.path)).toContain(
      join(realpathSync(folder), "zekno.json")
    )
    screen = app.draw()
    expect(words(screen)).toContain(
      "This folder is linked to api on dev by zekno.json."
    )
    expect(started()).toBe(0)

    // The next opening asks nothing.
    app = openApp(m, await loadStart(deps), deps)
    expect(app.state.question).toBeUndefined()
    expect(app.state.linked).toEqual({
      server: "dev",
      app: "api",
      compose: "compose.yaml",
    })
    expect(app.failures).toEqual([])
  })

  test("y to a file that changed while the question was open records nothing", async () => {
    const { m, folder } = await copied()
    const app = openApp(m, await loadStart(m.deps))
    expect(app.state.question?.kind).toBe("use-link")
    // Signed again by the team for another app, as a `git pull` could bring it while the question is open.
    const own = tempDir("own")
    writeFileSync(join(own, "compose.yaml"), COMPOSE_V1)
    m.deps.cwd = own
    expect(await m.zekno("link", "--app", "worker", "--server", "dev")).toBe(0)
    copyFileSync(join(own, "zekno.json"), join(folder, "zekno.json"))
    app.type("y")
    await app.until(() => app.state.notice !== undefined, "a line")
    expect(app.state.notice).toEqual({ tone: "error", text: LINK_CHANGED })
    expect(app.state.linked).toBeUndefined()
    expect(acceptedLinks(m.home).map((entry) => entry.path)).not.toContain(
      join(realpathSync(folder), "zekno.json")
    )
    expect(app.failures).toEqual([])
  })
})
