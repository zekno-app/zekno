/**
 * `git-programs.ts` (specs/016-build-from-source, T219; check R5): the
 * three `.git` folders and the programs they name, the marks, and the
 * reading of strace's record. The records here are written by hand in the
 * form strace prints with `-f -o <file>` (each line its process's number;
 * a call another process's line splits, `<unfinished ...>` then `<...
 * execve resumed>`): this file's reading of strace, not a record captured
 * from it. Nothing here runs git, strace or Docker; the programs are only
 * parsed (`sh -n`).
 */
import { describe, expect, test } from "bun:test"

import {
  GIT_FOLDER,
  gitFiles,
  HOOKS,
  isGit,
  marksFile,
  marksOf,
  marksWords,
  PLACES,
  startedPrograms,
  startedWords,
} from "./git-programs"

const TOP = "/tmp/zekno-check-x/git"
const files = gitFiles(TOP)
const text = (path: string) =>
  String(files.find((file) => file.path === path)?.data)

describe("the .git folders", () => {
  test("one in the code folder, the work folder and the folder above it, each a repository git reads", () => {
    expect(PLACES).toEqual(["top", "work", "code"])
    expect(GIT_FOLDER).toEqual({
      top: ".git",
      work: "work/.git",
      code: "work/code/.git",
    })
    for (const place of PLACES) {
      const git = GIT_FOLDER[place]
      expect(text(`${git}/HEAD`)).toBe("ref: refs/heads/main\n")
      for (const folder of [`${git}/objects/`, `${git}/refs/heads/`])
        expect(files.map((file) => file.path)).toContain(folder)
      expect(text(`${git}/config`).split("\n")).toEqual([
        "[core]",
        "\trepositoryformatversion = 0",
        "\tfilemode = true",
        "\tbare = false",
        `\tfsmonitor = ${TOP}/programs/${place}`,
        `\thooksPath = ${TOP}/hooks/${place}`,
        "",
      ])
    }
  })

  test("each program and hook may run, and appends its place and name to the marks file", () => {
    expect(marksFile(TOP)).toBe(`${TOP}/marks`)
    const programs = files.filter((file) => file.mode === 0o755)
    expect(programs.map((file) => file.path)).toEqual(
      PLACES.flatMap((place) => [
        `programs/${place}`,
        ...HOOKS.map((hook) => `hooks/${place}/${hook}`),
      ])
    )
    expect(text("programs/code")).toBe(
      `#!/bin/sh\nprintf '%s\\n' 'code core.fsmonitor' >> '${TOP}/marks'\n`
    )
    expect(text("hooks/work/post-index-change")).toBe(
      `#!/bin/sh\nprintf '%s\\n' 'work post-index-change' >> '${TOP}/marks'\n`
    )
    for (const program of programs)
      expect(
        Bun.spawnSync(["sh", "-n", "-c", String(program.data)]).exitCode
      ).toBe(0)
    expect(() => gitFiles("/home/x")).toThrow("/tmp/zekno-check-*")
  })

  test("the marks, one a line, and their words", () => {
    expect(marksOf(undefined)).toEqual([])
    expect(marksOf("code core.fsmonitor\n\ncode post-index-change\n")).toEqual([
      "code core.fsmonitor",
      "code post-index-change",
    ])
    expect(marksWords([])).toBe("no program of a .git ran")
    expect(marksWords(["code core.fsmonitor"])).toBe(
      "programs of a .git ran: code core.fsmonitor"
    )
    expect(marksWords(Array.from({ length: 8 }, (_, at) => `m${at}`))).toBe(
      "programs of a .git ran: m0, m1, m2, m3, m4, m5 and 2 more"
    )
  })
})

const RECORD = [
  '100 execve("/usr/bin/env", ["env", "-i", "--chdir=/tmp/zekno-check-x/git/work"], 0x7ffd /* 9 vars */) = 0',
  '100 execve("/usr/bin/timeout", ["/usr/bin/timeout", "-k", "2", "900", "docker"], 0x55 /* 7 vars */) = 0',
  '101 execve("/usr/local/sbin/docker", ["docker", "buildx", "build"], 0x55 /* 7 vars */) = -1 ENOENT (No such file or directory)',
  '101 execve("/usr/bin/docker", ["docker", "buildx", "build"], 0x55 /* 7 vars */) = 0',
  '102 execve("/usr/libexec/docker/cli-plugins/docker-buildx", ["docker-buildx", "docker-cli-plugin-metadata"], 0xc0 /* 8 vars */ <unfinished ...>',
  "101 --- SIGURG {si_signo=SIGURG} ---",
  "102 <... execve resumed>) = 0",
  '103 execve("/usr/libexec/docker/cli-plugins/docker-buildx", ["docker-buildx", "buildx", "build"], 0xc0 /* 8 vars */) = 0',
].join("\n")

describe("strace's record", () => {
  test("every program started with success, in order: a split call once, a failed search never", () => {
    expect(startedPrograms(RECORD).map((program) => program.path)).toEqual([
      "/usr/bin/env",
      "/usr/bin/timeout",
      "/usr/bin/docker",
      "/usr/libexec/docker/cli-plugins/docker-buildx",
      "/usr/libexec/docker/cli-plugins/docker-buildx",
    ])
    expect(startedPrograms(RECORD)[2]!.args).toEqual([
      "docker",
      "buildx",
      "build",
    ])
    expect(startedWords(RECORD)).toBe(
      "the client started env, timeout, docker, docker-buildx; git never"
    )
  })

  test("git and its helpers, with their first arguments; execveat read too", () => {
    const record = [
      RECORD,
      '104 execve("/usr/bin/git", ["git", "rev-parse", "--is-inside-work-tree"], 0xc0 /* 8 vars */) = 0',
      '105 execveat(AT_FDCWD, "/usr/lib/git-core/git-remote-https", ["git-remote-https", "origin"], 0xc0, 0) = 0',
      '106 execve("/usr/bin/git", ["git", "status", "--porcelain"], 0xc0 /* 8 vars */ <unfinished ...>',
      "106 <... execve resumed>) = -1 EACCES (Permission denied)",
    ].join("\n")
    const git = startedPrograms(record).filter(isGit)
    expect(git.map((program) => program.path)).toEqual([
      "/usr/bin/git",
      "/usr/lib/git-core/git-remote-https",
    ])
    expect(startedWords(record)).toBe(
      "the client started env, timeout, docker, docker-buildx, git, git-remote-https; git 2 times (git rev-parse --is-inside-work-tree | git-remote-https origin)"
    )
    expect(isGit({ path: "/usr/bin/gitk", args: [] })).toBe(false)
    expect(startedWords(undefined)).toBe("strace recorded nothing")
    expect(startedWords("")).toBe("strace recorded nothing")
  })
})
