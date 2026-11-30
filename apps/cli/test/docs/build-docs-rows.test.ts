/**
 * The docs and READMEs in the words lines.md's sections "Written on
 * 2026-11-28" and "Written on 2026-11-29" give them, both approved on
 * 2026-11-30 (specs/016-build-from-source, design/lines.md; boards
 * `BuildNewLines1128`, `BuildNewLines1129Docs` and `BuildNewLines1129DocsMore`):
 * each K row of part D, the new forms of K13, K16, K2, K27 and K30, K36 and
 * K37, and the program's lines the pages quote in their approved forms (G30,
 * G34, G43, G22, F1, F4, F4a and R11 to R14). Where step 2 changes one of
 * these places (K2, K41, K48, K59, and "Docker on the server", which goes on
 * with K91 to K93), the form of lines.md's section "Written on 2026-12-01,
 * step 2" is read here or in build-docs-rows-step2.test.ts. A row is read from its own
 * section only, so a row id used in several parts of lines.md gives the form
 * of the section named. A paragraph is compared as it shows, without code
 * marks, bold marks, link addresses and line breaks; a quote as the program
 * prints it. K18, K29, K38 and B19 are pinned in build-secrets-docs.test.ts,
 * and the rows of "Written on 2026-12-01" in build-docs-rows-1201.test.ts.
 * Nothing here starts a process.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { RAILPACK_PROTOCOL } from "../../src/ops/deploy-format"
import { pinsRefusal, spansIn, spansOf, spanWith } from "../support/build-rows"

const ROOT = join(import.meta.dir, "../../../..")
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8")
const page = (name: string): string => read(`apps/web/content/docs/${name}.mdx`)

const README = "README.md"
const CLI_README = "apps/cli/README.md"
const RUNNER_README = "apps/runner/README.md"
const LINES = read("specs/016-build-from-source/design/lines.md").split("\n")

/** The sections of lines.md the rows are read from. */
const PART_K = "## K. The README and the docs"
const ON_28 = "## Written on 2026-11-28"
const ON_29 = "## Written on 2026-11-29"
const STEP_2 = "## Written on 2026-12-01, step 2"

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

