/**
 * An app that does not build, beside the release before this feature
 * (specs/016-build-from-source, contracts/cli.md CL14; FR-074, FR-082;
 * tasks T187). Each scene runs twice with no terminal: by zekno 0.1.1 with
 * runner 0.1.1, both taken from this clone's history at their tag, and by
 * this zekno with this repository's runner, each with the stand-in Docker,
 * a temporary `ZEKNO_HOME` and `memoryKeyStore()`. Every case is skipped,
 * with the reason printed once, in a clone without that tag.
 *
 * What must hold (CL14): a deploy of an app that does not build makes no new
 * request, no fetch, no file under the profile's `tmp/`, `builds/` or
 * `agreed.json`, and prints exactly the lines 0.1.1 prints; `zekno status`
 * and `zekno doctor` ask `builds` of a runner of protocol 6 and, with no
 * built app, print exactly those lines too. FR-074's two stated exceptions,
 * C8 and C9 (a Compose file written by hand), and item 21's, C26, G16 and
 * G18 (settings sentences), each have a test of their own here, and no
 * frozen plain scene holds any of them. The frozen scenes themselves are
 * the release's, but for the help lines added to `ADDED_TO_HELP`.
 *
 * Kept lines are compared with what zekno 0.1.1 said; new ones are said by
 * their row id through `lineText`, and 0.1.1's by its own words module: no
 * sentence is written here.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { olderTree } from "../../../runner/test/support/older-programs"
import { HELP } from "../../src/cli/cli"
import { SETTINGS_FILE } from "../../src/settings/values"
import { lineText } from "../../src/shared/build-lines"
import { AT_HEAD, HELP_AT_HEAD } from "../plain/plain-at-head"
import {
  isBuildEntry,
  profileEntries,
  releasedSide,
  type Side,
  todaysSide,
  withoutBuilds,
} from "../support/beside-release"
import { COMPOSE_V1 } from "../support/helpers"
import { olderModule, RELEASED } from "../support/older-runner"

const releasedTree = olderTree(RELEASED)
const TEST_MS = 120_000

/** A settings file whose one service runs an image: an app that does not build, read from `zekno.app.json`. */
const IMAGE_SETTINGS = `{
  "zekno": 1,
  "services": {
    "web": {
      "source": { "image": "example/web:1" },
      "networking": { "port": 3000 }
    }
  }
}
`

/** Every use of `fetch` this zekno made, by the command that made it (support/beside-release.ts). */
const fetched: string[] = []

describe("CL14: an app that does not build, as zekno 0.1.1 and runner 0.1.1 saw it", () => {
  test.skipIf(releasedTree === undefined)(
    "a Compose file of images: deploy, rollback, status and doctor print 0.1.1's lines; a deploy asks nothing new and fetches and writes nothing new; status and doctor add only builds",
    async () => {
      const released = await releasedSide(releasedTree!)
      const today = todaysSide(fetched)
      fetched.length = 0
      const scene: [string[], "same" | "builds"][] = [
        [["init", "--name", "Ada"], "same"],
        [["server", "add", "dev", "--local"], "same"],
        [["link", "--app", "web", "--server", "dev"], "same"],
        [["deploy"], "same"],
        [["deploy", "--json"], "same"],
        [["rollback", "--to", "1"], "same"],
        [["status"], "builds"],
        [["status", "--json"], "builds"],
        [["doctor"], "builds"],
      ]
      for (const side of [released, today])
        writeFileSync(join(side.cwd(), "compose.yaml"), COMPOSE_V1)
      for (const [argv, requests] of scene) {
        const was = await released.says(...argv)
        const now = await today.says(...argv)
        const step = argv.join(" ")
        expect({ step, ...now, asked: [] }).toEqual({ step, ...was, asked: [] })
        if (requests === "same") {
          expect({ step, asked: now.asked }).toEqual({ step, asked: was.asked })
          for (const command of ["builder", "builds", "pack"])
            expect({
              step,
              command,
              asked: now.asked.some((each) => each.startsWith(command)),
            }).toEqual({ step, command, asked: false })
        } else {
          // This runner speaks protocol 6: `builds` with no input, once, and it names no built app.
          expect({ step, ...withoutBuilds(now) }).toEqual({
            step,
            asked: was.asked,
            builds: 1,
          })
        }
        expect({
          step,
          entries: profileEntries(today.home).filter(isBuildEntry),
        }).toEqual({ step, entries: [] })
      }
      expect(profileEntries(today.home)).toEqual(profileEntries(released.home))
      expect(fetched).toEqual([])
    },
    TEST_MS
  )

  test.skipIf(releasedTree === undefined)(
    "a settings file of images: deploy and deploy --json print 0.1.1's lines, ask nothing new, fetch and write nothing new",
    async () => {
      const released = await releasedSide(releasedTree!)
      const today = todaysSide(fetched)
      fetched.length = 0
      for (const side of [released, today]) {
        writeFileSync(join(side.cwd(), SETTINGS_FILE), IMAGE_SETTINGS)
        expect((await side.says("init", "--name", "Ada")).code).toBe(0)
        expect((await side.says("server", "add", "dev", "--local")).code).toBe(
          0
        )
      }
      for (const argv of [
        ["deploy", "--app", "web", "--server", "dev"],
        ["deploy", "--app", "web", "--server", "dev", "--json"],
      ]) {
        const was = await released.says(...argv)
        const now = await today.says(...argv)
        expect(was.code).toBe(0)
        expect(now).toEqual(was)
      }
      expect(profileEntries(today.home).filter(isBuildEntry)).toEqual([])
      expect(profileEntries(today.home)).toEqual(profileEntries(released.home))
      expect(fetched).toEqual([])
    },
    TEST_MS
  )
})

