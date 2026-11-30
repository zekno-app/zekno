/**
 * How the steps of Railpack on this machine are said by a single command
 * (specs/016-build-from-source, contracts/cli.md CL10; design/lines.md I5 to
 * I7, I17, I19 and I34; tasks T239 to T241): I5's spinner while zekno
 * fetches, I6 once a program is kept and checked, I17 when a kept copy
 * changed, I7's spinner while Railpack runs, I34 once a wait for another
 * zekno starts. With no terminal, I6 and I34 go to standard error (I19), as
 * every line said before a result is, so standard output keeps only the
 * result. How a terminal draws I34 under I7's spinner is the screens' (T243);
 * here it is a note under it.
 */
import { I17, I34, I5, I6, I7_RUNNING } from "../railpack/words"
import type { PlanSay } from "../railpack/prepare"
import type { Ui } from "../ui/types"

/** The steps of fetching and running Railpack, said through `ui`. */
export function railpackSay(ui: Ui): PlanSay {
  return {
    step: (line, work) => ui.step(I5(line), work),
    line: (line) => {
      if (line.id === "I17") return ui.warn(I17(line))
      const { text, detail } = I6(line)
      if (ui.asks) ui.success(text, detail)
      else ui.warn(`${text}  ${detail}`)
    },
    running: (work) => ui.step(I7_RUNNING, work),
    waiting: () =>
      ui.asks
        ? ui.note(I34({ id: "I34", terminal: true }))
        : ui.warn(I34({ id: "I34", terminal: false })),
  }
}