/** The lines inside the fenced code blocks of a text, without the space they are set in by. */
function quoted(text: string): string[] {
  const lines: string[] = []
  let fenced = false
  for (const line of text.split("\n")) {
    if (/^\s*```/.test(line)) fenced = !fenced
    else if (fenced) lines.push(line.trim())
  }
  return lines
}

/** A text without its fenced code blocks. */
const prose = (text: string): string => text.replace(/```[\s\S]*?```/g, "")

/** The cells of a table line of lines.md, which escapes no `|`. */
const cellsOf = (line: string): string[] =>
  line
    .replace(/^\|/, "")
    .replace(/\|\s*$/, "")
    .split("|")
    .map((cell) => cell.trim())

/** The backtick spans of the Sentence cell of each row `id` in lines.md's section under `heading`. */
function rowSpans(heading: string, id: string): string[] {
  const from = LINES.indexOf(heading)
  expect({ heading, found: from !== -1 }).toEqual({ heading, found: true })
  const to = LINES.findIndex((line, at) => at > from && line.startsWith("## "))
  const rows = LINES.slice(from, to === -1 ? undefined : to).filter((line) =>
    line.startsWith(`| ${id} |`)
  )
  expect({ heading, id, found: rows.length > 0 }).toEqual({
    heading,
    id,
    found: true,
  })
  return rows.flatMap((line) => spansIn(cellsOf(line)[2] ?? ""))
}

/** The one sentence of the row `id` in the section under `heading` that holds `part`. */
function row(heading: string, id: string, part: string): string {
  const found = [
    ...new Set(rowSpans(heading, id).filter((span) => span.includes(part))),
  ]
  expect({ heading, id, part, found: found.length }).toEqual({
    heading,
    id,
    part,
    found: 1,
  })
  return found[0]!
}

/** Fails unless the text shows `sentence`, word for word. */
function shows(text: string, sentence: string): void {
  expect({ sentence, shown: shown(text).includes(shown(sentence)) }).toEqual({
    sentence,
    shown: true,
  })
}

/** `sentence` with `old` replaced by `next`; fails unless it holds `old`. */
function swap(sentence: string, old: string, next: string): string {
  expect({ sentence, holds: sentence.includes(old) }).toEqual({
    sentence,
    holds: true,
  })
  return sentence.replace(old, next)
}

/** The first sentence of a text, up to its first ". ", or the whole text when it has one sentence. */
function firstOf(text: string): string {
  const at = text.indexOf(". ")
  return at === -1 ? text : text.slice(0, at + 1)
}

describe("building.mdx", () => {
  const building = page("building")

  test('"What is sent" is K13 with its whole list, K81 after its second sentence, then K79', () => {
    const k13 = row(PART_K, "K13", "zekno sends the folder's files")
    const old = k13.slice(
      k13.indexOf("That list holds"),
      k13.indexOf("It is a convenience") - 1
    )
    const list = row(ON_29, "K13", "That list holds")
    const k81 = row(ON_29, "K81", "zekno never sends its own files")
    const k79 = row(ON_29, "K79", "The line about changes not committed")
    const link = "It never sends a link."
    const later = swap(swap(k13, old, list), link, `${link} ${k81}`)
    expect(shown(section(building, "## What is sent"))).toBe(
      shown(`${later} ${k79}`)
    )
  })

  test('"Docker on the server" opens with K16 with the buildx floor, K73 and its quotes of F4 and F4a, then K36', () => {
    const k16 = row(PART_K, "K16", "Building needs Docker Engine")
    const floor = row(ON_28, "K16", "Building needs Docker Engine")
    const k73 = row(ON_29, "K73", "When zekno knows before signing")
    const k36 = row(ON_28, "K36", "The runner stops a build")
    const part = section(building, "## Docker on the server")
    // Step 2's K91 to K93, and their quotes, follow: build-docs-rows-step2.test.ts.
    expect(shown(prose(part))).toStartWith(
      shown(`${swap(k16, firstOf(k16), floor)} ${k73} ${k36}`)
    )
    const [f4, f4a] = quoted(part)
    pinsRefusal("F4", f4!)
    pinsRefusal("F4a", f4a!)
  })
})

describe("settings.mdx (K39, K40)", () => {
  const settings = page("settings")

  test("a service's sections and the lead-in of the Build table", () => {
    shows(settings, row(ON_29, "K39", "up to six sections"))
    expect(shown(settings)).not.toContain("Only source.image is required.")
    const k40 = row(ON_29, "K40", "A service built from source")
    const lines = settings.split("\n")
    const table = lines.findIndex((line) => line.startsWith("| Set name |"))
    expect(shown(lines.slice(table - 4, table).join("\n"))).toBe(shown(k40))
  })
})

describe("runner.mdx and the runner's README (K41 to K47)", () => {
  const texts: [string, string][] = [
    ["runner.mdx", page("runner")],
    [RUNNER_README, read(RUNNER_README)],
  ]

  test("K41: what a runner built from the repository speaks, with step 2's values", () => {
    // lines.md's example values: the runner is 0.1.2-dev.2 after step 2, which
    // raises the protocol by one, to RAILPACK_PROTOCOL.
    const after = (sentence: string): string =>
      swap(
        swap(sentence, "0.1.2-dev.1", "0.1.2-dev.2"),
        "speaks protocol 6.",
        `speaks protocol ${RAILPACK_PROTOCOL}.`
      )
    const mdx = row(ON_29, "K41", "A runner built from the repository is")
    const readme = row(ON_29, "K41", "Runner 0.1.0 speaks protocol 2.")
    shows(section(page("runner"), "### Protocol 3"), after(mdx))
    shows(section(read(RUNNER_README), "### Protocol 3"), after(readme))
    expect(shown(page("runner"))).not.toContain(shown(mdx))
    expect(shown(read(RUNNER_README))).not.toContain(shown(readme))
    expect(shown(page("runner"))).not.toContain(
      "A runner built from the repository does the same."
    )
    expect(shown(read(RUNNER_README))).not.toContain(
      "as a runner built from this repository does"
    )
  })

  test.each(texts)(
    "%s: K42, K43 and K44 in What it refuses, one after the other",
    (_name, text) => {
      const refuses = shown(section(text, "## What it refuses"))
      const said = [
        row(ON_29, "K42", "What it does not carry out yet"),
        row(ON_29, "K43", "A Dockerfile that asks"),
        row(ON_29, "K44", "A build it cannot make"),
      ].map(firstOf)
      const at = said.map((sentence) => refuses.indexOf(shown(sentence)))
      expect(at.every((index) => index > -1)).toBe(true)
      expect([...at].sort((a, b) => a - b)).toEqual(at)
      for (const id of ["K42", "K43", "K44"])
        shows(text, rowSpans(ON_29, id)[0]!)
    }
  )

  test.each(texts)(
    "%s: K45 after the Commands table and after the session table",
    (_name, text) => {
      for (const sentence of rowSpans(ON_29, "K45")) shows(text, sentence)
    }
  )

  test.each(texts)("%s: the session table's rows of K46", (_name, text) => {
    const cells = rowSpans(ON_29, "K46")
    expect(cells.length % 3).toBe(0)
    const rows = text
      .split("\n")
      .filter((line) => line.startsWith("|"))
      .map(shown)
    for (let at = 0; at < cells.length; at += 3)
      expect(rows).toContain(
        shown(`| ${cells[at]} | ${cells[at + 1]} | ${cells[at + 2]} |`)
      )
  })

  test.each(texts)(
    "%s: the state.json row and the sentence on older marks (K47)",
    (_name, text) => {
      const [kept, older] = rowSpans(ON_29, "K47")
      expect(text.split("\n").map(shown)).toContain(
        shown(`| \`state.json\` | ${kept} |`)
      )
      shows(text, older!)
    }
  )

  test("runner.mdx: Protocol 6 goes on with its requests and fields (K27), then K37", () => {
    const fields = row(ON_29, "K27", "A deploy in format 2 may carry builds")
    const k37 = row(ON_28, "K37", "Runner 0.1.1 lets Docker Compose")
    expect(shown(section(page("runner"), "### Protocol 6"))).toEndWith(
      shown(`${fields} ${k37}`)
    )
  })

  test("the runner's README: K30's last sentence, of the file L10 found", () => {
    const k30 = row(PART_K, "K30", "For an app built on the server")
    const old = k30.slice(k30.indexOf("Docker's own storage holds"))
    const next = row(ON_29, "K30", "Docker's own storage holds")
    for (const text of [read(RUNNER_README), page("storage")]) {
      shows(text, swap(k30, old, next))
      expect(shown(text)).not.toContain(old)
    }
  })
})

