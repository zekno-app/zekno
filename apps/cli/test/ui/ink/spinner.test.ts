/**
 * The line of a step at a terminal (`Ui.step`, src/ui/ink/spinner.tsx): its
 * spinner is drawn in the brand's blue, the one colour the boards draw a
 * spinner in (specs/016-build-from-source/design, board BuildRailpack, the
 * fetch line I5 on panels 4 and 5), and the colour the spinner of a deploy's
 * stage has (src/ui/parts/stages.tsx). Found by the walkthrough of step 2
 * (T254): the screens know no other colour for it (test/screens/format.ts).
 */
import { expect, test } from "bun:test"

import { join } from "node:path"

import { drawnInColour, wordRuns } from "../../support/colour"
import { BRAND, look, plain, SRC } from "./domains-colour"

test("the spinner of a step is the brand's blue, and its label the terminal's own colour", () => {
  const drawn = drawnInColour(join(SRC, "ui/ink/spinner.tsx"), "Spinner", {
    label: "Fetching Railpack 0.43.1",
  })
  expect(wordRuns(drawn.split("\n")[0]!)).toEqual([
    look("⠋", { color: BRAND }),
    plain("Fetching Railpack 0.43.1…"),
  ])
})
