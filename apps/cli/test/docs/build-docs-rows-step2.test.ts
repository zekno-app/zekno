/**
 * The docs and READMEs of step 2, a folder with no Dockerfile built with
 * Railpack (specs/016-build-from-source, tasks T250, T252 and T253): part K's
 * rows in their step 2 forms, and every docs row of lines.md's section
 * "Written on 2026-12-01, step 2", part B (mise, the containerd image store,
 * plain variables of a Railpack build, and the rows of part K the checks made
 * false). A row of that section is read from it only, so its form wins over
 * the approved one it replaces, and the sentence it replaces is found nowhere
 * on its page. A paragraph is compared as it shows, without code marks, bold
 * marks, link addresses and line breaks; a quote as the program prints it,
 * from its approved row. K8, K9 and K12 are pinned in metadata-note.test.ts
 * and build-secrets-docs.test.ts, and K2, K41, K48 and K59 in
 * build-docs-rows.test.ts. Nothing here starts a process.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { pinsRefusal, spansOf, spanWith } from "../support/build-rows"
import {
  pinsIn,
  pinsRefusalIn,
  sectionSpans,
} from "../support/build-rows-sections"

const ROOT = join(import.meta.dir, "../../../..")
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8")
const page = (name: string): string => read(`apps/web/content/docs/${name}.mdx`)

const README = "README.md"
const RUNNER_README = "apps/runner/README.md"
const SPEC = "specs/016-build-from-source"

/** The section of lines.md whose rows win here, and the sections before it. */
const STEP_2 = "## Written on 2026-12-01, step 2"
const ON_28 = "## Written on 2026-11-28"
const ON_29 = "## Written on 2026-11-29"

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

/** The one sentence of the row `id` in the section under `heading` that holds `part`. */
function rowIn(heading: string, id: string, part: string): string {
  const found = [
    ...new Set(sectionSpans(heading, id).filter((span) => span.includes(part))),
  ]
  expect({ heading, id, part, found: found.length }).toEqual({
    heading,
    id,
    part,
    found: 1,
  })
  return found[0]!
}

/** The one sentence of the row `id` of the step 2 section that holds `part`. */
const row = (id: string, part: string): string => rowIn(STEP_2, id, part)

/** Fails unless the text shows `sentence`, word for word. */
function shows(text: string, sentence: string): void {
  expect({ sentence, shown: shown(text).includes(shown(sentence)) }).toEqual({
    sentence,
    shown: true,
  })
}

