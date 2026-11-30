/**
 * The names and patterns zekno and the runner share for a build
 * (specs/016-build-from-source, contracts/core.md CO6; FR-025, FR-036,
 * FR-036b, FR-037b). The signed deploy's schema, zekno's summary and
 * Dockerfile reader (CL3) and the runner (RB4) all use these functions, so
 * zekno never signs a name or a line the runner refuses.
 *
 * Railpack's own build arguments `cache-key` and `secrets-hash` hold a
 * hyphen, which no variable name can, so they need no entry here. Names
 * starting `RAILPACK_` or `MISE_` are never given to a Railpack build (T224,
 * pick 3 of 2026-12-01): check R7 did not look at them, so this rests on
 * what is remembered of Railpack and mise, not on what a check showed, and
 * takes the safe direction.
 */
import { isReservedSecretName } from "../secrets/secrets"

/** The builders a build names (CO1, `builder.name`). */
export type BuilderName = "dockerfile" | "railpack"

/** Names the builder sets for itself: a build argument of one of them would change how it builds (CO6). */
const BUILDER_OWN =
  /^(?:SOURCE_DATE_EPOCH|TARGETPLATFORM|TARGETOS|TARGETARCH|TARGETVARIANT|BUILDPLATFORM|BUILDOS|BUILDARCH|BUILDVARIANT)$/i

/**
 * Names Railpack and mise read as instructions to themselves, in any case
 * (CO6; pick 3 of 2026-12-01, the safe direction: remembered, not shown by a
 * check, since R7 did not look), and names starting `XDG_`, which tell mise
 * where its own configuration is: Railpack runs `mise --version` with its
 * own environment (its `core/mise/install.go` at v0.44.0), and no check
 * shows whether `railpack prepare --env` reaches it (security review part
 * 3, S3-3, the same safe direction). Never a Railpack build's argument.
 */
const RAILPACK_OWN = /^(?:RAILPACK_|MISE_|XDG_)/i

/** The credentials the builder hands to a fetch of git or HTTP sources (CO6, FR-037b). */
const CREDENTIAL =
  /^(?:GIT_AUTH_TOKEN|GIT_AUTH_HEADER)$|^(?:HTTP_AUTH_TOKEN_|HTTP_AUTH_HEADER_)/i

/**
 * True for a name the builder would read as a credential: `GIT_AUTH_TOKEN`,
 * `GIT_AUTH_HEADER`, or a name starting `HTTP_AUTH_TOKEN_` or
 * `HTTP_AUTH_HEADER_`, in any case. Never a build secret (CO6, FR-037b).
 */
export function isCredentialName(name: string): boolean {
  return CREDENTIAL.test(name)
}

/**
 * True for a name a build is never given as an argument (CO6, FR-036):
 * today's reserved names (`isReservedSecretName`), the names the builder
 * reads as its own, in any case, and for a Railpack build also every
 * credential name, since its variables reach the build as build secrets,
 * and every name starting `RAILPACK_`, `MISE_` or `XDG_`, in any case (pick
 * 3; security review part 3, S3-3). A
 * Dockerfile build may still be given those. zekno stops a Railpack build
 * whose service has such a variable before signing (I37), and the signed
 * schema refuses one in a Railpack build's `args`.
 */
export function isNeverGivenArg(name: string, builder: BuilderName): boolean {
  return (
    isReservedSecretName(name) ||
    BUILDER_OWN.test(name) ||
    (builder === "railpack" &&
      (isCredentialName(name) || RAILPACK_OWN.test(name)))
  )
}

/**
 * A Dockerfile line that would choose the builder's reader (CO6, FR-025):
 * `# syntax=`, and `// syntax=`, the second comment form BuildKit's
 * `DetectSyntax` reads when it finds no first. `\s` also matches a byte
 * order mark, so a first line that starts with one is found too. No global
 * flag, so the pattern keeps no position between calls.
 */
export const SYNTAX_LINE = /^\s*(?:#|\/\/)\s*syntax\s*=/i

/**
 * True for one line of a Dockerfile that is a `# syntax=` or `// syntax=`
 * line. zekno's reader (CL3) and the runner (RB4) apply it to every line,
 * wherever it stands, not only before the first instruction (CO6).
 */
export function isSyntaxLine(line: string): boolean {
  return SYNTAX_LINE.test(line)
}

/** The white space Go's JSON reader skips before a value. */
const JSON_SPACE = /^[ \t\r\n]*/

/**
 * The line, from 1, where a Dockerfile's text starts a JSON object, or
 * undefined. BuildKit's `DetectSyntax` reads a whole file that is the
 * object `{"syntax": "<image>"}` as the third form of the line, once a
 * byte order mark and a first line that starts with `#!` are dropped. No
 * instruction starts with `{`, so any such file counts, whatever it holds.
 */
function jsonObjectLine(text: string): number | undefined {
  let rest = text.startsWith("﻿") ? text.slice(1) : text
  let line = 1
  const end = rest.indexOf("\n")
  if (rest.startsWith("#!")) {
    if (end === -1) return undefined
    rest = rest.slice(end + 1)
    line += 1
  }
  const space = JSON_SPACE.exec(rest)![0]
  if (rest[space.length] !== "{") return undefined
  return line + (space.match(/\n/g)?.length ?? 0)
}

/**
 * The lines of a Dockerfile's text, from 1, sorted, that would choose the
 * builder's reader in any form BuildKit reads (CO6): each line split at a
 * line feed that `isSyntaxLine` matches, wherever it stands, and the line
 * where a file that is a JSON object starts. zekno's reader (CL3) and the
 * runner (RB4) both refuse a Dockerfile with any, so they stay one rule.
 */
export function syntaxLinesOf(text: string): number[] {
  const lines = text
    .split("\n")
    .flatMap((line, at) => (isSyntaxLine(line) ? [at + 1] : []))
  // A line that starts an object is never a syntax line, so none is said twice.
  const json = jsonObjectLine(text)
  if (json === undefined) return lines
  return [...lines, json].sort((a, b) => a - b)
}
