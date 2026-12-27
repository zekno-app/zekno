/**
 * More scenes of step 2 on board `BuildRailpack` (T254), drawn in
 * walk/railpack.ts's world: the second question of a first deploy, the first
 * question once Railpack and mise are kept on this machine (I2), a kept copy
 * that changed on disk (I17), and `zekno settings init` in a folder with no
 * Dockerfile (I29). A kept copy is made in the scene first, by a command of
 * the real program whose rows are not kept.
 */
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import {
  B24_START,
  firstDeploy,
} from "../../../../apps/cli/test/screens/scene/build"
import { whileAsked } from "../../../../apps/cli/test/screens/scene/command"
import type { Fetch } from "../../../../apps/cli/src/version/newest"
import {
  asking,
  type Drawn,
  editSettings,
  midway,
  plain,
  type Scene,
  showing,
  showsStart,
  type Terminal,
  terminal,
  type World,
} from "./kit"
import { I1_START, railpackWorld } from "./railpack"

/** The first question with both programs kept, I2. */
const I2_START = "? Run Railpack"
/** The second question of a first deploy, and of `zekno settings init`. */
const BUILD_START = "? Build this folder on your server with Railpack"

/** The kept programs of the walk's pin, by their file names, in the one folder zekno keeps them in. */
export function keptFiles(world: World): Record<"railpack" | "mise", string> {
  const versions = join(world.m.deps.home, "tools", "railpack")
  const version = join(versions, readdirSync(versions)[0]!)
  const folder = join(version, readdirSync(version)[0]!)
  const mise = readdirSync(folder).find((name) => name.startsWith("mise-"))
  if (mise === undefined) throw new Error(`No kept mise in ${folder}`)
  return { railpack: join(folder, "railpack"), mise: join(folder, mise) }
}

/** A first deploy answered yes at the first question and left at the second: both programs are kept, nothing is written. */
async function keptFirst(): Promise<World> {
  const world = await railpackWorld()
  await terminal(world, ["deploy"], 1, async (t) => {
    await showsStart(t, I1_START, 60_000)
    t.keys("y")
    await showsStart(t, BUILD_START, 60_000)
    t.keys("\u001b")
  })
  return world
}

/** The screen of `zekno <args>` while the question that starts `line` is open, reached with `keys`; then Esc, and it ends with `status`. */
async function askedAfter(
  world: World,
  args: string[],
  line: string,
  status: number,
  keys: (t: Terminal) => Promise<void>
): Promise<Drawn> {
  const rows = await whileAsked(
    world,
    args,
    async (t) => {
      await keys(t)
      await showsStart(t, line, 60_000)
      return "\u001b"
    },
    status
  )
  return { rows, command: `zekno ${args.join(" ")}`, status }
}

/** `web` built with Railpack by its settings, both programs kept: `zekno settings plan` with no terminal fetched them. */
async function keptBySettings(): Promise<World> {
  const world = await railpackWorld({ settings: "railpack" })
  await world.zekno("settings", "plan")
  return world
}

/** A fetch whose release files never come, so the fetch line stays as it is drawn. */
const never =
  (served: Fetch): Fetch =>
  async (url, init) =>
    url.includes("release-assets")
      ? new Promise<Response>(() => {})
      : served(url, init)

/** The files the stand-in `railpack` copies as its plan and its info file, beside the folder that stands in for `/tmp/railpack`. */
const standInFiles = (world: World): { plan: string; info: string } => {
  const at = dirname(world.m.deps.railpack!.folder!)
  return { plan: join(at, "plan.json"), info: join(at, "info.json") }
}

/** Writes `from` as `to` wherever the file holds it, and throws when it does not. */
function swap(file: string, from: string, to: string): void {
  const text = readFileSync(file, "utf8")
  if (!text.includes(from)) throw new Error(`${file} does not hold ${from}`)
  writeFileSync(file, text.split(from).join(to))
}

