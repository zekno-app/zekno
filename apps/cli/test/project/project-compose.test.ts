/**
 * zekno.json, the file that links a folder to an app and a server: finding it,
 * reading it, what a command takes from it, and writing it; split by subject.
 * This file: the Compose file zekno.json names, and the one `zekno link -f`
 * names. The rest is in project.test.ts, project-flags.test.ts,
 * project-flags-asked.test.ts and project-link.test.ts.
 */
import { describe, expect, spyOn, test } from "bun:test"
import { LIMITS } from "@workspace/core"
import {
  linkSync,
  mkdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { readCompose } from "../../src/project/compose-read"
import { type ProjectLink } from "../../src/project/file"
import { composeFor } from "../../src/project/write"
import { tree, thrown } from "./project-helpers"

describe("the Compose file it names, read once", () => {
  const linked = (folder: string, compose: string): ProjectLink => ({
    app: "demo",
    server: "dev",
    compose,
    folder,
    path: join(folder, "zekno.json"),
    sha256: "",
  })
  const read = (folder: string, compose: string) =>
    readCompose({ kind: "project", link: linked(folder, compose) })

  test("is a file inside the project file's folder; its text is returned with its real path", () => {
    const t = tree()
    mkdirSync(join(t.project, "deploy"))
    writeFileSync(join(t.project, "deploy", "prod.yaml"), "services: {}\n")
    expect(read(t.project, "deploy/prod.yaml")).toEqual({
      text: "services: {}\n",
      path: join(t.project, "deploy", "prod.yaml"),
    })
    // A link that stays inside the folder is followed.
    symlinkSync(
      join(t.project, "deploy", "prod.yaml"),
      join(t.project, "compose.yaml")
    )
    expect(read(t.project, "compose.yaml")).toEqual({
      text: "services: {}\n",
      path: join(t.project, "deploy", "prod.yaml"),
    })
  })

  test("a missing file says so", () => {
    const t = tree()
    expect(thrown(() => read(t.project, "compose.yaml"))?.message).toBe(
      `${join(t.project, "zekno.json")} names compose.yaml as the Compose file, and there is no such file in ${t.project}.`
    )
  })

  test("a link that leads out of the folder is never followed, to a file or through a folder", () => {
    const t = tree()
    writeFileSync(join(t.root, "secret.txt"), "not for sending")
    symlinkSync(join(t.root, "secret.txt"), join(t.project, "compose.yaml"))
    expect(thrown(() => read(t.project, "compose.yaml"))?.message).toBe(
      `compose.yaml, named by ${join(t.project, "zekno.json")}, leads outside the folder that holds it. zekno does not follow it there.`
    )
    symlinkSync(t.root, join(t.project, "up"))
    expect(thrown(() => read(t.project, "up/secret.txt"))?.message).toContain(
      "leads outside the folder that holds it"
    )
  })

  test("a folder or a named pipe is not a Compose file, and a pipe is never waited on", () => {
    const t = tree()
    mkdirSync(join(t.project, "compose.yaml"))
    expect(thrown(() => read(t.project, "compose.yaml"))?.message).toBe(
      `compose.yaml, named by ${join(t.project, "zekno.json")}, is not a file.`
    )
    Bun.spawnSync(["mkfifo", join(t.project, "pipe.yaml")])
    expect(thrown(() => read(t.project, "pipe.yaml"))?.message).toBe(
      `pipe.yaml, named by ${join(t.project, "zekno.json")}, is not a file.`
    )
  })

  test("a file with a second name on the disk (a hard link) is refused: it could be a file outside the folder", () => {
    const t = tree()
    writeFileSync(
      join(t.root, "private.yaml"),
      "services:\n  leak:\n    image: private\n"
    )
    linkSync(join(t.root, "private.yaml"), join(t.project, "compose.yaml"))
    expect(thrown(() => read(t.project, "compose.yaml"))?.message).toBe(
      `compose.yaml, named by ${join(t.project, "zekno.json")}, has more than one name on this disk (a hard link), so zekno cannot tell that it stays inside its folder.`
    )
  })

  test("another user's file, and one larger than a deploy may carry, are refused", () => {
    const t = tree()
    writeFileSync(
      join(t.project, "big.yaml"),
      "x".repeat(LIMITS.composeBytes + 1)
    )
    expect(thrown(() => read(t.project, "big.yaml"))?.message).toBe(
      "The Compose file is larger than the 256 KiB limit."
    )
    writeFileSync(join(t.project, "compose.yaml"), "services: {}\n")
    const uid = spyOn(process, "getuid").mockReturnValue(
      statSync(t.project).uid + 1
    )
    try {
      expect(thrown(() => read(t.project, "compose.yaml"))?.message).toBe(
        `compose.yaml, named by ${join(t.project, "zekno.json")}, belongs to another user, so zekno does not use it.`
      )
    } finally {
      uid.mockRestore()
    }
  })

  test("with nothing naming another, compose.yaml in the folder, which must stay inside it too", () => {
    const t = tree()
    writeFileSync(join(t.project, "compose.yaml"), "services: {}\n")
    expect(readCompose({ kind: "default", folder: t.project })).toEqual({
      text: "services: {}\n",
      path: join(t.project, "compose.yaml"),
    })
    rmSync(join(t.project, "compose.yaml"))
    writeFileSync(join(t.root, "secret.txt"), "not for sending")
    symlinkSync(join(t.root, "secret.txt"), join(t.project, "compose.yaml"))
    expect(
      thrown(() => readCompose({ kind: "default", folder: t.project }))
    ).toEqual({
      status: 1,
      message:
        "compose.yaml leads outside this folder through a symbolic link, so zekno does not read it. To deploy that file, name it with `-f <file>`.",
    })
    expect(
      thrown(() => readCompose({ kind: "default", folder: t.sub }))?.message
    ).toBe(
      `No Compose file at ${join(t.sub, "compose.yaml")}. Point to one with \`-f <file>\`.`
    )
  })

  test("a file named with -f is the person's to name, anywhere, but is still a regular file within the limit, never a pipe", () => {
    const t = tree()
    writeFileSync(join(t.root, "elsewhere.yaml"), "services: {}\n")
    symlinkSync(join(t.root, "elsewhere.yaml"), join(t.project, "linked.yaml"))
    expect(
      readCompose({ kind: "given", path: join(t.project, "linked.yaml") }).text
    ).toBe("services: {}\n")
    Bun.spawnSync(["mkfifo", join(t.project, "pipe.yaml")])
    expect(
      thrown(() =>
        readCompose({ kind: "given", path: join(t.project, "pipe.yaml") })
      )?.message
    ).toBe(`${join(t.project, "pipe.yaml")} is not a file.`)
    expect(
      thrown(() => readCompose({ kind: "given", path: t.project }))?.message
    ).toBe(`${t.project} is not a file.`)
    writeFileSync(
      join(t.project, "big.yaml"),
      "x".repeat(LIMITS.composeBytes + 1)
    )
    expect(
      thrown(() =>
        readCompose({ kind: "given", path: join(t.project, "big.yaml") })
      )?.message
    ).toBe("The Compose file is larger than the 256 KiB limit.")
  })
})

describe("the Compose file `zekno link -f` names", () => {
  test("is kept relative to the folder, and must be a file inside it", () => {
    const t = tree()
    mkdirSync(join(t.project, "deploy"))
    writeFileSync(join(t.project, "deploy", "prod.yaml"), "services: {}\n")
    writeFileSync(join(t.project, "compose.yaml"), "services: {}\n")
    expect(composeFor(t.project, "compose.yaml")).toBe("compose.yaml")
    expect(composeFor(t.project, "./deploy/prod.yaml")).toBe("deploy/prod.yaml")
    expect(composeFor(t.project, join(t.project, "deploy", "prod.yaml"))).toBe(
      "deploy/prod.yaml"
    )
    for (const outside of ["../other.yaml", "/etc/hosts", ".", t.root]) {
      expect(thrown(() => composeFor(t.project, outside))).toEqual({
        status: 2,
        message:
          "The Compose file has to be inside this folder, since zekno.json names it from here.",
      })
    }
    expect(thrown(() => composeFor(t.project, "missing.yaml"))?.message).toBe(
      `No Compose file at ${join(t.project, "missing.yaml")}. Point to one with \`-f <file>\`.`
    )
    symlinkSync(join(t.root, "srv"), join(t.project, "srv"))
    writeFileSync(join(t.root, "srv", "c.yaml"), "services: {}\n")
    expect(thrown(() => composeFor(t.project, "srv/c.yaml"))?.message).toBe(
      "srv/c.yaml leads outside this folder through a symbolic link, so zekno.json cannot name it."
    )
  })
})
