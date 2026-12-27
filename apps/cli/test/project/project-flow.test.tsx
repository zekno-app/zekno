/**
 * zekno.json in use: what single commands and the app take from a folder's
 * project file, whoever wrote it. This file: single commands in a linked
 * folder. The tests are in nine files: project-flow.test.tsx (single commands
 * in a linked folder), project-flow-unsigned.test.tsx (a file not signed by the
 * team), project-flow-copy.test.tsx (a signed file copied into another folder),
 * project-flow-signed.test.tsx (the happy paths), project-flow-app.test.tsx,
 * project-flow-app-values.test.tsx and project-flow-app-other.test.tsx (the app
 * in a project folder), and project-flow-screens.test.tsx and
 * project-flow-screens-questions.test.tsx (the two screens and the reducer's
 * part).
 */
import { describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { MISSING_APP, MISSING_SERVER } from "../../src/cli/errors"
import { COMPOSE_V1, COMPOSE_V2, ready } from "../support/helpers"
import {
  link,
  linkHere,
  deployed,
  folderOf,
  fileOf,
} from "./project-flow-helpers"

describe("single commands in a linked folder", () => {
  test("`zekno deploy` with no flags takes the app, the server and the Compose file from zekno.json, also from a sub-folder", async () => {
    const m = await ready()
    mkdirSync(join(m.project, "deploy"))
    writeFileSync(join(m.project, "deploy", "prod.yaml"), COMPOSE_V2)
    await linkHere(m, {
      app: "web",
      server: "dev",
      compose: "deploy/prod.yaml",
    })
    expect(await m.zekno("deploy")).toBe(0)
    expect(m.lastOut()).toBe(
      "Deploy 1 of web is running on dev with no secrets."
    )
    expect(deployed(m, "web")).toBe(COMPOSE_V2)

    // From a folder below, the same file applies, and its Compose file is found from the file's own folder.
    m.deps.cwd = join(m.project, "deploy")
    writeFileSync(join(m.project, "deploy", "prod.yaml"), COMPOSE_V1)
    expect(await m.zekno("deploy")).toBe(0)
    expect(m.lastOut()).toBe(
      "Deploy 2 of web is running on dev with no secrets."
    )
    expect(deployed(m, "web")).toBe(COMPOSE_V1)
    expect(m.docker.calls()).toHaveLength(2)
  })

  test("flags win over the file, one detail at a time, and its Compose file goes only with its own app", async () => {
    const m = await ready()
    const WEB = COMPOSE_V1.replace("web:1", "web-from-zekno-json:1")
    m.compose(WEB, "web.yaml")
    m.compose(COMPOSE_V2, "other.yaml")
    await linkHere(m, { app: "web", server: "dev", compose: "web.yaml" })
    // Another app: the server from the file, the Compose file as without one (compose.yaml here), never web.yaml.
    expect(await m.zekno("deploy", "--app", "api")).toBe(0)
    expect(m.lastOut()).toBe(
      "Deploy 1 of api is running on dev with no secrets."
    )
    expect(deployed(m, "api")).toBe(COMPOSE_V1)
    expect(await m.zekno("deploy", "--app", "api", "--server", "dev")).toBe(0)
    expect(deployed(m, "api")).toBe(COMPOSE_V1)
    // The file's own app, named or not, deploys the file's Compose file; -f wins over it.
    expect(await m.zekno("deploy", "--app", "web", "--server", "dev")).toBe(0)
    expect(deployed(m, "web")).toBe(WEB)
    expect(await m.zekno("deploy", "-f", "other.yaml")).toBe(0)
    expect(m.lastOut()).toBe(
      "Deploy 2 of web is running on dev with no secrets."
    )
    expect(deployed(m, "web")).toBe(COMPOSE_V2)
    // A server typed on the command line is the typist's: the sentence does not blame the file.
    expect(await m.zekno("deploy", "--server", "prod")).toBe(1)
    expect(m.lastErr()).toBe('No server named "prod". Connected servers: dev.')
  })

  test("a zekno.json in a folder above does not hand its Compose file to another app below it", async () => {
    const m = await ready()
    m.compose("services:\n  rootsvc:\n    image: example/root:1\n", "root.yaml")
    await linkHere(m, { app: "web", server: "dev", compose: "root.yaml" })
    const billing = join(m.project, "services", "billing")
    mkdirSync(billing, { recursive: true })
    const BILLING = "services:\n  billing:\n    image: example/billing:1\n"
    writeFileSync(join(billing, "compose.yaml"), BILLING)
    m.deps.cwd = billing
    expect(await m.zekno("deploy", "--app", "billing", "--server", "dev")).toBe(
      0
    )
    expect(deployed(m, "billing")).toBe(BILLING)
  })

  test("secret, status, rollback and logs take their defaults from it too; the value is asked for with the app and server named", async () => {
    const m = await ready()
    await linkHere(m, { app: "web", server: "dev" })
    const asked: string[] = []
    const ask = m.deps.ui.askSecret
    m.deps.ui.askSecret = (question, stdin) => (
      asked.push(question),
      ask(question, stdin)
    )
    m.typing("hello")
    expect(await m.zekno("secret", "set", "GREETING")).toBe(0)
    expect(asked).toEqual(["Value for GREETING (web on dev): "])
    expect(m.lastOut()).toBe(
      "Set GREETING (version 1) for web on dev. It takes effect on the next deploy."
    )
    m.out.length = 0
    expect(await m.zekno("secret", "ls")).toBe(0)
    expect(m.out).toEqual(["GREETING\tversion 1"])
    expect(await m.zekno("deploy")).toBe(0)
    m.compose(COMPOSE_V2)
    expect(await m.zekno("deploy")).toBe(0)

    m.out.length = 0
    expect(await m.zekno("status")).toBe(0)
    expect(m.out[0]).toBe("dev: team list version 2")
    expect(m.out).toContain("web\tdeploy 2\tstopped")

    expect(await m.zekno("rollback")).toBe(0)
    expect(m.lastOut()).toBe("Deploy 3 of web is running on dev with 1 secret.")
    expect(deployed(m, "web")).toBe(COMPOSE_V1)

    m.docker.logs("web", "web-1  | 2026-11-14T21:52:03Z hello\n")
    m.out.length = 0
    expect(await m.zekno("logs", "--no-follow")).toBe(0)
    expect(m.out).toEqual(["2026-11-14T21:52:03Z\tweb\thello"])

    expect(await m.zekno("secret", "rm", "GREETING")).toBe(0)
    expect(m.lastOut()).toBe(
      "Removed GREETING from web on dev. It takes effect on the next deploy."
    )
  })

  test("each command reads the keychain once: judging zekno.json and the work itself share one verified team", async () => {
    const m = await ready()
    await linkHere(m, { app: "web", server: "dev" })
    let reads = 0
    const get = m.keyStore.get
    m.keyStore.get = (key) => (reads++, get(key))
    m.docker.logs("web", "web-1  | 2026-11-14T21:52:03Z hello\n")
    m.typing("hello")
    const runs = [
      ["secret", "set", "GREETING"],
      ["secret", "ls"],
      ["deploy"],
      ["deploy"],
      ["deploy", "--app", "web", "--server", "dev"],
      ["status"],
      ["rollback"],
      ["logs", "--no-follow"],
      ["secret", "rm", "GREETING"],
      ["link"],
    ]
    for (const args of runs) {
      reads = 0
      const status = await m.zekno(...args)
      expect({ args, status, reads }).toEqual({ args, status: 0, reads: 1 })
    }
  })

  test("a server it names that this machine does not know stops the command, naming the file and the server; nothing is signed", async () => {
    const m = await ready()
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
    for (const args of [
      ["deploy"],
      ["rollback"],
      ["status"],
      ["secret", "ls"],
      ["logs", "--no-follow"],
    ]) {
      expect(await m.zekno(...args)).toBe(1)
      expect(m.lastErr()).toBe(
        `${fileOf(m)} names a server "prod" that is not connected to this machine. Connected servers: dev.`
      )
    }
    expect(m.docker.calls()).toEqual([])
    expect(existsSync(join(m.home, "history"))).toBe(false)
  })

  test("a file that is malformed, names an app outside the pattern, or a Compose file that is missing or leads outside, stops the command", async () => {
    const m = await ready()
    const path = fileOf(m)
    const cases: [unknown, string][] = [
      ["{ app: web", `${path} is not valid JSON.`],
      [
        { app: "web", server: "dev", extra: true },
        `${path} has a field zekno does not read: "extra". It holds only "app", "server", "compose" and "signed".`,
      ],
      [
        { app: "../../etc", server: "dev" },
        `${path} needs "app": an app name of lowercase letters, digits and hyphens.`,
      ],
      [
        { app: "web", server: "dev", compose: "../compose.yaml" },
        `${path} has a "compose" that is not a relative path inside its folder.`,
      ],
      [
        '{"app":"web","server":"dev","app":"api"}',
        `${path} has the same field more than once.`,
      ],
    ]
    for (const [content, sentence] of cases) {
      link(m, content)
      expect(await m.zekno("deploy")).toBe(1)
      expect(m.lastErr()).toBe(sentence)
    }
    // Accepted with its Compose file in place; the file then goes, or is swapped for a link out of the folder.
    m.compose(COMPOSE_V1, "linked.yaml")
    await linkHere(m, { app: "web", server: "dev", compose: "linked.yaml" })
    rmSync(join(m.project, "linked.yaml"))
    expect(await m.zekno("deploy")).toBe(1)
    expect(m.lastErr()).toBe(
      `${path} names linked.yaml as the Compose file, and there is no such file in ${folderOf(m)}.`
    )
    // A Compose file reached through a link out of the folder is never read or sent.
    const outside = join(tempDir("outside"), "private.yaml")
    writeFileSync(outside, "services:\n  leak:\n    image: private\n")
    symlinkSync(outside, join(m.project, "linked.yaml"))
    expect(await m.zekno("deploy")).toBe(1)
    expect(m.lastErr()).toBe(
      `linked.yaml, named by ${path}, leads outside the folder that holds it. zekno does not follow it there.`
    )
    expect(m.docker.calls()).toEqual([])

    // Given every detail as a flag, the command never reads the file.
    link(m, "{ app: web")
    expect(
      await m.zekno(
        "deploy",
        "--app",
        "web",
        "--server",
        "dev",
        "-f",
        "compose.yaml"
      )
    ).toBe(0)
  })

  test("without a project file, a missing detail is wrong usage naming the flag and the project file, and nothing is asked", async () => {
    const m = await ready()
    const cases: [string[], string][] = [
      [["deploy"], MISSING_SERVER],
      [["deploy", "--server", "dev"], MISSING_APP],
      [["rollback", "--app", "web"], MISSING_SERVER],
      [["status"], MISSING_SERVER],
      [["logs", "--server", "dev"], MISSING_APP],
      [["secret", "set", "API_KEY", "--server", "dev"], MISSING_APP],
      [["secret", "rm", "API_KEY", "--app", "web"], MISSING_SERVER],
      [["secret", "ls"], MISSING_SERVER],
    ]
    for (const [args, sentence] of cases) {
      expect(await m.zekno(...args)).toBe(2)
      expect(m.lastErr()).toBe(
        `${sentence}\nRun \`zekno --help\` for the list of commands.`
      )
    }
    expect(m.docker.calls()).toEqual([])
  })

  test("with no zekno.json, a compose.yaml that is a link out of the folder is not sent; -f names a file anywhere", async () => {
    const m = await ready()
    const outside = join(tempDir("outside"), "private.yaml")
    writeFileSync(outside, "services:\n  leak:\n    image: private\n")
    rmSync(join(m.project, "compose.yaml"))
    symlinkSync(outside, join(m.project, "compose.yaml"))
    expect(await m.zekno("deploy", "--app", "web", "--server", "dev")).toBe(1)
    expect(m.lastErr()).toBe(
      "compose.yaml leads outside this folder through a symbolic link, so zekno does not read it. To deploy that file, name it with `-f <file>`."
    )
    expect(m.docker.calls()).toEqual([])
    expect(
      await m.zekno("deploy", "--app", "web", "--server", "dev", "-f", outside)
    ).toBe(0)
    // A named pipe in its place is not waited on.
    rmSync(join(m.project, "compose.yaml"))
    Bun.spawnSync(["mkfifo", join(m.project, "compose.yaml")])
    expect(await m.zekno("deploy", "--app", "web", "--server", "dev")).toBe(1)
    expect(m.lastErr()).toBe(
      `${join(m.project, "compose.yaml")} is not a file.`
    )
  })
})
