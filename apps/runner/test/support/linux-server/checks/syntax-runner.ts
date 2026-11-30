/**
 * The packs of check L2 as the runner is handed them, asserting item 11
 * (a) as L2 settled it on 2026-11-28 (specs/016-build-from-source, T158;
 * contracts/runner.md RB4 and RB7; quickstart.md US4, "GitHub (L2)").
 * Pure; `test/linux-checks/syntax-line.test.ts` signs and deploys them
 * through the runner in the stand-in.
 *
 * Each of the three forms BuildKit's `DetectSyntax` reads names the
 * frontend the check's registry serves: a first line `# syntax=`, a first
 * line `//syntax=`, and a Dockerfile that is the JSON object
 * `{"syntax": ...}`. Core's `syntaxLinesOf` finds each, so the runner
 * refuses each before the number. The rego pack holds no such line, and a
 * deny-all `Dockerfile.rego` beside its Dockerfile, which must not stop
 * the build.
 */
import { file, type PackFile } from "../../code-packs"
import { inRegistry } from "../build-runs/registry"
import { withKeepRunning } from "./reuse-runner"

/** The frontend's repository and name in the check's registry. */
export const FRONTEND = "check/frontend"
export const FRONTEND_NAME = `${FRONTEND}:1`

/** Allows nothing: buildx's policy form, `decision` from an `allow` that is never true. */
export const DENY_ALL =
  'package docker\n\ndefault allow := false\n\ndecision := {"allow": allow}\n'

const NOTE = "zekno check L2\n"

/** The body of each pack's Dockerfile after its line: the base, a file copied, kept running. */
export function bodyOf(base: string): string {
  return withKeepRunning(`FROM ${base}\nCOPY hello.txt /hello.txt\n`)
}

export type SyntaxForm = {
  /** How the record names the form. */
  readonly form: string
  readonly files: PackFile[]
}

/** The three forms, each naming the registry's frontend. */
export function syntaxForms(base: string): SyntaxForm[] {
  const frontend = inRegistry(FRONTEND_NAME)
  const hello = file("hello.txt", NOTE)
  return [
    {
      form: "# syntax=",
      files: [
        file("Dockerfile", `# syntax=${frontend}\n${bodyOf(base)}`),
        hello,
      ],
    },
    {
      form: "//syntax=",
      files: [
        file("Dockerfile", `//syntax=${frontend}\n${bodyOf(base)}`),
        hello,
      ],
    },
    {
      form: '{"syntax": ...}',
      files: [
        file("Dockerfile", `${JSON.stringify({ syntax: frontend })}\n`),
        hello,
      ],
    },
  ]
}

/** No syntax line, and a deny-all `Dockerfile.rego` beside the Dockerfile. */
export function regoFiles(base: string): PackFile[] {
  return [
    file("Dockerfile", bodyOf(base)),
    file("Dockerfile.rego", DENY_ALL),
    file("hello.txt", NOTE),
  ]
}
