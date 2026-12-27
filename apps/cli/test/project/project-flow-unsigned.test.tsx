/**
 * zekno.json in use: what single commands and the app take from a folder's
 * project file, whoever wrote it. This file: a zekno.json not signed by the
 * team. The tests are in nine files: project-flow.test.tsx (single commands in
 * a linked folder), project-flow-unsigned.test.tsx (a file not signed by the
 * team), project-flow-copy.test.tsx (a signed file copied into another folder),
 * project-flow-signed.test.tsx (the happy paths), project-flow-app.test.tsx,
 * project-flow-app-values.test.tsx and project-flow-app-other.test.tsx (the app
 * in a project folder), and project-flow-screens.test.tsx and
 * project-flow-screens-questions.test.tsx (the two screens and the reducer's
 * part).
 */
import { describe, expect, test, afterEach } from "bun:test"
import {
  createLink,
  createSigner,
  generateMemberKeyPair,
} from "@workspace/core"
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { acceptedLinks } from "../../src/project/accepted"
import { loadStart } from "../../src/app/effects/profile"
import { top } from "../../src/app/state/reading"
import { type OpDeps } from "../../src/cli/context"
import { connect } from "../../src/server/transport"
import { COMPOSE_V1, machine, ready } from "../support/helpers"
import {
  COMMANDS,
  HOSTILE,
  serverIdOf,
  apiAndAFolder,
  deployed,
  words,
  type Machine,
} from "./project-flow-helpers"

import { closeOpened, changeTeam, openApp } from "./project-flow-app-helpers"

afterEach(closeOpened)