/** Fails if the text shows `sentence`. */
function showsNot(text: string, sentence: string): void {
  expect({ sentence, shown: shown(text).includes(shown(sentence)) }).toEqual({
    sentence,
    shown: false,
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

/** The table line of a text whose first cell is `cell`, as it shows. */
function tableRow(text: string, cell: string): string | undefined {
  return text
    .split("\n")
    .find((line) => shown(line).startsWith(`| ${shown(cell)} |`))
}

/** K6's row of 2026-12-01: its two cells. */
const k6 = (): [string, string] => [
  row("K6", "Railpack and mise, which zekno fetches"),
  row("K6", "are trusted as zekno is"),
]

describe("the root README and the security page (K1, K3, K6, K10)", () => {
  test("K1: the row of what works today names Railpack", () => {
    const k1 = spanWith("K1", "Build an app on your server")
    expect(tableRow(read(README), `${k1}, or with Railpack`)).toBeDefined()
  })

  test.each([
    [README, () => read(README)],
    ["security.mdx", () => page("security")],
  ])("%s: K3 whole, and K6 of 2026-12-01 a row after K5's", (_name, text) => {
    const lines = text().split("\n")
    const k3 = tableRow(text(), spanWith("K3", "What a build downloads"))
    expect(shown(k3 ?? "")).toBe(
      shown(
        `| ${spansOf("K3")[0]} | ${spanWith("K3", "Base images named by tag")} |`
      )
    )
    const k5 = lines.findIndex((line) =>
      line.startsWith(`| ${spanWith("K5", "named for a build")} |`)
    )
    expect(k5).toBeGreaterThan(-1)
    const [scenario, why] = k6()
    expect(shown(lines[k5 + 1]!)).toBe(shown(`| ${scenario} | ${why} |`))
    showsNot(text(), spanWith("K6", "Railpack runs with your rights"))
  })

  test("K10: the roadmap's line is built, and the old line is gone", () => {
    const readme = read(README)
    const k10 = spanWith("K10", "- [x] Building an app from source")
    const built = section(readme, "## Roadmap").split("**Next**")[0]!
    expect(built.split("\n")).toContain(k10)
    expect(readme.split("\n")).not.toContain(
      "- [ ] Building an app from source"
    )
  })
})

describe("building.mdx", () => {
  const building = page("building")

  test('"Docker on the server" goes on after K36 with K91, K92, K93, then the quotes of I39 and R12c', () => {
    const k36 = rowIn(ON_28, "K36", "The runner stops a build")
    const k91 = row("K91", "A Railpack build also needs")
    const k92 = row("K92", "describes the switch")
    const k93 = row("K93", "When zekno knows before signing")
    const part = section(building, "## Docker on the server")
    expect(shown(prose(part))).toEndWith(shown(`${k36} ${k91} ${k92} ${k93}`))
    const [, , i39, r12c, ...rest] = quoted(part)
    pinsRefusalIn(STEP_2, "I39", i39!)
    pinsIn(STEP_2, "R12c", r12c!)
    expect(rest).toEqual([])
  })

  test('"Variables in a build" is K17 with its Railpack sentence of 2026-12-01', () => {
    const k17 = spanWith("K17", "A Dockerfile build reads the plain variables")
    const old =
      "A Railpack build reads every plain variable of its service, at most 32."
    const next = row("K17", "A Railpack build reads each plain variable")
    expect(shown(section(building, "## Variables in a build"))).toBe(
      shown(swap(k17, old, next))
    )
  })

  test('"Railpack" follows "Secrets in a build": K19 of 2026-12-01, K90, then the quotes of I24 and I25', () => {
    const headings = building.split("\n").filter((line) => /^## /.test(line))
    expect(headings[headings.indexOf("## Secrets in a build") + 1]).toBe(
      "## Railpack"
    )
    const part = section(building, "## Railpack")
    const k19 = row("K19", "Railpack is a program made by Railway")
    const k90 = row("K90", "Railpack always runs mise")
    expect(shown(prose(part))).toBe(shown(`${k19} ${k90}`))
    showsNot(building, spanWith("K19", "Its plan decides what the server runs"))
    const [i24, i25, ...rest] = quoted(part)
    pinsRefusal("I24", i24!)
    expect(i24).toContain("https://www.zekno.dev/docs/building#railpack")
    pinsRefusal("I25", i25!)
    expect(rest).toEqual([])
  })

  test("K20 gives each R finding as quickstart.md records it, with where it ran", () => {
    // The Mac's records, the ones the page holds. GitHub's of 2026-12-11 are in their own section, and reach the page by a row of lines.md.
    const records = section(
      read(`${SPEC}/quickstart.md`),
      "### Step 2's Railpack checks on the Mac (T221, 2026-12-01)"
    )
      .split("\n")
      .filter((line) => /^\| R\d+ \|/.test(line))
    expect(records.length).toBe(10)
    const table = section(building, "## What was checked, and where").split(
      "\n"
    )
    for (const record of records) {
      const [id, finding] = record
        .split("|")
        .map((cell) => cell.trim())
        .slice(1)
      expect(table).toContain(
        `| ${id} | ${finding} | A throwaway Linux container (ARM64, 2026-12-01) |`
      )
    }
  })
})

describe("the runner's README and runner.mdx (K26, K28)", () => {
  test.each([
    [RUNNER_README, () => read(RUNNER_README)],
    ["runner.mdx", () => page("runner")],
  ])("%s: K26 whole, with protocol 7 (with Railpack)", (_name, text) => {
    const k26 = spanWith("K26", "Deploy format 2 also has fields")
    expect(k26).toContain("and protocol 7 (with Railpack)")
    shows(section(text(), "### Protocol 3"), k26)
  })

  test.each([
    [RUNNER_README, () => read(RUNNER_README)],
    // T252; security review part 3, S3-12: runner.mdx lacked the section.
    ["runner.mdx", () => page("runner")],
  ])(
    "%s: Protocol 7 is K28, then K28's sentence of 2026-12-01",
    (_name, text) => {
      const k28 = spanWith("K28", "Protocol 7 means")
      const store = row("K28", "containerd image store")
      expect(shown(section(text(), "### Protocol 7"))).toBe(
        shown(`${k28} ${store}`)
      )
    }
  )

  test("runner.mdx stays within 500 lines with the section", () => {
    expect(page("runner").split("\n").length).toBeLessThanOrEqual(501)
  })
})

describe("What is kept where (K29, K94)", () => {
  const storage = page("storage")

  test("the rows of Railpack and mise, the folder Railpack fixes, and Railpack's last plans, after tmp/", () => {
    const [what, where, fixed, folder] = sectionSpans(STEP_2, "K29")
    const plans = spanWith("K29", "Railpack's last plans")
    const kept = spanWith("K29", "~/.zekno/plans/")
    const lines = storage.split("\n")
    const tmp = lines.findIndex((line) => line.includes("`~/.zekno/tmp/`"))
    expect(tmp).toBeGreaterThan(-1)
    expect(lines.slice(tmp + 1, tmp + 4).map(shown)).toEqual(
      [
        `| ${what} | ${where} |`,
        `| ${fixed} | ${folder} |`,
        `| ${plans} | ${kept} |`,
      ].map(shown)
    )
    showsNot(storage, spanWith("K29", "~/.zekno/tools/railpack/"))
  })

  test("K94 in place of its sentence", () => {
    shows(storage, row("K94", "The folder holds no command to run"))
    expect(shown(storage)).not.toContain("The folder holds no command to run.")
  })
})

describe("doctor.mdx and index.mdx (K34, K35, K58, G50)", () => {
  test("doctor.mdx: K34 with its second sentence of 2026-12-01", () => {
    const k34 = spanWith("K34", "Only zekno version and zekno doctor")
    const old = k34.slice(
      k34.indexOf("A deploy with Railpack"),
      k34.indexOf("Nothing else in zekno") - 1
    )
    const doctor = page("doctor")
    shows(doctor, swap(k34, old, row("K34", "Railpack and mise")))
    showsNot(doctor, old)
  })

  test("doctor.mdx: K58's lead-in, then its sentence of 2026-12-01, and G50's rows quoted", () => {
    const doctor = page("doctor")
    const k58 = rowIn(ON_29, "K58", "For a server whose runner builds")
    shows(doctor, `${k58} ${row("K58", "With --builds, it also says")}`)
    const said = quoted(section(doctor, "### zekno doctor --builds"))
    for (const span of sectionSpans(STEP_2, "G50").filter(
      (s) => !s.includes("<TAB>")
    ))
      expect(said).toContain(span)
  })

  test("index.mdx: K35 of 2026-12-01 after the domain sentence of the bullet on the network", () => {
    const index = shown(page("index"))
    const k35 = row("K35", "Railpack and mise")
    expect(index).toContain(
      shown(`as a visitor would. ${k35} Nothing of it goes to Zekno.`)
    )
    showsNot(page("index"), spansOf("K35")[0]!)
  })
})

describe("cli.mdx and changing-settings.mdx (G26, G22)", () => {
  test("cli.mdx lists zekno settings plan between compose and init", () => {
    const lines = quoted(page("cli"))
    const at = lines.indexOf("zekno settings plan")
    expect(at).toBeGreaterThan(-1)
    expect(lines[at - 1]).toBe("zekno settings compose")
    expect(lines[at + 1]).toBe("zekno settings init")
  })

  test("changing-settings.mdx quotes G22's note for Railpack", () => {
    expect(quoted(page("changing-settings"))).toContain(
      spanWith("G22", "from Railpack's plan")
    )
  })
})
