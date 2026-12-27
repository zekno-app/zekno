/**
 * The classes of the differences of step 2's scenes (T254, T255), as
 * walk/classes.ts gives step 1's: (a) the program is wrong, fixed with a
 * test that fails first; (b) the board shows what the program cannot know,
 * or a value the walk did not set; (c) a state the program shows that no
 * board covers. Written after reading each scene's rows beside its board's,
 * on 2026-12-01, and on 2026-12-27 for the scenes of walk/railpack-kept.ts
 * and walk/railpack-boards.ts.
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
  summary:
    "(b) the summary is the walk's folder's: 3 files, no `largest` row, `left out` naming zekno's two files (the form of 2026-12-01, said once above), and no `.env` beside them, so B7 is not said; the board draws the example's 1,204 files.",
  reads:
    "(b) B10's `reads` row is drawn, `API_URL` and `PORT` as plain variables: the walk's settings hold one plain variable and a port; the board's example draws no `reads` row.",
  short:
    "(b) the short plan has no `install` and no `build` row: I9 of 2026-12-01 leaves both unsaid in this version, and says why; the board draws the approved I9, with both.",
  node: "(b) the Node version is the kept info file's, 22.12.0, where the board says 22.23.5.",
  under:
    "(b) the deploy goes on under the board's frame: the summary and B24's question, open when the screen was kept.",
  box: "(b) A5's box is the form of step 1's rows written after the approval (BuildNewLines, T186): at the left edge, the names as `**/node_modules` and `**/.venv`; the walk's folder has no `.gitignore`, so no `.next`.",
  blank:
    "(a), not fixed here: the board draws an empty row after I7 and another before the question; the program draws none, as at a first deploy with a Dockerfile (`blank` in walk/classes.ts, for the maintainer to say which is right).",
  deployed:
    "(b) deploy numbers, times and image keys are the walk's (deploy 1 where the board says 7, `today` at the hour of the drawing).",
  standIn:
    "(b) under the board's frame the deploy runs to its end, built by the runner's stand-in for Docker, whose build lines are not Railpack's.",
  version:
    "(b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.2.",
  doctorPin:
    "(b) Railpack's version is the stand-in pin's, 1.2.3, where the board says 0.43.1.",
  mise: "(b) mise has a row beside Railpack's, G40 of 2026-12-01 (pick 1); the board draws the approved G40, Railpack's row alone.",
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
  "railpack-kept-question": [
    '(b) I2 is the board\'s, word for word; I3 under it is its form of 2026-12-01, which names mise too (lines.md, "Written on 2026-12-01, step 2", I3, pick 1), where the board draws the approved I3.',
  ],
  "railpack-first-fetching": [
    SAME.pin,
    SAME.i1,
    "(b) the spinner's frame is the first, `⠋`, where the board draws `⠹`: the screen is kept the moment the line shows.",
  ],
  "railpack-settings-fetching": [
    SAME.pin,
    "(b) the spinner's frame, as `railpack-first-fetching`.",
  ],
  "railpack-settings-fetched": [
    SAME.pin,
    SAME.node,
    "(b) mise's fetch line under Railpack's, I6 of 2026-12-01; the board draws the approved I6, Railpack's alone.",
    SAME.under,
  ],
  "railpack-kept-changed": [SAME.pin, SAME.node, SAME.under],
  "railpack-kept-changed-mise": [
    SAME.pin,
    SAME.node,
    "(b) the board draws I17 and I6 for Railpack; this scene's changed copy is mise's, so both lines name mise (I17 and I6 of 2026-12-01).",
    SAME.under,
  ],
  "railpack-second-question": [
    SAME.pin,
    SAME.i1,
    SAME.node,
    SAME.summary,
    SAME.box,
    SAME.blank,
  ],
  "railpack-second-answer": [
    "None in the board's two rows. Above them are the rows of `railpack-second-question`, and below them the question of the app's name, left with Esc.",
    "(c) Esc at `? Name for this app ›` after the two files were written says `✖ Nothing was done.`, as `first-build-port` of step 1 does at `? Your name ›`: the habit of lines.md (B25) says `Nothing more was done. …` once this run made something. No board draws it; for the maintainer.",
  ],
  "railpack-summary-plan": [
    SAME.pin,
    SAME.node,
    SAME.summary,
    SAME.reads,
    SAME.short,
  ],
  "railpack-later-changed": [
    SAME.pin,
    SAME.summary,
    SAME.reads,
    SAME.short,
    "(b) the versions are the walk's: the stand-in `railpack` writes Node 22.12.1 where it wrote 22.12.0, so I12 reads `Railpack now picks Node 22.12.1 (was 22.12.0), so web is sent and built again.`, in the board's words.",
    "(b) I11 is not said: by its row of 2026-12-01 zekno gives the settings' start command to `railpack prepare`, so no plan made without it is there to name; I9's `start` row says `bun run start`, the command that runs.",
    "(b) no empty row after I7, as `railpack-second-question` says.",
    SAME.standIn,
  ],
  "railpack-later-plan": [
    SAME.pin,
    SAME.summary,
    SAME.reads,
    SAME.short,
    "(b) the board draws I12, a changed Node version; this scene's plan changed in its start command only, so the program says I13, `Railpack's plan for web changed since deploy 1, so web is sent and built again. Run zekno settings plan to read it.`, which no panel of this board draws.",
    SAME.standIn,
  ],
  "railpack-summary-no-lockfile": [
    SAME.node,
    SAME.short,
    "(b) the board's `install   npm install` is a row I9 no longer says; I14 and I16 are the board's, word for word.",
    "(c) I14 and I16 stand above B20's note of the port and I15, which the board's frame does not draw.",
  ],
  "railpack-init": [
    SAME.pin,
    SAME.i1,
    SAME.node,
    "(b) the question ends `This writes zekno.app.json and .dockerignore.` under A5's box: I29 of 2026-12-01 proposes a `.dockerignore` at `zekno settings init` as G25 does for a folder with a Dockerfile; the board draws the approved I29, which writes the settings file alone.",
    SAME.box,
  ],
  "railpack-init-written": [
    SAME.pin,
    SAME.i1,
    SAME.node,
    "(b) IN3 reads `✔ Written zekno.app.json and .dockerignore  Run zekno deploy to use it.`, I29 of 2026-12-01, as `railpack-init` says.",
    SAME.box,
  ],
  "railpack-init-no": [
    SAME.pin,
    SAME.i1,
    "(b) the answer `no` stands on the question's second row: the question of 2026-12-01 is longer than 100 columns with its `(y/N)`.",
  ],
  "railpack-plain-deploy": [
    SAME.pin,
    SAME.node,
    "(b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`). With the versions the stand-in's and mise's line between them, walk.ts finds no row of the board's three in the drawing, so it counts every row above the frame: read by eye, the first and third rows are the board's I6 and I7 in their plain form.",
    "(b) under them, the summary's sentences and the deploy's last sentence: the deploy runs to its end, built by the runner's stand-in for Docker.",
  ],
  "railpack-summary-secrets": [
    SAME.pin,
    SAME.summary,
    SAME.reads,
    "(b) the scene fetches both programs first, and draws `reads`, the short plan and B20's note of the port between `builds` and B9's sentence, which is the board's, word for word.",
    SAME.short,
  ],
  "railpack-runner-step-one": [
    "(b) the board draws F2 alone under the command; the program says I7 and the summary first, then F2 in the board's words.",
  ],
  "railpack-runner-step-one-plain": [
    "(b) as `railpack-runner-step-one`: I7 and the summary's sentences come first, then F2, in the board's words.",
    "(b) BuildRailpackStops' prompt pipes standard output only (`| cat`); the walk's pipes both.",
  ],
  "railpack-settings": [
    "(b) the walk's settings file names no `root`, so no Source row is drawn, and it holds the plain variable API_URL, so a Variables row is; the Build row is the board's.",
  ],
  "railpack-set-builder": ["None: the words and the order are the board's."],
  "railpack-set-network": ["None: the words and the order are the board's."],
  "railpack-compose": [
    "(b) the walk's settings give web a port and a plain variable, so `expose` and `environment` are drawn; the image's name, `pull_policy` and G22's note are the board's, on both boards.",
  ],
  "railpack-status": [
    "(b) Railpack's version is the stand-in pin's, 1.2.3, where the board says 0.43.1.",
    SAME.deployed,
    "(b) the board's first row, `Using prod-1, your only server.`, is not drawn, as in `status-built` of step 1, drawn in a folder linked to shop on prod-1.",
    "(b) `prod-1 says:` names what the stand-in's record holds (its image, Docker 29.8.2 with BuildKit 0.31.1, the base busybox) before `built by Railpack's image`, where the board shortens it to `…`; the digest is the stand-in pin's.",
    "(b) the walk's shop has no secrets, so no secret rows are drawn.",
  ],
  "railpack-doctor": [SAME.version, SAME.doctorPin, SAME.mise],
  "railpack-doctor-changed": [
    SAME.doctorPin,
    SAME.mise,
    "(b) the board's panel draws two rows of two lines, changed and not fetched; this scene draws the first, in the board's words, in the whole report.",
  ],
  "railpack-doctor-not-fetched": [
    SAME.mise,
    "(b) as `railpack-doctor-changed`, for the second row. It is drawn with `--builds`: without it the rows are left out until this machine has fetched Railpack (G40 of 2026-12-01).",
    "(c) the mark `–` is followed by two spaces, as today's rows not checked are (`doctor-no-plugin`); the board draws one.",
    "(c) with `--builds` and Docker 29.8.2 the report has the row `✔ Image store    containerd, which Railpack builds need` (G50 of 2026-12-01), which no panel of this board draws.",
  ],
  "railpack-app-d": [
    "(b) the board draws J10 over shop's app screen; the walk's machine has nothing deployed, so it is over Home, with Home's keys in the last row. J10's words are the board's.",
  ],
  "railpack-app-builder": [
    "(a), not fixed here: the board draws the Builder question as a list of two, `Dockerfile` and `Railpack`, with `↑↓ move  enter choose  esc back`; the program asks it as it asks every row of the Build section, a field to type in, filled with the value the file holds (`railpack`), with `enter next  esc back`. No new words are needed for the list; for the maintainer to say which is right.",
    "(b) the board's frame is the question's panel alone; the scene draws the whole window. The field's cursor, which Ink draws in reverse, is drawn plain.",
  ],
}