/** The words of zekno 0.1.1 that item 21's rows change, from its own source. */
type OlderWords = {
  notSettings(file: string, place: string, rule: string): string
  SV7(svc: string): { place: string; rule: string }
  CS5: string
  CS15: string
}

/** Both sides with a team and the server `dev` on this machine, each in a project folder holding `file` with `text`. */
async function bothWith(file: string, text: string): Promise<[Side, Side]> {
  const sides: [Side, Side] = [
    await releasedSide(releasedTree!),
    todaysSide(fetched),
  ]
  for (const side of sides) {
    writeFileSync(join(side.cwd(), file), text)
    expect((await side.says("init", "--name", "Ada")).code).toBe(0)
    expect((await side.says("server", "add", "dev", "--local")).code).toBe(0)
  }
  return sides
}

/** A settings file of `web` with one section of keys. */
const settingsWith = (web: string) =>
  `{\n  "zekno": 1,\n  "services": {\n    "web": ${web}\n  }\n}\n`

const WHERE = ["--app", "web", "--server", "dev"]

describe("FR-074's exceptions, each on its own: a Compose file written by hand (C8, C9)", () => {
  test.skipIf(releasedTree === undefined)(
    "C8: a service asks Docker to build. 0.1.1 signed and sent it; this zekno stops before signing, exit status 1, and sends no deploy",
    async () => {
      const compose =
        "services:\n  web:\n    image: example/web:1\n    build: .\n"
      const [released, today] = await bothWith("compose.yaml", compose)
      const was = await released.says("deploy", ...WHERE)
      expect({ code: was.code, sent: was.asked.includes("deploy") }).toEqual({
        code: 0,
        sent: true,
      })
      expect(await today.says("deploy", ...WHERE)).toEqual({
        code: 1,
        out: [],
        err: [lineText({ id: "C8", file: "compose.yaml", service: "web" })],
        asked: [],
      })
    },
    TEST_MS
  )

  test.skipIf(releasedTree === undefined)(
    "C9: the file names zekno.invalid. 0.1.1 signed and sent it; this zekno stops before signing, exit status 1, and sends no deploy",
    async () => {
      const image = "zekno.invalid/shop:1"
      const [released, today] = await bothWith(
        "compose.yaml",
        `services:\n  web:\n    image: ${image}\n`
      )
      const was = await released.says("deploy", ...WHERE)
      expect({ code: was.code, sent: was.asked.includes("deploy") }).toEqual({
        code: 0,
        sent: true,
      })
      expect(await today.says("deploy", ...WHERE)).toEqual({
        code: 1,
        out: [],
        err: [lineText({ id: "C9", file: "compose.yaml", image })],
        asked: [],
      })
    },
    TEST_MS
  )
})

