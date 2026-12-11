/**
 * The import file's reader (specs/006-cli-small-features, contracts/import.md,
 * "Reading the file" and "The grammar"): every case of the grammar, the
 * sentence each kind of wrong line gets, and the descriptor checks of a path
 * the person typed. Every case that stops carries a recognisable value on the
 * wrong line, and the error it becomes never holds it.
 *
 * This file: reading the file, with its descriptor checks. The grammar and
 * the sentences are in import-file.test.ts.
 */
import { describe, expect, test } from "bun:test"
import {
  closeSync,
  existsSync,
  fstatSync,
  mkdirSync,
  openSync,
  realpathSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { tempDir } from "../../../runner/test/support/helpers"
import { CliError } from "../../src/cli/errors"
import {
  IMPORT_FILE_LIMIT,
  importLineSentence,
  readImportFile,
  readImportFileAndLink,
  typedParts,
  whereLinkLeads,
} from "../../src/secrets/import-file"
import { ready } from "../support/helpers"
import { SENTINEL, stops } from "./import-file-helpers"

describe("reading the file (contracts/import.md, Reading the file)", () => {
  const folder = tempDir("import")
  const at = (name: string, content?: string | Uint8Array) => {
    const path = join(folder, name)
    if (content !== undefined) writeFileSync(path, content)
    return path
  }
  const refused = (path: string): string => {
    try {
      readImportFile(path, "shown")
    } catch (error) {
      expect(error).toBeInstanceOf(CliError)
      expect((error as Error).message).not.toContain(SENTINEL)
      expect((error as Error).stack ?? "").not.toContain(SENTINEL)
      return (error as Error).message
    }
    throw new Error(`${path} was read`)
  }

  test("a good file is read once and given back as text, without a byte order mark", () => {
    expect(readImportFile(at("good.env", "A=1\n"), "good.env")).toBe("A=1\n")
    expect(readImportFile(at("bom.env", "﻿A=1\n"), "bom.env")).toBe("A=1\n")
    expect(
      readImportFile(
        at("limit.env", "#".repeat(IMPORT_FILE_LIMIT)),
        "limit.env"
      ).length
    ).toBe(IMPORT_FILE_LIMIT)
  })

  test("a missing path is I19; a folder and a named pipe are I20, the pipe at once", async () => {
    expect(refused(join(folder, "missing.env"))).toBe("No file at shown.")
    const dir = join(folder, "a-folder")
    mkdirSync(dir)
    expect(refused(dir)).toBe("shown is not a file.")
    const pipe = join(folder, "a-pipe")
    expect(Bun.spawnSync(["mkfifo", pipe]).exitCode).toBe(0)
    const started = Date.now()
    expect(refused(pipe)).toBe("shown is not a file.")
    expect(Date.now() - started).toBeLessThan(2000)
  }, 5000)

  test("a file over 1 MiB is I21, a sparse one too; one that is not UTF-8 is I22, with the value in it", () => {
    const big = at("big.env", "")
    truncateSync(big, 2 * 1024 * 1024)
    expect(refused(big)).toBe(
      "shown is larger than the 1 MiB an import file may be. Nothing was stored."
    )
    expect(refused(at("over.env", "#".repeat(IMPORT_FILE_LIMIT + 1)))).toBe(
      "shown is larger than the 1 MiB an import file may be. Nothing was stored."
    )
    const bytes = new Uint8Array([
      ...new TextEncoder().encode(`A=${SENTINEL}`),
      0xff,
      0x0a,
    ])
    expect(refused(at("binary.env", bytes))).toBe(
      "shown is not UTF-8 text. Nothing was stored."
    )
  })

  test("a symbolic link to a good file is followed, as `-f` follows one", () => {
    const target = at("target.env", "LINKED=yes\n")
    const link = join(folder, "link.env")
    symlinkSync(target, link)
    expect(readImportFile(link, "link.env")).toBe("LINKED=yes\n")
    const dangling = join(folder, "dangling.env")
    symlinkSync(join(folder, "nothing-here"), dangling)
    expect(refused(dangling)).toBe("No file at shown.")
  })

  test("a link: the real path of the file read comes back with the text; a regular file has none (security review S4)", () => {
    const outside = tempDir("outside")
    const target = join(outside, "other.env")
    writeFileSync(target, "OTHER=yes\n")
    symlinkSync(target, join(folder, "outside-link.env"))
    // Each path as typed, from the command's folder.
    expect(
      readImportFileAndLink("outside-link.env", "outside-link.env", folder)
    ).toEqual({ text: "OTHER=yes\n", linkedTo: realpathSync(target) })
    // A link to a link: the real path of the file at the end.
    symlinkSync(join(folder, "outside-link.env"), join(folder, "twice.env"))
    expect(readImportFileAndLink("twice.env", "twice.env", folder)).toEqual({
      text: "OTHER=yes\n",
      linkedTo: realpathSync(target),
    })
    // A relative link, as git checks one out.
    symlinkSync("good.env", join(folder, "relative.env"))
    at("good.env", "A=1\n")
    expect(
      readImportFileAndLink("relative.env", "relative.env", folder)
    ).toEqual({
      text: "A=1\n",
      linkedTo: realpathSync(join(folder, "good.env")),
    })
    at("plain.env", "A=1\n")
    expect(readImportFileAndLink("plain.env", "plain.env", folder)).toEqual({
      text: "A=1\n",
    })
  })

  test("a link in a folder of the path is named too (security review S5); a `..`, and the folders above where the path starts, are not looked at", () => {
    at("plain.env", "A=1\n")
    const outside = join(tempDir("outside"), "configs")
    mkdirSync(outside)
    writeFileSync(join(outside, ".env"), "OTHER=yes\n")
    const real = realpathSync(join(outside, ".env"))
    // `config` is a link to a folder elsewhere; the file in it is not a link.
    symlinkSync(outside, join(folder, "config"))
    expect(readImportFileAndLink("config/.env", "config/.env", folder)).toEqual(
      { text: "OTHER=yes\n", linkedTo: real }
    )
    // Deeper: a real folder, then a link to a folder.
    mkdirSync(join(folder, "deep"))
    symlinkSync(outside, join(folder, "deep", "inner"))
    expect(
      readImportFileAndLink("deep/inner/.env", "deep/inner/.env", folder)
    ).toEqual({ text: "OTHER=yes\n", linkedTo: real })
    // The same file by an absolute path through the link.
    expect(
      readImportFileAndLink(
        join(realpathSync(folder), "config", ".env"),
        "shown",
        "/"
      )
    ).toEqual({ text: "OTHER=yes\n", linkedTo: real })
    // `config/../plain.env` is cleaned to `plain.env` before it is opened, so the link is never passed through.
    expect(
      readImportFileAndLink("config/../plain.env", "shown", folder)
    ).toEqual({ text: "A=1\n" })
    // From a folder below, `../plain.env`: a `..` holds no link of its own.
    mkdirSync(join(folder, "below"))
    expect(
      readImportFileAndLink("../plain.env", "shown", join(folder, "below"))
    ).toEqual({ text: "A=1\n" })
    // An absolute path whose folders hold no link names nothing.
    expect(
      readImportFileAndLink(
        join(realpathSync(folder), "plain.env"),
        "shown",
        "/"
      )
    ).toEqual({ text: "A=1\n" })
    // An absolute path through a link the system keeps (on macOS the temporary folders are under /var, a link to
    // /private/var) is named: the person typed that folder. A relative path from such a folder is not: `folder` is
    // one, and `plain.env` above was not named.
    const system = realpathSync(folder) !== folder
    expect(
      readImportFileAndLink(join(folder, "plain.env"), "shown", "/")
    ).toEqual(
      system
        ? { text: "A=1\n", linkedTo: realpathSync(join(folder, "plain.env")) }
        : { text: "A=1\n" }
    )
  })

  test("a name typed in another letter case than the disk keeps is no link, where the file system ignores case", () => {
    at("plain.env", "A=1\n")
    mkdirSync(join(folder, "Folder"))
    writeFileSync(join(folder, "Folder", "case.env"), "A=1\n")
    if (!existsSync(join(folder, "folder", "CASE.ENV"))) return
    // realpath gives the disk's own case (Folder/case.env); no name is compared as text, so nothing is named.
    expect(realpathSync(join(folder, "folder", "CASE.ENV"))).toBe(
      join(realpathSync(folder), "Folder", "case.env")
    )
    expect(readImportFileAndLink("folder/CASE.ENV", "shown", folder)).toEqual({
      text: "A=1\n",
    })
  })

  test("typedParts: where the path as typed starts, and its parts", () => {
    expect(typedParts("/a/b", "c/d")).toEqual({
      from: "/a/b",
      parts: ["c", "d"],
    })
    expect(typedParts("/a/b", "../c/d")).toEqual({
      from: "/a",
      parts: ["c", "d"],
    })
    expect(typedParts("/a/b", "c/../d")).toEqual({ from: "/a/b", parts: ["d"] })
    expect(typedParts("/a/b", "./c//d/")).toEqual({
      from: "/a/b",
      parts: ["c", "d"],
    })
    expect(typedParts("/a/b", "../../../x")).toEqual({
      from: "/",
      parts: ["x"],
    })
    expect(typedParts("/a/b", "/x/y")).toEqual({ from: "/", parts: ["x", "y"] })
    expect(typedParts("/a/b", "/x/../y")).toEqual({ from: "/", parts: ["y"] })
  })

  test("a link to something that is not a regular file is refused as before: a folder and a pipe are I20, a link to nothing I19", () => {
    const outside = tempDir("outside")
    const toFolder = join(folder, "to-folder.env")
    symlinkSync(outside, toFolder)
    expect(refused(toFolder)).toBe("shown is not a file.")
    const pipe = join(outside, "a-pipe")
    expect(Bun.spawnSync(["mkfifo", pipe]).exitCode).toBe(0)
    const toPipe = join(folder, "to-pipe.env")
    symlinkSync(pipe, toPipe)
    expect(refused(toPipe)).toBe("shown is not a file.")
    const toNothing = join(folder, "to-nothing.env")
    symlinkSync(join(outside, "nothing-here"), toNothing)
    expect(refused(toNothing)).toBe("No file at shown.")
  })

  test("a path that no longer names the file opened gives no name: whereLinkLeads refuses it, for a link and for a file", () => {
    const a = at("first.env", "A=1\n")
    const b = at("second.env", "B=2\n")
    const opened = (path: string) => {
      const fd = openSync(path, "r")
      try {
        return fstatSync(fd, { bigint: true })
      } finally {
        closeSync(fd)
      }
    }
    const link = join(folder, "swapped.env")
    symlinkSync(a, link)
    expect(whereLinkLeads(folder, "swapped.env", opened(a))).toBe(
      realpathSync(a)
    )
    expect(whereLinkLeads(folder, "first.env", opened(a))).toBeUndefined()
    // The link now leads to the second file, while the first is the one open: no name is given.
    expect(() => whereLinkLeads(folder, "swapped.env", opened(b))).toThrow(
      "The link leads to another file than the one opened."
    )
    // The path is now another regular file than the one open.
    expect(() => whereLinkLeads(folder, "second.env", opened(a))).toThrow(
      "The path names another file than the one opened."
    )
    // A folder link that now leads elsewhere: the same.
    symlinkSync(folder, join(folder, "here"))
    expect(whereLinkLeads(folder, "here/first.env", opened(a))).toBe(
      realpathSync(a)
    )
    expect(() => whereLinkLeads(folder, "here/second.env", opened(a))).toThrow(
      "The link leads to another file than the one opened."
    )
  })

  test("a link changed over and over while it is read: each read names the file whose text it gives, or stops as unreadable", async () => {
    const a = at("race-a.env", "WHICH=a\n")
    const b = at("race-b.env", "WHICH=b\n")
    const link = join(folder, "race.env")
    symlinkSync(a, link)
    // Another process points the link at one file, then the other, each time by renaming a new link over it.
    const swapper = Bun.spawn(
      [
        process.execPath,
        "-e",
        `const { symlinkSync, renameSync } = require("node:fs"); const [a, b, link] = process.argv.slice(1); const end = Date.now() + 1500; for (let i = 0; Date.now() < end; i++) { const next = link + ".next"; symlinkSync(i % 2 ? a : b, next); renameSync(next, link) }`,
        a,
        b,
        link,
      ],
      { stdout: "ignore", stderr: "ignore" }
    )
    const named = {
      [realpathSync(a)]: "WHICH=a\n",
      [realpathSync(b)]: "WHICH=b\n",
    }
    const outcomes = new Set<string>()
    const started = Date.now()
    while (Date.now() - started < 1000) {
      try {
        const read = readImportFileAndLink("race.env", "race.env", folder)
        expect(read.linkedTo).toBeDefined()
        expect(named[read.linkedTo!]).toBe(read.text)
        outcomes.add("named")
      } catch (error) {
        expect((error as Error).message).toBe("race.env could not be read.")
        outcomes.add("unreadable")
      }
      await Bun.sleep(0)
    }
    await swapper.exited
    expect(outcomes.has("named")).toBe(true)
  }, 10_000)

  test("the folder's own zekno.json is not a file of values: line 1 is named", async () => {
    const m = await ready()
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    const failure = stops(
      readImportFile(join(m.project, "zekno.json"), "zekno.json")
    )
    expect(failure).toEqual({ line: 1, reason: "not_entry" })
    expect(importLineSentence("zekno.json", failure)).toBe(
      "zekno.json, line 1: this is not a NAME=value line. Nothing was stored."
    )
  }, 30_000)
})