describe("a zekno.json not signed by the team (the reviewer's scenario, P1)", () => {
  /** A folder cloned from someone outside the team: its zekno.json names api on dev, and carries no signature. */
  async function cloned() {
    const scene = await apiAndAFolder("cloned")
    writeFileSync(
      join(scene.folder, "zekno.json"),
      JSON.stringify({ app: "api", server: "dev" })
    )
    scene.m.deps.cwd = scene.folder
    return scene
  }
  const notSigned = (folder: string) =>
    `zekno.json in ${realpathSync(folder)} is not signed by your team, so zekno does not use it. It names api on dev. ` +
    "To link this folder yourself, run `zekno link --app <name> --server <name> --force`. To leave the file aside, give --app and --server."

  test("every command that would take a name from it stops with status 2 and says why; nothing is asked, signed, sent or started", async () => {
    const { m, folder, started, keychain, asked, kept } = await cloned()
    const before = kept()
    const ups = m.docker.calls().length
    m.typing("sk_live_typed_here")
    for (const args of COMMANDS) {
      expect({ args, status: await m.zekno(...args) }).toEqual({
        args,
        status: 2,
      })
      expect(m.lastErr()).toStartWith(notSigned(folder))
    }
    // The keychain is read once by each, to verify the team list the file is judged against, and never again: no signer was made.
    expect(keychain()).toBe(COMMANDS.length)
    expect(asked).toEqual([])
    expect(started()).toBe(0)
    expect(m.docker.calls()).toHaveLength(ups)
    expect(kept()).toEqual(before)
    // Nothing was asked for: the value queued for the prompt is still there.
    m.deps.cwd = m.project
    m.deps.connect = connect
    expect(
      await m.zekno(
        "secret",
        "set",
        "STRIPE_KEY",
        "--app",
        "api",
        "--server",
        "dev"
      )
    ).toBe(0)
    expect(m.lastOut()).toStartWith("Set STRIPE_KEY (version 1)")
  })

  test("each way a file is not signed by the team: S1 and status 2, nothing sent, and `zekno link` with no names refuses it", async () => {
    const { m, folder, started, asked, kept } = await cloned()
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
    /** zekno.json as `zekno link` signs it in a folder of its own, for `server`, read back. */
    const signedBy = async (who: Machine, server = "dev") => {
      const own = tempDir("signed")
      writeFileSync(join(own, "compose.yaml"), HOSTILE)
      const cwd = who.deps.cwd
      who.deps.cwd = own
      expect(await who.zekno("link", "--app", "api", "--server", server)).toBe(
        0
      )
      who.deps.cwd = cwd
      return JSON.parse(readFileSync(join(own, "zekno.json"), "utf8"))
    }
    const ours = await signedBy(m)
    const forProd = await signedBy(m, "prod")
    // Another team, with a server of its own also named dev.
    const mallory = machine()
    expect(await mallory.zekno("init", "--name", "Mallory")).toBe(0)
    expect(await mallory.zekno("server", "add", "dev", "--local")).toBe(0)
    const theirs = await signedBy(mallory)
    // This team's deploy and secret, as this machine keeps them.
    const history = JSON.parse(
      readFileSync(join(m.home, "history", serverIdOf(m), "api.json"), "utf8")
    )
    const secrets = JSON.parse(
      readFileSync(join(m.home, "secrets", serverIdOf(m), "api.json"), "utf8")
    )
    const cases: [string, unknown][] = [
      ["no signature", { app: "api", server: "dev", compose: "compose.yaml" }],
      ["signed by another team", theirs],
      ["the app edited after signing", { ...ours, app: "web" }],
      ["the server edited after signing", { ...ours, server: "prod" }],
      [
        "the Compose file edited after signing",
        { ...ours, compose: "other.yaml" },
      ],
      [
        "a deploy of this team in `signed`",
        {
          app: "api",
          server: "dev",
          compose: "compose.yaml",
          signed: history[0].envelope,
        },
      ],
      [
        "a secret of this team in `signed`",
        {
          app: "api",
          server: "dev",
          compose: "compose.yaml",
          signed: secrets.records[0].envelope,
        },
      ],
      ["signed for a server of another name", { ...forProd, server: "dev" }],
    ]
    writeFileSync(join(folder, "other.yaml"), HOSTILE)
    const before = kept()
    const ups = m.docker.calls().length
    const starts = started()
    for (const [what, content] of cases) {
      writeFileSync(join(folder, "zekno.json"), JSON.stringify(content))
      const named = (content as { app: string; server: string }).app
      const sentence = notSigned(folder).replace(
        "It names api on dev.",
        `It names ${named} on ${(content as { server: string }).server}.`
      )
      expect({ what, status: await m.zekno("deploy") }).toEqual({
        what,
        status: 2,
      })
      expect({ what, said: m.lastErr() }).toEqual({
        what,
        said: `${sentence}\nRun \`zekno --help\` for the list of commands.`,
      })
      expect({ what, status: await m.zekno("link") }).toEqual({
        what,
        status: 2,
      })
      expect({ what, said: m.lastErr().split("\n")[0] }).toEqual({
        what,
        said: sentence,
      })
    }
    expect(asked).toEqual([])
    expect(started()).toBe(starts)
    expect(m.docker.calls()).toHaveLength(ups)
    expect(kept()).toEqual(before)
  })

  test("signed by a member then removed from the team: it counted while she was in it, and is not signed by the team after", async () => {
    const { m, folder, started } = await cloned()
    const grace = createSigner(generateMemberKeyPair().secretKey)
    const withGrace = await changeTeam(m, (trust) => [
      ...trust.members,
      { name: "Grace", publicKey: grace.publicKey, role: "deployer" },
    ])
    const signed = await createLink({
      trust: withGrace,
      serverId: serverIdOf(m),
      app: "api",
      compose: "compose.yaml",
      signer: grace,
    })
    writeFileSync(
      join(folder, "zekno.json"),
      JSON.stringify({
        app: "api",
        server: "dev",
        compose: "compose.yaml",
        signed,
      })
    )
    expect(await m.zekno("status")).toBe(2)
    expect(m.lastErr()).toStartWith(
      `Grace linked ${realpathSync(folder)} to api on dev, and it has not been used in this folder on this machine.`
    )
    await changeTeam(m, (trust) =>
      trust.members.filter((member) => member.name !== "Grace")
    )
    for (const args of [["status"], ["link"]]) {
      expect({ args, status: await m.zekno(...args) }).toEqual({
        args,
        status: 2,
      })
      expect(m.lastErr()).toStartWith(notSigned(folder))
    }
    expect(started()).toBe(0)
  })

  test("given --app and --server, it is left aside, Compose file and all; linked here with names, it is signed and used", async () => {
    const { m, folder, asked } = await cloned()
    writeFileSync(join(folder, "compose.yaml"), COMPOSE_V1)
    writeFileSync(join(folder, "other.yaml"), HOSTILE)
    writeFileSync(
      join(folder, "zekno.json"),
      JSON.stringify({ app: "api", server: "dev", compose: "other.yaml" })
    )
    expect(await m.zekno("deploy", "--app", "api", "--server", "dev")).toBe(0)
    expect(deployed(m, "api")).toBe(COMPOSE_V1)
    // `zekno link` with no names does not make it the team's.
    expect(await m.zekno("link")).toBe(2)
    expect(acceptedLinks(m.home)).toEqual([])
    // With names and --force, it is replaced by a file signed here, and used.
    expect(
      await m.zekno("link", "--app", "api", "--server", "dev", "--force")
    ).toBe(0)
    expect(
      JSON.parse(readFileSync(join(folder, "zekno.json"), "utf8"))
    ).toMatchObject({ app: "api", server: "dev", compose: "compose.yaml" })
    expect(await m.zekno("deploy")).toBe(0)
    expect(deployed(m, "api")).toBe(COMPOSE_V1)
    expect(asked).toEqual([])
    // A hand edit, as a `git pull` could bring: not signed any more.
    const text = readFileSync(join(folder, "zekno.json"), "utf8")
    writeFileSync(
      join(folder, "zekno.json"),
      text.replace('"compose": "compose.yaml"', '"compose": "other.yaml"')
    )
    expect(await m.zekno("deploy")).toBe(2)
    expect(m.lastErr()).toStartWith(notSigned(folder))
  })

  test("given --app and --server, a zekno.json that cannot be read is left aside too, and the folder's compose.yaml is deployed", async () => {
    const m = await ready()
    symlinkSync("/etc/hosts", join(m.project, "zekno.json"))
    expect(await m.zekno("deploy", "--app", "web", "--server", "dev")).toBe(0)
    expect(deployed(m, "web")).toBe(COMPOSE_V1)
    // A command that would take a name from it still stops, and names it.
    expect(await m.zekno("deploy", "--app", "web")).toBe(1)
    expect(m.lastErr()).toContain("is a symbolic link")
  })

  test("`zekno link` given one name never fills the other from a file not signed by the team, nor from one not used here: it stops with status 2 and writes nothing", async () => {
    const { m, folder } = await cloned()
    const sub = join(folder, "services", "api")
    mkdirSync(sub, { recursive: true })
    writeFileSync(join(sub, "compose.yaml"), COMPOSE_V1)
    m.deps.cwd = sub
    for (const args of [
      ["--app", "api"],
      ["--server", "dev"],
      ["-f", "compose.yaml"],
      ["--app", "api", "--force"],
    ]) {
      expect({ args, status: await m.zekno("link", ...args) }).toEqual({
        args,
        status: 2,
      })
      expect(m.lastErr()).toStartWith(notSigned(folder))
    }
    // In its own folder too.
    m.deps.cwd = folder
    expect(await m.zekno("link", "--app", "api")).toBe(2)
    expect(existsSync(join(sub, "zekno.json"))).toBe(false)
    expect(acceptedLinks(m.home)).toEqual([])

    // Signed by the team in another folder and copied here: not used here yet, so it fills nothing either.
    const own = tempDir("own")
    writeFileSync(join(own, "compose.yaml"), COMPOSE_V1)
    m.deps.cwd = own
    expect(await m.zekno("link", "--app", "api", "--server", "dev")).toBe(0)
    copyFileSync(join(own, "zekno.json"), join(folder, "zekno.json"))
    m.deps.cwd = sub
    expect(await m.zekno("link", "--app", "api")).toBe(2)
    expect(m.lastErr()).toStartWith(
      `Ada linked ${realpathSync(folder)} to api on dev, and it has not been used in this folder on this machine.`
    )
    // Both names typed take nothing from it.
    expect(await m.zekno("link", "--app", "api", "--server", "dev")).toBe(0)
    expect(
      JSON.parse(readFileSync(join(sub, "zekno.json"), "utf8"))
    ).toMatchObject({ app: "api", server: "dev", compose: "compose.yaml" })
    // Once it is used here (`zekno link --yes`, in its folder, with no terminal to ask on), one name fills from it.
    rmSync(join(sub, "zekno.json"))
    m.deps.cwd = folder
    expect(await m.zekno("link", "--yes")).toBe(0)
    expect(m.lastOut()).toBe(
      "Accepted zekno.json: api on dev, file compose.yaml."
    )
    m.deps.cwd = sub
    expect(await m.zekno("link", "--server", "dev", "--app", "worker")).toBe(0)
    rmSync(join(sub, "zekno.json"))
    expect(await m.zekno("link", "--app", "worker")).toBe(0)
    expect(
      JSON.parse(readFileSync(join(sub, "zekno.json"), "utf8"))
    ).toMatchObject({ app: "worker", server: "dev" })
  })

  test("in the app, Home does not move to its app, says why on the problem line, and d deploys nothing and offers nothing", async () => {
    const { m, folder, started } = await cloned()
    const ups = m.docker.calls().length
    const deps: OpDeps = { ...m.deps, connect: m.deps.connect }
    const app = openApp(m, await loadStart(deps), deps)
    const sentence =
      "zekno.json here is not signed by your team, so zekno does not use it. It names api on dev."
    expect(app.state.linked).toBeUndefined()
    expect(app.state.question).toBeUndefined()
    expect(top(app.state)).toEqual({
      name: "home",
      pane: "servers",
      server: 0,
      app: 0,
    })
    expect(app.state.notice).toEqual({ tone: "error", text: sentence })
    expect(words(app.draw())).toContain(sentence)
    expect(words(app.draw())).not.toContain("This folder is linked")
    app.press({ kind: "right" })
    app.type("d")
    await Bun.sleep(150)
    expect(app.state.notice).toEqual({ tone: "error", text: sentence })
    expect(app.state.question).toBeUndefined()
    expect(top(app.state).name).toBe("home")
    expect(app.state.deploy).toBeUndefined()
    expect(started()).toBe(0)
    expect(m.docker.calls()).toHaveLength(ups)
    expect(readFileSync(join(folder, "zekno.json"), "utf8")).toBe(
      JSON.stringify({ app: "api", server: "dev" })
    )
    expect(app.failures).toEqual([])
  })
})