describe("the CLI's README and the root README (K48, K2)", () => {
  test("K48: four rows after settings/, railpack/ in its form after step 2", () => {
    const cells = [
      ...rowSpans(ON_29, "K48").slice(0, 7),
      row(STEP_2, "K48", "Railpack and mise"),
    ]
    const lines = read(CLI_README).split("\n")
    const at = lines.findIndex((line) => line.startsWith("| `settings/` |"))
    expect(at).toBeGreaterThan(-1)
    const added = lines.slice(at + 1, at + 5).map(shown)
    const wanted: string[] = []
    for (let index = 0; index < cells.length; index += 2)
      wanted.push(shown(`| ${cells[index]} | ${cells[index + 1]} |`))
    expect(added).toEqual(wanted)
    expect(shown(read(CLI_README))).not.toContain(rowSpans(ON_29, "K48")[7]!)
  })

  test("K2 names the build plugin's floor in its second sentence, then Railpack's step 2 sentence", () => {
    const k2 = row(PART_K, "K2", "Domains and health checks need")
    const second = k2.slice(
      k2.indexOf("Building needs"),
      k2.indexOf("Not built yet") - 1
    )
    const floor = row(ON_28, "K2", "Building needs")
    const railpack = row(STEP_2, "K2", "Railpack needs")
    shows(read(README), swap(k2, second, `${floor} ${railpack}`))
  })
})

