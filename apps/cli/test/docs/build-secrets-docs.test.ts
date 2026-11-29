/**
 * The docs and READMEs of step 1b, build secrets (specs/016-build-from-source,
 * tasks T207 to T209; boards `BuildReadme` and `BuildDocsLater`): each
 * sentence is read from its row of design/lines.md through
 * test/support/build-rows.ts, in the form of the step it ships in, and found
 * on its page word for word. A paragraph or a table row is compared as it
 * shows, without code marks, link addresses and line breaks; a quote in a
 * code block as the program prints it. The runner's step 1b sentence follows
 * `BUILD_SECRETS_PROTOCOL` (ops/deploy-format.ts), the one constant that
 * says when step 1b ships: K27's in "Protocol 6" with protocol 6, K28's in
 * "Protocol 7" with 7, and F3 only when step 1b ships after step 1. No draft
 * of lines.md's section "Written on 2026-11-28" is written. Nothing here
 * starts a process.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  BUILD_PROTOCOL,
  BUILD_SECRETS_PROTOCOL,
} from "../../src/ops/deploy-format"
import { DRAFTS, spansIn, spansOf, spanWith } from "../support/build-rows"

const ROOT = join(import.meta.dir, "../../../..")
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8")
const page = (name: string): string => read(`apps/web/content/docs/${name}.mdx`)

const README = "README.md"
const RUNNER_README = "apps/runner/README.md"
const SPEC = "specs/016-build-from-source"

/** A text as it shows: without code marks, link addresses and line breaks. */
const shown = (text: string): string =>
  text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`/g, "")
    .replace(/\s+/g, " ")
    .trim()

/** `sentence` without `clause`, which it must hold: the form of a step that leaves the clause out. */
function without(sentence: string, clause: string): string {
  expect({ sentence, holds: sentence.includes(clause) }).toEqual({
    sentence,
    holds: true,
  })
  return sentence.replace(clause, "")
}

/** The text of the section under `heading`, up to the next heading of any level. */
function section(text: string, heading: string): string {
  const lines = text.split("\n")
  const at = lines.indexOf(heading)
  expect({ heading, found: at !== -1 }).toEqual({ heading, found: true })
  const end = lines.findIndex((line, index) => index > at && /^#+ /.test(line))
  return lines.slice(at + 1, end === -1 ? undefined : end).join("\n")
}

/** The lines inside the fenced code blocks of a text. */
function codeLines(text: string): string[] {
  const lines: string[] = []
  let fenced = false
  for (const line of text.split("\n")) {
    if (/^\s*```/.test(line)) fenced = !fenced
    else if (fenced) lines.push(line)
  }
  return lines
}

/**
 * What the code blocks of a text say, one sentence group each: a refusal
 * drawn at a terminal (`✖` and the lines set in under it) joined into one
 * line, and every other line as it is, without the space it is set in by.
 */
function quotes(text: string): string[] {
  const said: string[] = []
  const lines = codeLines(text)
  let at = 0
  while (at < lines.length) {
    const line = lines[at++]!
    if (!line.startsWith("✖ ")) {
      said.push(line.trim())
      continue
    }
    const group = [line.slice(2)]
    while (lines[at]?.startsWith("  ")) group.push(lines[at++]!.trim())
    said.push(group.join(" "))
  }
  return said
}

/** Whether `said` is a sentence of the row `id`, or its first sentence and the rest, as test/support/build-rows.ts `pinsRefusal` reads them. */
function isRow(id: string, said: string): boolean {
  if (spansOf(id).includes(said)) return true
  const rests = spansOf(id, "First sentence")
  return spansOf(id, "Then").some(
    (first) =>
      said.startsWith(`${first} `) &&
      rests.includes(said.slice(first.length + 1))
  )
}

/** The cells of the table row of lines.md's section of drafts whose id is `id`, its backtick spans. */
function draftSpans(id: string): string[] {
  const lines = read(`${SPEC}/design/lines.md`).split("\n")
  const from = lines.indexOf(DRAFTS)
  expect(from).toBeGreaterThan(-1)
  return lines
    .slice(from)
    .filter((line) => line.startsWith(`| ${id} |`))
    .flatMap(spansIn)
}

describe("the root README and the security page (K5, K9, K25)", () => {
  test("K5 is a row of the table of what Zekno does not protect against, after K4's", () => {
    const k5 = `| ${spanWith("K5", "named for a build")} | ${spanWith("K5", "It stays on your server")} |`
    for (const text of [read(README), page("security")]) {
      const lines = text.split("\n")
      const k4 = lines.findIndex((line) =>
        line.startsWith(`| ${spanWith("K4", "A build that runs out")} |`)
      )
      expect(k4).toBeGreaterThan(-1)
      expect(lines[k4 + 1]).toBe(k5)
    }
  })

  test("K9 holds the names of the secrets a build may read, without Railpack's plan", () => {
    const k9 = without(
      spanWith("K9", "What is built is signed"),
      ", or Railpack's plan"
    )
    expect(shown(section(read(README), "### Building from source"))).toBe(
      shown(k9)
    )
    expect(shown(section(page("security"), "## Building from source"))).toBe(
      shown(k9)
    )
  })
})

