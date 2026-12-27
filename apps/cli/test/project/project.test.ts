/**
 * zekno.json, the file that links a folder to an app and a server: finding it,
 * reading it, what a command takes from it, and writing it; split by subject.
 * This file: finding zekno.json, a file that is not right, and the list of
 * accepted files. Flags and the file are in project-flags.test.ts and
 * project-flags-asked.test.ts; the Compose file in project-compose.test.ts;
 * writing and `zekno link` in project-link.test.ts.
 */
import { describe, expect, spyOn, test } from "bun:test"
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import {
  accept,
  acceptedLinks,
  isAccepted,
  LINKS_BYTES,
  LINKS_FILE,
  LINKS_KEPT,
  sha256Of,
} from "../../src/project/accepted"
import { findProject, PROJECT_BYTES } from "../../src/project/file"
import { LINK, SIGNED, json, tree, thrown } from "./project-helpers"

describe("finding zekno.json", () => {
  test("in the current folder, then each folder above it", () => {
    const t = tree()
    writeFileSync(join(t.project, "zekno.json"), json(LINK))
    // The SHA-256 is of the bytes that were read: what links.json compares.
    expect(findProject(t.project, t.home)).toEqual({
      ...LINK,
      folder: t.project,
      path: join(t.project, "zekno.json"),
      sha256: sha256Of(json(LINK)),
    })
    expect(findProject(t.sub, t.home)).toMatchObject({
      app: "demo",
      folder: t.project,
    })
    // The nearest one wins.
    writeFileSync(join(t.sub, "zekno.json"), json({ ...LINK, app: "web" }))
    expect(findProject(t.sub, t.home)).toMatchObject({
      app: "web",
      folder: t.sub,
    })
  })

  test("none at all is no project file, not an error", () => {
    const t = tree()
    expect(findProject(t.sub, t.home)).toBeUndefined()
    expect(findProject(t.outside, t.home)).toBeUndefined()
  })

  test("the search stops at the home folder, whose own zekno.json counts, and never reads one above home", () => {
    const t = tree()
    writeFileSync(
      join(t.root, "home", "zekno.json"),
      json({ ...LINK, app: "planted" })
    )
    writeFileSync(join(t.root, "zekno.json"), json({ ...LINK, app: "planted" }))
    expect(findProject(t.sub, t.home)).toBeUndefined()
    writeFileSync(
      join(t.home, "zekno.json"),
      json({ ...LINK, app: "everywhere" })
    )
    expect(findProject(t.sub, t.home)).toMatchObject({
      app: "everywhere",
      folder: t.home,
    })
  })

  test("outside home it goes up to the filesystem root, but still never into a folder above home", () => {
    const t = tree()
    // `root` holds home: from outside home, a zekno.json there is still above home, and is not read.
    writeFileSync(join(t.root, "zekno.json"), json({ ...LINK, app: "planted" }))
    expect(findProject(t.outside, t.home)).toBeUndefined()
    writeFileSync(
      join(t.root, "srv", "zekno.json"),
      json({ ...LINK, app: "srv" })
    )
    expect(findProject(t.outside, t.home)).toMatchObject({
      app: "srv",
      folder: join(t.root, "srv"),
    })
    // Started above home itself, nothing is read.
    expect(findProject(join(t.root, "home"), t.home)).toBeUndefined()
    expect(findProject("/", t.home)).toBeUndefined()
  })

  test("a home folder reached through a link counts as home too", () => {
    const t = tree()
    const alias = join(t.root, "alias")
    symlinkSync(t.home, alias)
    writeFileSync(
      join(t.root, "home", "zekno.json"),
      json({ ...LINK, app: "planted" })
    )
    expect(findProject(t.sub, alias)).toBeUndefined()
  })

  test("compose defaults to compose.yaml", () => {
    const t = tree()
    writeFileSync(
      join(t.project, "zekno.json"),
      json({ app: "demo", server: "dev" })
    )
    expect(findProject(t.project, t.home)).toMatchObject({
      compose: "compose.yaml",
    })
  })

  test("only a file named exactly zekno.json counts: on a file system that ignores case, ZEKNO.JSON is not one", () => {
    const t = tree()
    writeFileSync(
      join(t.project, "ZEKNO.JSON"),
      json({ ...LINK, app: "payments" })
    )
    expect(findProject(t.sub, t.home)).toBeUndefined()
    // Above it, the right name still applies.
    writeFileSync(join(t.home, "zekno.json"), json(LINK))
    expect(findProject(t.sub, t.home)).toMatchObject({
      app: "demo",
      folder: t.home,
    })
  })
})