describe("deploying.mdx", () => {
  const deploying = page("deploying")
  const said = quoted(deploying)

  test("the lead-ins of part D, K49 to K57, and K80", () => {
    for (const id of ["K49", "K50", "K51", "K52", "K53"])
      shows(deploying, rowSpans(ON_29, id)[0]!)
    for (const id of ["K54", "K55", "K56", "K57", "K80"])
      shows(deploying, rowSpans(ON_29, id)[0]!)
  })

  test("the quotes under the lead-ins of K53, K54 and K55: D19, D14 and D20", () => {
    for (const span of spansOf("D19").filter((s) => s.startsWith("prod-1")))
      expect(said).toContain(span)
    expect(said).toContain(spansOf("D14")[0]!)
    expect(said).toContain([...new Set(spansOf("D20"))].join(" "))
  })

  test("zekno status quotes every form of G30, those of 2026-11-28 among them", () => {
    const forms = [...rowSpans(ON_28, "G30"), ...spansOf("G30")]
    expect(forms.length).toBeGreaterThan(7)
    for (const form of new Set(forms)) expect(said).toContain(form.trim())
  })

  test("the rollback quotes G43's form of 2026-11-28 for a build that failed", () => {
    expect(said).toContain(rowSpans(ON_28, "G43").join(" "))
  })

  test("K71: a runner that builds refuses with R11 to R14, after the first table", () => {
    shows(deploying, row(ON_29, "K71", "A runner that builds can also"))
    const rows = deploying.split("\n").map(shown)
    const said: [string, string][] = [
      ["pack_mismatch", spansOf("R11")[0]!],
      ["docker_too_old", spansOf("R12")[0]!],
      ["docker_too_old, for the build plugin", spanWith("R12a", "plugin")],
      ["docker_unchecked", spansOf("R12b")[0]!],
      ["no_build_plugin", spansOf("R13")[0]!],
      ["low_disk", spansOf("R14")[0]!],
    ]
    for (const [reason, sentence] of said)
      expect(rows).toContain(shown(`| ${reason} | ${sentence} |`))
  })

  test("K72: protocol 6 in the table, the sentence after it, and F1 after its lead-in", () => {
    const [cell, verdict, after, lead] = rowSpans(ON_29, "K72")
    expect(deploying.split("\n").map(shown)).toContain(
      shown(`| ${cell} | ${verdict} |`)
    )
    shows(deploying, after!)
    shows(deploying, lead!)
    // F1 as the page quotes the stop of a runner too old for domains just
    // above it: plain, with the server and the version as placeholders.
    const first = spanWith("F1", "is version 0.1.1", "Then")
    const rest = spanWith("F1", "zekno server update", "First sentence")
    const f1 = `${first} ${rest}`
      .replaceAll("prod-1", "<server>")
      .replace("0.1.1", "<version>")
    expect(said).toContain(f1)
  })
})

describe("doctor.mdx, output.mdx, changing-settings.mdx, app.mdx and secrets.mdx", () => {
  test("doctor.mdx: K58, K59, and G34's form of 2026-11-28 for a server with no Docker", () => {
    const doctor = page("doctor")
    shows(doctor, row(ON_29, "K58", "For a server whose runner builds"))
    // K59's lead-in in its step 2 form, which names image_store.
    shows(doctor, row(STEP_2, "K59", "Piped, each of these rows"))
    for (const span of rowSpans(ON_28, "G34"))
      expect(quoted(doctor)).toContain(span)
  })

  test("output.mdx: K60, K61 and K62", () => {
    const output = page("output")
    for (const id of ["K60", "K61", "K62"])
      shows(output, rowSpans(ON_29, id)[0]!)
    expect(shown(output)).not.toContain("printed during a deploy. On")
  })

  test("changing-settings.mdx: K63 to K67, and G22's placeholder for a build with secrets", () => {
    const changing = page("changing-settings")
    for (const id of ["K63", "K64", "K65", "K66", "K67"])
      shows(changing, rowSpans(ON_29, id)[0]!)
    expect(quoted(changing)).toContain(
      spanWith("G22", "from the versions of its build secrets on prod-1")
    )
  })

  test("app.mdx: K68, K69, and K70's lead-in and table cell", () => {
    const app = page("app")
    for (const id of ["K68", "K69"]) shows(app, rowSpans(ON_29, id)[0]!)
    for (const sentence of rowSpans(ON_29, "K70")) shows(app, sentence)
    expect(shown(app)).not.toContain("a fifth stage for a health check; one")
  })

  test("secrets.mdx: K74 to K78 in its Build secrets section", () => {
    const secrets = section(page("secrets"), "## Build secrets")
    for (const id of ["K74", "K75", "K76", "K77", "K78"])
      shows(secrets, rowSpans(ON_29, id)[0]!)
  })
})

describe("what no page says", () => {
  test("H24, the refusal S2-1 did not take, is quoted nowhere", () => {
    const pages = ["building", "deploying", "secrets"].map(page).join("\n")
    for (const span of rowSpans(ON_29, "H24").filter((s) => s.length > 30))
      expect(shown(pages)).not.toContain(span)
  })
})
