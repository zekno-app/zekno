/**
 * The names a build is never given, and the `# syntax=` line
 * (specs/016-build-from-source, contracts/core.md CO6; FR-025, FR-036,
 * FR-036b, FR-037b). zekno's summary and reader and the runner use these same
 * functions, so zekno never signs a name or a line the runner refuses.
 */
import { describe, expect, test } from "bun:test"

import {
  isCredentialName,
  isNeverGivenArg,
  isSyntaxLine,
  SYNTAX_LINE,
  syntaxLinesOf,
} from "../../src/deploy/build-names"

const BUILDERS = ["dockerfile", "railpack"] as const

/** Today's reserved names: one of each exact name, prefix and suffix. */
const RESERVED = [
  "PATH",
  "HOME",
  "TMPDIR",
  "XDG_RUNTIME_DIR",
  "GODEBUG",
  "DOCKER_HOST",
  "COMPOSE_PROJECT_NAME",
  "BUILDKIT_SYNTAX",
  "BUILDX_BUILDER",
  "LD_PRELOAD",
  "DYLD_INSERT_LIBRARIES",
  "SSL_CERT_FILE",
  "HTTP_PROXY",
  "NO_PROXY",
]

/** The names the builder reads as its own. */
const BUILDER_OWN = [
  "SOURCE_DATE_EPOCH",
  "TARGETPLATFORM",
  "TARGETOS",
  "TARGETARCH",
  "TARGETVARIANT",
  "BUILDPLATFORM",
  "BUILDOS",
  "BUILDARCH",
  "BUILDVARIANT",
]

/** The credential names: never a build secret, never a Railpack build's argument. */
const CREDENTIALS = [
  "GIT_AUTH_TOKEN",
  "GIT_AUTH_HEADER",
  "HTTP_AUTH_TOKEN_github.com",
  "HTTP_AUTH_TOKEN_GITHUB_COM",
  "HTTP_AUTH_HEADER_GITHUB_COM",
  "HTTP_AUTH_TOKEN_",
]

/** Names close to the ones above that stay allowed. */
const NEAR = [
  "TARGETARCHS",
  "HTTP_AUTH_TOKEN",
  "HTTP_AUTH_HEADER",
  "MY_PATH",
  "PATHS",
  "MY_TARGETOS",
  "SOURCE_DATE",
  "GIT_AUTH_TOKENS",
  "MY_GIT_AUTH_TOKEN",
  "PROXY",
  "NODE_ENV",
  "API_URL",
]

/**
 * Names Railpack and mise read as instructions to themselves (pick 3 of
 * 2026-12-01, T224 in the safe direction): every name starting `RAILPACK_`
 * or `MISE_`, the bare prefixes among them; and every name starting `XDG_`,
 * which tells mise where its own configuration is (security review part 3,
 * S3-3, the same safe direction).
 */
const RAILPACK_OWN = [
  "RAILPACK_X",
  "RAILPACK_BUILD_CMD",
  "RAILPACK_START_CMD",
  "RAILPACK_PACKAGES",
  "RAILPACK_",
  "MISE_ENV",
  "MISE_X",
  "MISE_DATA_DIR",
  "MISE_",
  "XDG_CONFIG_HOME",
  "XDG_DATA_HOME",
  "XDG_STATE_HOME",
  "XDG_CACHE_HOME",
  "XDG_",
]

/** Names close to those that stay allowed for both builders. */
const RAILPACK_NEAR = [
  "RAILPACK",
  "MISE",
  "RAILPACKX",
  "RAILPACKS_X",
  "MISEX",
  "MISES_X",
  "MY_RAILPACK_X",
  "MY_MISE_ENV",
  "_RAILPACK_X",
  "_MISE_ENV",
  "RAIL_PACK_X",
  "XDG",
  "MY_XDG_CONFIG_HOME",
  "XDGCONFIG",
]

/** Every letter's case flipped in turn, starting with upper. */
const mixed = (name: string) =>
  [...name]
    .map((letter, index) =>
      index % 2 === 0 ? letter.toUpperCase() : letter.toLowerCase()
    )
    .join("")

const cases = (name: string) => [
  name.toUpperCase(),
  name.toLowerCase(),
  mixed(name),
  mixed(name.toLowerCase()).replace(/^./, (first) => first.toLowerCase()),
]