describe("the page Building from source (K12, K18, K20)", () => {
  const building = page("building")

  test("K12 names the secrets a build may read, without its Railpack clause", () => {
    const k12 = without(
      spanWith("K12", "The signature covers"),
      "; for Railpack, the packages and language tools its steps fetch"
    )
    expect(shown(section(building, "## What is signed"))).toBe(shown(k12))
  })

  test('"Secrets in a build" is K18, then its example, and follows "Variables in a build"', () => {
    const k18 = spanWith("K18", "A build reads a secret only")
    const example = spanWith("K18", "RUN --mount=type=secret")
    const part = section(building, "## Secrets in a build")
    expect(shown(part.replace(/```[\s\S]*```/, ""))).toBe(shown(k18))
    expect(codeLines(part)).toEqual([example])
    const headings = building.split("\n").filter((line) => /^## /.test(line))
    expect(headings[headings.indexOf("## Variables in a build") + 1]).toBe(
      "## Secrets in a build"
    )
  })

  test("K20 gives L16's finding as quickstart.md records it, with where it ran", () => {
    const row = read(`${SPEC}/quickstart.md`)
      .split("\n")
      .find((line) => line.startsWith("| L16 |"))!
    const finding = row.split("|")[2]!.trim()
    const table = section(building, "## What was checked, and where")
    expect(
      table
        .split("\n")
        .some((line) => line.startsWith(`| L16 | ${finding} | GitHub's`))
    ).toBe(true)
  })
})

describe("the runner's protocol (K27 or K28, by BUILD_SECRETS_PROTOCOL)", () => {
  /** The protocol section's first sentence, the step 1b sentence it ends with, and the other step's form. */
  function sentences(): { base: string; said: string; unsaid: string } {
    const k27 = spanWith("K27", "It also gives a build")
    const k28 = spanWith("K28", "It also gives a Dockerfile build")
    return BUILD_SECRETS_PROTOCOL === 6
      ? { base: spanWith("K27", "Protocol 6 means"), said: k27, unsaid: k28 }
      : { base: spanWith("K28", "Protocol 7 means"), said: k28, unsaid: k27 }
  }

  test.each([
    [RUNNER_README, () => read(RUNNER_README)],
    ["runner.mdx", () => page("runner")],
  ])(
    `%s: "Protocol ${BUILD_SECRETS_PROTOCOL}" ends with the step 1b sentence, and the other form is nowhere`,
    (_name, text) => {
      const { base, said, unsaid } = sentences()
      const heading = `### Protocol ${BUILD_SECRETS_PROTOCOL}`
      expect(shown(section(text(), heading))).toEndWith(
        shown(`${base} ${said}`)
      )
      expect(shown(text())).not.toContain(unsaid)
    }
  )

  test("the secrets page quotes F3 only when step 1b ships after the first runner that builds", () => {
    const f3 = spanWith("F3", "too old to give a build its secrets")
    expect(page("secrets").includes(f3)).toBe(
      BUILD_SECRETS_PROTOCOL > BUILD_PROTOCOL
    )
  })
})

describe("the secrets page (K24's H rows, with R12b, F4b and H20)", () => {
  /** The rows quoted under "Build secrets": K24's H, and the rows H17, H18 and H21 name. */
  const QUOTED = ["H1", "H7", "H9", "H11", "H12", "H13", "H14", "H20"]
  const NAMED = ["F4b", "R12b", "G45", "G46"]
  const said = () => quotes(section(page("secrets"), "## Build secrets"))
  /** B18's sentence as it is said with no terminal, without its mark. */
  const b18 = () => spanWith("B18", "is not given").replace(/^! /, "")

  test.each([...QUOTED, ...NAMED])("%s is quoted word for word", (id) => {
    expect({ id, quoted: said().some((line) => isRow(id, line)) }).toEqual({
      id,
      quoted: true,
    })
  })

  test("B19 is quoted after B18's sentence, as the program says them with no terminal", () => {
    expect(said()).toContain(`${b18()} ${spansOf("B19")[0]}`)
  })

  test("every quote is a sentence of a row, B19, or the change's question and result (G15)", () => {
    const unknown = said().filter(
      (line) =>
        !line.startsWith("$ ") &&
        ![...QUOTED, ...NAMED, "G15"].some((id) => isRow(id, line)) &&
        line !== `${b18()} ${spansOf("B19")[0]}` &&
        !spansOf("G15").some((span) => line.startsWith(`${span} `))
    )
    expect(unknown).toEqual([])
  })
})

describe("the page What is kept where (K29)", () => {
  const storage = shown(page("storage"))

  test("the row of agreed.json is K29's approved step 1b form", () => {
    const step1b = spanWith("K29", "and the build secrets you agreed")
    const step1 = spanWith("K29", "send. Never written by --yes")
    expect(storage).toContain(step1b)
    expect(storage).not.toContain(step1)
  })

  test("no form of K29 drafted on 2026-11-28 is written", () => {
    const drafts = draftSpans("K29").filter((span) => span.length > 40)
    expect(drafts.length).toBeGreaterThan(0)
    for (const draft of drafts) expect(storage).not.toContain(draft)
  })
})

describe("the settings pages (G7)", () => {
  test("the build secrets are a setting of the Build table, after the network", () => {
    const set = spanWith("G7", "build-secrets")
    const settings = page("settings").split("\n")
    const at = settings.findIndex((line) => line.startsWith(`| \`${set}\` |`))
    expect(settings[at - 1]).toStartWith("| `build-network` |")
    expect(settings[at]).toBe(
      `| \`${set}\` | \`build.secrets\` | The build secrets | ${spanWith("G7", "none")} |`
    )
    const changing = page("changing-settings").split("\n")
    const key = changing.findIndex((line) => line.startsWith(`| \`${set}\` |`))
    expect(changing[key - 1]).toStartWith("| `build-network` |")
  })
})
