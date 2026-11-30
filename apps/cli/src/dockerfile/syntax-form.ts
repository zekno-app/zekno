/**
 * Which form a line core's `syntaxLinesOf` found has (core.md CO6; check L2
 * on 2026-11-28 showed the builder takes all three as a request for another
 * Dockerfile reader): `# syntax=`, `// syntax=`, or the start of a
 * Dockerfile that is a JSON object. B15 and H20 say each in its own words
 * (specs/016-build-from-source, design/lines.md, "Written on 2026-11-29"
 * part B, approved on 2026-11-30). The text is decoded as the lexer decodes
 * it (`dockerfile/lex.ts`), a byte order mark kept, so its lines are the
 * ones core numbered.
 */
import { isSyntaxLine } from "@workspace/core"

import type { SyntaxForm } from "../shared/build-lines"

/** A line's comment form, `//` after spaces, as core's pattern reads it. */
const SLASHES = /^\s*\/\//

/** The form of line `line`, from 1, of a Dockerfile's bytes: a line core matched, or the start of a JSON object. */
export function syntaxFormAt(bytes: Uint8Array, line: number): SyntaxForm {
  const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes)
  const found = text.split("\n")[line - 1] ?? ""
  if (!isSyntaxLine(found)) return "json"
  return SLASHES.test(found) ? "//" : "#"
}
