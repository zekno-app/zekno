/**
 * How the steps of Railpack on this machine are said by a single command
 * (specs/016-build-from-source, contracts/cli.md CL10; design/lines.md I5 to
 * I7, I17, I19 and I34, and their forms of 2026-12-01; tasks T239 to T241,
 * T243): I5's spinner while zekno fetches, I6 once a program is kept and
 * checked, I17 when a kept copy changed, I7's spinner while Railpack runs,
 * I34 once a wait for another zekno starts, and I7, what Railpack found,
 * once the plan is read (board `BuildRailpack`: "I7 follows whenever Railpack
 * plans the build"). With no terminal, I6, I7 and I34 go to standard error
 * (I19), as plain output prints a result, its words and its detail two
 * spaces apart and no mark, so standard output keeps only the result. At a
 * terminal I34 is the live line under I7's spinner, dim and set in by two,
 * in D19's pattern (`Ui.stepLive`); an interface with no live line says it
 * as a note.
 */
import { I17, I34, I5, I6, I7_RUNNING, I7Found } from "../railpack/words"
import type { PlanSay } from "../railpack/prepare"
import type { Ui } from "../ui/types"

/** A result line: `✔`, its words and its dim detail at a terminal; on standard error with none. */
function result(ui: Ui, { text, detail }: { text: string; detail?: string }) {
  if (ui.asks) ui.success(text, detail)
  else ui.warn(detail === undefined ? text : `${text}  ${detail}`)
}

/** The steps of fetching and running Railpack, said through `ui`. */
export function railpackSay(ui: Ui): PlanSay {
  return {
    step: (line, work) => ui.step(I5(line), work),
    line: (line) => {
      if (line.id === "I17") return ui.warn(I17(line))
      result(ui, I6(line))
    },
    running: (work) => ui.step(I7_RUNNING, work),
    waiting: () => {
      if (!ui.asks) return ui.warn(I34({ id: "I34", terminal: false }))
      const live = I34({ id: "I34", terminal: true })
      if (ui.stepLive === undefined) ui.note(live)
      else ui.stepLive(live)
    },
    found: (info) => result(ui, I7Found(info)),
  }
}
