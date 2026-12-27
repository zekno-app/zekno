/**
 * The classes of each scene's differences from its board, by scene: (a) the
 * program is wrong, fixed with a test that fails first; (b) the board shows
 * what the program cannot know, or a value the walk did not set; (c) a state
 * the program shows that no board covers. Written after reading each
 * scene's rows beside its board's, on 2026-11-29. Step 1b's are
 * walk/classes-secrets.ts', step 2's walk/classes-railpack.ts'.
 */
import { CLASSES_2 } from "./classes-railpack"
import { CLASSES_1B } from "./classes-secrets"

/** Differences that come back in many scenes, said once. */
const SAME = {
  order:
    "(b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.",
  envLocal:
    "(b) B7 is said for `.env.local` too: the board's folder has both files but draws B7 for `.env` only, where B7's row asks for each `.env` or `.env.*` left out (BuildDeploy draws both).",
  workerB20:
    "(c) B20 is said twice, for web and for worker, though both share one build; no board draws the worker's. For the maintainer.",
  numbers:
    "(b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).",
  repo: "(b) the board's folder has changes not committed (B13); the walk's folder is in no git repository zekno can follow, so B13 does not show.",
  blank:
    "(a), not fixed here: the board draws an empty row after A1 and another before the question, and sets the `.dockerignore` box in by two columns; the program draws no empty row and the box at the left edge. `apps/cli/test/scenarios/build-first-deploy-terminal.test.ts` (T140, T152) pins the program's form, so the change belongs to that lane, once the maintainer says which is right.",
  box: "(b) A5's box is drawn under BuildNewLines (T186): the proposal writes .gitignore's `.next` as `**/.next` and lists it before the dependency folders.",
  standIn:
    "(b) the builder's lines are the stand-in for Docker's own (a busybox build of three steps), not node's.",
  stepRow:
    "(b) the `step` row names the step as the stand-in's BuildKit names it, `[build 3/3] RUN npm ci`, with no `(Dockerfile, line 9)`: the stand-in gives no source line. Whether real BuildKit's answer lets the program say the line is for the checks on Linux.",
  e4: "(b) the stand-in's builder writes fewer than 40 lines, so E4 does not show.",
  whyPanel:
    "(b) the board draws no `Docker said` panel for this reason; lines.md part E puts it before the row's own lines, and the program draws it. (c) for this reason its panel has no `step` and `error` rows.",
  midRun:
    "(b) the board draws a moment while it runs (`⠹ Signed`); the scene's screen is the end of the run.",
  plainCut:
    "(b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.",
  version:
    "(b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`. Since step 2 the runner this zekno installs, and prod-1's, is 0.1.2-dev.2, where the boards of step 1 draw 0.1.2-dev.1.",
  rowsUnread:
    "(b) this panel draws its rows in a form walk.ts does not read; compared by eye, the words are the board's.",
  none: "None: the words and the order are the board's.",
}

