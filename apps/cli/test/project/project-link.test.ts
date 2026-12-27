/**
 * zekno.json, the file that links a folder to an app and a server: finding it,
 * reading it, what a command takes from it, and writing it; split by subject.
 * This file: writing zekno.json, and `zekno link`. The rest is in
 * project.test.ts, project-flags.test.ts, project-flags-asked.test.ts and
 * project-compose.test.ts.
 */
import { describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { acceptedLinks, sha256Of } from "../../src/project/accepted"
import { openTeam } from "../../src/cli/context"
import { findProject } from "../../src/project/file"
import { signerOf } from "../../src/project/signed"
import { writeProject } from "../../src/project/write"
import { machine, ready, twin } from "../support/helpers"
import { LINK, thrown } from "./project-helpers"

describe("writing zekno.json", () => {
  test("three names and nothing else, mode 644, as one whole file; no temporary file is left", () => {
    const dir = tempDir("write")
    const path = writeProject(dir, LINK)
    expect(path).toBe(join(dir, "zekno.json"))
    expect(readFileSync(path, "utf8")).toBe(
      '{\n  "app": "demo",\n  "server": "dev",\n  "compose": "compose.yaml"\n}\n'
    )
    expect(statSync(path).mode & 0o777).toBe(0o644)
    expect(readdirSync(dir)).toEqual(["zekno.json"])
  })

  test("what is written is held to the same rules as what is read", () => {
    const dir = tempDir("write")
    expect(() => writeProject(dir, { ...LINK, app: "../x" })).toThrow()
    expect(() =>
      writeProject(dir, { ...LINK, compose: "../compose.yaml" })
    ).toThrow()
    expect(() =>
      writeProject(dir, { ...LINK, token: "secret" } as typeof LINK)
    ).not.toThrow()
    // Only the three names are taken: anything else handed in is not written.
    expect(readFileSync(join(dir, "zekno.json"), "utf8")).not.toContain(
      "secret"
    )
  })

  test("an existing one is never replaced without force; with force it is", () => {
    const dir = tempDir("write")
    writeFileSync(join(dir, "zekno.json"), "mine")
    expect(thrown(() => writeProject(dir, LINK))).toEqual({
      status: 1,
      message: `There is already a zekno.json in ${dir}. Run \`zekno link --force\` to replace it.`,
    })
    expect(readFileSync(join(dir, "zekno.json"), "utf8")).toBe("mine")
    writeProject(dir, { ...LINK, app: "web" }, true)
    expect(
      JSON.parse(readFileSync(join(dir, "zekno.json"), "utf8"))
    ).toMatchObject({ app: "web" })
    expect(readdirSync(dir)).toEqual(["zekno.json"])
  })

  test("never through a link: without force a link counts as a file there, with force the link itself is replaced", () => {
    const dir = tempDir("write")
    const target = join(tempDir("elsewhere"), "victim")
    writeFileSync(target, "untouched")
    symlinkSync(target, join(dir, "zekno.json"))
    expect(thrown(() => writeProject(dir, LINK))?.message).toContain(
      "There is already a zekno.json"
    )
    writeProject(dir, LINK, true)
    expect(readFileSync(target, "utf8")).toBe("untouched")
    expect(findProject(dir, dir)).toMatchObject(LINK)
    // A link to nowhere is a file there too.
    const other = tempDir("write")
    symlinkSync(join(other, "nowhere"), join(other, "zekno.json"))
    expect(thrown(() => writeProject(other, LINK))?.message).toContain(
      "There is already a zekno.json"
    )
    expect(existsSync(join(other, "nowhere"))).toBe(false)
  })

  test("a folder that cannot be written to says so", () => {
    expect(
      thrown(() => writeProject(join(tempDir("write"), "missing"), LINK))
        ?.message
    ).toStartWith("Could not write ")
  })
})

describe("zekno link", () => {
  /** Who signed the zekno.json that applies to `folder`, judged against `m`'s verified team list; undefined when it is not signed by the team. */
  async function signer(m: ReturnType<typeof machine>, folder = m.project) {
    return signerOf(findProject(folder)!, (await openTeam(m.deps)).trust)
  }

  test("writes zekno.json in the current folder from the flags, signed with this member's key, with the server checked against the verified profile", async () => {
    const m = await ready()
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    expect(m.lastOut()).toBe(
      `Wrote ${join(m.project, "zekno.json")}: this folder deploys web to dev from compose.yaml. It holds no secret.`
    )
    const written = JSON.parse(
      readFileSync(join(m.project, "zekno.json"), "utf8")
    )
    // Three names and the team's signature of them, nothing else.
    expect(Object.keys(written)).toEqual(["app", "server", "compose", "signed"])
    expect(written).toMatchObject({
      app: "web",
      server: "dev",
      compose: "compose.yaml",
      signed: { payloadType: "zekno.link.v1" },
    })
    expect(Object.keys(written.signed.signature)).toEqual(["keyId", "sig"])
    expect(await signer(m)).toMatchObject({ name: "Ada", role: "admin" })
  })

  test("refuses to replace one without --force; with --force a name not given is kept from it, and the new file is signed", async () => {
    const m = await ready()
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    expect(await m.zekno("link", "--app", "api", "--server", "dev")).toBe(1)
    expect(m.lastErr()).toBe(
      `There is already a zekno.json in ${m.project}. Run \`zekno link --force\` to replace it.`
    )
    m.compose("services: {}\n", "other.yaml")
    expect(
      await m.zekno("link", "--app", "api", "-f", "other.yaml", "--force")
    ).toBe(0)
    expect(
      JSON.parse(readFileSync(join(m.project, "zekno.json"), "utf8"))
    ).toMatchObject({ app: "api", server: "dev", compose: "other.yaml" })
    expect(await signer(m)).toMatchObject({ name: "Ada" })
  })

  test("what it writes is used on this machine: links.json holds its real path and the SHA-256 of its bytes", async () => {
    const m = await ready()
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    const path = join(realpathSync(m.project), "zekno.json")
    expect(acceptedLinks(m.home)).toEqual([
      { path, sha256: sha256Of(readFileSync(path)) },
    ])
  })

  test("with no names, a zekno.json signed by the team is asked about and recorded as it is, without rewriting it; with no terminal it needs --yes; one not signed by the team is refused (S1)", async () => {
    const m = await ready()
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    const path = join(m.project, "zekno.json")
    const text = readFileSync(path, "utf8")
    const folder = realpathSync(m.project)
    // The same member on a second machine meets it for the first time.
    const other = await twin(m)
    other.deps.cwd = m.project
    // With no terminal, nothing is recorded without --yes.
    expect(await other.zekno("link")).toBe(2)
    expect(other.lastErr()).toBe(
      `There is no terminal to ask on. Ada linked ${folder} to web on dev. Add \`--yes\` to use it here.\nRun \`zekno --help\` for the list of commands.`
    )
    expect(acceptedLinks(other.home)).toEqual([])
    // At a terminal it asks first, as any command does; only yes records it.
    const asked: string[] = []
    let answer = false
    other.deps.ui.confirm = async (question) => (asked.push(question), answer)
    expect(await other.zekno("link")).toBe(1)
    expect(other.lastErr()).toBe("Nothing was done.")
    expect(acceptedLinks(other.home)).toEqual([])
    answer = true
    expect(await other.zekno("link")).toBe(0)
    expect(other.lastOut()).toBe(
      "Accepted zekno.json: web on dev, file compose.yaml."
    )
    expect(asked).toEqual([
      "Ada linked this folder to web on dev. Use it here?",
      "Ada linked this folder to web on dev. Use it here?",
    ])
    expect(readFileSync(path, "utf8")).toBe(text)
    expect(acceptedLinks(other.home)).toEqual([
      { path: join(folder, "zekno.json"), sha256: sha256Of(text) },
    ])
    // In use now: it says so, and asks nothing.
    expect(await other.zekno("link")).toBe(0)
    expect(other.lastOut()).toBe(
      "Already in use: zekno.json, web on dev, file compose.yaml."
    )
    expect(asked).toHaveLength(2)
    // From a folder below, the one that applies is asked about with its folder and Compose file named, recorded, and named.
    rmSync(join(other.home, "links.json"))
    mkdirSync(join(m.project, "sub"))
    other.deps.cwd = join(m.project, "sub")
    expect(await other.zekno("link")).toBe(0)
    expect(asked.at(-1)).toBe(
      `Ada linked ${folder} to web on dev, with ${folder}/compose.yaml. Use it here?`
    )
    expect(other.lastOut()).toBe(
      `Accepted ${join(folder, "zekno.json")}: web on dev, file compose.yaml.`
    )
    expect(readdirSync(join(m.project, "sub"))).toEqual([])
    // Names that are exactly its own are asked about too, and record it with no --force; --yes answers for a script.
    rmSync(join(other.home, "links.json"))
    other.deps.cwd = m.project
    expect(await other.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    expect(asked).toHaveLength(4)
    expect(other.lastOut()).toBe(
      "Accepted zekno.json: web on dev, file compose.yaml."
    )
    rmSync(join(other.home, "links.json"))
    expect(
      await other.zekno("link", "--app", "web", "--server", "dev", "--yes")
    ).toBe(0)
    expect(asked).toHaveLength(4)
    expect(other.lastOut()).toBe(
      "Accepted zekno.json: web on dev, file compose.yaml."
    )
    expect(readFileSync(path, "utf8")).toBe(text)

    // Not signed by the team: refused with status 2, nothing recorded and nothing rewritten; names exactly its own need --force, as any other.
    const plain = '{"app":"web","server":"dev"}'
    writeFileSync(path, plain)
    expect(await m.zekno("link")).toBe(2)
    expect(m.lastErr()).toStartWith(
      `zekno.json in ${realpathSync(m.project)} is not signed by your team, so zekno does not use it. It names web on dev.`
    )
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(1)
    expect(m.lastErr()).toBe(
      `There is already a zekno.json in ${m.project}. Run \`zekno link --force\` to replace it.`
    )
    expect(readFileSync(path, "utf8")).toBe(plain)
    expect(
      acceptedLinks(m.home).some((entry) => entry.sha256 === sha256Of(plain))
    ).toBe(false)
    expect(
      await m.zekno("link", "--app", "web", "--server", "dev", "--force")
    ).toBe(0)
    expect(await signer(m)).toMatchObject({ name: "Ada" })
  })

  test("a zekno.json signed for a server not connected here, or naming a Compose file that is not there, is not recorded", async () => {
    const m = await ready()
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
    expect(await m.zekno("link", "--app", "web", "--server", "prod")).toBe(0)
    // A second machine of the same member, connected to dev only.
    const other = await twin(m)
    other.tamper("profile.json", (profile) => ({
      ...profile,
      servers: profile.servers.filter(
        (server: { name: string }) => server.name !== "prod"
      ),
    }))
    other.deps.cwd = m.project
    expect(await other.zekno("link")).toBe(1)
    expect(other.lastErr()).toBe(
      `${join(realpathSync(m.project), "zekno.json")} names a server "prod" that is not connected to this machine. Connected servers: dev.`
    )
    m.compose("services: {}\n", "other.yaml")
    expect(
      await m.zekno(
        "link",
        "--app",
        "web",
        "--server",
        "dev",
        "-f",
        "other.yaml",
        "--force"
      )
    ).toBe(0)
    rmSync(join(m.project, "other.yaml"))
    expect(await other.zekno("link")).toBe(1)
    expect(other.lastErr()).toBe(
      `No Compose file at ${join(realpathSync(m.project), "other.yaml")}. Point to one with \`-f <file>\`.`
    )
    expect(acceptedLinks(other.home)).toEqual([])
  })

  test("a missing detail is wrong usage naming the flag and the project file; an unknown server names itself", async () => {
    const m = await ready()
    expect(await m.zekno("link", "--server", "dev")).toBe(2)
    expect(m.err.at(-1)).toStartWith(
      "Say which app with `--app <name>`, or link this folder to it with `zekno link`, which keeps it in zekno.json."
    )
    expect(await m.zekno("link", "--app", "web")).toBe(2)
    expect(m.err.at(-1)).toStartWith(
      "Say which server with `--server <name>`, or link this folder to it with `zekno link`, which keeps it in zekno.json."
    )
    expect(await m.zekno("link", "--app", "web", "--server", "prod")).toBe(1)
    expect(m.lastErr()).toBe('No server named "prod". Connected servers: dev.')
    expect(await m.zekno("link", "--app", "Web App", "--server", "dev")).toBe(2)
    expect(
      await m.zekno(
        "link",
        "--app",
        "web",
        "--server",
        "dev",
        "-f",
        "../elsewhere.yaml"
      )
    ).toBe(2)
    expect(
      await m.zekno(
        "link",
        "--app",
        "web",
        "--server",
        "dev",
        "-f",
        "missing.yaml"
      )
    ).toBe(1)
    expect(existsSync(join(m.project, "zekno.json"))).toBe(false)
  })

  test("before `init` it says what to run first and writes nothing", async () => {
    const m = machine()
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(1)
    expect(m.lastErr()).toContain("zekno init")
    expect(existsSync(join(m.project, "zekno.json"))).toBe(false)
  })

  test("is in the help", async () => {
    const m = machine()
    expect(await m.zekno("--help")).toBe(0)
    expect(m.lastOut()).toContain(
      "zekno link [--app <app>] [--server <name>] [-f <compose file>] [--force] [--yes]"
    )
  })
})
