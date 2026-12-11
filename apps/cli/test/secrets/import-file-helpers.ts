/**
 * What import-file.test.ts and import-file-reading.test.ts share: the value
 * no error may hold, and the ways a text is read or stops.
 */
import { expect } from "bun:test"

import { CliError } from "../../src/cli/errors"
import {
  importError,
  parseImport,
  type ImportFailure,
} from "../../src/secrets/import-file"

/** A value that must never appear in an error. */
export const SENTINEL = "zk_SENTINEL_9f3a"

/** The entries of a text that fits, as `name=value` pairs. */
export function read(text: string): [string, string][] {
  const parsed = parseImport(text)
  if (!("entries" in parsed))
    throw new Error(
      `expected the text to fit, it stopped at line ${parsed.line} (${parsed.reason})`
    )
  return parsed.entries.map((entry) => [entry.name, entry.value])
}

/** The failure of a text that does not fit. */
export function stops(text: string): ImportFailure {
  const parsed = parseImport(text)
  if ("entries" in parsed)
    throw new Error(
      `expected the text to stop, it gave ${parsed.entries.length} entries`
    )
  return parsed
}

/** The error a failure becomes holds nothing of the line: not in its message, its stack, or the failure itself. */
export function holdsNoValue(failure: ImportFailure): void {
  const error = importError(".env", failure)
  expect(error).toBeInstanceOf(CliError)
  expect(error.message).not.toContain(SENTINEL)
  expect(error.stack ?? "").not.toContain(SENTINEL)
  expect(JSON.stringify(failure)).not.toContain(SENTINEL)
}
