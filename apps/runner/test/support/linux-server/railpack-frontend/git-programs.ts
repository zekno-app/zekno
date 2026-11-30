/**
 * Check R5's `.git` folders (specs/016-build-from-source, T219;
 * contracts/runner.md RB8, "Environment"; FR-049, FR-049a). By default
 * buildx runs `git` on the host in a local context and its parents to
 * record source-control facts; RB8 sets `BUILDX_GIT_INFO=0` and
 * `BUILDX_GIT_LABELS=0` so it does not. What git does when it runs is not
 * assumed here: each `.git` names programs that write a mark, and strace
 * records every program the client started.
 *
 * The tree is written at a folder `top` of the stand-in: the work folder is
 * `top/work`, its code `top/work/code`. A `.git` is in each of the three
 * (`top`, `work`, `code`), each a repository git reads (HEAD, `objects/`,
 * `refs/heads/`), whose configuration names `core.fsmonitor` (a program
 * git runs to ask what changed) and `core.hooksPath` (a folder of hooks)
 * under `top`. Each program appends `<where> <what>` to `top/marks`. Pure.
 */
import { checkFolder } from "../build-runs/rb7"
import type { TreeFile } from "./rb8"

/** Where a `.git` is: the folder above the work folder, the work folder, the code folder. */
export const PLACES = ["top", "work", "code"] as const
export type Place = (typeof PLACES)[number]

/** Hooks git runs on its own when an index or a ref changes, or before an action. */
export const HOOKS = [
  "post-index-change",
  "post-checkout",
  "post-merge",
  "pre-commit",
  "pre-auto-gc",
  "reference-transaction",
  "fsmonitor-watchman",
] as const

/** The `.git` folder of each place, in the tree. */
export const GIT_FOLDER: Readonly<Record<Place, string>> = {
  top: ".git",
  work: "work/.git",
  code: "work/code/.git",
}

export const marksFile = (top: string): string =>
  `${checkFolder(top, "the folder")}/marks`

const markProgram = (top: string, words: string) =>
  `#!/bin/sh\nprintf '%s\\n' '${words}' >> '${marksFile(top)}'\n`

/** The three `.git` folders, their programs and their hooks, as files of the tree at `top`. */
export function gitFiles(top: string): TreeFile[] {
  checkFolder(top, "the folder")
  return PLACES.flatMap((place) => {
    const git = GIT_FOLDER[place]
    const config = [
      "[core]",
      "\trepositoryformatversion = 0",
      "\tfilemode = true",
      "\tbare = false",
      `\tfsmonitor = ${top}/programs/${place}`,
      `\thooksPath = ${top}/hooks/${place}`,
      "",
    ].join("\n")
    return [
      { path: `${git}/HEAD`, data: "ref: refs/heads/main\n" },
      { path: `${git}/config`, data: config },
      { path: `${git}/objects/`, data: "" },
      { path: `${git}/refs/heads/`, data: "" },
      {
        path: `programs/${place}`,
        data: markProgram(top, `${place} core.fsmonitor`),
        mode: 0o755 as const,
      },
      ...HOOKS.map((hook) => ({
        path: `hooks/${place}/${hook}`,
        data: markProgram(top, `${place} ${hook}`),
        mode: 0o755 as const,
      })),
    ]
  })
}

/** The marks the programs wrote, one a line; none when the file is not there. */
export function marksOf(text: string | undefined): string[] {
  return (text ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
}

export type Started = {
  readonly path: string
  /** Its arguments, as strace printed them (each cut to 512 characters). */
  readonly args: readonly string[]
}

const CALL = /\bexecve(?:at)?\((?:[^",()]*, )?"((?:[^"\\]|\\.)*)"(.*)$/
const RESUMED = /<\.\.\. execve(?:at)? resumed>/
const DONE = /\)\s+=\s+0(?:\s.*)?$/
const STRING = /"((?:[^"\\]|\\.)*)"/g

function argsOf(rest: string): string[] {
  const list = /^, \[(.*?)\](?:\.\.\.)?,/.exec(rest)?.[1] ?? ""
  return [...list.matchAll(STRING)].map((found) => found[1]!)
}

/**
 * Every program started with success in strace's record (`-f -o`, so each
 * line starts with its process's number), in order: a call split by
 * another process's line (`<unfinished ...>`, then `<... execve resumed>`)
 * counts once, when it ended `= 0`; a failed one (a path the search tried)
 * not at all.
 */
export function startedPrograms(trace: string): Started[] {
  const waiting = new Map<string, Started>()
  const started: Started[] = []
  for (const line of trace.split("\n")) {
    const pid = /^(\d+)\s/.exec(line)?.[1] ?? ""
    const call = CALL.exec(line)
    if (call !== null) {
      const program = { path: call[1]!, args: argsOf(call[2]!) }
      if (line.includes("<unfinished ...>")) waiting.set(pid, program)
      else if (DONE.test(line)) started.push(program)
      continue
    }
    if (RESUMED.test(line)) {
      const program = waiting.get(pid)
      waiting.delete(pid)
      if (program !== undefined && DONE.test(line)) started.push(program)
    }
  }
  return started
}

const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1)

/** Whether a program is git or one of its helpers (`git-remote-https` ...). */
export const isGit = (program: Started): boolean =>
  /^git(?:-|$)/.test(baseName(program.path))

/** For a record: the programs the client started, by name, and git's runs with their first arguments. */
export function startedWords(trace: string | undefined): string {
  if (trace === undefined || trace.trim() === "")
    return "strace recorded nothing"
  const started = startedPrograms(trace)
  const names = [...new Set(started.map((program) => baseName(program.path)))]
  const git = started.filter(isGit)
  const head = `the client started ${names.join(", ") || "nothing"}`
  if (git.length === 0) return `${head}; git never`
  const shown = git
    .slice(0, 3)
    .map((program) => program.args.slice(0, 4).join(" "))
    .join(" | ")
  const more = git.length > 3 ? ` and ${git.length - 3} more` : ""
  return `${head}; git ${git.length} times (${shown}${more})`
}

/** For a record: no mark, or the marks in order. */
export function marksWords(marks: readonly string[]): string {
  if (marks.length === 0) return "no program of a .git ran"
  const shown = marks.slice(0, 6).join(", ")
  const more = marks.length > 6 ? ` and ${marks.length - 6} more` : ""
  return `programs of a .git ran: ${shown}${more}`
}
