/**
 * The classes of the differences of step 1b's scenes (T211, T212), as
 * walk/classes.ts gives step 1's: (a) the program is wrong, fixed with a
 * test that fails first; (b) the board shows what the program cannot know,
 * or a value the walk did not set; (c) a state the program shows that no
 * board covers. Written after reading each scene's rows beside its board's,
 * on 2026-11-29.
 */

/** Differences that come back in many scenes, said once. */
const SAME = {
  order:
    "(b) `left out` lists `.next, node_modules`, as in step 1's scenes: the program sorts the names it lists, and no row of lines.md says the order.",
  own: "(b) zekno's own rule lists `.git, zekno.app.json, zekno.json`, where the board draws `.git`: zekno's own files are never sent and are listed under that rule since 2026-11-29, after the board was drawn (tasks.md, Open notes, the proofs of step 1); no sentence is new.",
  twoBuilds:
    "(b) the board names NPM_TOKEN in web's build secrets only, as its `zekno settings set web.build-secrets NPM_TOKEN` does, yet draws one build for web and worker. A build holds its secrets, so web's build and the worker's differ: the program says B9's form for two builds (`web with Dockerfile, worker with Dockerfile`), B10's form for two builds, each row starting with its service, and B14 for the worker's build too.",
  twoReads:
    "(c) with two builds, H2's row reads `web: NPM_TOKEN (a build secret)`: the program keeps the kind in brackets for a build secret, where B10's form for two builds drops it for a plain variable (`web: API_URL`). No row gives that line; for the maintainer.",
  notes:
    "(b) the notes said at every deploy from this folder, B7 for `.env` and for `.env.local` and B11 for PORT, which the board leaves out; BuildSummary draws them.",
  midRun:
    "(b) the board draws a moment while it builds (`⠹ Building` and the builder's step); the scene's screen is the end of the run.",
  blankBefore:
    "(b) the board sets an empty row before H4; the program draws none before a question, as BuildSummary's panel 1 draws B24 right after the notes.",
  prompt:
    "(b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.",
  summaryFirst:
    "(b) at a terminal the summary comes first, then the stop, as every stop found after the summary does (step 1's `runner-old-version`); the board draws the stop alone. The summary's rows are those of `summary-secret-later`, and the stop's words are the board's.",
  plainFirst:
    "(b) with no terminal the summary's sentences (B29) come first, counted above the board's frame; the stop's words are the board's.",
  plainReads:
    "(c) with no terminal the sentences of what each build reads (B29) leave the build secret out: `The build of web reads API_URL.` No row gives H2 as a sentence, so nothing is said for it; H3 names NPM_TOKEN. Also, with two builds, `web is built once, with Dockerfile.` and `worker is built once, with Dockerfile.`, as step 1's `summary-plain-monorepo` noted. For the maintainer.",
  rollingBack:
    "(b) the board draws G45 and G46 without `Rolling back shop to what deploy 4 ran.`, which BuildStatus draws before them.",
  none: "None: the words and the order are the board's.",
}

