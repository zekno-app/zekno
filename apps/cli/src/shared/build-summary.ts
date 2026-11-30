/**
 * The summary before signing a deploy that builds, in words
 * (specs/016-build-from-source, contracts/cli.md CL5; design/lines.md part
 * B; board `BuildSummary`; tasks T141, T152): the facts of `pack/facts.ts`,
 * each line written from its row, as the blocks, warnings and notes a terminal
 * draws (ui/ink/build-summary.tsx) and the sentences plain output prints on
 * standard error (B29), and the deploy panel's two rows (B28, D12).
 *
 * One folder sent: its block holds B1 or B2 with B3 to B6, then the rows said
 * once for the deploy (B9, B10); then every warning, the folder's B12 first;
 * then every note, the folder's B7 and B8 first. Several folders sent
 * (decided on 2026-11-28): one block for each, in the facts' order, each
 * with its own B12 and its own notes, then the rows said once, with no title,
 * and the deploy's warnings and notes, B30 among the warnings. B29 follows
 * the same groups. Step 2 (T238): each Railpack build's short plan (I9) is a
 * block of its own after the blocks of what is sent, I10 dim under its rows
 * (board `BuildRailpack`); with no terminal, I9 as one sentence after B29's
 * sentences of the builds, then I10.
 */
import type { Facts, FolderFacts } from "../pack/facts"
import {
  B1,
  B2,
  B29Folder,
  B3,
  B4,
  B5,
  B6,
  B7,
  B8,
  B12,
  B13,
} from "../pack/words"
import { B14, H3 } from "../dockerfile/words"
import type {
  BuildSummary,
  BuildSummaryBlock,
  BuildSummaryRow,
} from "../ui/types"
import { type BuildLine, type LineOf, lineText } from "./build-lines"
import {
  andList,
  builtWith,
  buildsRow,
  readsRows,
  sendsRow,
  type WordsRow,
} from "./build-words"
import { I10, I9Rows, I9Title } from "./railpack-summary-words"
import { megabytes } from "./sizes"

/** A warning as the summary draws it: B14 and H3 with B14's dim line, any other its sentence. */
function warningOf(line: BuildLine): { text: string; dim?: string } {
  if (line.id === "B14") return B14(line)
  if (line.id === "H3") return H3(line)
  if (line.id === "B12") return { text: B12(line) }
  if (line.id === "B13") return { text: B13 }
  return { text: lineText(line) }
}

/** A note as the summary draws it. */
function noteOf(line: BuildLine): string {
  if (line.id === "B7") return B7(line)
  if (line.id === "B8") return B8(line)
  return lineText(line)
}

/** A row of a block. */
const rowOf = (row: WordsRow): BuildSummaryRow => ({
  label: row.label,
  value: row.value,
  ...(row.reason === undefined ? {} : { reason: row.reason }),
})

/** One folder's block: its title, and B3 to B6 as rows; A2's too, with `your server` (asking/first-build.ts). */
export function folderBlock(folder: FolderFacts): BuildSummaryBlock {
  const rows: BuildSummaryRow[] = []
  let title: { text: string; detail: string } = { text: "", detail: "" }
  for (const line of folder.rows) {
    if (line.id === "B1") title = B1(line)
    else if (line.id === "B2") title = B2(line)
    else if (line.id === "B3") rows.push(rowOf(B3(line)))
    else if (line.id === "B4") rows.push(rowOf(B4(line)))
    else if (line.id === "B5") rows.push(...B5(line).map(rowOf))
    else if (line.id === "B6") rows.push(rowOf(B6(line)))
  }
  return { title: title.text, detail: title.detail, rows }
}

/** The rows said once for the deploy: B9, and B10 or its step-1b form H2. */
function deployRows(lines: readonly BuildLine[]): BuildSummaryRow[] {
  return lines.flatMap((line) => {
    if (line.id === "B9") return [rowOf(buildsRow(line.builds))]
    if (line.id === "B10" || line.id === "H2") return readsRows(line).map(rowOf)
    return []
  })
}

/** Each Railpack build's short plan (I9): its title, its rows, and I10 under them. */
const planBlocks = (lines: readonly BuildLine[]): BuildSummaryBlock[] =>
  lines.flatMap((line) =>
    line.id === "I9"
      ? [{ title: I9Title(line), rows: I9Rows(line).map(rowOf), notes: [I10] }]
      : []
  )

/** A warning's sentence with no terminal: B14's two lines, any other its sentence. */
const warningPlain = (line: BuildLine): string[] => {
  const { text, dim } = warningOf(line)
  return dim === undefined ? [text] : [text, dim]
}