describe("the names a build is never given (CO6)", () => {
  test("today's reserved names, in any case, for both builders", () => {
    const wrong: string[] = []
    for (const name of RESERVED)
      for (const spelled of cases(name))
        for (const builder of BUILDERS)
          if (!isNeverGivenArg(spelled, builder))
            wrong.push(`${builder} ${spelled}`)
    expect(wrong).toEqual([])
  })

  test("the names the builder reads as its own, in any case, for both builders", () => {
    const wrong: string[] = []
    for (const name of BUILDER_OWN)
      for (const spelled of cases(name))
        for (const builder of BUILDERS)
          if (!isNeverGivenArg(spelled, builder))
            wrong.push(`${builder} ${spelled}`)
    expect(wrong).toEqual([])
  })

  test("credential names, in any case: never a Railpack build's argument, allowed as a Dockerfile build's", () => {
    const wrong: string[] = []
    for (const name of CREDENTIALS)
      for (const spelled of cases(name)) {
        if (!isCredentialName(spelled)) wrong.push(`credential ${spelled}`)
        if (!isNeverGivenArg(spelled, "railpack"))
          wrong.push(`railpack ${spelled}`)
        if (isNeverGivenArg(spelled, "dockerfile"))
          wrong.push(`dockerfile ${spelled}`)
      }
    expect(wrong).toEqual([])
    expect(isNeverGivenArg("GIT_AUTH_TOKEN", "dockerfile")).toBe(false)
    expect(isNeverGivenArg("GIT_AUTH_TOKEN", "railpack")).toBe(true)
  })

  test("only the credential names are credential names", () => {
    for (const name of [...RESERVED, ...BUILDER_OWN, ...NEAR])
      for (const spelled of cases(name))
        expect([spelled, isCredentialName(spelled)]).toEqual([spelled, false])
  })

  test("near names stay allowed, in any case, for both builders", () => {
    const wrong: string[] = []
    for (const name of NEAR)
      for (const spelled of cases(name))
        for (const builder of BUILDERS)
          if (isNeverGivenArg(spelled, builder))
            wrong.push(`${builder} ${spelled}`)
    expect(wrong).toEqual([])
  })

  test("RAILPACK_ and MISE_ names, in any case: never a Railpack build's argument, allowed as a Dockerfile build's (pick 3)", () => {
    // R7 (2026-12-01) did not look at these names; Railpack and mise reading
    // them as instructions is remembered, not shown, so the safe direction.
    const wrong: string[] = []
    for (const name of RAILPACK_OWN)
      for (const spelled of cases(name)) {
        if (!isNeverGivenArg(spelled, "railpack"))
          wrong.push(`railpack ${spelled}`)
        if (isNeverGivenArg(spelled, "dockerfile"))
          wrong.push(`dockerfile ${spelled}`)
        if (isCredentialName(spelled)) wrong.push(`credential ${spelled}`)
      }
    expect(wrong).toEqual([])
    // The four CO19 names, as written there.
    for (const name of ["RAILPACK_X", "railpack_x", "MISE_ENV", "Mise_x"])
      expect([
        name,
        isNeverGivenArg(name, "railpack"),
        isNeverGivenArg(name, "dockerfile"),
      ]).toEqual([name, true, false])
  })

  test("names near RAILPACK_ and MISE_ stay allowed, in any case, for both builders", () => {
    const wrong: string[] = []
    for (const name of RAILPACK_NEAR)
      for (const spelled of cases(name))
        for (const builder of BUILDERS)
          if (isNeverGivenArg(spelled, builder))
            wrong.push(`${builder} ${spelled}`)
    expect(wrong).toEqual([])
  })

  test("Railpack's own arguments hold a hyphen, which no variable name can", () => {
    for (const name of ["cache-key", "secrets-hash"])
      expect(/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)).toBe(false)
  })
})

