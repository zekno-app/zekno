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
 * "Protocol 7" with 7, and F3 only when step 1b ships after step 1. The rows
 * of lines.md's sections "Written on 2026-11-28" and "Written on 2026-11-29",
 * approved on 2026-11-30, give K18, K29 and B19 their later forms: K18's
 * clause on a printed secret, K38 (b) and the sentence on a fresh build; the
 * `agreed.json` row that names what the notes last said; and B19 naming the
 * whole list. The section "Written on 2026-12-01" gives K18's clause on a
 * printed secret the form that reads with K38 (b). K9 and K12 are read whole,
 * with their Railpack clauses, since step 2 ships them (T252). The other rows
 * of those sections are pinned in build-docs-rows.test.ts,
 * build-docs-rows-1201.test.ts and build-docs-rows-step2.test.ts. Nothing
 * here starts a process.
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

  test("K9 holds the names of the secrets a build may read, and Railpack's plan (step 2)", () => {
    const k9 = spanWith("K9", "What is built is signed")
    expect(k9).toContain(", or Railpack's plan")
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

  test("K12 names the secrets a build may read, and has its Railpack clause (step 2)", () => {
    const k12 = spanWith("K12", "The signature covers")
    expect(k12).toContain(
      "; for Railpack, the packages and language tools its steps fetch"
    )
    expect(shown(section(building, "## What is signed"))).toBe(shown(k12))
  })

  test('"Secrets in a build" is K18 in its later form, then its example, and follows "Variables in a build"', () => {
    const k18 = spanWith("K18", "A build reads a secret only")
    const example = spanWith("K18", "RUN --mount=type=secret")
    // K38 (b) after K18's sentence on the network; K18's clause on a printed
    // secret of 2026-12-01, which reads with K38 (b), in place of its approved
    // one; the sentence on a fresh build last.
    const network = "and no signature prevents it."
    const k38 = spanWith("K38", "The runner replaces each value")
    const printed = spanWith("K18", "keeps that output as the step printed it")
    const earlier = spanWith("K18", "in Docker's storage on the server")
    const fresh = spanWith("K18", "That holds for a build that is not fresh")
    const from = k18.indexOf("A step that prints it")
    const to = k18.indexOf("A step that writes it into a cache folder")
    expect(k18).toContain(network)
    expect(from).toBeGreaterThan(-1)
    expect(to).toBeGreaterThan(from)
    const later = [
      k18.slice(0, from).replace(network, `${network} ${k38}`),
      printed,
      k18.slice(to),
      fresh,
    ].join(" ")
    const part = section(building, "## Secrets in a build")
    expect(shown(part.replace(/```[\s\S]*```/, ""))).toBe(shown(later))
    expect(shown(building)).not.toContain(
      spanWith("K38", "still sends it to the output")
    )
    expect(shown(building)).not.toContain(shown(earlier))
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

  test("K20 names GitHub's machines beside the container for L19 and L20, which run 46403114664 recorded on x86-64 (T177)", () => {
    const table = section(building, "## What was checked, and where").split(
      "\n"
    )
    for (const id of ["L19", "L20"]) {
      const row = table.find((line) => line.startsWith(`| ${id} |`))!
      expect(row.endsWith(" |")).toBe(true)
      expect(row.slice(0, -2).split(" | ").at(-1)).toBe(
        "GitHub's Linux machines (x86-64, 2026-11-30) and a throwaway Linux container (ARM64, 2026-11-28)"
      )
    }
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
    `%s: "Protocol ${BUILD_SECRETS_PROTOCOL}" opens with its sentence and the step 1b sentence, and the other form is nowhere`,
    (_name, text) => {
      const { base, said, unsaid } = sentences()
      const heading = `### Protocol ${BUILD_SECRETS_PROTOCOL}`
      // runner.mdx goes on with the requests and fields (K27 of 2026-11-29)
      // and K37, pinned in build-docs-rows.test.ts.
      expect(shown(section(text(), heading))).toStartWith(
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
  /**
   * B19 as the page's deploy says it with no terminal, without its mark: the
   * form of 2026-11-29 whose advice names the whole list, since the page set
   * web's build secrets to NPM_TOKEN first. With one name already there, the
   * order of 2026-12-01 (the file's, not sorted) says it the same.
   */
  const b19 = () =>
    spanWith("B19", "build-secrets NPM_TOKEN,SESSION_KEY").replace(/^! /, "")

  test.each([...QUOTED, ...NAMED])("%s is quoted word for word", (id) => {
    expect({ id, quoted: said().some((line) => isRow(id, line)) }).toEqual({
      id,
      quoted: true,
    })
  })

  test("B19 is quoted in its form that names the whole list, as the program says it with no terminal", () => {
    expect(b19()).toStartWith(`${b18()} `)
    expect(said()).toContain(b19())
    expect(said()).not.toContain(`${b18()} ${spansOf("B19")[0]}`)
  })

  test("every quote is a sentence of a row, B19, or the change's question and result (G15)", () => {
    const unknown = said().filter(
      (line) =>
        !line.startsWith("$ ") &&
        ![...QUOTED, ...NAMED, "G15"].some((id) => isRow(id, line)) &&
        line !== b19() &&
        !spansOf("G15").some((span) => line.startsWith(`${span} `))
    )
    expect(unknown).toEqual([])
  })
})

describe("the page What is kept where (K29)", () => {
  const storage = shown(page("storage"))

  /** K29's forms of 2026-11-28 for agreed.json, which name what the notes last said. */
  const later = () =>
    draftSpans("K29").filter((span) =>
      span.includes("a fingerprint of what the notes")
    )

  test("the row of agreed.json is K29's step 1b form of 2026-11-28, approved on 2026-11-30", () => {
    const step1b = later().filter((span) =>
      span.includes("and the build secrets you agreed")
    )
    expect(step1b).toHaveLength(1)
    expect(storage).toContain(step1b[0]!)
  })

  test("no other form of the agreed.json row is written", () => {
    const step1 = later().filter(
      (span) => !span.includes("and the build secrets you agreed")
    )
    expect(step1).toHaveLength(1)
    expect(storage).not.toContain(step1[0]!)
    // K29's approved forms of 2026-11-27, which end "Never written by --yes."
    const earlier = spansOf("K29").filter((span) =>
      span.endsWith("Never written by --yes.")
    )
    expect(earlier.length).toBeGreaterThan(0)
    for (const span of earlier) expect(storage).not.toContain(span)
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
