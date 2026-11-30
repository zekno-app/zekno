/**
 * Checks L12 to L15 through the runner of step 1b (specs/016-build-from-
 * source, T205; FR-037 to FR-037d; SC-021, SC-022; plan step 1b item 5).
 * Pure; the checks under `test/linux-checks/` sign and deploy the packs
 * through the runner in the stand-in.
 *
 * - L12 and L13: the packs of `secret-checks.ts`, each kept running once
 *   the runner starts it, and what the reading step printed among a
 *   deploy's build lines in the runner's plain form; for L12's printing
 *   step, whether the lines held the value or the runner's mark in its
 *   place (security review S2-2 (a)).
 * - L14: a deploy signed by hand whose build reads a credential name, which
 *   core never signs: the payload of a deploy that lists the name as an
 *   app's secret, its first build given that name to read, its key made
 *   again with the listing and the Compose text naming it, then signed by
 *   the member as their own signing would.
 * - L15: the five deploys of the salt check, each a value of the secret,
 *   none, or the same record listed again, and the salts the runner gives
 *   them, by core's `buildSalt`, as letters for the record.
 */
import {
  buildKey,
  buildSalt,
  builtImageName,
  PAYLOAD_TYPES,
  type Build,
  type Envelope,
  type ListedSecret,
  type Signer,
} from "@workspace/core"

import { file, type PackFile } from "../../code-packs"
import { payloadOf, signPayload } from "../../deploy-v2"
import {
  PRINTED,
  printingDockerfile,
  readingDockerfile,
  readWords,
  syntaxDockerfile,
} from "./secret-checks"
import { saltDockerfile, type SaltBuild } from "./secret-salts"
import { stepText, withKeepRunning } from "./reuse-runner"

/** The secret every check of step 1b reads, as the docs' example names it. */
export const SECRET = "NPM_TOKEN"
/** The credential name L14 hands the runner: BuildKit sends it to a git host (check L14, 2026-11-28). */
export const CREDENTIAL = "GIT_AUTH_TOKEN"

/** L12: a step that reads the secret and prints whether its hash is `sha`, kept running. */
export function readingFiles(
  base: string,
  sha: string,
  token: string
): PackFile[] {
  return [
    file(
      "Dockerfile",
      withKeepRunning(readingDockerfile(base, SECRET, sha, token))
    ),
  ]
}

/** L12, after its search: a step that prints the secret it reads, kept running. */
export function printingFiles(base: string, token: string): PackFile[] {
  return [
    file(
      "Dockerfile",
      withKeepRunning(printingDockerfile(base, SECRET, token))
    ),
  ]
}

/** The mark the runner puts in place of the value of `SECRET` in a build line (lines.md K38 (b)). */
export const MARK = `[hidden ${SECRET}]`

/**
 * What L12's printing step left in a deploy's build lines, in the runner's
 * plain form: the value, its mark after PRINTED, or neither. Never says
 * the value.
 */
export function printedWords(lines: readonly string[], value: string): string {
  if (lines.some((line) => line.includes(value)))
    return "the value reached the build lines"
  const printed = lines
    .map(stepText)
    .filter((text) => text?.startsWith(`${PRINTED} `) === true)
  if (printed.length === 0) return "the printing step's output was not seen"
  return printed.every((text) => text === `${PRINTED} ${MARK}`)
    ? `the build lines held ${MARK} in its place`
    : "the build lines held neither the value nor its mark"
}

/** L13: a `# syntax=` line naming `frontend`, then a step that reads the secret, kept running. */
export function syntaxFiles(
  frontend: string,
  base: string,
  token: string
): PackFile[] {
  return [
    file(
      "Dockerfile",
      withKeepRunning(syntaxDockerfile(frontend, base, SECRET, token))
    ),
  ]
}

/** What the reading step printed, among a deploy's build lines in the plain form (`#5 0.21 <text>`), in `readWords`'s words. */
export function stepReadWords(lines: readonly string[]): string {
  return readWords(
    lines
      .map(stepText)
      .filter((text): text is string => text !== undefined)
      .join("\n")
  )
}

/**
 * `envelope`'s payload with its first build reading `name`, its key made
 * again from the deploy's own listing, the Compose text naming the new
 * key, signed again by `signer`: what no zekno signs when `name` is a
 * credential name (FR-037b). `name` must be listed by the deploy.
 */
export function readingSigned(
  envelope: Envelope,
  signer: Signer,
  name: string
): { readonly envelope: Envelope; readonly key: string } {
  const payload = payloadOf(envelope)
  const app = String(payload.app)
  const listed = (payload.secrets ?? []) as ListedSecret[]
  const builds = (payload.builds ?? []) as Build[]
  if (builds.length !== 1) throw new Error("the deploy has one build")
  if (!listed.some((secret) => secret.name === name))
    throw new Error(`the deploy does not list ${name}`)
  const was = builds[0]!.key
  const build = { ...builds[0]!, secrets: [name] }
  const key = buildKey(build, listed)
  payload.builds = [{ ...build, key }]
  payload.compose = String(payload.compose).replaceAll(
    builtImageName(app, was),
    builtImageName(app, key)
  )
  return {
    envelope: signPayload(
      PAYLOAD_TYPES.deployV2,
      JSON.stringify(payload),
      signer
    ),
    key,
  }
}

/** One deploy of L15 through the runner: its app, and what it sets or lists again of the secret. */
export type SaltDeploy = SaltBuild & {
  /** `set`: a new record of the value; `held`: the earlier record listed again; `none`: the build reads no secret. */
  readonly secret: "set" | "held" | "none"
}

/**
 * The five deploys in their order. The same app with the same record
 * listed again, other code: its step reused (SC-022). The value set again,
 * no secret, another app with a secret of the same name: each its own.
 * App `a`'s second record is set at its third deploy, so the first can be
 * listed again at its second (a deploy never lists an older version).
 */
export const SALT_DEPLOYS: readonly SaltDeploy[] = [
  {
    app: "a",
    value: 1,
    salt: "A",
    secret: "set",
    words: "app a, value 1, salt A",
  },
  {
    app: "a",
    value: 1,
    salt: "A",
    secret: "held",
    words: "app a, the same record listed again with other code, salt A",
  },
  {
    app: "a",
    value: 2,
    salt: "B",
    secret: "set",
    words: "app a, value 2 set again, salt B",
  },
  { app: "a", secret: "none", words: "app a, no secret, no salt" },
  {
    app: "b",
    value: 1,
    salt: "C",
    secret: "set",
    words: "app b, a secret of the same name, salt C",
  },
]

/** Which deploy's step each deploy's image must hold: the second reuses the first's, every other runs its own. */
export const SALT_ORIGINS: readonly number[] = [0, 0, 2, 3, 4]

/** L15's pack: `saltDockerfile` kept running, and a note that changes the pack (so the key) and no step. */
export function saltFiles(
  base: string,
  token: string,
  note: string
): PackFile[] {
  return [
    file("Dockerfile", withKeepRunning(saltDockerfile(base, token))),
    file("note.txt", `${note}\n`),
  ]
}

/**
 * The salt the runner gives each deploy's build, by core's `buildSalt` of
 * its app and the listing it signed; undefined for a build that reads no
 * secret, which gets none.
 */
export function saltOf(
  app: string,
  secrets: readonly string[],
  listed: readonly ListedSecret[]
): string | undefined {
  return secrets.length === 0 ? undefined : buildSalt(app, { secrets }, listed)
}
