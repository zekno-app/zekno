/**
 * The question for a build secret at a terminal (specs/016-build-from-source,
 * step 1b; design/lines.md H4 to H6; board `BuildSecrets`, "The first deploy
 * after it is named" and "No to the question"; tasks T203): H4 bold first,
 * then what it means, then `(y/N)`, going on under its words at 100
 * columns; under it H4a for each base image named without a digest, in the
 * text colour, then H5 dim, both set in by two, while it is asked and once
 * it is answered or left. No, Esc or Ctrl-C then say B25's forms (H6), as
 * every question of a deploy does. Drawn on a stand-in terminal from keys,
 * and in colour in a process of its own (test/support/colour.ts).
 */
import { describe, expect, test } from "bun:test"
import { join } from "node:path"

import { Left, NOTHING_DONE } from "../../../src/cli/errors"
import { NOTHING_MORE } from "../../../src/asking/first-deploy"
import type { LineOf } from "../../../src/shared/build-lines"
import { secretBlock } from "../../../src/shared/build-words"
import { questionPieces } from "../../../src/ui/ink/questions"
import { yesOrNoPieces } from "../../../src/ui/ink/yes-or-no"
import { drawnInColour, wordRuns } from "../../support/colour"
import { shows, terminal } from "../../support/terminal"

const ESC = "\x1b"
const CTRL_C = "\x03"

/** H4 for `web` and NPM_TOKEN, the build starting from node:22-slim by tag: lines.md's example. */
const H4_LINE: LineOf<"H4"> = {
  id: "H4",
  service: "web",
  secret: "NPM_TOKEN",
  images: ["node:22-slim"],
}

/** The question's two lines at 100 columns, then its block, as the board draws them. */
const ASKED = [
  "? Give NPM_TOKEN to the build of web? A build that reads a secret and reaches the internet can send",
  "  it anywhere, and no signature prevents it. (y/N)",
] as const
const BLOCK = [
  "  It starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN during the build.",
  "  zekno asks once on this machine for each secret, service, app and server.",
] as const

/** H4 asked on `t` as a deploy asks it (asking/build-yes.ts): with its block, Esc and Ctrl-C leaving. */
function ask(t: ReturnType<typeof terminal>, line = H4_LINE) {
  const { question, under } = secretBlock(line)
  return t.ui.confirm(question, NOTHING_DONE, { leave: true, under })
}

describe("H4 at a terminal 100 columns wide (board `BuildSecrets`)", () => {
  test("while asked: the question on two lines, then H4a and H5 set in by two", async () => {
    const t = terminal(100, 30)
    const asked = ask(t)
    await shows(t, BLOCK[1])
    expect(t.lines()).toEqual([...ASKED, ...BLOCK])
    t.keys("y")
    expect(await asked).toBe(true)
    await t.ui.close()
  })

  test("y: the question keeps its answer, and its block stays under it", async () => {
    const t = terminal(100, 30)
    const asked = ask(t)
    await shows(t, BLOCK[1])
    t.keys("y")
    expect(await asked).toBe(true)
    await shows(t, `${ASKED[1]} yes`)
    expect(t.lines()).toEqual([ASKED[0], `${ASKED[1]} yes`, ...BLOCK])
    await t.ui.close()
  })

  test("H6: no, and the run's `✖ Nothing was done.` under the block; once the run made something, B25's other form", async () => {
    for (const refusal of [NOTHING_DONE, NOTHING_MORE]) {
      const t = terminal(100, 30)
      const asked = ask(t)
      await shows(t, BLOCK[1])
      t.keys("n")
      expect(await asked).toBe(false)
      t.ui.error(refusal)
      await shows(t, `✖ ${refusal.split(". ")[0]!.replace(/\.$/, "")}.`)
      const lines = t.lines()
      expect(lines.slice(0, 4)).toEqual([ASKED[0], `${ASKED[1]} no`, ...BLOCK])
      expect(lines[4]).toStartWith("✖ Nothing")
      await t.ui.close()
    }
  })

  test("Esc or Ctrl-C leave it: its line as it was drawn, its block under it", async () => {
    for (const key of [ESC, CTRL_C]) {
      const t = terminal(100, 30)
      const asked = ask(t)
      await shows(t, BLOCK[1])
      t.keys(key)
      expect(asked).rejects.toBeInstanceOf(Left)
      await asked.catch(() => {})
      await Bun.sleep(60)
      expect(t.lines()).toEqual([...ASKED, ...BLOCK])
      await t.ui.close()
    }
  })

  test("one H4a for each base image named without a digest; with none, H5 alone", async () => {
    const t = terminal(100, 30)
    const asked = ask(t, { ...H4_LINE, images: ["node:22-slim", "alpine:3"] })
    await shows(t, BLOCK[1])
    expect(t.lines()).toEqual([
      ...ASKED,
      BLOCK[0],
      "  It starts from alpine:3 by tag: whoever controls that tag can read NPM_TOKEN during the build.",
      BLOCK[1],
    ])
    t.keys("y")
    await asked
    await t.ui.close()
    const none = terminal(100, 30)
    const pinned = ask(none, { ...H4_LINE, images: [] })
    await shows(none, BLOCK[1])
    expect(none.lines()).toEqual([...ASKED, BLOCK[1]])
    none.keys("y")
    await pinned
    await none.ui.close()
  })

  test("S2-1: after H4a's lines for the bases, H4a (a) for each image a step copies from or mounts by tag, then H5", async () => {
    const t = terminal(100, 30)
    const asked = ask(t, {
      ...H4_LINE,
      taken: [
        { image: "ghcr.io/acme/tools:1.0", use: "copy" },
        { image: "ghcr.io/acme/helper:1", use: "mount" },
      ],
    })
    await shows(t, BLOCK[1])
    expect(t.lines()).toEqual([
      ...ASKED,
      BLOCK[0],
      "  It copies files from ghcr.io/acme/tools:1.0 by tag: whoever controls that tag can read NPM_TOKEN",
      "  during the build.",
      "  It mounts ghcr.io/acme/helper:1 by tag in a step: whoever controls that tag can read NPM_TOKEN",
      "  during the build.",
      BLOCK[1],
    ])
    t.keys("y")
    expect(await asked).toBe(true)
    await t.ui.close()
  })
})

describe("in colour, as the board draws it", () => {
  test("the question bold to its question mark, (y/N) dim, H4a in the text colour, H5 dim", () => {
    const { question, under } = secretBlock(H4_LINE)
    const drawn = drawnInColour(
      join(import.meta.dir, "../../../src/ui/ink/yes-or-no.tsx"),
      "QuestionBlock",
      {
        pieces: [
          ...questionPieces(question),
          ...yesOrNoPieces,
          { text: " yes" },
        ],
        under,
        columns: 100,
      }
    ).split("\n")
    expect(drawn).toHaveLength(4)
    const first = wordRuns(drawn[0]!)
    expect(first.find((run) => run.text.startsWith("Give"))).toMatchObject({
      text: "Give NPM_TOKEN to the build of web?",
      bold: true,
    })
    expect(
      first.find((run) => run.text.startsWith("A build"))?.bold
    ).toBeFalse()
    expect(
      wordRuns(drawn[1]!).find((run) => run.text === "(y/N)")
    ).toMatchObject({ dim: true })
    expect(wordRuns(drawn[2]!)).toEqual([
      { text: BLOCK[0].trim(), bold: false, dim: false },
    ])
    expect(wordRuns(drawn[3]!)).toEqual([
      { text: BLOCK[1].trim(), bold: false, dim: true },
    ])
  })
})
