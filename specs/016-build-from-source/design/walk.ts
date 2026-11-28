/**
 * The walkthrough of step 1 (tasks T185 and T186): every scene of
 * walk/scenes.ts drawn by the real program, each in a process of its own
 * (driver.ts), and compared row by row with its board.
 *
 *   bun --no-env-file walk.ts            draws every scene, then writes walkthrough.md
 *   bun --no-env-file walk.ts <name>...  draws those scenes again, keeps the others as drawn
 *   bun --no-env-file walk.ts --write    draws nothing: writes walkthrough.md from walk/built.json
 *
 * Each scene runs with FORCE_COLOR=3, TZ=UTC, NO_COLOR unset and a
 * temporary folder of its own as TMPDIR, removed after it. What each drew,
 * looks and all, is kept in walk/built.json; the classes of its differences
 * are walk/classes.ts's.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { hostname, tmpdir, userInfo } from "node:os"
import { join } from "node:path"

import { textOf, type Row } from "../../../apps/cli/test/screens/format"
import { CLASSES } from "./walk/classes"
import { BOARDS, HEADER } from "./walk/header"
import { SCENES } from "./walk/scenes"

const HERE = import.meta.dir
const BUILT = join(HERE, "walk", "built.json")
const OUT = join(HERE, "walkthrough.md")

/** How many scenes draw at once, and how long one may take. */
const AT_ONCE = 3
const SCENE_MS = 300_000

type Built = {
  name: string
  board: string
  panel: number | null
  how: string
  rows: Row[]
  command: string
  status: number
  note?: string
}