describe("a zekno.json that is not right stops the command and names it", () => {
  const cases: [string, string, string][] = [
    ["not JSON", "{ app: demo", "is not valid JSON."],
    ["not UTF-8", "\xff\xfe{}", "is not valid JSON."],
    [
      "not an object",
      json(["demo", "dev"]),
      'is not a JSON object with an "app", a "server" and a "compose".',
    ],
    [
      "null",
      "null",
      'is not a JSON object with an "app", a "server" and a "compose".',
    ],
    [
      "an unknown field",
      json({ ...LINK, token: "x" }),
      'has a field zekno does not read: "token". It holds only "app", "server", "compose" and "signed".',
    ],
    [
      "a signed that is not a signature",
      json({ ...LINK, signed: 5 }),
      'has a "signed" that is not a signature zekno reads.',
    ],
    [
      "a signed with a field more",
      json({ ...LINK, signed: { ...SIGNED, folder: "/home/ada" } }),
      'has a "signed" that is not a signature zekno reads.',
    ],
    [
      "a signed with a field more in its signature",
      json({
        ...LINK,
        signed: { ...SIGNED, signature: { ...SIGNED.signature, by: "Ada" } },
      }),
      'has a "signed" that is not a signature zekno reads.',
    ],
    [
      "a field written twice inside signed",
      json({ ...LINK, signed: SIGNED }).replace(
        '"payload":',
        '"payload":"","payload":'
      ),
      "has the same field more than once.",
    ],
    [
      "a secret",
      json({ ...LINK, secrets: { API_KEY: "v" } }),
      'has a field zekno does not read: "secrets".',
    ],
    [
      "an unknown field with escapes",
      json({ ...LINK, "\u001b]52;c;aGk=\u0007x": 1 }),
      'has a field zekno does not read: "x".',
    ],
    [
      "no app",
      json({ server: "dev" }),
      'needs "app": an app name of lowercase letters, digits and hyphens.',
    ],
    [
      "an app outside the pattern",
      json({ ...LINK, app: "../etc" }),
      'needs "app"',
    ],
    [
      "an app with an escape",
      json({ ...LINK, app: "demo\u001b[2J" }),
      'needs "app"',
    ],
    [
      "a server outside the pattern",
      json({ ...LINK, server: "Prod Server" }),
      'needs "server"',
    ],
    ["a number for a server", json({ ...LINK, server: 1 }), 'needs "server"'],
    [
      "compose with ..",
      json({ ...LINK, compose: "../other/compose.yaml" }),
      'has a "compose" that is not a relative path inside its folder.',
    ],
    [
      "compose with .. inside",
      json({ ...LINK, compose: "a/../../b.yaml" }),
      'has a "compose"',
    ],
    [
      "an absolute compose",
      json({ ...LINK, compose: "/etc/passwd" }),
      'has a "compose"',
    ],
    [
      "a backslash",
      json({ ...LINK, compose: "..\\x.yaml" }),
      'has a "compose"',
    ],
    [
      "a control character",
      json({ ...LINK, compose: "c\u001b[2J.yaml" }),
      'has a "compose"',
    ],
    ["an empty compose", json({ ...LINK, compose: "" }), 'has a "compose"'],
    [
      "too large",
      json({ ...LINK, compose: `${"a/".repeat(PROJECT_BYTES)}c.yaml` }),
      `is larger than the ${PROJECT_BYTES} bytes a project file may have.`,
    ],
    [
      "a field written twice",
      '{"app":"good","server":"dev","app":"evil"}',
      "has the same field more than once.",
    ],
    [
      "a field written twice, once escaped",
      '{"app":"good","server":"dev","\\u0061pp":"evil"}',
      "has the same field more than once.",
    ],
  ]
  for (const [name, content, problem] of cases) {
    test(name, () => {
      const t = tree()
      writeFileSync(
        join(t.project, "zekno.json"),
        Buffer.from(content, name === "not UTF-8" ? "latin1" : "utf8")
      )
      const failure = thrown(() => findProject(t.sub, t.home))
      expect(failure?.status).toBe(1)
      expect(failure?.message).toStartWith(
        `${join(t.project, "zekno.json")} ${problem}`
      )
      // Nothing from the file reaches the sentence but cleaned field names.
      expect(failure?.message).not.toContain("\u001b")
    })
  }

  test("a symbolic link, even to a good file in the same folder", () => {
    const t = tree()
    writeFileSync(join(t.project, "real.json"), json(LINK))
    symlinkSync(join(t.project, "real.json"), join(t.project, "zekno.json"))
    expect(thrown(() => findProject(t.project, t.home))).toEqual({
      status: 1,
      message: `${join(t.project, "zekno.json")} is a symbolic link. zekno reads zekno.json only as a file of its own, never through a link.`,
    })
  })

  test("a folder, or a named pipe, which is never opened", () => {
    const t = tree()
    mkdirSync(join(t.project, "zekno.json"))
    expect(thrown(() => findProject(t.project, t.home))?.message).toBe(
      `${join(t.project, "zekno.json")} is not a file.`
    )
    Bun.spawnSync(["mkfifo", join(t.sub, "zekno.json")])
    expect(thrown(() => findProject(t.sub, t.home))?.message).toBe(
      `${join(t.sub, "zekno.json")} is not a file.`
    )
  })

  test("a file that belongs to another user", () => {
    const t = tree()
    writeFileSync(join(t.project, "zekno.json"), json(LINK))
    const uid = spyOn(process, "getuid").mockReturnValue(
      statSync(t.project).uid + 1
    )
    try {
      expect(thrown(() => findProject(t.project, t.home))?.message).toBe(
        `${join(t.project, "zekno.json")} belongs to another user, so zekno does not use it.`
      )
    } finally {
      uid.mockRestore()
    }
  })

  test("a folder name with escape sequences is cleaned in the sentence", () => {
    const t = tree()
    const odd = join(t.home, "x\u001b]0;title\u0007y")
    mkdirSync(odd)
    writeFileSync(join(odd, "zekno.json"), "nope")
    expect(thrown(() => findProject(odd, t.home))?.message).toBe(
      `${join(t.home, "xy", "zekno.json")} is not valid JSON.`
    )
  })
})

