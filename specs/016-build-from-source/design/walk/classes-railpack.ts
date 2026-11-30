/**
 * The classes of the differences of step 2's scenes (T254, T255), as
 * walk/classes.ts gives step 1's: (a) the program is wrong, fixed with a
 * test that fails first; (b) the board shows what the program cannot know,
 * or a value the walk did not set; (c) a state the program shows that no
 * board covers. Written after reading each scene's rows beside its board's,
 * on 2026-12-01.
 */

/** Differences that come back in many scenes, said once. */
const SAME = {
  pin: "(b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.",
  i1: '(b) the board draws the approved I1 and I3, which name Railpack alone; the program says their forms of 2026-12-01, which name mise too (lines.md, "Written on 2026-12-01, step 2", I1 and I3, pick 1). The question then wraps at 100 columns, its `(y/N)` on the next row.',
  settingsChose:
    "(b) the scene's settings already choose Railpack, so no question is asked and the fetch lines come first (I18, with I5 and I6 of 2026-12-01); the board draws the same stop after a first question, a state the walk did not set.",
  fetched:
    "(b) the fetch lines for Railpack and mise come first, counted as rows the board leaves out: the scene fetches both, since neither is on the walk's machine.",
  prompt:
    "(b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), and names the app and the server, since `zekno link` needs a Compose file.",
  plainAbove:
    "(b) with no terminal the fetch lines come first on standard error, counted above the board's frame; the stop's words are the board's.",
}

export const CLASSES_2: Record<string, string[]> = {
  "railpack-first-question": [SAME.pin, SAME.i1],
  "railpack-first-no": [SAME.pin, SAME.i1],
  "railpack-no-terminal": [SAME.prompt],
  "railpack-settings-plan": [
    SAME.pin,
    "(b) the board draws an example plan, pretty-printed, with stand-in digests; the program prints the committed plan of `node-railpack` with the stand-in pin's digests, in the one form zekno signs, one line, as G23 of 2026-12-01 says with no terminal. At a terminal no row says how the plan is laid out; for the maintainer.",
    "(c) I7's line, `✔ Railpack found a Node app  Node 22.12.0, npm`, from the info file a check kept, after the fetch lines; the board's panel draws the plan alone.",
  ],
  "railpack-settings-plan-piped": [
    SAME.pin,
    "(b) with no terminal the fetch lines and I7 come first on standard error, counted above the board's frame; the plan is one line, as G23 of 2026-12-01 says.",
  ],
  "railpack-plan-dockerfile": [
    "None: the words and the order are the board's.",
  ],
  "railpack-stop-checksum": [SAME.pin, SAME.settingsChose],
  "railpack-stop-fetch": [SAME.pin, SAME.settingsChose],
  "railpack-stop-no-plan-first": [SAME.pin, SAME.i1, SAME.fetched],
  "railpack-stop-image": [SAME.pin, SAME.fetched],
  "railpack-stop-fresh": [
    "(b) the board ends its frame with an empty row; the program draws none after the stop.",
  ],
  "railpack-stop-unreadable": [SAME.pin, SAME.fetched],
  "railpack-stop-plain": [
    "(b) the board's panel draws other commands with no terminal; the stop's sentences are I20's, on standard error, cut every 100 columns as the boards draw them.",
  ],
  "railpack-later-i25": [SAME.pin, SAME.plainAbove],
}