describe("item 21's exceptions, each on its own: three settings sentences, for apps that do not build too (C26, G16, G18)", () => {
  /** zekno 0.1.1's settings words, and the file as it shows a path. */
  async function olderWords() {
    const tree = releasedTree!
    const words = await olderModule<OlderWords>(tree, "settings/words.ts")
    const { shownFile } = await olderModule<{
      shownFile(cwd: string, path: string): string
    }>(tree, "project/shown.ts")
    return { words, shownFile }
  }

  test.skipIf(releasedTree === undefined)(
    "C26: a service with neither an image nor a build. 0.1.1 said SV7; this zekno says C26, with the same exit status and nothing sent",
    async () => {
      const { words, shownFile } = await olderWords()
      const [released, today] = await bothWith(
        SETTINGS_FILE,
        settingsWith('{ "networking": { "port": 3000 } }')
      )
      const was = await released.says("deploy", ...WHERE)
      const now = await today.says("deploy", ...WHERE)
      const sv7 = words.SV7("web")
      const file = shownFile(today.cwd(), join(today.cwd(), SETTINGS_FILE))
      expect(was.err).toEqual([words.notSettings(file, sv7.place, sv7.rule)])
      expect(now).toEqual({
        ...was,
        err: [lineText({ id: "C26", file, service: "web" })],
      })
      expect(now.code).toBe(1)
      expect(now.asked).not.toContain("deploy")
    },
    TEST_MS
  )

  test.skipIf(releasedTree === undefined)(
    "G16: unset web.image on a service with no build. 0.1.1 said CS15; this zekno says G16, with the same exit status, the file unchanged",
    async () => {
      const { words } = await olderWords()
      const text = settingsWith('{ "source": { "image": "example/web:1" } }')
      const [released, today] = await bothWith(SETTINGS_FILE, text)
      const was = await released.says("settings", "unset", "web.image")
      const now = await today.says("settings", "unset", "web.image")
      expect(was.err).toEqual([words.CS15])
      expect(now).toEqual({
        ...was,
        err: [lineText({ id: "G16", service: "web" })],
      })
      expect(now.code).toBe(2)
      expect(readFileSync(join(today.cwd(), SETTINGS_FILE), "utf8")).toBe(text)
    },
    TEST_MS
  )

  test.skipIf(releasedTree === undefined)(
    "G18: a setting not known. 0.1.1 said CS5; this zekno says G18, which names the build settings, with the same exit status",
    async () => {
      const { words } = await olderWords()
      const [released, today] = await bothWith(
        SETTINGS_FILE,
        settingsWith('{ "source": { "image": "example/web:1" } }')
      )
      const was = await released.says("settings", "set", "web.nope", "1")
      const now = await today.says("settings", "set", "web.nope", "1")
      expect(was.err).toEqual([words.CS5])
      expect(now).toEqual({ ...was, err: [lineText({ id: "G18" })] })
      expect(now.code).toBe(2)
    },
    TEST_MS
  )

  test.skipIf(releasedTree === undefined)(
    "no frozen plain scene holds any of the five, nor the sentences of 0.1.1 they replace",
    async () => {
      const { words } = await olderWords()
      const sv7 = words.SV7("web")
      const sentences = [
        lineText({ id: "C8", file: "compose.yaml", service: "web" }),
        lineText({ id: "C9", file: "compose.yaml", image: "zekno.invalid/" }),
        lineText({ id: "C26", file: SETTINGS_FILE, service: "web" }),
        lineText({ id: "G16", service: "web" }),
        lineText({ id: "G18" }),
        words.notSettings(SETTINGS_FILE, sv7.place, sv7.rule),
        words.CS15,
        words.CS5,
      ]
      const frozen = [
        HELP_AT_HEAD,
        ...Object.values(AT_HEAD).flatMap((rows) =>
          rows.flatMap(([argv, , calls]) => [argv, ...calls])
        ),
      ]
      for (const sentence of sentences)
        expect({
          sentence,
          held: frozen.filter((line) => line.includes(sentence)),
        }).toEqual({ sentence, held: [] })
    }
  )
})

/** The text of `path` at the release's tag, from this clone's history. */
function atRelease(path: string): string {
  const shown = Bun.spawnSync(["git", "show", `${RELEASED}:${path}`], {
    cwd: join(import.meta.dir, "../../../.."),
    stdout: "pipe",
    stderr: "pipe",
  })
  if (shown.exitCode !== 0)
    throw new Error(`git show ${RELEASED}:${path}: ${shown.stderr}`)
  return shown.stdout.toString()
}

describe("the frozen plain scenes are the release's, with only ADDED_TO_HELP grown (CL14)", () => {
  const PLAIN = "apps/cli/test/plain"
  const here = (file: string) =>
    readFileSync(join(import.meta.dir, "../plain", file), "utf8")

  test.skipIf(releasedTree === undefined)(
    "plain-at-head.ts and plain-scenes.ts are byte for byte as at the release",
    () => {
      for (const file of ["plain-at-head.ts", "plain-scenes.ts"])
        expect({
          file,
          same: here(file) === atRelease(`${PLAIN}/${file}`),
        }).toEqual({ file, same: true })
    }
  )

  test.skipIf(releasedTree === undefined)(
    "plain-unchanged.test.ts gains one block at the end of ADDED_TO_HELP, each line a comment or a line of today's help",
    () => {
      const was = atRelease(`${PLAIN}/plain-unchanged.test.ts`).split("\n")
      const now = here("plain-unchanged.test.ts").split("\n")
      let from = 0
      while (from < was.length && was[from] === now[from]) from++
      const to = now.length - (was.length - from)
      expect(now.slice(to)).toEqual(was.slice(from))
      expect(
        was
          .slice(0, from)
          .some((line) => line.startsWith("const ADDED_TO_HELP = ["))
      ).toBe(true)
      expect(was[from]!.trim()).toBe("]")
      const added = now.slice(from, to)
      expect(added.length).toBeGreaterThan(0)
      const helpLines = HELP.split("\n")
      for (const line of added) {
        const literal = /^ {2}("(?:[^"\\]|\\.)*"),$/.exec(line)
        const kept =
          /^ {2}\/\/ /.test(line) ||
          (literal !== null &&
            helpLines.includes(JSON.parse(literal[1]!) as string))
        expect({ line, kept }).toEqual({ line, kept: true })
      }
    }
  )
})