describe("the # syntax= line (CO6, FR-025)", () => {
  test("the pattern takes both comment forms BuildKit reads, with no global flag to carry a position", () => {
    expect(SYNTAX_LINE.source).toBe("^\\s*(?:#|\\/\\/)\\s*syntax\\s*=")
    expect(SYNTAX_LINE.flags).toBe("i")
  })

  test("a syntax line, however it is spaced or spelled", () => {
    for (const line of [
      "# syntax=docker/dockerfile:1",
      "#syntax=x",
      "  #  SYNTAX = x",
      "\t# syntax=x",
      "#\tsyntax\t=x",
      "﻿# syntax=docker/dockerfile:1",
      "﻿#syntax=x",
      "# Syntax=x\r",
    ])
      expect([line, isSyntaxLine(line)]).toEqual([line, true])
  })

  test("the c-style form BuildKit reads when it finds no # form: // syntax=", () => {
    for (const line of [
      "//syntax=attacker.example/frontend",
      "// syntax = attacker.example/frontend",
      "  //\tSYNTAX=x",
      "﻿//syntax=x",
      "// Syntax=docker/dockerfile:1\r",
    ])
      expect([line, isSyntaxLine(line)]).toEqual([line, true])
  })

  test("lines that are not one", () => {
    for (const line of [
      "# syntaxes=x",
      "# check=x",
      "## syntax=x",
      "/// syntax=x",
      "/ syntax=x",
      "// check=x",
      "RUN echo # syntax=x",
      "RUN echo // syntax=x",
      "# escape=`",
      "# syntax",
      "# the syntax=x",
      "FROM node:22",
      "",
    ])
      expect([line, isSyntaxLine(line)]).toEqual([line, false])
  })

  test("found in a Dockerfile split on \\n, with \\n or \\r\\n line ends, before and after its first instruction", () => {
    const before = [
      "# syntax=docker/dockerfile:1",
      "FROM node:22",
      "RUN npm ci",
    ]
    const after = [
      "# a comment",
      "FROM node:22",
      "  # SYNTAX = docker/dockerfile:1.7",
      "RUN npm ci",
    ]
    const none = ["# check=skip=all", "FROM node:22", "RUN echo # syntax=x"]
    for (const end of ["\n", "\r\n"]) {
      const lines = (text: string[]) => text.join(end).split("\n")
      expect(lines(before).some(isSyntaxLine)).toBe(true)
      expect(lines(after).some(isSyntaxLine)).toBe(true)
      expect(lines(none).some(isSyntaxLine)).toBe(false)
      expect(lines(after).findIndex(isSyntaxLine)).toBe(2)
    }
  })
})

describe("syntaxLinesOf: every form BuildKit's DetectSyntax reads (CO6)", () => {
  test("each line form, wherever it stands, from 1", () => {
    expect(syntaxLinesOf("# syntax=x\nFROM scratch\n")).toEqual([1])
    expect(
      syntaxLinesOf("//syntax=attacker.example/frontend\nFROM scratch\n")
    ).toEqual([1])
    expect(
      syntaxLinesOf("FROM scratch\r\n// syntax = x\r\n# syntax=y\r\n")
    ).toEqual([2, 3])
    expect(syntaxLinesOf("FROM scratch\nRUN true\n")).toEqual([])
  })

  test("a whole file that is a JSON object, after a byte order mark and a #! line, as BuildKit drops them", () => {
    expect(syntaxLinesOf('{"syntax":"attacker.example/frontend"}\n')).toEqual([
      1,
    ])
    expect(
      syntaxLinesOf('#!/bin/sh\n{"syntax":"attacker.example/frontend"}\n')
    ).toEqual([2])
    expect(syntaxLinesOf('﻿{"syntax": "x"}')).toEqual([1])
    expect(syntaxLinesOf('﻿#!/bin/sh\n \t\r\n\n  {"syntax": "x"}')).toEqual([4])
    // Whatever the object holds: no instruction starts with `{`.
    expect(syntaxLinesOf('{"other": "x"}')).toEqual([1])
    expect(syntaxLinesOf("{")).toEqual([1])
  })

  test("not the object form: a #! line alone, a #! line not first, an instruction first, a second byte order mark", () => {
    expect(syntaxLinesOf("#!/bin/sh")).toEqual([])
    expect(syntaxLinesOf('  #!/bin/sh\n{"syntax":"x"}')).toEqual([])
    expect(syntaxLinesOf('FROM scratch\n{"syntax":"x"}\n')).toEqual([])
    expect(syntaxLinesOf('﻿﻿{"syntax":"x"}')).toEqual([])
    expect(syntaxLinesOf("")).toEqual([])
  })

  test("both kinds in one file, in the order of their lines", () => {
    expect(syntaxLinesOf('#!/bin/sh\n{"syntax":"x"}\n// syntax=y\n')).toEqual([
      2, 3,
    ])
    expect(syntaxLinesOf('# syntax=x\n{"syntax":"y"}')).toEqual([1])
  })
})
