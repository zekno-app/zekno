/**
 * The words of a Railpack build in the summary before signing
 * (specs/016-build-from-source, design/lines.md I9 to I14 and I30, and their
 * rows of 2026-12-01, step 2, group C; board `BuildRailpack`; tasks T238,
 * T243): the short form of the plan (I9), a block of its own after the
 * block of what is sent, with I10 dim under it; with no terminal, I9 as one
 * sentence in B29's pattern of a title, a colon and parts joined by `;`,
 * then I10 as its sentence; and why the build is sent again (I12, I13, I30,
 * notes) and the warning of a folder with no lockfile (I14). Each sentence
 * is its row's, word for word; test/shared/railpack-summary-words.test.ts
 * pins each one against lines.md.
 *
 * I9's `install` and `build` rows, and I11, are left unsaid in this version
 * (lines.md, I9's and I11's rows of 2026-12-01). Every value was cleaned
 * where it was read.
 */
import type { LineOf } from "./build-lines"
import { andList, type WordsRow } from "./build-words"

/** I9's title, bold: the services the build serves, two that share it both named. */
export const I9Title = ({ services }: Pick<LineOf<"I9">, "services">) =>
  `Railpack's plan for ${andList(services)}`

/**
 * An image as I9 names it: the last part of its repository, without its
 * tag or digest: `ghcr.io/railwayapp/railpack-builder:mise-2026.11.12@sha256:…`
 * is `railpack-builder`.
 */
export function imageName(ref: string): string {
  const named = ref.split("@")[0]!
  const last = named.slice(named.lastIndexOf("/") + 1)
  const colon = last.indexOf(":")
  return colon === -1 ? last : last.slice(0, colon)
}

/** I9's rows, each left out when what gives it is missing: language, start, images. */
export function I9Rows({ node, start, images }: LineOf<"I9">): WordsRow[] {
  const names = [...new Set(images.map(imageName))]
  return [
    ...(node === null
      ? []
      : [
          {
            label: "language",
            value: `Node ${node.version}${node.tool === undefined ? "" : `, with ${node.tool}`}`,
          },
        ]),
    ...(start === null ? [] : [{ label: "start", value: start }]),
    { label: "images", value: `${andList(names)}, pinned by this zekno` },
  ]
}

/** I9 with no terminal: one sentence, its title, a colon, and its rows joined by `;`. */
export const I9Plain = (line: LineOf<"I9">): string =>
  `${I9Title(line)}: ${I9Rows(line)
    .map(({ label, value }) => `${label} ${value}`)
    .join("; ")}.`

/** I10, dim under I9. */
export const I10 = "Run `zekno settings plan` to read the whole plan."

/** I12, a note: Railpack picks another Node version than at the service's last deploy from this machine. */
export const I12 = ({ service, now, was }: LineOf<"I12">): string =>
  `Railpack now picks Node ${now} (was ${was}), so ${service} is sent and built again.`

/** I13, a note: the plan changed since the deploy this machine's history signed, the reason not known. */
export const I13 = ({ service, deploy }: LineOf<"I13">): string =>
  `Railpack's plan for ${service} changed since deploy ${deploy}, so ${service} is sent and built again. Run \`zekno settings plan\` to read it.`

/** I14, a warning after its mark, in its form for npm, the one tool a check has seen. */
export const I14 = ({ server }: LineOf<"I14">): string =>
  `This folder has no lockfile, so ${server} may install package versions you have not tested. Run \`npm install\` and commit package-lock.json.`

/** I30, a note: this zekno pins another Railpack than the one the service's last deploy signed. */
export const I30 = ({ service, now, was }: LineOf<"I30">): string =>
  `zekno now uses Railpack ${now} (was ${was}), so ${service} is sent and built again.`
