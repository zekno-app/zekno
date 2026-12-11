/**
 * The findings of the review of the CLI's plumbing: sessions, transport,
 * text cleaning and operations (specs/004-cli-app/security-review.md, C7 to
 * C10). Each test fails on the CLI as it was before its fix.
 *
 * This file: C9 and C10. C7 and C8 are in plumbing.test.tsx.
 */
import { describe, expect, test } from "bun:test"

import { sanitize } from "../../src/server/sanitize"
import { ready } from "../support/helpers"

describe("a stored SSH target or member name is held to its pattern when the profile is read (C9)", () => {
  test("an escape sequence in a stored destination or runner path makes the profile damaged, and nothing is printed", async () => {
    for (const target of [
      { destination: "x\x1b]8;;https://evil\x07y", runnerPath: "zekno-runner" },
      { destination: "me@host", runnerPath: "zekno-runner\x1b[2J" },
      { destination: "-oProxyCommand=evil", runnerPath: "zekno-runner" },
      { destination: "me@host", runnerPath: "zekno-runner; evil" },
    ]) {
      const m = await ready()
      m.tamper("profile.json", (profile) => ({
        ...profile,
        servers: profile.servers.map((server: object) => ({
          ...server,
          target: { kind: "ssh", ...target },
        })),
      }))
      m.out.length = 0
      expect(await m.zekno("server", "ls")).toBe(1)
      expect(m.lastErr()).toContain("is damaged")
      expect(m.out).toEqual([])
    }
  })

  test("a member name with a control, format or separator character, or space at its ends, makes the profile damaged", async () => {
    for (const memberName of [
      "\x1b]52;c;aGVsbG8=\x07Ada",
      "Ada\x1b[2J",
      "Ada\u202e",
      "A\u200bda",
      "Ada\u2028",
      " Ada",
      "a".repeat(65),
      "",
    ]) {
      const m = await ready()
      m.tamper("profile.json", (profile) => ({ ...profile, memberName }))
      expect(await m.zekno("server", "ls")).toBe(1)
      expect(m.lastErr()).toContain("is damaged")
    }
  })

  test("names and targets zekno itself writes are read back as before", async () => {
    const m = await ready()
    for (const memberName of [
      "Ada Lovelace",
      "Zoë",
      "日本 太郎",
      "a".repeat(64),
    ]) {
      m.tamper("profile.json", (profile) => ({
        ...profile,
        memberName,
        servers: profile.servers.map((server: object) => ({
          ...server,
          target: {
            kind: "ssh",
            destination: "deploy@10.0.0.4",
            runnerPath: "/usr/local/bin/zekno-runner",
          },
        })),
      }))
      m.out.length = 0
      expect(await m.zekno("server", "ls")).toBe(0)
      expect(m.out).toEqual([
        expect.stringMatching(/^dev\tdeploy@10\.0\.0\.4\tsrv_[0-9a-f]{32}$/),
      ])
    }
  })
})

describe("characters drawn as nothing are removed (C10)", () => {
  const ignorable = /\p{Default_Ignorable_Code_Point}/u

  test("Hangul fillers, the grapheme joiner, variation selectors and unassigned ignorable code points are removed", () => {
    for (const hidden of [
      "\u115f",
      "\u1160",
      "\u3164",
      "\uffa0",
      "\u034f",
      "\u17b4",
      "\u17b5",
      "\u180b",
      "\u180c",
      "\u180d",
      "\u180f",
      "\ufe00",
      "\ufe0d",
      "\u{e0100}",
      "\u{e01ef}",
      "\u2065",
      "\ufff0",
      "\ufff8",
      "\u{e0000}",
      "\u{e0fff}",
    ]) {
      expect(sanitize(`a${hidden}b`)).toBe("ab")
    }
    expect(sanitize("\u3164\u3164\u3164")).toBe("")
  })

  test("the two selectors that choose an emoji's form are kept, so emoji keep their form", () => {
    for (const text of ["❤️", "☺︎", "#️⃣", "✔️ done", "🚀 deployed ✅ 👍🏽 🇳🇱 ❤️"])
      expect(sanitize(text)).toBe(text)
  })

  test("any input gives text with nothing drawn as nothing but those two, and cleaning it again changes nothing", () => {
    let seed = 20261114
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31
      return seed / 2 ** 31
    }
    const pieces = [
      "\x1b",
      "[",
      "]",
      "\x07",
      "\x9b",
      "\u3164",
      "\u115f",
      "\u034f",
      "\u180b",
      "\ufe00",
      "\ufe0f",
      "\ufe0e",
      "\u2065",
      "\u{e0100}",
      "\u200d",
      "a",
      "é",
      "🚀",
      "❤",
      " ",
    ]
    for (let round = 0; round < 5000; round++) {
      let text = ""
      const length = Math.floor(random() * 30)
      for (let index = 0; index < length; index++)
        text += pieces[Math.floor(random() * pieces.length)]
      const cleaned = sanitize(text)
      expect(ignorable.test(cleaned.replace(/[\ufe0e\ufe0f]/gu, ""))).toBe(
        false
      )
      expect(sanitize(cleaned)).toBe(cleaned)
    }
  })
})