export const CLASSES_1B: Record<string, string[]> = {
  "secrets-set": [SAME.none],
  "secrets-set-plain": [SAME.prompt],
  "secrets-first-deploy": [
    SAME.order,
    SAME.own,
    SAME.twoBuilds,
    SAME.twoReads,
    SAME.notes,
    SAME.blankBefore,
    SAME.midRun,
    "(b) BuildSummary's panel 19 draws the summary's first rows: its differences are those above.",
  ],
  "secrets-no": [
    SAME.order,
    SAME.own,
    SAME.twoBuilds,
    SAME.notes,
    SAME.blankBefore,
    "(b) the board draws both of H6's forms, one after the other; this run made nothing, so the scene says the first, `✖ Nothing was done.` The second is said once the run made the key, a server or a value (B25), as a first deploy on a machine with nothing set up would; it is not drawn.",
  ],
  "secrets-esc-first": [
    SAME.order,
    SAME.own,
    SAME.twoBuilds,
    "(b) the first deploy from the folder on this machine also says B20 for each build, B21 and B24 before H4, which the board's later deploy does not.",
    "(b) Esc leaves H4's line with no answer after `(y/N)`, as Esc leaves every question; the board draws `no`.",
    "(b) Esc at H4 after the yes at B24 says `✖ Nothing was done.`: B25's second form is for a run that made the key, a server or a value, and a yes kept in agreed.json is none of them (lines.md B25 and H6).",
  ],
  "secrets-no-terminal": [SAME.prompt, SAME.plainFirst, SAME.plainReads],
  "secrets-plain": [
    SAME.prompt,
    "(b) between H3 and H7 the program says B14 for the worker's build and the notes B7 and B11, which the board leaves out (`secrets-first-deploy` says why); the rows above the board's frame are B29's sentences.",
    SAME.plainReads,
  ],
  "secrets-set-again": [
    SAME.order,
    SAME.own,
    SAME.twoBuilds,
    SAME.notes,
    SAME.midRun,
    "(b) the board's first command, `zekno secret set NPM_TOKEN`, is not drawn: the walk sets a marker with no terminal and keeps no rows of it, and the version would be the walk's.",
  ],
  "secrets-credential": [
    "None: the words and the order are the board's. H10 is said before the summary, as the board draws it.",
  ],
  "secrets-credential-plain": [SAME.prompt],
  "secrets-not-set": [
    SAME.summaryFirst,
    "(b) the first deploy after NPM_TOKEN was named asked H4 and kept the yes before it stopped with H12, so this second deploy asks nothing, as the board draws it.",
  ],
  "secrets-not-set-plain": [SAME.prompt, SAME.plainFirst],
  "secrets-removed": [SAME.summaryFirst],
  "secrets-removed-plain": [SAME.prompt, SAME.plainFirst],
  "secrets-too-many": [SAME.none],
  "secrets-too-many-plain": [SAME.prompt],
  "secrets-set-credential": [SAME.none],
  "secrets-set-credential-plain": [SAME.prompt],
  "secrets-set-too-many": [
    "(b) the typed command names the 33 names, S1 to S33, where the board writes `<33 names>`.",
  ],
  "secrets-set-too-many-plain": [
    SAME.prompt,
    "(b) the 33 names, as `secrets-set-too-many`.",
  ],
  "secrets-arg": [
    SAME.order,
    SAME.own,
    SAME.notes,
    SAME.midRun,
    "None against BuildSummary's panel 20: B19's words are the board's.",
  ],
  "secrets-arg-plain": [SAME.prompt, SAME.order, SAME.own],
  "secrets-g45-plain": [
    SAME.prompt,
    "(b) with no terminal the walk draws standard error first, so `Rolling back shop to what deploy 4 ran.`, on standard output, comes after G45 and below the board's frame; the board leaves that line out.",
  ],
  "secrets-g46-plain": [
    SAME.prompt,
    "(b) as `secrets-g45-plain`, `Rolling back shop to what deploy 4 ran.` after G46.",
  ],
  "summary-secret-later": [
    SAME.order,
    SAME.own,
    SAME.twoBuilds,
    "(b) the rows below the board's frame (H3, the notes, the panel and the result) are those of `secrets-first-deploy` with no question: H4 is not asked again for the same secret, service, app and server.",
  ],
  "settings-secrets": [
    "None: the words and the order are the board's. The board's frame ends at web's secrets row; web's port and the worker follow it.",
  ],
  "settings-secrets-piped": [
    "(b) the board draws each tab as spaces; the program writes tabs. The words are the board's, and web's port and the worker's lines follow the board's frame.",
  ],
  "settings-secrets-unknown": [SAME.none],
  "rollback-g45": [
    "None against BuildStatus: the words and the order are the board's.",
    SAME.rollingBack,
  ],
  "rollback-g46": [
    "None against BuildStatus: the words and the order are the board's.",
    SAME.rollingBack,
  ],
  "app-h4": ["None: the words and the order are the board's, row by row."],
  "app-secrets-row": [
    "None: the words and the order are the board's, row by row. The field's cursor, which Ink draws in reverse after `NPM_TOKEN`, is drawn plain.",
  ],
  "later-r12b": [
    "(b) `builds` names two builds, as `secrets-first-deploy` says why.",
    "(b) `secrets 3`: NPM_TOKEN is a secret of shop that the deploy lists, as BuildSecrets' panel 4 counts it; this board and BuildRunner's panel 24 draw `secrets 2`.",
    "(b) the summary above the board's frame is that of `summary-secret-later`.",
    "(b) BuildSecrets' panel 19 draws F4b and R12b after one prompt; R12b's rows are the board's, and F4b is drawn by `later-f4b`.",
  ],
  "later-r12b-plain": [SAME.plainFirst, SAME.prompt],
  "later-r12b-app": [
    "(c) no board draws R12b in the app: the deploy panel at `✖ Building`, with R12b's words under it, as the app draws a runner's refusal. For the maintainer.",
  ],
  "later-f4b": [
    SAME.summaryFirst,
    "(b) against BuildSecrets' panel 19: F4b stops before signing, so R12b's frame, which that panel draws after F4b, does not follow.",
  ],
  "later-f4b-plain": [SAME.plainFirst, SAME.prompt],
  "later-g22": [
    "(b) the board's frame draws web's `image` and `pull_policy` lines only; the program writes web's whole service, then the worker's, as step 1's `new-g22` does.",
    "(c) the worker's build reads no build secret, so its image line has its key, the walk's, and step 1's note (`worker's image name comes from the code in this folder. …`) follows web's; the board draws web's only. For the maintainer.",
  ],
  "later-h20": [
    "None: the words and the order are the board's. H20 is said before the summary, as the board draws it.",
  ],
  "later-h20-plain": [SAME.prompt],
  "later-h20-app": [
    "(c) no board draws H20 in the app: the deploy panel at `✖ Checked`, with H20's words under it, as part C's stops are drawn there. Its panel reads `secrets none`, since nothing was listed before the stop, and its keys offer `o show Docker's output`, though nothing was built. For the maintainer.",
  ],
}
