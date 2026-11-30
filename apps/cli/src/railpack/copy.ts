/**
 * The copy of exactly the packed files that Railpack plans from
 * (specs/016-build-from-source, contracts/cli.md CL10, "The run"; FR-055;
 * tasks T237): pass 1's entries, each file read once as pass 2 reads it
 * (`readOnce`: never through a link, held to what pass 1 saw, C5 or C6
 * otherwise), written into this run's own folder with the modes the pack
 * gives (folders 0755, files 0644 or 0755), each created exclusive, so
 * Railpack sees what is sent and nothing else of the folder.
 */
import {
  chmodSync,
  closeSync,
  fchmodSync,
  lstatSync,
  mkdirSync,
  openSync,
  writeSync,
} from "node:fs"
import { join } from "node:path"

import { CliError } from "../cli/errors"
import type { SentEntry } from "../pack/entries"
import { readOnce } from "../pack/spool"
import { sanitize } from "../server/sanitize"

/** The parts of an entry's name as packed, or undefined for one that would leave the folder. */
function partsOf(name: string): string[] | undefined {
  const parts = name.replace(/\/$/, "").split("/")
  return parts.every((part) => part !== "" && part !== "." && part !== "..")
    ? parts
    : undefined
}

/** A folder in the copy, mode 0755: made, or one made already for a file under it. */
function folder(path: string): void {
  try {
    mkdirSync(path, { mode: 0o755 })
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code !== "EEXIST" ||
      !lstatSync(path).isDirectory()
    )
      throw error
  }
  chmodSync(path, 0o755)
}

/**
 * Writes the packed `entries` under `into`, a new folder of mode 700 whose
 * parent exists. Throws C5 or C6 for a file that cannot be read or changed
 * since pass 1, and today's sentence for a file that cannot be written.
 */
export function copyPacked(entries: readonly SentEntry[], into: string): void {
  const target = (name: string) => {
    const parts = partsOf(name)
    if (parts === undefined)
      throw new CliError(`Could not write ${sanitize(join(into, name))}.`)
    return join(into, ...parts)
  }
  try {
    mkdirSync(into, { mode: 0o700 })
    chmodSync(into, 0o700)
  } catch {
    throw new CliError(`Could not write ${sanitize(into)}.`)
  }
  for (const entry of entries) {
    const path = target(entry.name)
    if (entry.kind === "folder") {
      try {
        folder(path)
      } catch {
        throw new CliError(`Could not write ${sanitize(path)}.`)
      }
      continue
    }
    let fd: number
    try {
      // A parent the walk listed is made already; one it did not is made here.
      mkdirSync(join(path, ".."), { recursive: true, mode: 0o755 })
      // `wx`: a new file, never one already there, never through a link.
      fd = openSync(path, "wx", 0o600)
    } catch {
      throw new CliError(`Could not write ${sanitize(path)}.`)
    }
    try {
      readOnce(entry.path, entry.name, entry.seen, (bytes) => {
        let at = 0
        while (at < bytes.length)
          at += writeSync(fd, bytes, at, bytes.length - at)
      })
      fchmodSync(fd, entry.mode)
    } finally {
      closeSync(fd)
    }
  }
}
