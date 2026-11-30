/**
 * What every scene of the walkthrough of steps 1 and 1b is drawn with (T185,
 * T186, T211, T212):
 * the docs' example world of apps/cli/test/screens/scene (the stand-in
 * server prod-1 at deploy@203.0.113.7, reached over its stand-in ssh, with
 * this repository's runner and the runner's stand-in for Docker, which
 * builds; keys in `memoryKeyStore()`, a profile in a temporary folder), shop
 * built from source as `scene/build.ts` writes it, and the three ways a
 * person meets the program: a terminal 100 columns wide, no terminal, and
 * the full-screen app at 100 by 30.
 */
import { readFileSync, realpathSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { rowsOf, type Row } from "../../../../apps/cli/test/screens/format"
import {
  builtShop,
  firstDeploy,
  shopCode,
} from "../../../../apps/cli/test/screens/scene/build"
import {
  atTerminal,
  promptRow,
  whileAsked,
} from "../../../../apps/cli/test/screens/scene/command"
import type { World } from "../../../../apps/cli/test/screens/scene/server"
import {
  terminal as standInTerminal,
  shows,
  showsStart,
  until,
  type Terminal,
} from "../../../../apps/cli/test/support/terminal"

export type { Row, Terminal, World }
export { shows, showsStart, until }

/**
 * shop's folder in the walk: `~/code/shop` under the home walk.ts gives
 * each scene, so the program shows it as the boards do; a temporary folder
 * of its own when run otherwise.
 */
export const SHOP_FOLDER =
  process.env.ZEKNO_WALK_HOME &&
  process.env.ZEKNO_WALK_HOME === process.env.HOME
    ? join(process.env.ZEKNO_WALK_HOME, "code", "shop")
    : undefined

/** What a scene drew: the rows, the command as typed, its exit status, and notes for its section. */
export type Drawn = {
  rows: Row[]
  command: string
  status: number
  note?: string
}

/** A scene: the board and panel it is compared with, how it is drawn in words, and the drawing. */
export type Scene = {
  name: string
  board: string
  /** The board's panel it is compared with, from 1; null for a state no board draws. */
  panel: number | null
  /** In a panel that draws several commands, the one it is compared with, from 1; the best match when left out. */
  block?: number
  /** Other panels that draw the same state, the drawing compared with each too. */
  also?: { board: string; panel: number; block?: number }[]
  /** The part of walkthrough.md it is written in, by its name in header.ts' BOARDS; its board's when left out. */
  part?: string
  how: string
  draw: () => Promise<Drawn>
}

/** The runner's state, as its file in the stand-in server's folder holds it. */
const stateFile = (world: World) => join(world.server.folder, "state.json")

/**
 * Sets the runner's last number of shop, as deploys made from elsewhere
 * would leave it (014's `setNumber`), so the next deploy is `n` + 1.
 */
export function numberAt(world: World, n: number): void {
  const state = JSON.parse(readFileSync(stateFile(world), "utf8")) as {
    lastSequence?: Record<string, number>
  }
  writeFileSync(
    stateFile(world),
    JSON.stringify({
      ...state,
      lastSequence: { ...state.lastSequence, shop: n },
    }),
    { mode: 0o600 }
  )
}

/**
 * shop as the boards show it before their deploy: built and deployed from
 * its folder at a terminal, answered yes at B24, as deploy 6, so the next
 * is deploy 7. A deploy with no terminal comes first, so the runner has a
 * state whose number can be set; the code changes between the two, so
 * deploy 6 has a build of its own. Then the code changes again, so the next
 * deploy builds. No rows of these deploys are kept.
 */
export async function shopAtSix(): Promise<World> {
  const world = await builtShop(SHOP_FOLDER)
  await world.zekno("deploy")
  numberAt(world, 5)
  shopCode(world, 6)
  await firstDeploy(world)
  shopCode(world, 7)
  return world
}

/** `zekno <args>` at a terminal, keys typed by `keys`, ending with `status`. */
export async function terminal(
  world: World,
  args: string[],
  status = 0,
  keys: (t: Terminal) => Promise<void> = async () => {}
): Promise<Drawn> {
  const rows = await atTerminal(world, args, keys, { status })
  return { rows, command: `zekno ${args.join(" ")}`, status }
}

/** The screen of `zekno <args>` while a question shows `line`: then `keys` leave it, and it ends with `status`. */
export async function asking(
  world: World,
  args: string[],
  line: string,
  keys: string,
  status: number
): Promise<Drawn> {
  const rows = await whileAsked(
    world,
    args,
    async (t) => {
      await showsStart(t, line, 60_000)
      return keys
    },
    status
  )
  return { rows, command: `zekno ${args.join(" ")}`, status }
}

/** A plain line as the boards draw it: cut every 100 columns. */
const cut = (line: string): string[] => {
  const chars = [...line]
  if (chars.length <= 100) return [line]
  const parts: string[] = []
  for (let at = 0; at < chars.length; at += 100)
    parts.push(chars.slice(at, at + 100).join(""))
  return parts
}

/**
 * `zekno <args>` with no terminal: standard error, then standard output,
 * each line cut every 100 columns as the boards draw them, after the
 * prompt `$ zekno <args> 2>&1 | cat`. The walk's home is shown as the
 * boards' `/Users/ada`.
 */
export async function plain(
  world: World,
  args: string[],
  status: number
): Promise<Drawn> {
  const outFrom = world.m.out.length
  const errFrom = world.m.err.length
  const code = await world.inSsh(() => world.m.zekno(...args))
  if (code !== status)
    throw new Error(
      `zekno ${args.join(" ")} ended with ${code}:\n${[...world.m.err, ...world.m.out].join("\n")}`
    )
  // The walk's home, a temporary folder, is shown as the boards' /Users/ada.
  const home = process.env.ZEKNO_WALK_HOME
  const lines = [...world.m.err.slice(errFrom), ...world.m.out.slice(outFrom)]
    .map((line) =>
      home
        ? line
            .split(realpathSync(home))
            .join("/Users/ada")
            .split(home)
            .join("/Users/ada")
        : line
    )
    .flatMap((line) => line.split("\n"))
  const command = `zekno ${args.join(" ")} 2>&1 | cat`
  return {
    rows: [
      [["dim", `$ ${command}`]],
      ...lines.flatMap(cut).map((text): Row => [["", text]]),
    ],
    command,
    status,
  }
}

/** shop's settings, as its zekno.app.json holds them. */
type Settings = {
  services: Record<string, Record<string, Record<string, unknown>>>
}

/** Changes shop's zekno.app.json with `change`, and writes it back. */
export function editSettings(
  world: World,
  change: (settings: Settings) => void
): void {
  const file = join(world.project, "zekno.app.json")
  const settings = JSON.parse(readFileSync(file, "utf8")) as Settings
  change(settings)
  writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`)
}

/** A private key, as a file of one holds it: zekno leaves it out by its content. */
export const PRIVATE_KEY =
  "-----BEGIN PRIVATE KEY-----\nMC4CAQAwBQYDK2VwBCIEIFzekno0example0key0for0the0walk0only0000\n-----END PRIVATE KEY-----\n"

/** Whether a line on the screen holds `text`. */
export const showing = (t: Terminal, text: string): boolean =>
  t.lines().some((line) => line.includes(text))

/**
 * `zekno <args>` at a terminal, the screen kept the moment `ready` holds,
 * after `keys` when given. With `leave`, the command is left running (the
 * driver's process ends once the scene is written); else it must end with
 * `status`.
 */
export async function midway(
  world: World,
  args: string[],
  ready: (t: Terminal) => boolean,
  options: {
    status?: number
    leave?: boolean
    keys?: (t: Terminal) => Promise<void>
  } = {}
): Promise<Drawn> {
  const t = standInTerminal(100, 60)
  world.m.deps.ui = t.ui
  const running = world.inSsh(() => world.m.zekno(...args))
  if (options.keys) await options.keys(t)
  await until(() => ready(t), `the moment of zekno ${args.join(" ")}`, 180_000)
  const rows = rowsOf(t.raw())
  while (rows.length > 0 && rows.at(-1)!.length === 0) rows.pop()
  while (rows.length > 0 && rows[0]!.length === 0) rows.shift()
  const command = `zekno ${args.join(" ")}`
  if (!options.leave) {
    const code = await running
    await t.ui.close()
    if (code !== (options.status ?? 0))
      throw new Error(
        `${command} ended with ${code}:\n${t.screen().join("\n")}`
      )
  }
  return {
    rows: [promptRow(command), ...rows],
    command,
    status: options.leave ? -1 : (options.status ?? 0),
  }
}