export const CLASSES: Record<string, string[]> = {
  "first-asks": [SAME.order, SAME.blank, SAME.box],
  "first-build-port": [
    SAME.blank,
    "(c) Esc at `? Your name ›` after the files were written says `✖ Nothing was done.`, where the habit of lines.md (B25) says `Nothing more was done. …` once this run made something. No board draws it; for the maintainer.",
  ],
  "first-port-refused": [
    "(a) fixed: A11's reason said only `Use a port from 1 to 65535.`; it now says `That is not a port. Use a port from 1 to 65535.`, as the board and today's port words do (`apps/cli/src/asking/first-build.ts`; test `apps/cli/test/asking/first-build-port.test.ts`, which failed first).",
  ],
  "first-port-8080": [SAME.none],
  "first-no-port": [SAME.none],
  "first-dockerfile-no-port": [SAME.order, SAME.blank],
  "first-dockerfile-no-port-answered": [
    SAME.order,
    SAME.blank,
    "(b) the board draws the question and its answer in one frame; the program leaves only the answer once chosen, as every list does.",
  ],
  "first-several": [SAME.none],
  "first-several-chosen": [SAME.order, SAME.blank],
  "first-esc": [SAME.none],
  "first-plain": [
    "(c) with nothing set up, `zekno deploy` with no terminal says first `No team on this machine yet.`, and with a team and no link that it needs `--server`; A16's sentence comes only with `--app` and `--server`. The words of A16 are the board's.",
  ],
  "first-both-files": [SAME.none],
  "init-asks": [SAME.none],
  "init-built": [SAME.none],
  "init-image": [SAME.none],
  "summary-first": [
    SAME.order,
    SAME.repo,
    SAME.envLocal,
    SAME.workerB20,
    SAME.numbers,
    SAME.midRun,
  ],
  "summary-later": [SAME.order, SAME.envLocal, SAME.numbers, SAME.midRun],
  "summary-monorepo": [
    SAME.order,
    "(b) 1,205 files: the walk's repository adds docker/worker.Dockerfile to the 1,204.",
    "(a)? `reads` says `API_URL (a plain variable)` where the board draws `web: API_URL`: only web's build reads a plain variable here, and the program uses B10's form for one build that reads. B10 gives `web: API_URL` for two builds; whether it is for two builds that read, or two builds in all, is for the maintainer.",
    "(b) B13 shows: the walk's repository has no commit.",
  ],
  "summary-fresh": [SAME.order, SAME.envLocal, SAME.numbers, SAME.midRun],
  "summary-warnings": [
    "(b) B15's warning went with item 11 (a) (check L2, 2026-11-28); the board still draws it. B12 is not drawn: it needs a folder of 184 MB.",
  ],
  "summary-notes": [
    SAME.envLocal,
    SAME.workerB20,
    "(b) the board lists each note apart, with empty rows; the program says them one after another. B23 and D13 are drawn by `summary-later` and `summary-fresh`. web's network `none` makes web and worker two builds, so the panel says `web with Dockerfile, worker with Dockerfile`.",
  ],
  "summary-file-question": [
    SAME.order,
    "(b) 1,203 files: certs/server.key is left out while the question is open.",
    "(c) the program lists certs/server.key under `left out` and says the warnings and notes before B26; the board draws the block alone, then the question. For the maintainer.",
  ],
  "summary-no-at-b24": [SAME.none],
  "summary-no-at-b26": [SAME.none],
  "summary-after-yes": [
    SAME.order,
    "(b) read again on 2026-12-01: web's source.include names certs/server.key and the worker's does not, so they are two builds, each with its folder's block, in the order of their builds' least key (`pack/facts.ts`, `folderOrder`). The keys changed when zekno's own files left the folder sent (2026-11-29), so the worker's block, with certs/server.key left out, now comes first; the board draws web's alone.",
  ],
  "summary-plain": [SAME.order, SAME.envLocal],
  "summary-plain-monorepo": [
    SAME.order,
    SAME.envLocal,
    "(b) the walk's repository has two recipes and no certs/server.key agreed; the board draws one build and B6.",
    "(b) read again on 2026-12-01: for two builds the program says `web is built with Dockerfile.` and `worker is built with docker/worker.Dockerfile.`, B29's form of 2026-11-29 for a build of one service; the board draws one build.",
  ],
  "stop-too-large": [
    "(b) 728 MB and `src 9 MB` third: the walk's folder sends its code too; the board's sum is 734 MB of two folders.",
  ],
  "stop-too-large-plain": [SAME.plainCut, "(b) as `stop-too-large`."],
  "stop-unreadable": [SAME.none],
  "stop-control-character": [
    "(b) the board's form is for a name not valid UTF-8, which macOS cannot hold; the program's form for a control character, `its name holds a control character`, is C7's other wording.",
  ],
  "stop-compose-builds": [SAME.none],
  "stop-compose-reserved": [
    "(b) the walk's image is `zekno.invalid/shop:1`, and C9 names the reference as written; the board's example is `zekno.invalid/shop`.",
  ],
  "stop-reserved-base": [SAME.none],
  "stop-reserved-base-plain": [SAME.plainCut],
  "stop-unresolved-image": [
    "(b) `line 2`: the walk's Dockerfile has `ARG BASE` on line 1.",
  ],
  "stop-add-no-checksum": [SAME.none],
  "stop-add-private": [SAME.none],
  "stop-too-many-variables": [SAME.none],
  "stop-too-many-variables-plain": [SAME.plainCut],
  "stop-value-too-long": [SAME.none],
  "stop-variables-too-large": [SAME.none],
  "stop-nine-builds": [SAME.none],
  "stop-no-stage": [SAME.none],
  "stop-no-dockerfile": [SAME.none],
  "stop-fresh-nothing-built": [SAME.none],
  "stop-named-key-plain": [SAME.plainCut],
  "fault-root-above": [SAME.none],
  "fault-root-link": [SAME.none],
  "fault-dockerfile-outside": [SAME.none],
  "fault-image-and-build": [SAME.none],
  "fault-neither": [SAME.none],
  "fault-neither-plain": [SAME.plainCut],
  "fault-timeout": [SAME.none],
  "fault-network": [SAME.none],
  "fault-reserved-image": [
    "(b) the walk names the image on worker, so the place is `worker, source.image`; the board's is web's.",
  ],
  "fault-railpack": [
    "(b) the board draws what a zekno of step 1 says of a file that names Railpack (F5). This zekno is step 2's and knows the builder; the scene's file still names a Dockerfile for web, so it stops at I36 of 2026-12-01, `web is built with Railpack, and zekno.app.json also names a Dockerfile for it.` F5 is said only by a zekno of step 1, which the walk does not run, so no row of the board's is in the drawing.",
  ],
  "fault-railpack-plain": [
    "(b) as `fault-railpack`, with no terminal: I36's sentences of 2026-12-01 in place of F5's.",
  ],
  "runner-mismatch": [SAME.order, SAME.envLocal],
  "runner-mismatch-plain": [SAME.order, SAME.envLocal],
  "runner-docker-old": [SAME.rowsUnread],
  "runner-docker-old-plain": [SAME.plainCut],
  "runner-no-plugin": [SAME.rowsUnread],
  "runner-no-plugin-plain": [SAME.plainCut],
  "runner-low-disk": [SAME.rowsUnread],
  "runner-low-disk-plain": [SAME.plainCut],
  "runner-old-version": [
    "(b) the board draws F1 alone; the program says the summary first, then F1, as every stop before signing at a terminal does. F1's words are the board's.",
  ],
  "runner-old-version-plain": [
    "(b) as `runner-old-version`, with no terminal.",
  ],
  "runner-docker-known-old": [
    "(b) as `runner-old-version`: the summary first, then F4.",
    SAME.version,
  ],
  "runner-docker-known-old-plain": [SAME.version],
  "runner-status-old": [
    "(b) `● stopped`: the stand-in's `ps` was not told the services run in this scene. The board's `Using prod-1, your only server.` is not said, since the folder is linked to prod-1.",
    "(b) this zekno installs runner 0.1.2-dev.2 since step 2, where the board, step 1's, says 0.1.2-dev.1.",
  ],
  "runner-invalid-state": [SAME.rowsUnread],
  "runner-invalid-state-plain": [SAME.none],
  "deploy-building": [
    "(b) the live line is a line of the stand-in's step that never ends (`#7 0.000 still building 0`), where the board draws `#9 [build 4/7] RUN npm ci`.",
    SAME.order,
  ],
  "deploy-sending": [
    "(b) the live line read `sending the code  0 of 1 MB`: the server keeps deploy 6's pieces, so zekno sends only the piece that changed, and counts what it sends. The board's `6 of 18 MB` is a first upload.",
  ],
  "deploy-two-builds": [
    "(b) the live line is a line of the stand-in's step, after the service, as D5 has it.",
  ],
  "deploy-reused": [SAME.numbers],
  "deploy-first-result": [
    "(b) `in 1.3s`: the stand-in builds in a second, so D8's form past one minute does not show. D9's words are the board's.",
  ],
  "deploy-first-plain": [
    '(c) with no terminal, D10 is not said after the first deploy of a settings file `zekno settings init` wrote at a terminal: no D9 line reaches standard error. Whether `settings init` counts as "a settings file zekno wrote" (FR-002c) is for the maintainer.',
  ],
  "deploy-domain": [
    SAME.numbers,
    "(b) read again on 2026-12-01: web's build is reused, as the board draws. zekno's own files are never sent since 2026-11-29, so the change `zekno domain add` makes to zekno.app.json leaves the folder sent as it was; drawn on 2026-11-29, the deploy built web again.",
  ],
  "deploy-ctrl-c-building": [
    "(b) the live line is a line of the stand-in's step. D15's words are the board's.",
  ],
  "deploy-plain": [SAME.standIn],
  "deploy-rollback": [
    "(b) the walk rolls back to deploy 6 from deploy 7, so `Deploy 8` and `the build of deploy 6`; the board's example rolls back to deploy 4.",
    SAME.numbers,
  ],
  "failed-step": [SAME.envLocal, SAME.stepRow, SAME.e4, SAME.standIn],
  "failed-plain": [SAME.standIn, SAME.stepRow],
  "failed-nothing-runs": [SAME.stepRow, SAME.e4, SAME.standIn],
  "why-memory": [SAME.whyPanel, SAME.standIn],
  "why-time-limit": [
    "(b) `5 seconds`: the walk's limit, so the scene ends in seconds; the board's is 30 minutes.",
    SAME.whyPanel,
  ],
  "why-disk": [SAME.whyPanel, SAME.standIn],
  "why-processor": [SAME.whyPanel],
  "why-cache-used": [SAME.whyPanel],
  "why-logs-build": [SAME.standIn],
  "why-nothing-saved": [SAME.plainCut],
  "why-json": [
    "(b) the board writes the key short (`3f9a1c2b7d4e…`); the program writes it whole, and its own fields (`app`, `sequence`, `server`) beside E19's.",
  ],
  "settings-built": [SAME.none],
  "settings-piped": [
    "(b) the board draws each tab as spaces; the program writes tabs. The words are the board's.",
  ],
  "settings-to-build": [SAME.none],
  "settings-to-image": [SAME.none],
  "settings-dockerfile": [SAME.none],
  "settings-timeout": [SAME.none],
  "settings-network": [SAME.none],
  "settings-unset-image": [SAME.none],
  "settings-unknown": [SAME.none],
  "settings-build-key": [SAME.none],
  "settings-not-builder": [
    "(b) step 1's panel draws `Use dockerfile.`; since step 2 the program says `Use dockerfile or railpack.`, as BuildSettings' panel 22 draws it (`railpack-set-builder`).",
  ],
  "settings-railpack": [
    "(b) step 1 refused this value, as BuildSettings' panel 11 draws it (G20, `This version of zekno does not know the builder railpack.`). With step 2 built the program takes it: G14's change of 2026-12-01, `web · builder  Dockerfile → Railpack`, then the question before writing. No board the walk reads draws that row; it is on `BuildNewLines1201Step2`.",
  ],
  "settings-not-dockerfile": [SAME.none],
  "settings-not-stage": [
    "(b) the typed command row shows `the runner` without the quotes a shell takes off. G20's words are the board's.",
  ],
  "settings-not-timeout": [SAME.none],
  "settings-not-network": [SAME.none],
  "settings-not-root": [SAME.none],
  "settings-unset-builder": [SAME.none],
  "settings-help": [
    "(b) since step 2 the help has the line `zekno settings plan`, which panel 15, step 1's, does not draw. Panel 26 draws it before `zekno settings init`; the program adds it after, as its last settings line: a line of the help is never edited, a feature adds its own (G26). The other rows are the boards'.",
  ],
  "status-built": [
    SAME.numbers,
    "(b) the record's base is the stand-in's busybox and it reports no cached step, so `cache used` is not said; the board's base is node:22-slim.",
    "(c) the program says a line for each built service, web and worker, from one build; the board draws web's only. For the maintainer.",
  ],
  "status-failed": [
    SAME.numbers,
    "(c) as `status-built`, a line for each service.",
    "(b) the board's frame also draws G30's restart, which is BuildNewLines'.",
  ],
  "status-plain": [
    "(b) as `status-failed`, with no terminal; the board draws tabs as spaces.",
  ],
  "doctor-built": [SAME.version],
  "doctor-small": [
    SAME.version,
    "(b) the Disk line is today's (`1 GB free`, `before the next deploy`), where the board draws G38: the Disk line's free disk comes from the stand-in's `df`, and, as read in the code, not shown by a test, the build's floor is checked on what the runner's `builder` measures of the stand-in's Docker root, a folder on the Mac's own disk, above the floor. The walk could not make both say 1 GB.",
  ],
  "doctor-old-docker": [SAME.version],
  "doctor-no-plugin": [
    "(c) with no build plugin, Build disk reads `not checked`, its mark `–` followed by two spaces, as today's rows not checked are; no board draws it.",
  ],
  "doctor-plain": [SAME.version, "(b) the board draws tabs as spaces."],
  "app-deploy-building": [
    SAME.numbers,
    "(b) J4: the warning B14 is kept and the block's last rows give way, as decided on 2026-11-28; the board still draws the block from its start. The live line is the stand-in's.",
  ],
  "app-deploy-built": [
    SAME.numbers,
    "(b) the board draws the screen while it builds; the scene's is the end.",
  ],
  "app-deploy-reused": [SAME.numbers, "(b) J4, as `app-deploy-building`."],
  "app-deploy-failed": [SAME.stepRow, SAME.e4, SAME.standIn],
  "app-deploy-output": [
    "(b) the board draws `o` while it builds, with `Docker's output`; the scene presses `o` after the build failed, where the screen keeps `Docker said`. J5's words are kept.",
  ],
  "app-d-dockerfile": [
    "(b) the board draws J10 over shop's app screen; the walk's machine has nothing deployed, so it is over Home. J10's words are the board's.",
  ],
  "app-b24": [SAME.numbers],
  "app-screen-failed": [
    SAME.numbers,
    "(b) the walk's deploys are 1, 6 and 7, as `shopAtSix` makes them.",
  ],
  "app-settings-build": [
    "(b) the board draws a changed Dockerfile path and today's settings of the docs' capture (start, memory); the walk's shop has none of them, so the rows not set read in their dim words.",
  ],
  "new-a5a": [SAME.blank, SAME.box],
  "new-a14": [SAME.none],
  "new-b15": [SAME.none],
  "new-b26-git": [SAME.none],
  "new-b30": [
    "(b) B30's second form, `reports no fresh build`, with the walk's deploy 7; its first form, an older fresh build, is not drawn.",
  ],
  "new-c7": [
    "(b) the walk's long path makes the folder itself too long, so C7 names the folder, shortened in its middle; the board names the file under it.",
  ],
  "new-c19-git": [SAME.plainCut],
  "new-c21a": [SAME.none],
  "new-c21c": [
    "(c) at a terminal, C21c comes only after zekno asked for the values of shop-'s two secrets; with no terminal it is said at once. Whether the values typed were kept was not looked at. For the maintainer.",
  ],
  "new-r12a": [SAME.none],
  "new-e20": [SAME.stepRow, SAME.standIn],
  "new-f4a": [
    "(b) the summary comes first, then F4a, as `runner-old-version`.",
  ],
  "new-g20": [SAME.none],
  "new-g22": [
    "(b) the image key is the walk's. (c) G22's note is said for web and for worker, which share one build; the board draws web's.",
  ],
  "new-g22-fresh": ["(c) as `new-g22`, a note for each service."],
  "new-g25": [SAME.none],
  "new-g26": [
    "None in the board's rows, five lines of the help from `zekno rollback` to `zekno link`: the words and the order are the board's. The help's other lines stand above and below them, step 2's `zekno settings plan` among those below.",
  ],
  "new-g30": [
    SAME.numbers,
    "(b) the runner's `builds` answer was rewritten to say the restart; the line for each service is as `status-built`.",
  ],
  "new-g34a": [SAME.version],
  "new-g39a": [SAME.version],
  "new-g43": [
    "(b) the walk rolls back to deploy 6; the board's example is deploy 1.",
  ],
  "new-g44": [
    "(b) the walk rolls back to deploy 6; the board's example is deploy 4.",
  ],
  ...CLASSES_1B,
  ...CLASSES_2,
}
