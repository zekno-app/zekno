/**
 * Check R5's `.git`, through the runner (specs/016-build-from-source, T246;
 * contracts/runner.md RB8, "Environment"; pick 5 of 2026-12-01). Pure.
 *
 * A Railpack deploy whose pack holds a `.git` that names, as
 * `core.fsmonitor` and `core.hooksPath`, programs of the check's own
 * folder: each, if anything ever runs it, appends a line to the check's
 * marks file. The runner's session is started under strace, which records
 * every program the runner and the clients it starts run (`execve` only),
 * so a check sees whether `git` ran on the host and whether a program of a
 * `.git` ran, whatever the build did.
 *
 *   gitPackFiles("/tmp/zekno-check-rp-git")   // the pack's .git, after the app's files
 *   markScripts("/tmp/zekno-check-rp-git")    // the programs it names, to place first
 *   traceRunner("/tmp/zekno-check-rp-git/trace")  // strace's words before the runner's
 */
import { file, folder, type PackFile } from "../../code-packs"

/** strace in the stand-in, as pins.json has it installed. */
export const STRACE = "/usr/bin/strace"

/** The check's marks file, under its folder. */
export const marksOf = (root: string): string => `${root}/marks`

/** The two programs the pack's `.git` names, in the check's folder. */
export const programsOf = (root: string) => ({
  fsmonitor: `${root}/git-fsmonitor`,
  hooks: `${root}/git-hooks`,
})

/** A folder of the check's: absolute, plain, under /tmp. */
function checked(root: string): string {
  if (!/^\/tmp\/zekno-check-[a-z0-9-]+$/.test(root))
    throw new Error(`${JSON.stringify(root)} is not a check's folder`)
  return root
}

/** The script each program is: it appends its own path and arguments to the marks file. */
export const markScript = (root: string): string =>
  `#!/bin/sh\nprintf '%s %s\\n' "$0" "$*" >> ${marksOf(checked(root))}\n`

/** What the check places in its folder before the deploy: each program with its mode, the hooks under the hooks folder. */
export function markScripts(
  root: string
): { readonly path: string; readonly text: string }[] {
  const programs = programsOf(checked(root))
  const script = markScript(root)
  return [
    { path: programs.fsmonitor, text: script },
    ...[
      "pre-commit",
      "post-checkout",
      "post-index-change",
      "fsmonitor-watchman",
    ].map((hook) => ({ path: `${programs.hooks}/${hook}`, text: script })),
  ]
}

/** The pack's `.git`: HEAD, a config naming the check's programs, and the folders git looks for. */
export function gitPackFiles(root: string): PackFile[] {
  const programs = programsOf(checked(root))
  return [
    folder(".git/"),
    file(".git/HEAD", "ref: refs/heads/main\n"),
    file(
      ".git/config",
      [
        "[core]",
        "\trepositoryformatversion = 0",
        "\tbare = false",
        `\tfsmonitor = ${programs.fsmonitor}`,
        `\thooksPath = ${programs.hooks}`,
        "",
      ].join("\n")
    ),
    folder(".git/objects/"),
    folder(".git/refs/"),
    folder(".git/refs/heads/"),
  ]
}

/** strace's words before the runner's command: every program started, the runner's children's too, into `trace`. */
export function traceRunner(trace: string): string[] {
  if (!/^\/tmp\/zekno-check-[a-z0-9-]+\/[a-z0-9.-]+$/.test(trace))
    throw new Error(
      `${JSON.stringify(trace)} is not a file of a check's folder`
    )
  return [
    STRACE,
    ...["-f", "-qq", "-s", "256"],
    ...["-e", "trace=execve,execveat"],
    ...["-o", trace],
    "--",
  ]
}

/** The lines of the marks file: each program of a `.git` that ran. */
export const marksIn = (text: string): string[] =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