/** Draws one scene in a process of its own; gives what it drew, or why it could not. */
async function draw(name: string): Promise<Built | string> {
  const folder = mkdtempSync(join(tmpdir(), "zekno-walk-"))
  try {
    const out = join(folder, "scene.json")
    // A home of its own, so shop's folder is ~/code/shop as the boards show it, and nothing reaches the real home.
    const home = join(folder, "home")
    mkdirSync(home)
    const env: Record<string, string | undefined> = {
      ...process.env,
      FORCE_COLOR: "3",
      TZ: "UTC",
      TMPDIR: folder,
      HOME: home,
      ZEKNO_WALK_HOME: home,
    }
    delete env.NO_COLOR
    const child = Bun.spawn(
      [process.execPath, "--no-env-file", join(HERE, "driver.ts"), name, out],
      { env, cwd: HERE, stdout: "pipe", stderr: "pipe" }
    )
    const timer = setTimeout(() => child.kill(), SCENE_MS)
    const [stdout, stderr, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    clearTimeout(timer)
    if (code !== 0 || !existsSync(out))
      return `status ${code}\n${stderr}${stdout}`.slice(0, 4000)
    const built = JSON.parse(readFileSync(out, "utf8")) as Built
    const text = built.rows.map(rowText).join("\n")
    const marks = [
      folder,
      realpathSync(folder),
      tmpdir(),
      "/Users/",
      "/private/",
      "/var/folders",
      userInfo().username,
      hostname(),
    ]
    const found = marks.filter(
      (mark) => mark.length > 3 && mark !== "/Users/" && text.includes(mark)
    )
    if (text.replace(/\/Users\/ada\b/g, "").includes("/Users/"))
      found.push("/Users/")
    return found.length > 0
      ? `its rows hold ${found.join(", ")} of this machine`
      : built
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

/** A board's panels, as its file draws them: each panel's title and the text of its rows. */
export function panelsOf(board: string): { title: string; rows: string[] }[] {
  const html = readFileSync(join(HERE, `${board}.dc.html`), "utf8")
  const text = (part: string) =>
    part
      .replace(/<[^>]+>/g, "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#x27;/g, "'")
      .replace(/&amp;/g, "&")
  const marks: { at: number; kind: "title" | "row"; text: string }[] = []
  const title =
    /<div style="font-size:12px;line-height:16px;font-weight:600;text-transform:uppercase;[^"]*">(.*?)<\/div>/g
  for (const match of html.matchAll(title))
    marks.push({ at: match.index, kind: "title", text: text(match[1]!) })
  for (const match of html.matchAll(/<div style="height:15px">(.*?)<\/div>/g))
    marks.push({ at: match.index, kind: "row", text: text(match[1]!) })
  marks.sort((a, b) => a.at - b.at)
  const panels: { title: string; rows: string[] }[] = []
  for (const mark of marks)
    if (mark.kind === "title") panels.push({ title: mark.text, rows: [] })
    else panels.at(-1)?.rows.push(mark.text.trimEnd())
  return panels
}

const SPINNER = /[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/g

/** A captured row's text, its spinner drawn as the boards draw it. */
const rowText = (row: Row) => textOf(row).replace(SPINNER, "⠹").trimEnd()

/**
 * The rows of `board` and `drawn` that differ, by the longest run of rows
 * both hold in order: `-` a row only the board has, `+` a row only the
 * program has. Every row of the board is compared; the program's rows
 * above the first row both hold, or below the last, are outside the
 * board's frame, and are only counted.
 */
export function differences(board: string[], drawn: string[]) {
  const n = board.length
  const m = drawn.length
  const longest: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(0)
  )
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      longest[i]![j] =
        board[i] === drawn[j]
          ? longest[i + 1]![j + 1]! + 1
          : Math.max(longest[i + 1]![j]!, longest[i]![j + 1]!)
  const steps: { kind: "same" | "-" | "+"; text: string }[] = []
  let i = 0
  let j = 0
  while (i < n || j < m) {
    if (i < n && j < m && board[i] === drawn[j]) {
      steps.push({ kind: "same", text: board[i]! })
      i++
      j++
    } else if (j < m && (i === n || longest[i]![j + 1]! >= longest[i + 1]![j]!))
      steps.push({ kind: "+", text: drawn[j++]! })
    else steps.push({ kind: "-", text: board[i++]! })
  }
  const first = steps.findIndex((step) => step.kind === "same")
  const last = steps.map((step) => step.kind).lastIndexOf("same")
  const programOnly = (part: typeof steps) =>
    part.filter((step) => step.kind === "+").length
  if (first === -1)
    return { above: m, below: 0, others: n, changes: [], same: 0 }
  // Every row of the board's command is compared; the program's rows outside the matched part are its own frame's.
  const changes = steps.filter(
    (step, at) =>
      step.kind === "-" || (step.kind === "+" && at > first && at < last)
  )
  return {
    above: programOnly(steps.slice(0, first)),
    below: programOnly(steps.slice(last + 1)),
    others: 0,
    changes,
    same: steps.filter((step) => step.kind === "same").length,
  }
}

/**
 * The differences with the command of the panel that matches the drawing
 * best: a panel that draws several commands, each starting `$ `, is cut at
 * each, and the other commands' rows are counted as not compared.
 */
function bestBlock(board: string[], drawn: string[]) {
  const starts = board.flatMap((row, at) => (row.startsWith("$ ") ? [at] : []))
  if (starts.length < 2) return differences(board, drawn)
  const blocks = [0, ...starts.filter((at) => at > 0)].map(
    (start, index, all) => board.slice(start, all[index + 1] ?? board.length)
  )
  const tried = blocks.map((block) => ({
    block,
    found: differences(block, drawn),
  }))
  const best = tried.reduce((a, b) =>
    b.found.same - b.found.changes.length >
    a.found.same - a.found.changes.length
      ? b
      : a
  )
  return {
    ...best.found,
    others: best.found.others + board.length - best.block.length,
  }
}

/** One scene's section of walkthrough.md. */
function section(built: Built | undefined, name: string): string {
  const scene = SCENES.find((each) => each.name === name)!
  const lines = [`### \`${name}\``, ""]
  if (built === undefined) return [...lines, "- Not drawn yet.", ""].join("\n")
  const panels = panelsOf(scene.board)
  const panel = scene.panel === null ? undefined : panels[scene.panel - 1]
  lines.push(`- How: ${built.how}`)
  lines.push(`- Command: \`${built.command}\`, exit status ${built.status}`)
  lines.push(
    panel === undefined
      ? `- Compared with: no panel of ${scene.board} draws this state`
      : `- Compared with: ${scene.board}, panel ${scene.panel} (${panel.title})`
  )
  lines.push("", "```text", ...built.rows.map(rowText), "```", "")
  if (built.note) lines.push(built.note, "")
  if (panel !== undefined) {
    const found = bestBlock(panel.rows, built.rows.map(rowText))
    lines.push(
      `Rows compared: ${found.same} the same, ${found.changes.length} differ. Not compared: ${found.above} rows of the program above the board's frame and ${found.below} below it; ${found.others} rows of the board's other commands or frames.`,
      ""
    )
    if (found.changes.length > 0)
      lines.push(
        "```diff",
        ...found.changes.map((step) => `${step.kind} ${step.text}`),
        "```",
        ""
      )
  }
  const classed = CLASSES[name]
  lines.push("Differences from the board:", "")
  if (classed === undefined) lines.push("- Not classed yet.")
  else lines.push(...classed.map((item) => `- ${item}`))
  return [...lines, ""].join("\n")
}

/** The commit drawn against, and whether apps/ and packages/ held changes not committed. */
function commit(): string {
  const run = (args: string[]) =>
    Bun.spawnSync(["git", ...args], { cwd: HERE })
      .stdout.toString()
      .trim()
  const head = run(["log", "-1", "--format=%h %s"])
  const changed = run([
    "status",
    "--porcelain",
    "--",
    "../../../apps",
    "../../../packages",
  ])
  return `${head}${changed === "" ? ", the tree of apps/ and packages/ clean" : ", with changes in apps/ or packages/ not committed yet"}`
}

/** Writes walkthrough.md from what was drawn. */
function write(built: Record<string, Built>): void {
  const parts = [HEADER(commit()), "## The scenes", ""]
  for (const board of BOARDS) {
    const names = SCENES.filter((scene) => scene.board === board.name)
    if (names.length === 0) continue
    parts.push(`## ${board.name}`, "", board.about, "")
    for (const scene of names)
      parts.push(section(built[scene.name], scene.name))
  }
  writeFileSync(OUT, `${parts.join("\n").trimEnd()}\n`)
}

async function main(args: string[]): Promise<number> {
  const built: Record<string, Built> = existsSync(BUILT)
    ? (JSON.parse(readFileSync(BUILT, "utf8")) as Record<string, Built>)
    : {}
  if (!args.includes("--write")) {
    const asked = args.filter((arg) => !arg.startsWith("--"))
    const unknown = asked.filter((name) => !SCENES.some((s) => s.name === name))
    if (unknown.length > 0) {
      console.error(`No scene named: ${unknown.join(", ")}`)
      return 2
    }
    const names = asked.length > 0 ? asked : SCENES.map((scene) => scene.name)
    let next = 0
    const worker = async () => {
      while (next < names.length) {
        const name = names[next++]!
        const result = await draw(name)
        if (typeof result === "string") {
          delete built[name]
          // eslint-disable-next-line no-control-regex
          console.log(
            `${name}  could not be drawn:\n${result.replace(/\x1b\[[0-9;]*m/g, "")}`
          )
        } else {
          built[name] = result
          console.log(`${name}  drawn`)
        }
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, worker))
    writeFileSync(BUILT, `${JSON.stringify(built, null, 1)}\n`)
  }
  write(built)
  return 0
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)))
