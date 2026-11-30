/**
 * The docs and READMEs in the words of lines.md's section "Written on
 * 2026-12-01", part B (specs/016-build-from-source, design/lines.md; board
 * `BuildNewLines1201`): K82 to K89, each read from its own row of that
 * section and found on its page word for word, in its place, and the
 * sentence it takes the place of, which its When cell quotes, found nowhere
 * on that page. K18's form of that section is pinned in
 * build-secrets-docs.test.ts. A text is compared as it shows, without code
 * marks, bold marks, link addresses and line breaks. Nothing here starts a
 * process.
 */
import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import { spansIn } from "../support/build-rows"
import { sectionSpans } from "../support/build-rows-sections"

const ROOT = join(import.meta.dir, "../../../..")
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8")
const page = (name: string): string => read(`apps/web/content/docs/${name}.mdx`)

const RUNNER_README = "apps/runner/README.md"
const LINES = read("specs/016-build-from-source/design/lines.md").split("\n")

/** The section of lines.md the rows are read from. */
const ON_01 = "## Written on 2026-12-01"

/** A text as it shows: without code marks, bold marks, link addresses and line breaks. */
const shown = (text: string): string =>
  text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`/g, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim()

/** The text of the section under `heading`, up to the next heading of any level. */
function section(text: string, heading: string): string {
  const lines = text.split("\n")
  const at = lines.indexOf(heading)
  expect({ heading, found: at !== -1 }).toEqual({ heading, found: true })
  const end = lines.findIndex((line, index) => index > at && /^#+ /.test(line))
  return lines.slice(at + 1, end === -1 ? undefined : end).join("\n")
}

/** The first paragraph of a text. */
const firstParagraph = (text: string): string =>
  text.trim().split(/\n\s*\n/)[0] ?? ""

/** The one sentence of the row `id` of the section of 2026-12-01 that holds `part`. */
function row(id: string, part: string): string {
  const found = [
    ...new Set(sectionSpans(ON_01, id).filter((span) => span.includes(part))),
  ]
  expect({ id, part, found: found.length }).toEqual({ id, part, found: 1 })
  return found[0]!
}

/**
 * The sentences the row `id` of the section of 2026-12-01 takes the place
 * of: the spans of its When cell that hold a space, which leaves out the
 * names of pages and folders.
 */
function replaced(id: string): string[] {
  const from = LINES.indexOf(ON_01)
  const to = LINES.findIndex((line, at) => at > from && line.startsWith("## "))
  return LINES.slice(from, to === -1 ? undefined : to)
    .filter((line) => line.startsWith(`| ${id} |`))
    .flatMap((line) => spansIn(line.split("|")[2] ?? ""))
    .filter((span) => span.includes(" "))
}

/** Fails unless the text shows `sentence`, word for word. */
function shows(text: string, sentence: string): void {
  expect({ sentence, shown: shown(text).includes(shown(sentence)) }).toEqual({
    sentence,
    shown: true,
  })
}

/** Fails unless the text shows none of the sentences the row `id` takes the place of. */
function showsNoneReplaced(text: string, id: string): void {
  const old = replaced(id)
  expect({ id, found: old.length > 0 }).toEqual({ id, found: true })
  for (const sentence of old)
    expect({
      id,
      sentence,
      shown: shown(text).includes(shown(sentence)),
    }).toEqual({ id, sentence, shown: false })
}

describe("a deploy's stages (K82, K83)", () => {
  test("health-checks.mdx: the first paragraph of What a deploy does opens with K82's first and ends with its last", () => {
    const health = page("health-checks")
    const paragraph = shown(
      firstParagraph(section(health, "## What a deploy does"))
    )
    expect(paragraph).toStartWith(shown(row("K82", "one more stage")))
    expect(paragraph).toEndWith(shown(row("K82", "ends at Started")))
    showsNoneReplaced(health, "K82")
  })

  test("health-checks.mdx: the screen's caption stays, since its deploy does not build", () => {
    expect(page("health-checks")).toContain(
      'caption="A deploy of shop after web was given the health check GET /health: the fifth stage, Healthy, after Started.'
    )
  })

  test("app.mdx: the bullet of the health check opens with K83", () => {
    const app = page("app")
    const lines = app.split("\n")
    const at = lines.findIndex((line) =>
      line.startsWith("- A deploy with a health check has")
    )
    expect(at).toBeGreaterThan(-1)
    const end = lines.findIndex(
      (line, index) => index > at && !line.startsWith("  ")
    )
    const bullet = shown(lines.slice(at, end).join("\n").slice(2))
    expect(bullet).toStartWith(shown(row("K83", "one more stage")))
    showsNoneReplaced(app, "K83")
  })
})

describe("changing-settings.mdx (K84)", () => {
  test("the settings screen's first bullet names the Build section, and what a build setting not set reads", () => {
    const changing = page("changing-settings")
    const sections = row("K84", "in its sections")
    const notSet = row("K84", "not set reads")
    shows(changing, sections)
    shows(changing, notSet)
    const text = shown(changing)
    const dim = text.indexOf("One not set reads dim")
    expect(dim).toBeGreaterThan(text.indexOf(shown(sections)))
    expect(text.indexOf(shown(notSet))).toBeGreaterThan(dim)
    showsNoneReplaced(changing, "K84")
  })
})

describe("the protocol a runner speaks (K85 to K88)", () => {
  test("deploying.mdx: The deploy it is made after opens with K85", () => {
    const deploying = page("deploying")
    expect(
      shown(section(deploying, "### The deploy it is made after"))
    ).toStartWith(shown(row("K85", "protocol 3 or later")))
    showsNoneReplaced(deploying, "K85")
  })

  test("deploying.mdx: An older or a newer runner says K86 after its table", () => {
    const deploying = page("deploying")
    shows(
      section(deploying, "### An older or a newer runner"),
      row("K86", "zekno version names")
    )
    showsNoneReplaced(deploying, "K86")
  })

  test("servers.mdx: Updating is one way says K87", () => {
    const servers = page("servers")
    shows(
      section(servers, "### Updating is one way"),
      row("K87", "protocol 6 or later")
    )
    showsNoneReplaced(servers, "K87")
  })

  test("the runner's README: the bullet Updating it is one way opens with K88", () => {
    const readme = read(RUNNER_README)
    shows(
      section(readme, "## What to know before you rely on it"),
      `Updating it is one way. ${row("K88", "protocol 3 or later")}`
    )
    showsNoneReplaced(readme, "K88")
  })
})

describe("the runner's README, Develop (K89)", () => {
  test("the list of src's folders ends with K89's items", () => {
    const readme = read(RUNNER_README)
    const develop = shown(section(readme, "## Develop"))
    const items = shown(row("K89", "disk/"))
    expect(develop).toContain(
      ` routes/ (an app's containers, its route network and their names), ${items} `
    )
    showsNoneReplaced(readme, "K89")
  })

  test("every folder of the runner's src is named there", () => {
    const develop = shown(section(read(RUNNER_README), "## Develop"))
    const src = join(ROOT, "apps/runner/src")
    const folders = readdirSync(src).filter((name) =>
      statSync(join(src, name)).isDirectory()
    )
    expect(folders.length).toBeGreaterThan(0)
    for (const folder of folders) expect(develop).toContain(`${folder}/ (`)
  })
})