export const RAILPACK_KEPT: Scene[] = [
  {
    name: "railpack-kept-question",
    board: "BuildRailpack",
    panel: 2,
    how: "`zekno deploy` at a terminal in the folder with no settings file, after a deploy there that was answered yes at the first question and left with Esc at the second, so Railpack and mise are both kept on this machine; drawn while the first question is open (I2), then Esc.",
    draw: async () =>
      asking(await keptFirst(), ["deploy"], I2_START, "\u001b", 1),
  },
  {
    name: "railpack-first-fetching",
    board: "BuildRailpack",
    panel: 4,
    how: "`zekno deploy` at a terminal in the folder with no settings file, neither program on this machine, yes to the first question; Railpack's release file never comes, and the screen is kept while the fetch line shows (I5). The command is left running.",
    draw: async () =>
      midway(
        await railpackWorld({ fetch: never }),
        ["deploy"],
        (t) => showing(t, "Fetching Railpack"),
        {
          leave: true,
          keys: async (t) => {
            await showsStart(t, I1_START, 60_000)
            t.keys("y")
          },
        }
      ),
  },
  {
    name: "railpack-settings-fetching",
    board: "BuildRailpack",
    panel: 5,
    block: 1,
    how: "`zekno deploy` at a terminal, `web` built with Railpack by its settings, neither program on this machine; Railpack's release file never comes, and the screen is kept while the fetch line shows (I18, I5). The command is left running.",
    draw: async () =>
      midway(
        await railpackWorld({ settings: "railpack", fetch: never }),
        ["deploy"],
        (t) => showing(t, "Fetching Railpack"),
        { leave: true }
      ),
  },
  {
    name: "railpack-settings-fetched",
    board: "BuildRailpack",
    panel: 5,
    block: 2,
    how: "`zekno deploy` at a terminal, the same settings, neither program on this machine: both are fetched and Railpack runs (I6, I7); drawn while B24's question is open under the summary, then Esc.",
    draw: async () =>
      asking(
        await railpackWorld({ settings: "railpack" }),
        ["deploy"],
        B24_START,
        "\u001b",
        1
      ),
  },
  {
    name: "railpack-kept-changed",
    board: "BuildRailpack",
    panel: 6,
    how: "`zekno deploy` at a terminal, `web` built with Railpack by its settings, after a `zekno settings plan` that fetched both programs, and with the kept `railpack` then written over on disk (I17, then I6); drawn while B24's question is open, then Esc.",
    draw: async () => {
      const world = await keptBySettings()
      writeFileSync(keptFiles(world).railpack, "changed\n")
      return asking(world, ["deploy"], B24_START, "\u001b", 1)
    },
  },
  {
    name: "railpack-kept-changed-mise",
    board: "BuildRailpack",
    panel: 6,
    how: "The same, with the kept mise written over on disk and Railpack's copy as fetched (I17 of 2026-12-01 for mise, then I6 for mise).",
    draw: async () => {
      const world = await keptBySettings()
      writeFileSync(keptFiles(world).mise, "changed\n")
      return asking(world, ["deploy"], B24_START, "\u001b", 1)
    },
  },
  {
    name: "railpack-second-question",
    board: "BuildRailpack",
    panel: 7,
    how: "`zekno deploy` at a terminal in the folder with no settings file, neither program on this machine, yes to the first question: both are fetched, Railpack runs, and the screen is kept while the second question is open (I8); then Esc.",
    draw: async () =>
      askedAfter(
        await railpackWorld(),
        ["deploy"],
        BUILD_START,
        1,
        async (t) => {
          await showsStart(t, I1_START, 60_000)
          t.keys("y")
        }
      ),
  },
  {
    name: "railpack-second-answer",
    board: "BuildRailpack",
    panel: 8,
    how: "The same, with Enter at the second question on `Build, port 3000`: the two files are written; then Esc at the question of the app's name, so nothing is deployed.",
    draw: async () =>
      terminal(await railpackWorld(), ["deploy"], 1, async (t) => {
        await showsStart(t, I1_START, 60_000)
        t.keys("y")
        await showsStart(t, BUILD_START, 60_000)
        t.keys("\r")
        await showsStart(t, "? Name for this app", 60_000)
        t.keys("\u001b")
      }),
  },
  {
    name: "railpack-summary-plan",
    board: "BuildRailpack",
    panel: 9,
    how: "`zekno deploy` at a terminal, `web` built with Railpack by its settings, both programs kept on this machine by a `zekno settings plan` before; drawn while B24's question is open under the summary with the short plan (I9, I10, I15), then Esc.",
    draw: async () =>
      asking(await keptBySettings(), ["deploy"], B24_START, "\u001b", 1),
  },
  {
    name: "railpack-later-changed",
    board: "BuildRailpack",
    panel: 10,
    how: "`zekno deploy` at a terminal, `web` built with Railpack by its settings and started with `bun run start` by them, after a deploy at a terminal answered yes at B24, deploy 1; then the stand-in `railpack` writes Node 22.12.1 where it wrote 22.12.0, in its plan and its info file (I11, I12).",
    draw: async () => {
      const world = await railpackWorld({ settings: "railpack" })
      editSettings(world, (settings) => {
        settings.services.web!.deploy = { start: "bun run start" }
      })
      await firstDeploy(world)
      const files = standInFiles(world)
      swap(files.plan, "22.12.0", "22.12.1")
      swap(files.info, "22.12.0", "22.12.1")
      return terminal(world, ["deploy"])
    },
  },
  {
    name: "railpack-later-plan",
    board: "BuildRailpack",
    panel: 10,
    how: "`zekno deploy` at a terminal, `web` built with Railpack by its settings, after a deploy at a terminal answered yes at B24, deploy 1; then the stand-in `railpack` writes `node server.js` as its plan's start command where it wrote `npm run start`, the Node version as before (I13).",
    draw: async () => {
      const world = await railpackWorld({ settings: "railpack" })
      await firstDeploy(world)
      swap(standInFiles(world).plan, "npm run start", "node server.js")
      return terminal(world, ["deploy"])
    },
  },
  {
    name: "railpack-summary-no-lockfile",
    board: "BuildRailpack",
    panel: 11,
    how: "`zekno deploy` at a terminal, `web` built with Railpack by its settings, the folder with no `package-lock.json` and the plain variable `GIT_AUTH_TOKEN` in the settings (I14, I16); drawn while B24's question is open, then Esc.",
    draw: async () => {
      const world = await keptBySettings()
      rmSync(join(world.project, "package-lock.json"))
      editSettings(world, (settings) => {
        const plain = settings.services.web!.variables!.plain as Record<
          string,
          string
        >
        plain.GIT_AUTH_TOKEN = "example"
      })
      return asking(world, ["deploy"], B24_START, "\u001b", 1)
    },
  },
  {
    name: "railpack-init",
    board: "BuildRailpack",
    panel: 15,
    how: "`zekno settings init` at a terminal in the folder with no settings file, neither program on this machine, yes to the first question (I29); drawn while its second question is open, then Esc.",
    draw: async () =>
      askedAfter(
        await railpackWorld(),
        ["settings", "init"],
        BUILD_START,
        1,
        async (t) => {
          await showsStart(t, I1_START, 60_000)
          t.keys("y")
        }
      ),
  },
  {
    name: "railpack-init-written",
    board: "BuildRailpack",
    panel: 16,
    how: "The same, with Enter on `Build, port 3000` and Enter at the service's name, `web`.",
    draw: async () =>
      terminal(await railpackWorld(), ["settings", "init"], 0, async (t) => {
        await showsStart(t, I1_START, 60_000)
        t.keys("y")
        await showsStart(t, BUILD_START, 60_000)
        t.keys("\r")
        await showsStart(t, "? Service name", 60_000)
        t.keys("\r")
      }),
  },
  {
    name: "railpack-init-no",
    board: "BuildRailpack",
    panel: 17,
    how: "`zekno settings init` at a terminal in the same folder, no to the first question: it asks for an image; drawn while that question is open, then Esc.",
    draw: async () =>
      askedAfter(
        await railpackWorld(),
        ["settings", "init"],
        "? Image",
        1,
        async (t) => {
          await showsStart(t, I1_START, 60_000)
          t.keys("n")
        }
      ),
  },
  {
    name: "railpack-plain-deploy",
    board: "BuildRailpack",
    panel: 18,
    how: "`zekno deploy` with no terminal, `web` built with Railpack by its settings, neither program on this machine: the fetch lines and what Railpack found on standard error, then the summary's sentences and the deploy.",
    draw: async () =>
      plain(await railpackWorld({ settings: "railpack" }), ["deploy"], 0),
  },
]