describe("the list of accepted project files (links.json)", () => {
  const entry = (n: number) => ({
    path: `/code/p${n}/zekno.json`,
    sha256: sha256Of(String(n)),
  })

  test("holds the real path and the SHA-256 of each accepted file, mode 600, newest last, one entry per path", () => {
    const home = tempDir("profile")
    accept(home, entry(1))
    accept(home, entry(2))
    accept(home, { ...entry(1), sha256: sha256Of("changed") })
    expect(acceptedLinks(home)).toEqual([
      entry(2),
      { ...entry(1), sha256: sha256Of("changed") },
    ])
    expect(isAccepted(home, entry(1))).toBe(false)
    expect(isAccepted(home, entry(2))).toBe(true)
    expect(statSync(join(home, LINKS_FILE)).mode & 0o777).toBe(0o600)
    expect(readdirSync(home)).toEqual([LINKS_FILE])
  })

  test("keeps at most 500, dropping the oldest", () => {
    const home = tempDir("profile")
    writeFileSync(
      join(home, LINKS_FILE),
      JSON.stringify(Array.from({ length: LINKS_KEPT }, (_, n) => entry(n)))
    )
    accept(home, entry(LINKS_KEPT))
    const kept = acceptedLinks(home)
    expect(kept).toHaveLength(LINKS_KEPT)
    expect(kept[0]).toEqual(entry(1))
    expect(kept.at(-1)).toEqual(entry(LINKS_KEPT))
  })

  test("a damaged, oversized, linked or other-shaped file counts as empty, accepts nothing, and the next write replaces it", () => {
    const cases: [string, (path: string) => void][] = [
      ["not JSON", (path) => writeFileSync(path, "{ nope")],
      [
        "another shape",
        (path) => writeFileSync(path, JSON.stringify({ links: [entry(1)] })),
      ],
      [
        "an unknown field",
        (path) =>
          writeFileSync(path, JSON.stringify([{ ...entry(1), trusted: true }])),
      ],
      [
        "a hash that is not one",
        (path) =>
          writeFileSync(path, JSON.stringify([{ ...entry(1), sha256: "x" }])),
      ],
      [
        "more than 500",
        (path) =>
          writeFileSync(
            path,
            JSON.stringify(
              Array.from({ length: LINKS_KEPT + 1 }, () => entry(1))
            )
          ),
      ],
      [
        "too large",
        (path) =>
          writeFileSync(
            path,
            `${JSON.stringify([entry(1)])}${" ".repeat(LINKS_BYTES)}`
          ),
      ],
      ["a named pipe", (path) => Bun.spawnSync(["mkfifo", path])],
    ]
    for (const [name, make] of cases) {
      const home = tempDir("profile")
      make(join(home, LINKS_FILE))
      expect({ name, accepted: isAccepted(home, entry(1)) }).toEqual({
        name,
        accepted: false,
      })
      accept(home, entry(2))
      expect({ name, links: acceptedLinks(home) }).toEqual({
        name,
        links: [entry(2)],
      })
    }
  })

  test("a link in its place is not read, and is replaced rather than written through", () => {
    const home = tempDir("profile")
    const target = join(tempDir("elsewhere"), "links.json")
    writeFileSync(target, JSON.stringify([entry(1)]))
    symlinkSync(target, join(home, LINKS_FILE))
    expect(isAccepted(home, entry(1))).toBe(false)
    accept(home, entry(2))
    expect(lstatSync(join(home, LINKS_FILE)).isSymbolicLink()).toBe(false)
    expect(JSON.parse(readFileSync(target, "utf8"))).toEqual([entry(1)])
    expect(acceptedLinks(home)).toEqual([entry(2)])
  })

  test("a profile folder that cannot be written to says so", () => {
    expect(
      thrown(() => accept(join(tempDir("profile"), "missing"), entry(1)))
        ?.message
    ).toStartWith("Could not write ")
  })
})
