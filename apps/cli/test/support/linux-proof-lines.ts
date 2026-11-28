/**
 * The lines a proof compares (specs/016-build-from-source, T157; T168,
 * T169), each made by the CLI's own word function for its row of
 * design/lines.md, never typed by hand: B29's sentences for the folder sent,
 * from pass 1 of the same folder (`pack/walk.ts`, `pack/limits.ts`); D17's
 * `remote:` lines; today's result line; and E18's line for a failed build
 * (E1, E9).
 */
import { join } from "node:path"

import { readIgnoreFile } from "../../src/pack/ignore"
import { limitsOf } from "../../src/pack/limits"
import { ownFiles } from "../../src/pack/own-files"
import { walkFolder } from "../../src/pack/walk"
import { B29Folder } from "../../src/pack/words"
import { SETTINGS_FILE } from "../../src/settings/values"
import { failedPlain } from "../../src/shared/build-failed-words"
import { lineText } from "../../src/shared/build-lines"
import type { FailedLead } from "../../src/shared/deploy-build"
import { startedSentence } from "../../src/shared/deploy"
import { REMOTE_MARK } from "../../src/ui/types"

/**
 * B29 for one folder sent: `Sends <files>, <size> to <server>.` with its
 * largest folders, as pass 1 of `folder` counts them, and the settings file
 * and zekno.json there left out by zekno's own rule, as a deploy run in
 * `folder` leaves them out. A folder that leaves anything else out throws:
 * the proofs' fixtures leave nothing else out.
 */
export function folderSentences(
  folder: string,
  server: string,
  zeknoHome: string
): string[] {
  const dockerfile = "Dockerfile"
  const ignore = readIgnoreFile(folder, { builder: "dockerfile", dockerfile })
  const walk = walkFolder(folder, {
    dockerfile,
    ignore,
    include: [],
    agreed: () => false,
    zeknoHome,
    own: ownFiles(join(folder, SETTINGS_FILE), folder),
  })
  const own = walk.leftOut.filter(
    (entry) => entry.rule === "zekno" && entry.why === "zekno_file"
  )
  const other = walk.leftOut.filter((entry) => !own.includes(entry))
  if (other.length > 0)
    throw new Error(
      `the proof's folder leaves out ${other.map((entry) => entry.path).join(", ")}`
    )
  const limits = limitsOf(walk)
  return B29Folder({
    title: { id: "B1", server },
    size: { id: "B3", files: limits.files, bytes: limits.bytes },
    ...(limits.largest.length === 0
      ? {}
      : { largest: { id: "B4", largest: [...limits.largest] } }),
    ...(own.length === 0
      ? {}
      : {
          leftOut: {
            id: "B5",
            groups: [{ rule: "zekno", paths: own.map(({ path }) => path) }],
            ignoreFile: walk.ignoreFile,
          },
        }),
  })
}

/** D17: a builder's line as plain output prints it on standard error. */
export const remoteLine = (line: string): string =>
  `${REMOTE_MARK} ${lineText({ id: "D17", line })}`

/** The `remote:` lines among what was said on standard error, in order. */
export const remoteLines = (err: readonly string[]): string[] =>
  err.filter((line) => line.startsWith(`${REMOTE_MARK} `))

/** The `remote:` lines that are BuildKit's plain progress (`#9 [build 4/7] RUN npm ci`, `#9 DONE 0.1s`). */
export const builderLines = (err: readonly string[]): string[] =>
  remoteLines(err).filter((line) =>
    /^#\d+ /.test(line.slice(REMOTE_MARK.length + 1))
  )

/** Today's result line of a deploy that started, with no secrets. */
export const resultLine = (sequence: number, app: string, server: string) =>
  startedSentence({ sequence, app, server, secrets: 0 })

/** E18: a failed build's line on standard error, from its row (E1, E9). */
export const failedLine = (line: FailedLead): string => failedPlain(line)