/** B29 for one folder: B1 to B6 as sentences. */
function folderPlain(folder: FolderFacts): string[] {
  const of = <Id extends BuildLine["id"]>(id: Id) =>
    folder.rows.find((line): line is LineOf<Id> => line.id === id)
  const title = of("B1") ?? of("B2")
  const size = of("B3")
  if (title === undefined || size === undefined) return []
  const largest = of("B4")
  const leftOut = of("B5")
  const sent = of("B6")
  return B29Folder({
    title,
    size,
    ...(largest === undefined ? {} : { largest }),
    ...(leftOut === undefined ? {} : { leftOut }),
    ...(sent === undefined ? {} : { sent }),
  })
}

/**
 * B29's sentence of what one build reads: its plain variables, then (step
 * 1b) its build secrets, `The build of web reads API_URL and the build
 * secret NPM_TOKEN.` (approved on 2026-11-30).
 */
function readsPlain(read: {
  readonly service: string
  readonly names: readonly string[]
  readonly secrets?: readonly string[]
}): string {
  const secrets = read.secrets ?? []
  const named =
    secrets.length === 0
      ? []
      : [
          `the build secret${secrets.length === 1 ? "" : "s"} ${andList(secrets)}`,
        ]
  return `The build of ${read.service} reads ${andList([...read.names, ...named])}.`
}

/**
 * B29 for the rows said once: B9 for each build, `web and worker are built
 * once, with Dockerfile.`, or `web is built with Dockerfile.` for a build of
 * one service; and B10, or H2 with each build's secrets after its plain
 * variables (both forms approved on 2026-11-30).
 */
function deployPlain(lines: readonly BuildLine[]): string[] {
  return lines.flatMap((line) => {
    if (line.id === "B9")
      return line.builds.map((group) =>
        group.services.length === 1
          ? `${group.services[0]!} is built with ${builtWith(group)}.`
          : `${andList(group.services)} are built once, with ${builtWith(group)}.`
      )
    if (line.id === "B10" || line.id === "H2") {
      const reads: readonly Parameters<typeof readsPlain>[0][] = line.reads
      return reads
        .filter(
          ({ names, secrets }) => names.length + (secrets?.length ?? 0) > 0
        )
        .map(readsPlain)
    }
    // Step 2: I9 as one sentence, then I10 (lines.md, B29 of 2026-12-01).
    if (line.id === "I9" || line.id === "I10") return [lineText(line)]
    return []
  })
}

/** The summary of a deploy that builds, from its facts. */
export function buildSummaryOf(facts: Facts): BuildSummary {
  const rows = deployRows(facts.rows)
  const plans = planBlocks(facts.rows)
  const warnings = facts.warnings.map(warningOf)
  const notes = facts.notes.map(noteOf)
  const plainOnce = deployPlain(facts.rows)
  const plainWarnings = facts.warnings.flatMap(warningPlain)
  if (facts.folders.length <= 1) {
    const folder = facts.folders[0]
    const block =
      folder === undefined
        ? { title: "", rows }
        : {
            ...folderBlock(folder),
            rows: [...folderBlock(folder).rows, ...rows],
          }
    return {
      lead: [],
      blocks: [block, ...plans],
      warnings: [...(folder?.warnings ?? []).map(warningOf), ...warnings],
      notes: [...(folder?.notes ?? []).map(noteOf), ...notes],
      plain: [
        ...(folder === undefined ? [] : folderPlain(folder)),
        ...plainOnce,
        ...(folder?.warnings ?? []).flatMap(warningPlain),
        ...plainWarnings,
        ...(folder?.notes ?? []).map(noteOf),
        ...notes,
      ],
    }
  }
  return {
    lead: [],
    blocks: [
      ...facts.folders.map((folder) => ({
        ...folderBlock(folder),
        warnings: folder.warnings.map(warningOf),
        notes: folder.notes.map(noteOf),
      })),
      { title: "", rows },
      ...plans,
    ],
    warnings,
    notes,
    plain: [
      ...facts.folders.flatMap((folder) => [
        ...folderPlain(folder),
        ...folder.warnings.flatMap(warningPlain),
        ...folder.notes.map(noteOf),
      ]),
      ...plainOnce,
      ...plainWarnings,
      ...notes,
    ],
  }
}

/** The deploy panel's rows after `from` (B28; D12's builds row for `--fresh`): `builds`, then `sends`. */
export function panelRowsOf(
  facts: Pick<Facts, "panel">
): { label: string; value: string }[] {
  const fresh = facts.panel.find(
    (line): line is LineOf<"D12"> => line.id === "D12"
  )
  const sends = facts.panel.find(
    (line): line is LineOf<"B28"> => line.id === "B28"
  )
  if (sends === undefined) return []
  return [
    fresh === undefined
      ? buildsRow(sends.builds)
      : buildsRow(fresh.builds, true),
    sendsRow(sends.files, megabytes(sends.bytes)),
  ].map(({ label, value }) => ({ label, value }))
}
