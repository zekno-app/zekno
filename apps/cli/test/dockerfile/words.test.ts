/**
 * The words of what zekno finds in a Dockerfile before signing
 * (specs/016-build-from-source, design/lines.md parts B and C; tasks T141,
 * T142): B14's warning and the stops C10 to C16 and C18, each written with
 * lines.md's example values (`web`, `node:22-slim`, `API_URL`, `shop`) and
 * pinned word for word against its row, read from lines.md itself
 * (test/support/build-rows.ts). Each stop's first sentence fits one line of
 * 100 columns beside its mark. B15's refusal (T154; plan item 11 (a), as
 * check L2 settled it on 2026-11-28) is pinned the same way, and its warning,
 * item 11 (c)'s form, is said nowhere.
 */
import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import { LIMITS } from "@workspace/core"

import {
  B14,
  B15,
  C10,
  C11,
  C12,
  C13,
  C14,
  C15,
  C16,
  C18,
} from "../../src/dockerfile/words"
import { exitStatusOf, lineText } from "../../src/shared/build-lines"
import { pins, pinsRefusal } from "../support/build-rows"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"

describe("B14: a base image named without a digest (T141)", () => {
  test("the warning after its mark, then its dim line", () => {
    const { text, dim } = B14({
      id: "B14",
      service: "web",
      image: "node:22-slim",
    })
    pins("B14", `! ${text}`)
    pins("B14", dim)
  })
})

describe("C10 to C16 and C18 (T142)", () => {
  test("each stop, word for word, its first sentence on one line, ending Nothing was signed.", () => {
    const stops: [string, string][] = [
      ["C10", C10({ id: "C10", service: "web", image: "zekno.invalid/blog" })],
      [
        "C11",
        C11({
          id: "C11",
          service: "web",
          instruction: "FROM ${BASE}",
          line: 1,
          variable: "BASE",
        }),
      ],
      [
        "C12",
        C12({
          id: "C12",
          service: "web",
          url: "https://example.com/tool.tar.gz",
          line: 12,
        }),
      ],
      [
        "C13",
        C13({
          id: "C13",
          service: "web",
          url: "http://10.0.0.5/setup.sh",
          line: 12,
        }),
      ],
      [
        "C14",
        C14({ id: "C14", service: "web", count: 33 }, LIMITS.argsPerBuild),
      ],
      [
        "C15",
        C15(
          { id: "C15", service: "web", name: "API_URL", bytes: 5120 },
          LIMITS.argValueBytes
        ),
      ],
      [
        "C16",
        C16(
          { id: "C16", app: "shop", bytes: 71_680 },
          LIMITS.argBytesPerDeploy
        ),
      ],
      [
        "C18",
        C18({
          id: "C18",
          service: "web",
          stage: "release",
          stages: ["deps", "build", "runner"],
        }),
      ],
    ]
    for (const [id, said] of stops) {
      pinsRefusal(id, said)
      fitsOneLine(said)
      keepsTheHabits(said)
      expect(said.endsWith("Nothing was signed.")).toBe(true)
    }
  })

  test("the bounds are core's, as lineText fills them in", () => {
    expect(lineText({ id: "C14", service: "web", count: 33 })).toBe(
      C14({ id: "C14", service: "web", count: 33 }, 32)
    )
    expect(
      lineText({ id: "C15", service: "web", name: "API_URL", bytes: 5120 })
    ).toContain("over the 4,096 bytes")
    expect(lineText({ id: "C16", app: "shop", bytes: 71_680 })).toContain(
      "over the 65,536 a deploy"
    )
  })

  test("C11 with no variable to give a default, and C18 with no stage named, keep their first sentence; their advice is their forms of 2026-11-29 (test/dockerfile/words-forms.test.ts)", () => {
    expect(
      C11({
        id: "C11",
        service: "web",
        instruction: "FROM $(echo x)",
        line: 3,
        variable: null,
      })
    ).toBe(
      "The Dockerfile of web names an image zekno cannot work out: FROM $(echo x) on line 3. Write the image's whole name in that line, such as node:22-slim, then deploy again. Nothing was signed."
    )
    expect(
      C18({ id: "C18", service: "web", stage: "release", stages: [] })
    ).toBe(
      "The Dockerfile of web has no stage named release. None of its stages has a name. Name one with AS in its FROM line, or remove the setting with `zekno settings unset web.stage`. Nothing was signed."
    )
  })

  test("B15's refusal of a `# syntax=` line (T154): word for word, its first sentence on one line, exit status 1", () => {
    const said = B15({ id: "B15", service: "web", line: 1, server: "prod-1" })
    pinsRefusal("B15", said)
    fitsOneLine(said)
    keepsTheHabits(said)
    expect(said).toEndWith("Nothing was signed.")
    expect(
      lineText({ id: "B15", service: "web", line: 1, server: "prod-1" })
    ).toBe(said)
    expect(exitStatusOf("B15")).toBe(1)
  })

  test("B15's warning, the form of item 11 (c), is said nowhere in the CLI's code (T151)", () => {
    const words = [
      "ignores the # syntax= line",
      "It reads the file with the Dockerfile version built into its Docker.",
    ]
    const src = join(import.meta.dir, "../../src")
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name)
        return statSync(path).isDirectory() ? files(path) : [path]
      })
    for (const file of files(src))
      for (const word of words)
        expect({
          file,
          word,
          found: readFileSync(file, "utf8").includes(word),
        }).toEqual({ file, word, found: false })
  })
})
