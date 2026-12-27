# Feature 016, steps 1, 1b and 2: the walkthrough (T185, T186, T211, T212, T254, T255), captured from the real program

Drawn by `driver.ts` (one scene per process) and `walk.ts`, both in this folder, with the scenes in `walk/`, run with `bun --no-env-file walk.ts` from this folder. Each scene ran with `FORCE_COLOR=3`, `TZ=UTC`, `NO_COLOR` unset and a temporary folder of its own as `TMPDIR`, removed after it. The imports are relative paths into `apps/cli`, so nothing here names this machine.

Every single-command scene is `run` of `apps/cli/src/cli/cli.ts` with `inkUi` on the stand-in terminal of `apps/cli/test/support/terminal.ts` (100 columns, interactive), or with `plainUi` for no terminal; every app scene is the app's store, effects and `AppView` as `apps/cli/test/screens/scene/app.ts` opens them (100 by 30). The world is the docs' example world (`apps/cli/test/screens/scene/server.ts`): the stand-in server `prod-1` at `deploy@203.0.113.7`, reached over its stand-in `ssh`, whose release is this repository's runner, with the runner's stand-in for Docker (`apps/runner/test/support/docker/`), which builds; the runner's work folders for builds in a temporary folder. shop is built from source as `apps/cli/test/screens/scene/build.ts` writes it, with lines.md's example values: `web` on port 3000 and `worker`, one build with `Dockerfile` (`FROM node:22-slim`, `ARG API_URL`, `EXPOSE 3000`, `RUN npm ci` on line 9), 1,204 files and 18 MB sent (src 9 MB, public 6 MB, prisma 1 MB), `node_modules` and `.next` left out by `.dockerignore`, `.git`, `.env` and `.env.local` by zekno; `DATABASE_URL` and `SESSION_KEY` set; the stand-in Docker says Docker Engine 29.8.2 on x86-64 with 4 GB of memory. Keys in `memoryKeyStore()`, profiles in temporary folders. No real server, network, Docker, keychain or `~/.zekno`.

Arrangements that are the walk's own: the runner's number set in its `state.json` as deploys from elsewhere would leave it (014's `setNumber`), so shop runs deploy 6 and the next is 7, as the boards say; a deploy with no terminal first, so that state exists, and the code changed between deploys so each builds; the stand-in for Docker told how a build ends (`nextBuilds`), and the runner's answers rewritten or answered in its place by `apps/cli/test/support/build-session.ts` where a scene says so.

Conventions, as 015's walkthrough: the first row is the typed command, dim whole, where the boards draw only `$ ` dim; it is compared by its text. With no terminal, standard error comes first, then standard output, each line cut every 100 columns as the boards draw them. Trailing empty rows are left out. Rows are compared by their text, the spinner drawn as the boards draw it (`⠹`); the looks are in `walk/built.json`, and a difference of looks is named only where it was seen. A board's frame often starts at the panel or ends before the result: the rows above or below it are counted, not compared. In each `diff` block, `-` is a row only the board has, `+` a row only the program has.

Classes of a difference: (a) the program is wrong, fixed with a test that fails first; (b) the board shows what the program cannot know, or a value the walk did not set; (c) a state the program shows that no board covers. (b) and (c) are for the maintainer.

Rows of lines.md's section "Written after the approval of 2026-11-27" (A5's lines, A5a, A14's form with no `Dockerfile`, B15, B26's `.git` form, B30, C7's long path, C19's `.git` form, C21a to C21c, R12a, D14, D19, D20, E15a, E20, F4a, G20's `zekno.invalid` form, G22's notes, G25's `.dockerignore` form, G26's `logs` line, G30's restart, G34a, G39a, G43 and G44 found before signing) are skipped on the boards of T185 and drawn under BuildNewLines (T186). A draft of 2026-11-28 (lines.md, "Written on 2026-11-28") is in no scene.

No row of any capture holds a path, user name or host name of this machine: walk.ts refuses a scene whose rows hold its temporary folder, `/private/`, `/var/folders`, a `/Users/` other than the boards' `/Users/ada`, or this machine's user or host name, and with no terminal the walk's home is shown as the boards' `/Users/ada`.

Not drawn, each for the reason given, and listed for the maintainer: B12 (a folder of 184 MB); C2 (61,240 files); C3 and C4 (with a `.dockerignore` of `*` zekno still sends the Dockerfile and the `.dockerignore` and deploys, so C4 could not be reached; C3 likewise); C6 (a file changed while it is read); C21b (it names the person's home folder, a path of this machine); D3 (a second round of pieces); D14 and D20 (the upload is over before a Ctrl-C can reach it; a rewritten `pack_missing` makes the runner start the deploy first); D16 (a connection dropped during the build); D19, E15 and E15a (another app's build that holds the server while shop waits); E7 (the stand-in for Docker has no failure for a file the Dockerfile copies and zekno left out); E13 (a team list taken during the build); F7 to F10 (zekno 0.1.1 itself); F11; G36 and the Runner line of F14 (`zekno doctor` against runner 0.1.1); G43 and G44 found by the runner; J8 past one minute; J12 for B26; J17 to J19 (changes made on the settings screen); BuildRunner's panels 13 to 15, 17, 19 and 21, the kept lines of 015 and zekno 0.1.1. "Today's" panels are compared only where a scene draws them anyway.

Step 1b (T211, T212) is drawn in the same world, shop's web reading the build secret NPM_TOKEN as board BuildSecrets names it: the Dockerfile's `RUN npm ci`, still on line 9, reads it with `--mount=type=secret,id=NPM_TOKEN`, web's `build.secrets` names it, and it is set on prod-1 with `zekno secret set`, its value a marker made in the scene's own process (`walk/secrets-kit.ts`). `driver.ts` refuses a scene whose drawing holds one of those markers. The yes to H4 is the program's own, typed at a terminal, never written into `agreed.json` by the walk; where a scene needs it kept, shop's first deploy answered y at B24 and at H4, then the number was set to 5 and deploy 6 made with no terminal (`secretsAt`; for G45 and G46 deploys 4 and 6, as the boards roll back to deploy 4). The stand-in for Docker says Docker Engine 29.8.2, older than the newest the runner was checked with for build secrets (Docker Engine 29.10.1 with buildx 0.39.1, the runner's `COVERED`), so a build with secrets builds; F4b's scenes tell it to say 29.12.0. The rows of step 1b in lines.md's section "Written after the approval of 2026-11-27" (R12b, F4b, G22's note for a build with build secrets, H20) are skipped on the boards of T211 and drawn under BuildNewLinesLater (T212). Step 1b ships with step 1, in runner 0.1.2-dev.1 and protocol 6 (`BUILD_SECRETS_PROTOCOL`), so F3 (BuildSecrets' panels 16 and 17, BuildRunner's 26 and 27) is never said: a runner below protocol 6 gets F1 first. Not drawn for step 1b: F3, for that reason; B18's step 1 form (BuildSecrets' panel 13), since step 1b ships with step 1 and says B19 in its place; H6's second form, `✖ Nothing more was done. …`, which needs a run that made the key, a server or a value before H4; the docs rows (K29's step 1b form on BuildNewLinesLater, panel 13); the panels with no rows (BuildSecrets' 3, BuildSettings' 16, BuildRunner's 23); `zekno secret set` itself on BuildSecrets' panel 8, since the walk's value is a marker; and the panels of step 2. A scene compared with a panel that draws several commands names the one it is compared with ("its command 2"), whose empty rows at the end are left out; one that names none is compared with the command that matches best, as step 1's are. Where another board draws the same state, the scene is compared with it too ("Also compared with"). Since step 1b, walk.ts makes each scene's temporary folder by its real path, so the home under it is a real path, as a person's is: the program names a settings file by its real path, so with a home whose own path goes through a link, as the walk's had, the app's deploy panel showed that real path in its `from` row, not `~/…`.

Every scene was drawn again on 2026-12-01, so step 1's scenes show the forms decided after their boards were drawn. Each is a (b), said here once and not repeated in a scene's classes: every summary lists `zekno.app.json` and `zekno.json` (in a monorepo, with their path) under zekno's own rule, since zekno's own files are never sent (decided on 2026-11-29); with no terminal, a build of one service is `web is built with Dockerfile.` (B29, 2026-11-29); `summary-warnings` says B19 in place of B18, and `settings-unknown` and `settings-build-key` list `build-secrets` in G18 (step 1b); the app's Build section has its `secrets` row (J16, step 1b), so `app-settings-build` shows less of Networking. R14, E10 and G38 say the floor of 3 GB decided on 2026-11-30, as the boards now draw it, and `runner-low-disk`'s answer names the runner's floor, 3 GiB. The stand-in's builder stamps each of its lines with its step's start, so they read `#7 0.000`. The walk's `folder` (walk/first-deploy.ts) writes no file in place of the settings files a first deploy lacks: since zekno's own files are left out, scene/build.ts's own files keep 1,204.

Step 2 (T254, T255) is drawn in the same world with shop's folder holding no Dockerfile, no Compose file and, for a first deploy, no settings file: a Node app's `package.json`, its lockfile and `server.js`. The CLI's stand-ins for Railpack's release and mise's (`apps/cli/test/railpack/stand-ins.ts`) serve both from a table, as GitHub redirects, and the stand-in `railpack` writes the plan Railpack 0.44.0 made for `node-railpack` and the info file a check kept (`results/railpack-info.macos.json`), once the checked mise is placed; a temporary folder stands in for `/tmp/railpack`. Nothing reaches the network and no real Railpack, mise or Docker runs. So the versions shown are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, where the boards say Railpack 0.43.1, and the sizes are the stand-in files', 1 MB each, where the boards say 24 MB and 38 MB: each is a (b). Drawn for step 2 on 2026-12-01: what zekno says on this machine before anything is signed. Drawn since 2026-12-27 too: the scenes that need a kept copy made first (a command of the real program in the scene, its rows not kept), the summary's short plan, and the scenes whose deploy builds on the server, `zekno status`, `zekno doctor` and the app's screens after one. The runner's stand-in for Docker builds a Railpack plan as it builds a Dockerfile, so such a deploy runs to its end, and the build lines under it are the stand-in's, not Railpack's. Not drawn for step 2, each listed for the maintainer: I30, which needs a deploy signed by a zekno that pinned another Railpack; I23, since the pin names the four systems zekno runs on and the walk runs on one of them; I32 to I35 and I40, whose folder is the machine's own `/tmp/railpack` in the program and a temporary one in the walk; the rows drawn only on the boards `BuildNewLines1201Step2` and `BuildNewLines1201Step2Docs`, which the walk does not read (R12c and G50's warning among them); and the docs rows of BuildNewLinesLater's panels 17 to 21.

Every scene was drawn again on 2026-12-27, against the commit named below, with the 29 scenes added that day (`walk/railpack-kept.ts`, `walk/railpack-boards.ts`). With step 2 built, four of step 1's scenes draw another state than their panel does: `fault-railpack` and `fault-railpack-plain` stop at I36 in place of F5, `settings-railpack` shows G14's change in place of G20's refusal and is compared with no panel, and `settings-not-builder` says `Use dockerfile or railpack.`; the help has `zekno settings plan`; and the runner is 0.1.2-dev.2. Each is classed in its scene. That day the walk found one (a): the spinner of a step, the fetch lines among them, was drawn in cyan, a colour the stored screens' format does not know, where the boards draw it in the brand's blue. It is fixed with a test that failed first (`apps/cli/src/ui/ink/spinner.tsx`, `apps/cli/test/ui/ink/spinner.test.ts`), and the two scenes of a fetch in progress are drawn with it. Two (a) are listed and not fixed, for the maintainer to say which is right: the empty rows around a first deploy's summary (`railpack-second-question`, as step 1's), and the Builder question of the settings screen, a list on the board and a typed field in the program (`railpack-app-builder`).

Drawn against: fc23f29 fix(runner): a Railpack build's cache key ends with `_`, so no two apps share a cache folder (S3-4), the tree of apps/ and packages/ clean (236 scenes).

## The scenes

## BuildFirstDeploy

The first `zekno deploy` in a folder with a Dockerfile and no settings file, and `zekno settings init` there (A1 to A18, G25).

### `first-asks`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, no .dockerignore; the screen while A7 is open, then Esc. Panels 4 and 5 draw parts of this screen.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFirstDeploy, panel 1 (New · the first zekno deploy, while it asks)

```text
$ zekno deploy
  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.
Sends this folder to your server  sealed, so only your server can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
Writes zekno.app.json
  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
  Networking    port        3000, not published
  web is given PORT=3000, to match its port.
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/.next                                                                  │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
? Build this folder on your server? This writes zekno.app.json and .dockerignore.
  ❯ Build, port 3000  the port the Dockerfile names
    Build, another port
    Build, no port    for a worker that nothing reaches
    Don't build       nothing is written
  ↑↓ move   enter choose   esc leave
```

Rows compared: 21 the same, 16 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- 
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
+ ╭───────────────────────────────────────────────────────────────────────────╮
+ │ # Written by zekno deploy. What is listed here is not sent to the server. │
+ │ **/.next                                                                  │
+ │ **/node_modules                                                           │
+ │ **/.venv                                                                  │
+ ╰───────────────────────────────────────────────────────────────────────────╯
-   ╭───────────────────────────────────────────────────────────────────────────╮
-   │ # Written by zekno deploy. What is listed here is not sent to the server. │
-   │ **/node_modules                                                           │
-   │ .next                                                                     │
-   │ **/.venv                                                                  │
-   ╰───────────────────────────────────────────────────────────────────────────╯
- 
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (a), not fixed here: the board draws an empty row after A1 and another before the question, and sets the `.dockerignore` box in by two columns; the program draws no empty row and the box at the left edge. `apps/cli/test/scenarios/build-first-deploy-terminal.test.ts` (T140, T152) pins the program's form, so the change belongs to that lane, once the maintainer says which is right.
- (b) A5's box is drawn under BuildNewLines (T186): the proposal writes .gitignore's `.next` as `**/.next` and lists it before the dependency folders.

### `first-build-port`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, no .dockerignore; Enter at A7, then the screen once `? Your name ›` shows, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFirstDeploy, panel 2 (New · what the answer leaves, then today's opening line)

```text
$ zekno deploy
  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.
Sends this folder to your server  sealed, so only your server can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
Writes zekno.app.json
  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
  Networking    port        3000, not published
  web is given PORT=3000, to match its port.
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/.next                                                                  │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
✔ Build  port 3000
✔ Written zekno.app.json and .dockerignore
  Nothing is set up on this machine yet. Three things first: your key, a server, this app.

? Your name ›
✖ Nothing was done.
```

Rows compared: 5 the same, 1 differ. Not compared: 22 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- (a), not fixed here: the board draws an empty row after A1 and another before the question, and sets the `.dockerignore` box in by two columns; the program draws no empty row and the box at the left edge. `apps/cli/test/scenarios/build-first-deploy-terminal.test.ts` (T140, T152) pins the program's form, so the change belongs to that lane, once the maintainer says which is right.
- (c) Esc at `? Your name ›` after the files were written says `✖ Nothing was done.`, where the habit of lines.md (B25) says `Nothing more was done. …` once this run made something. No board draws it; for the maintainer.

### `first-port-refused`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, no .dockerignore; `Build, another port`, then 80800 typed at `? Port ›` and Enter; the screen the moment A11's reason shows.
- Command: `zekno deploy`, exit status -1
- Compared with: BuildFirstDeploy, panel 3 (New · the other answers)

```text
$ zekno deploy
  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.
Sends this folder to your server  sealed, so only your server can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
Writes zekno.app.json
  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
  Networking    port        3000, not published
  web is given PORT=3000, to match its port.
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/.next                                                                  │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
? Port › 80800
  That is not a port. Use a port from 1 to 65535.
```

Rows compared: 2 the same, 4 differ. Not compared: 22 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- ✔ Build  port 8080
- ✔ Written zekno.app.json and .dockerignore
- ✔ Build  no port
- ✔ Written zekno.app.json and .dockerignore
```

Differences from the board:

- (a) fixed: A11's reason said only `Use a port from 1 to 65535.`; it now says `That is not a port. Use a port from 1 to 65535.`, as the board and today's port words do (`apps/cli/src/asking/first-build.ts`; test `apps/cli/test/asking/first-build-port.test.ts`, which failed first).

### `first-port-8080`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, no .dockerignore; `Build, another port`, 8080 at `? Port ›`, the screen once `? Your name ›` shows, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFirstDeploy, panel 3 (New · the other answers)

```text
$ zekno deploy
  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.
Sends this folder to your server  sealed, so only your server can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
Writes zekno.app.json
  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
  Networking    port        3000, not published
  web is given PORT=3000, to match its port.
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/.next                                                                  │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
✔ Build  port 8080
✔ Written zekno.app.json and .dockerignore
  Nothing is set up on this machine yet. Three things first: your key, a server, this app.

? Your name ›
✖ Nothing was done.
```

Rows compared: 2 the same, 4 differ. Not compared: 22 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

```diff
- ? Port › 80800
-   That is not a port. Use a port from 1 to 65535.
- ✔ Build  no port
- ✔ Written zekno.app.json and .dockerignore
```

Differences from the board:

- None: the words and the order are the board's.

### `first-no-port`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, no .dockerignore; `Build, no port`, the screen once `? Your name ›` shows, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFirstDeploy, panel 3 (New · the other answers)

```text
$ zekno deploy
  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.
Sends this folder to your server  sealed, so only your server can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
Writes zekno.app.json
  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
  Networking    port        3000, not published
  web is given PORT=3000, to match its port.
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/.next                                                                  │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
✔ Build  no port
✔ Written zekno.app.json and .dockerignore
  Nothing is set up on this machine yet. Three things first: your key, a server, this app.

? Your name ›
✖ Nothing was done.
```

Rows compared: 2 the same, 4 differ. Not compared: 22 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

```diff
- ? Port › 80800
-   That is not a port. Use a port from 1 to 65535.
- ✔ Build  port 8080
- ✔ Written zekno.app.json and .dockerignore
```

Differences from the board:

- None: the words and the order are the board's.

### `first-dockerfile-no-port`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, a .dockerignore there, and a Dockerfile with no EXPOSE line; the screen while A7 is open, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFirstDeploy, panel 6 (New · the Dockerfile names no port)

```text
$ zekno deploy
  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.
Sends this folder to your server  sealed, so only your server can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
Writes zekno.app.json
  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
? Build this folder on your server? This writes zekno.app.json.
  ❯ Build, with a port
    Build, no port  for a worker that nothing reaches
    Don't build     nothing is written
  ↑↓ move   enter choose   esc leave
```

Rows compared: 17 the same, 6 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- 
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
- 
- ✔ Build  no port
- ✔ Written zekno.app.json
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (a), not fixed here: the board draws an empty row after A1 and another before the question, and sets the `.dockerignore` box in by two columns; the program draws no empty row and the box at the left edge. `apps/cli/test/scenarios/build-first-deploy-terminal.test.ts` (T140, T152) pins the program's form, so the change belongs to that lane, once the maintainer says which is right.

### `first-dockerfile-no-port-answered`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, a .dockerignore there, a Dockerfile with no EXPOSE line; `Build, no port`, the screen once `? Your name ›` shows, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFirstDeploy, panel 6 (New · the Dockerfile names no port)

```text
$ zekno deploy
  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.
Sends this folder to your server  sealed, so only your server can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
Writes zekno.app.json
  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
✔ Build  no port
✔ Written zekno.app.json
  Nothing is set up on this machine yet. Three things first: your key, a server, this app.

? Your name ›
✖ Nothing was done.
```

Rows compared: 14 the same, 9 differ. Not compared: 0 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

```diff
- 
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
- 
- ? Build this folder on your server? This writes zekno.app.json.
-   ❯ Build, with a port
-     Build, no port  for a worker that nothing reaches
-     Don't build     nothing is written
-   ↑↓ move   enter choose   esc leave
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (a), not fixed here: the board draws an empty row after A1 and another before the question, and sets the `.dockerignore` box in by two columns; the program draws no empty row and the box at the left edge. `apps/cli/test/scenarios/build-first-deploy-terminal.test.ts` (T140, T152) pins the program's form, so the change belongs to that lane, once the maintainer says which is right.
- (b) the board draws the question and its answer in one frame; the program leaves only the answer once chosen, as every list does.

### `first-several`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, a .dockerignore there, beside `Dockerfile` a `Dockerfile.dev` (EXPOSE 5173) and an `api/Dockerfile` (EXPOSE 8080); the screen while A14 is open, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFirstDeploy, panel 7 (New · several Dockerfiles)

```text
$ zekno deploy
? Build from which Dockerfile?
  ❯ Dockerfile      names port 3000
    Dockerfile.dev  names port 5173
    api/Dockerfile  names port 8080
  ↑↓ move   enter choose   esc leave
```

Rows compared: 6 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 24 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `first-several-chosen`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, as `first-several`; `Dockerfile.dev` chosen, the screen while A7 is open, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFirstDeploy, panel 7 (New · several Dockerfiles)

```text
$ zekno deploy
✔ Dockerfile  Dockerfile.dev
  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.
Sends this folder to your server  sealed, so only your server can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
Writes zekno.app.json
  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile.dev
  Networking    port        5173, not published
  web is given PORT=5173, to match its port.
? Build this folder on your server? This writes zekno.app.json.
✖ Nothing was done.
```

Rows compared: 16 the same, 9 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 6 rows of the board's other commands or frames.

```diff
- 
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
- 
-   ❯ Build, port 5173  the port the Dockerfile names
-     Build, another port
-     Build, no port    for a worker that nothing reaches
-     Don't build       nothing is written
-   ↑↓ move   enter choose   esc leave
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (a), not fixed here: the board draws an empty row after A1 and another before the question, and sets the `.dockerignore` box in by two columns; the program draws no empty row and the box at the left edge. `apps/cli/test/scenarios/build-first-deploy-terminal.test.ts` (T140, T152) pins the program's form, so the change belongs to that lane, once the maintainer says which is right.

### `first-esc`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, no .dockerignore; Esc at A7, the screen as the command ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFirstDeploy, panel 9 (Kept · don't build, Esc or Ctrl-C)

```text
$ zekno deploy
  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.
Sends this folder to your server  sealed, so only your server can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
Writes zekno.app.json
  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
  Networking    port        3000, not published
  web is given PORT=3000, to match its port.
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/.next                                                                  │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
? Build this folder on your server? This writes zekno.app.json and .dockerignore.
✖ Nothing was done.
```

Rows compared: 2 the same, 0 differ. Not compared: 22 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `first-plain`

- How: `run` of the CLI with no terminal; shop's folder with its Dockerfile and no settings file, on a machine with prod-1 added; `zekno deploy --app shop --server prod-1`. With nothing set up, `zekno deploy` says first that there is no team; with a team and no link, that it needs `--server`.
- Command: `zekno deploy --app shop --server prod-1 2>&1 | cat`, exit status 1
- Compared with: BuildFirstDeploy, panel 11 (Kept · no terminal, or --json)

```text
$ zekno deploy --app shop --server prod-1 2>&1 | cat
No Compose file at /Users/ada/code/shop/compose.yaml. Point to one with `-f <file>`.
```

Rows compared: 1 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (c) with nothing set up, `zekno deploy` with no terminal says first `No team on this machine yet.`, and with a team and no link that it needs `--server`; A16's sentence comes only with `--app` and `--server`. The words of A16 are the board's.

### `first-both-files`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, with both a zekno.app.json (shop's, built) and a compose.yaml; the screen while A17 is open, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFirstDeploy, panel 12 (Today's · both files here: deploy from which file?)

```text
$ zekno deploy
? Deploy from which file?
  ❯ zekno.app.json  your settings
    compose.yaml    a Compose file written by hand
  ↑↓ move   enter choose   esc leave
```

Rows compared: 5 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 2 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `init-asks`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, a .dockerignore there; `zekno settings init`, the screen while its question is open, then Esc.
- Command: `zekno settings init`, exit status 1
- Compared with: BuildFirstDeploy, panel 13 (New · zekno settings init in the same folder)

```text
$ zekno settings init
? Build this folder on your server? This writes zekno.app.json.
  ❯ Build, port 3000      the port the Dockerfile names
    Build, another port
    Build, no port        for a worker that nothing reaches
    Run an image instead  asks for its name
  ↑↓ move   enter choose   esc leave
```

Rows compared: 7 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `init-built`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, a .dockerignore there; `zekno settings init`, Enter at its question and at `? Service name › web`.
- Command: `zekno settings init`, exit status 0
- Compared with: BuildFirstDeploy, panel 15 (New · build, then today's questions)

```text
$ zekno settings init
✔ Build  port 3000
? Service name › web
✔ Written zekno.app.json  Run zekno deploy to use it.
```

Rows compared: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `init-image`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder (scene/build.ts) with its Dockerfile, no zekno.app.json, no compose.yaml, nothing set up on this machine, a .dockerignore there; `zekno settings init`, `Run an image instead`, `ghcr.io/example/shop-web:1.4.2` at `? Image ›`, Enter at `? Service name › web`.
- Command: `zekno settings init`, exit status 0
- Compared with: BuildFirstDeploy, panel 16 (Today's · run an image instead)

```text
$ zekno settings init
? Image › ghcr.io/example/shop-web:1.4.2
? Service name › web
✔ Written zekno.app.json  Run zekno deploy to use it.
```

Rows compared: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

## BuildSummary

The summary before signing, its warnings and notes, the questions of a first deploy from a folder, and its plain sentences (B1 to B30).

### `summary-first`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; the first deploy from the folder on this machine, so B20, B21 and B24; y at B24; the screen as the deploy ended. Nothing was deployed before, so this is deploy 1 and the panel has no replaces row.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildSummary, panel 1 (New · the first deploy from this folder on this machine)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  NODE_ENV, PORT, DATABASE_URL and SESSION_KEY reach only the running app, not the build of web. A
  build reads a plain variable only when the Dockerfile declares it with ARG.
  NODE_ENV and DATABASE_URL reach only the running app, not the build of worker. A build reads a
  plain variable only when the Dockerfile declares it with ARG.
  This signature does not cover what the build downloads while it runs, such as base images named by
  tag and packages.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N) yes

╭─ Deploy 1 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 2.2s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 27 the same, 13 differ. Not compared: 0 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
- ! This folder has changes that are not committed yet. They are sent and built too.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   NODE_ENV and DATABASE_URL reach only the running app, not the build of worker. A build reads a
+   plain variable only when the Dockerfile declares it with ARG.
+ ╭─ Deploy 1 ───────────────────────────────────────────────────╮
- ╭─ Deploy 7 ───────────────────────────────────────────────────╮
- │ replaces  deploy 6                                           │
- ✔ Checked  ⠹ Signed  ○ Sent  ○ Building  ○ Starting
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (b) the board's folder has changes not committed (B13); the walk's folder is in no git repository zekno can follow, so B13 does not show.
- (b) B7 is said for `.env.local` too: the board's folder has both files but draws B7 for `.env` only, where B7's row asks for each `.env` or `.env.*` left out (BuildDeploy draws both).
- (c) B20 is said twice, for web and for worker, though both share one build; no board draws the worker's. For the maintainer.
- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).
- (b) the board draws a moment while it runs (`⠹ Signed`); the scene's screen is the end of the run.

### `summary-later`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6, deployed from this folder at a terminal; API_URL changed since; the screen as deploy 7 ended. Panels 3 to 5 draw parts of this screen.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildSummary, panel 2 (New · a later deploy: the summary before signing)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  API_URL changed, and the build of web reads it, so web is sent and built again.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 2.2s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 23 the same, 8 differ. Not compared: 0 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
- │ replaces  deploy 6                                           │
- ✔ Checked  ⠹ Signed  ○ Sent  ○ Building  ○ Starting
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (b) B7 is said for `.env.local` too: the board's folder has both files but draws B7 for `.env` only, where B7's row asks for each `.env` or `.env.*` left out (BuildDeploy draws both).
- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).
- (b) the board draws a moment while it runs (`⠹ Signed`); the scene's screen is the end of the run.

### `summary-monorepo`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in apps/shop of a git repository whose top holds shop's code (a .git with no commit); both services sent from `../..`, web with Dockerfile, worker with docker/worker.Dockerfile; assets/shared a link out of the folder sent; y at B24; the screen as deploy 1 ended.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildSummary, panel 7 (New · the block's other forms)

```text
$ zekno deploy
Sends ../.. to prod-1  the top of this git repository, sealed, so only prod-1 can open it
  files     1,205 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, apps/shop/zekno.app.json, apps/shop/zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
            assets/shared (a link that leads out of this folder)
  builds    web with Dockerfile, worker with docker/worker.Dockerfile
  reads     API_URL (a plain variable)
! This folder has changes that are not committed yet. They are sent and built too.
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  NODE_ENV, PORT, DATABASE_URL and SESSION_KEY reach only the running app, not the build of web. A
  build reads a plain variable only when the Dockerfile declares it with ARG.
  API_URL, NODE_ENV and DATABASE_URL reach only the running app, not the build of worker. A build
  reads a plain variable only when the Dockerfile declares it with ARG.
  This signature does not cover what the build downloads while it runs, such as base images named by
  tag and packages.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N) yes

╭─ Deploy 1 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web with Dockerfile, worker with docker/worker.Do… │
│ sends     1,205 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 3.0s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 6 the same, 7 differ. Not compared: 0 rows of the program above the board's frame and 34 below it; 0 rows of the board's other commands or frames.

```diff
+   files     1,205 files, 18 MB
-   files     1,204 files, 18 MB
+   left out  .next, node_modules (.dockerignore)
+             .git, apps/shop/zekno.app.json, apps/shop/zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
-   reads     web: API_URL
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (b) 1,205 files: the walk's repository adds docker/worker.Dockerfile to the 1,204.
- (a)? `reads` says `API_URL (a plain variable)` where the board draws `web: API_URL`: only web's build reads a plain variable here, and the program uses B10's form for one build that reads. B10 gives `web: API_URL` for two builds; whether it is for two builds that read, or two builds in all, is for the maintainer.
- (b) B13 shows: the walk's repository has no commit.

### `summary-fresh`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; `zekno deploy --fresh`, the screen as deploy 7 ended.
- Command: `zekno deploy --fresh`, exit status 0
- Compared with: BuildSummary, panel 8 (New · a fresh build)

```text
$ zekno deploy --fresh
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  The build of web is fresh: every base image is fetched again, and no cached step is used.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one fresh build with Dockerfile    │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 2.1s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 23 the same, 8 differ. Not compared: 0 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
- │ replaces  deploy 6                                           │
- ✔ Checked  ⠹ Signed  ○ Sent  ○ Building  ○ Starting
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (b) B7 is said for `.env.local` too: the board's folder has both files but draws B7 for `.env` only, where B7's row asks for each `.env` or `.env.*` left out (BuildDeploy draws both).
- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).
- (b) the board draws a moment while it runs (`⠹ Signed`); the scene's screen is the end of the run.

### `summary-warnings`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; then the Dockerfile declares ARG HTTP_PROXY, ARG DOCKER_HOST and ARG SESSION_KEY, and web's plain variables set HTTP_PROXY and DOCKER_HOST; the screen as deploy 7 ended. B12 (184 MB) is not drawn here, and B15's warning went with item 11 (a).
- Command: `zekno deploy`, exit status 0
- Compared with: BuildSummary, panel 9 (New · each warning)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The build of web is not given HTTP_PROXY: the builder would read that name as a setting of its
  own.
! The build of web is not given DOCKER_HOST: zekno reserves that name for itself.
! The build of web is not given SESSION_KEY: it is a secret of shop, and a secret never reaches a
  build through ARG. To give it to the build, run zekno settings set web.build-secrets SESSION_KEY,
  and read it in the Dockerfile with RUN --mount=type=secret,id=SESSION_KEY.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  NODE_ENV, HTTP_PROXY, DOCKER_HOST, PORT, DATABASE_URL and SESSION_KEY reach only the running app,
  not the build of web. A build reads a plain variable only when the Dockerfile declares it with
  ARG.
  NODE_ENV and DATABASE_URL reach only the running app, not the build of worker. A build reads a
  plain variable only when the Dockerfile declares it with ARG.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 2.3s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 6 the same, 6 differ. Not compared: 9 rows of the program above the board's frame and 26 below it; 0 rows of the board's other commands or frames.

```diff
- ! This deploy sends 184 MB. Largest: public 120 MB, data 40 MB. To send less, list what the build
-   does not need in .dockerignore.
- ! This folder has changes that are not committed yet. They are sent and built too.
- ! prod-1 ignores the # syntax= line of web's Dockerfile. It reads the file with the Dockerfile
-   version built into its Docker.
-   build through ARG.
```

Differences from the board:

- (b) B15's warning went with item 11 (a) (check L2, 2026-11-28); the board still draws it. B12 is not drawn: it needs a folder of 184 MB.

### `summary-notes`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; the first deploy from the folder on this machine, with certs/server.key (a private key) in the folder and web's build.network none; y at B24; the screen as deploy 1 ended.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildSummary, panel 12 (New · each note)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,203 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local, certs/server.key (they look like they hold secrets)
  builds    web with Dockerfile, worker with Dockerfile
  reads     web: API_URL
            worker: API_URL
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  certs/server.key was left out: it looks like a private key. To send it, run zekno settings set
  web.include certs/server.key.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  NODE_ENV, PORT, DATABASE_URL and SESSION_KEY reach only the running app, not the build of web. A
  build reads a plain variable only when the Dockerfile declares it with ARG.
  NODE_ENV and DATABASE_URL reach only the running app, not the build of worker. A build reads a
  plain variable only when the Dockerfile declares it with ARG.
  This signature does not cover what the build downloads while it runs, such as base images named by
  tag and packages.
  The RUN steps of web's build have no network. The builder still fetches base images, and files
  that ADD names by URL.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N) yes

╭─ Deploy 1 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web with Dockerfile, worker with Dockerfile        │
│ sends     1,203 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 3.0s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 13 the same, 23 differ. Not compared: 15 rows of the program above the board's frame and 2 below it; 0 rows of the board's other commands or frames.

```diff
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
- 
- 
- 
+   NODE_ENV and DATABASE_URL reach only the running app, not the build of worker. A build reads a
+   plain variable only when the Dockerfile declares it with ARG.
- 
- 
+ ? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
+   (y/N) yes
+ ╭─ Deploy 1 ───────────────────────────────────────────────────╮
+ │ app       shop                                               │
+ │ server    prod-1                                             │
+ │ from      zekno.app.json  2 services: web, worker            │
+ │ builds    web with Dockerfile, worker with Dockerfile        │
+ │ sends     1,203 files, 18 MB                                 │
+ │ secrets   2                                                  │
+ ╰──────────────────────────────────────────────────────────────╯
+ 
+ ✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started
-   API_URL changed, and the build of web reads it, so web is sent and built again.
-   The build of web is fresh: every base image is fetched again, and no cached step is used.
```

Differences from the board:

- (b) B7 is said for `.env.local` too: the board's folder has both files but draws B7 for `.env` only, where B7's row asks for each `.env` or `.env.*` left out (BuildDeploy draws both).
- (c) B20 is said twice, for web and for worker, though both share one build; no board draws the worker's. For the maintainer.
- (b) the board lists each note apart, with empty rows; the program says them one after another. B23 and D13 are drawn by `summary-later` and `summary-fresh`. web's network `none` makes web and worker two builds, so the panel says `web with Dockerfile, worker with Dockerfile`.

### `summary-file-question`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; certs/server.key added and named in web's source.include; the screen while B26 is open, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSummary, panel 13 (New · a file the settings name: the question)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,203 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local, certs/server.key (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
? Send certs/server.key to prod-1? It looks like a private key, and zekno.app.json names it. (y/N)
```

Rows compared: 6 the same, 15 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+   files     1,203 files, 18 MB
-   files     1,204 files, 18 MB
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
+             .env, .env.local, certs/server.key (they look like they hold secrets)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
-             .env, .env.local (they look like they hold secrets)
+ ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (b) 1,203 files: certs/server.key is left out while the question is open.
- (c) the program lists certs/server.key under `left out` and says the warnings and notes before B26; the board draws the block alone, then the question. For the maintainer.

### `summary-no-at-b24`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; the first deploy from the folder on this machine; n at B24; the screen as the command ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSummary, panel 15 (Kept · no, Esc or Ctrl-C)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  NODE_ENV, PORT, DATABASE_URL and SESSION_KEY reach only the running app, not the build of web. A
  build reads a plain variable only when the Dockerfile declares it with ARG.
  NODE_ENV and DATABASE_URL reach only the running app, not the build of worker. A build reads a
  plain variable only when the Dockerfile declares it with ARG.
  This signature does not cover what the build downloads while it runs, such as base images named by
  tag and packages.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N) no
✖ Nothing was done.
```

Rows compared: 3 the same, 4 differ. Not compared: 22 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- ? Send certs/server.key to prod-1? It looks like a private key, and zekno.app.json names it. (y/N)
-   no
- ✖ Nothing more was done.
-   What was set up so far is kept: run zekno deploy again to carry on.
```

Differences from the board:

- None: the words and the order are the board's.

### `summary-no-at-b26`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; certs/server.key named in web's source.include; n at B26; the screen as the command ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSummary, panel 15 (Kept · no, Esc or Ctrl-C)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,203 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local, certs/server.key (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
? Send certs/server.key to prod-1? It looks like a private key, and zekno.app.json names it. (y/N)
  no
✖ Nothing was done.
```

Rows compared: 2 the same, 5 differ. Not compared: 16 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
- ? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
-   (y/N) no
- ✖ Nothing was done.
- ✖ Nothing more was done.
-   What was set up so far is kept: run zekno deploy again to carry on.
```

Differences from the board:

- None: the words and the order are the board's.

### `summary-after-yes`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; certs/server.key named in web's source.include, y at B26 at deploy 7; then the code changed and deploy 8, the screen as it ended.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildSummary, panel 16 (New · after the yes)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files      1,203 files, 18 MB
  largest    src 9 MB, public 6 MB, prisma 1 MB
  left out   .next, node_modules (.dockerignore)
             .git, zekno.app.json, zekno.json (zekno's own rule)
             .env, .env.local, certs/server.key (they look like they hold secrets)
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files      1,204 files, 18 MB
  largest    src 9 MB, public 6 MB, prisma 1 MB
  left out   .next, node_modules (.dockerignore)
             .git, zekno.app.json, zekno.json (zekno's own rule)
             .env, .env.local (they look like they hold secrets)
  also sent  certs/server.key (zekno.app.json names it, and you agreed on this machine)
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  builds     web with Dockerfile, worker with Dockerfile
  reads      web: API_URL
             worker: API_URL
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 8 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web with Dockerfile, worker with Dockerfile        │
│ sends     2,407 files, 36 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 3.2s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 6 the same, 16 differ. Not compared: 0 rows of the program above the board's frame and 27 below it; 0 rows of the board's other commands or frames.

```diff
+   files      1,203 files, 18 MB
+   largest    src 9 MB, public 6 MB, prisma 1 MB
+   left out   .next, node_modules (.dockerignore)
+              .git, zekno.app.json, zekno.json (zekno's own rule)
+              .env, .env.local, certs/server.key (they look like they hold secrets)
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   left out   .next, node_modules (.dockerignore)
+              .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out   node_modules, .next (.dockerignore)
-              .git (zekno's own rule)
-   builds     web and worker, one build with Dockerfile
-   reads      API_URL (a plain variable)
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (b) read again on 2026-12-01: web's source.include names certs/server.key and the worker's does not, so they are two builds, each with its folder's block, in the order of their builds' least key (`pack/facts.ts`, `folderOrder`). The keys changed when zekno's own files left the folder sent (2026-11-29), so the worker's block, with certs/server.key left out, now comes first; the board draws web's alone.

### `summary-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; API_URL changed since.
- Command: `zekno deploy 2>&1 | cat`, exit status 0
- Compared with: BuildSummary, panel 17 (New · no terminal: the same facts as sentences)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
API_URL changed, and the build of web reads it, so web is sent and built again.
Deploy 7 of shop is running on prod-1 with 2 secrets.
```

Rows compared: 10 the same, 8 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
+ Left out by .dockerignore: .next, node_modules.
+ Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
+ secrets.
- Left out by .dockerignore: node_modules, .next.
- Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
+ .env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
+ ecret import .env.local`.
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (b) B7 is said for `.env.local` too: the board's folder has both files but draws B7 for `.env` only, where B7's row asks for each `.env` or `.env.*` left out (BuildDeploy draws both).

### `summary-plain-monorepo`

- How: `run` of the CLI with no terminal, in apps/shop of the git repository of `summary-monorepo`; the first deploy from there, so B20 and B21 too.
- Command: `zekno deploy 2>&1 | cat`, exit status 0
- Compared with: BuildSummary, panel 18 (New · no terminal: with B2 and B6)

```text
$ zekno deploy 2>&1 | cat
Sends 1,205 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Sends ../.., the top of this git repository.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, apps/shop/zekno.app.json, apps/shop/zekno.json; .env and .env.local, which
look like they hold secrets.
web is built with Dockerfile.
worker is built with docker/worker.Dockerfile.
The build of web reads API_URL.
This folder has changes that are not committed yet. They are sent and built too.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any time
.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
NODE_ENV, PORT, DATABASE_URL and SESSION_KEY reach only the running app, not the build of web. A bui
ld reads a plain variable only when the Dockerfile declares it with ARG.
API_URL, NODE_ENV and DATABASE_URL reach only the running app, not the build of worker. A build read
s a plain variable only when the Dockerfile declares it with ARG.
This signature does not cover what the build downloads while it runs, such as base images named by t
ag and packages.
Deploy 1 of shop is running on prod-1 with 2 secrets.
```

Rows compared: 7 the same, 18 differ. Not compared: 2 rows of the program above the board's frame and 7 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
- Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
+ Left out by .dockerignore: .next, node_modules.
+ Left out by zekno: .git, apps/shop/zekno.app.json, apps/shop/zekno.json; .env and .env.local, which
+ look like they hold secrets.
+ web is built with Dockerfile.
+ worker is built with docker/worker.Dockerfile.
- Left out by .dockerignore: node_modules, .next.
- Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
- Also sent: certs/server.key, which zekno.app.json names and you agreed to on this machine.
- web and worker are built once, with Dockerfile.
+ This folder has changes that are not committed yet. They are sent and built too.
+ The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any time
+ .
+ To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+ .env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
+ ecret import .env.local`.
- Deploy 7 of shop is running on prod-1 with 2 secrets.
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (b) B7 is said for `.env.local` too: the board's folder has both files but draws B7 for `.env` only, where B7's row asks for each `.env` or `.env.*` left out (BuildDeploy draws both).
- (b) the walk's repository has two recipes and no certs/server.key agreed; the board draws one build and B6.
- (b) read again on 2026-12-01: for two builds the program says `web is built with Dockerfile.` and `worker is built with docker/worker.Dockerfile.`, B29's form of 2026-11-29 for a build of one service; the board draws one build.

## BuildStops

The stops before signing (C1 to C21c).

### `stop-too-large`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; no .dockerignore, node_modules 612 MB and .next 98 MB (sparse files).
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 1 (New · C1 to C7 · the folder and its files)

```text
$ zekno deploy
✖ This deploy would send 728 MB, over the 537 MB a deploy can carry.
  Largest: node_modules 612 MB, .next 98 MB, src 9 MB. List them in .dockerignore, then deploy
  again. Nothing was signed.
```

Rows compared: 1 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 3 below it; 30 rows of the board's other commands or frames.

```diff
- ✖ public/fonts/…/inter-variable-latin-ext.woff2 cannot be sent: its path is too long.
-   Rename it, or list it in .dockerignore. Nothing was signed.
```

Differences from the board:

- (b) 728 MB and `src 9 MB` third: the walk's folder sends its code too; the board's sum is 734 MB of two folders.

### `stop-too-large-plain`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; shop runs deploy 6; as `stop-too-large`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildStops, panel 2 (New · with no terminal)

```text
$ zekno deploy 2>&1 | cat
This deploy would send 728 MB, over the 537 MB a deploy can carry. Largest: node_modules 612 MB, .ne
xt 98 MB, src 9 MB. List them in .dockerignore, then deploy again. Nothing was signed.
```

Rows compared: 0 the same, 0 differ. Not compared: 3 rows of the program above the board's frame and 0 below it; 30 rows of the board's other commands or frames.

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.
- (b) as `stop-too-large`.

### `stop-unreadable`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; public/video.mp4 that zekno cannot read (mode 000).
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 1 (New · C1 to C7 · the folder and its files)

```text
$ zekno deploy
✖ zekno could not read public/video.mp4 in this folder.
  Check that you can read it, or list it in .dockerignore. Nothing was signed.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 29 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `stop-control-character`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; a file `src/caf\u0001.txt`, its name holding a control character.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 1 (New · C1 to C7 · the folder and its files)

```text
$ zekno deploy
✖ src/caf?.txt cannot be sent: its name holds a control character.
  Rename it, or list it in .dockerignore. Nothing was signed.
```

Rows compared: 2 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 30 rows of the board's other commands or frames.

```diff
+ ✖ src/caf?.txt cannot be sent: its name holds a control character.
- ✖ public/fonts/…/inter-variable-latin-ext.woff2 cannot be sent: its path is too long.
```

Differences from the board:

- (b) the board's form is for a name not valid UTF-8, which macOS cannot hold; the program's form for a control character, `its name holds a control character`, is C7's other wording.

### `stop-compose-builds`

- How: `run` of the CLI at the stand-in terminal, in shop's folder with a compose.yaml written by hand whose web asks Docker to build, linked to shop on prod-1.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 3 (New · C8 to C13 · a Compose file, the Dockerfile's images and ADD lines)

```text
$ zekno deploy
✖ compose.yaml asks Docker to build web.
  zekno builds from a settings file only: run zekno settings init to start one. Nothing was signed.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 20 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `stop-compose-reserved`

- How: `run` of the CLI at the stand-in terminal, in shop's folder with a compose.yaml written by hand whose web runs `zekno.invalid/shop:1`, linked to shop on prod-1.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 3 (New · C8 to C13 · a Compose file, the Dockerfile's images and ADD lines)

```text
$ zekno deploy
✖ compose.yaml names zekno.invalid/shop:1, a name zekno reserves for the images it builds.
  Use the image's own name. Nothing was signed.
```

Rows compared: 2 the same, 3 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 20 rows of the board's other commands or frames.

```diff
+ ✖ compose.yaml names zekno.invalid/shop:1, a name zekno reserves for the images it builds.
- ✖ compose.yaml names zekno.invalid/shop, a name zekno reserves for the images it builds.
- 
```

Differences from the board:

- (b) the walk's image is `zekno.invalid/shop:1`, and C9 names the reference as written; the board's example is `zekno.invalid/shop`.

### `stop-reserved-base`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the Dockerfile starts `FROM zekno.invalid/blog`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 3 (New · C8 to C13 · a Compose file, the Dockerfile's images and ADD lines)

```text
$ zekno deploy
✖ The Dockerfile of web starts from zekno.invalid/blog, an image built for another app.
  A build starts only from images in a registry. Nothing was signed.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 20 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `stop-reserved-base-plain`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; shop runs deploy 6; the Dockerfile starts `FROM zekno.invalid/blog`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildStops, panel 4 (New · with no terminal)

```text
$ zekno deploy 2>&1 | cat
The Dockerfile of web starts from zekno.invalid/blog, an image built for another app. A build starts
 only from images in a registry. Nothing was signed.
```

Rows compared: 0 the same, 0 differ. Not compared: 3 rows of the program above the board's frame and 0 below it; 23 rows of the board's other commands or frames.

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.

### `stop-unresolved-image`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the Dockerfile starts `ARG BASE` then `FROM ${BASE}`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 3 (New · C8 to C13 · a Compose file, the Dockerfile's images and ADD lines)

```text
$ zekno deploy
✖ The Dockerfile of web names an image zekno cannot work out: FROM ${BASE} on line 2.
  Give BASE a default in its ARG line, or set it with zekno settings set web.plain.BASE <image>.
  Nothing was signed.
```

Rows compared: 3 the same, 3 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 19 rows of the board's other commands or frames.

```diff
+ ✖ The Dockerfile of web names an image zekno cannot work out: FROM ${BASE} on line 2.
- ✖ The Dockerfile of web names an image zekno cannot work out: FROM ${BASE} on line 1.
- 
```

Differences from the board:

- (b) `line 2`: the walk's Dockerfile has `ARG BASE` on line 1.

### `stop-add-no-checksum`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the Dockerfile's line 12 `ADD https://example.com/tool.tar.gz /tmp/`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 3 (New · C8 to C13 · a Compose file, the Dockerfile's images and ADD lines)

```text
$ zekno deploy
✖ The Dockerfile of web fetches https://example.com/tool.tar.gz with ADD and no checksum (line 12).
  Add --checksum=sha256:<hash> to that line. Nothing was signed.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 20 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `stop-add-private`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the Dockerfile's line 12 `ADD http://10.0.0.5/setup.sh /tmp/`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 3 (New · C8 to C13 · a Compose file, the Dockerfile's images and ADD lines)

```text
$ zekno deploy
✖ The Dockerfile of web fetches http://10.0.0.5/setup.sh with ADD, a private address (line 12).
  A build cannot fetch from the server or its private network. Nothing was signed.
```

Rows compared: 3 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 21 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `stop-too-many-variables`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the Dockerfile declares ARG V1 to V32 too, and web sets each.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 5 (New · C14 to C17 · the limits on plain variables and builds)

```text
$ zekno deploy
✖ The build of web would read 33 plain variables, over the 32 a build can carry.
  Remove the ARG lines it does not need, then deploy again. Nothing was signed.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 12 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `stop-too-many-variables-plain`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; shop runs deploy 6; as `stop-too-many-variables`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildStops, panel 6 (New · with no terminal)

```text
$ zekno deploy 2>&1 | cat
The build of web would read 33 plain variables, over the 32 a build can carry. Remove the ARG lines
it does not need, then deploy again. Nothing was signed.
```

Rows compared: 2 the same, 2 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 11 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
- 
```

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.

### `stop-value-too-long`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; API_URL set to 5,120 bytes.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 5 (New · C14 to C17 · the limits on plain variables and builds)

```text
$ zekno deploy
✖ zekno.app.json could not be read as settings.
  line 18: a text longer than 4096 characters.
```

Rows compared: 1 the same, 3 differ. Not compared: 0 rows of the program above the board's frame and 2 below it; 12 rows of the board's other commands or frames.

```diff
- ✖ The build of web would read 33 plain variables, over the 32 a build can carry.
-   Remove the ARG lines it does not need, then deploy again. Nothing was signed.
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `stop-variables-too-large`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the Dockerfile declares ARG V1 to V20 too, and web sets each to 3,584 bytes.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 5 (New · C14 to C17 · the limits on plain variables and builds)

```text
$ zekno deploy
✖ zekno.app.json is larger than the 64 KiB a settings file may be.
```

Rows compared: 1 the same, 3 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 12 rows of the board's other commands or frames.

```diff
- ✖ The build of web would read 33 plain variables, over the 32 a build can carry.
-   Remove the ARG lines it does not need, then deploy again. Nothing was signed.
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `stop-nine-builds`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; nine services, s1 to s9, each built with a Dockerfile of its own.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 5 (New · C14 to C17 · the limits on plain variables and builds)

```text
$ zekno deploy
✖ shop would build 9 images, over the 8 one deploy can build.
  Run some services from an image, or build several from one Dockerfile and stage. Nothing was
  signed.
```

Rows compared: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 12 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `stop-no-stage`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; web's build.stage `release`, and the Dockerfile's stages deps, build and runner.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 7 (New · C18, C20, C21 · what the settings name is not there, and --fresh)

```text
$ zekno deploy
✖ The Dockerfile of web has no stage named release.
  Its stages are deps, build and runner. Set one with zekno settings set web.stage <stage>. Nothing
  was signed.
```

Rows compared: 4 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 7 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `stop-no-dockerfile`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; web's build.dockerfile `Dockerfile.prod`, which is not there.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildStops, panel 7 (New · C18, C20, C21 · what the settings name is not there, and --fresh)

```text
$ zekno deploy
✖ zekno.app.json names Dockerfile.prod, and there is no such file in ~/code/shop.
  Set the Dockerfile with zekno settings set web.dockerfile <path>. Nothing was signed.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 8 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `stop-fresh-nothing-built`

- How: `run` of the CLI at the stand-in terminal, in shop's folder whose zekno.app.json runs images only (scene/files.ts), its two secrets set, linked to shop on prod-1; `zekno deploy --fresh`.
- Command: `zekno deploy --fresh`, exit status 1
- Compared with: BuildStops, panel 7 (New · C18, C20, C21 · what the settings name is not there, and --fresh)

```text
$ zekno deploy --fresh
✖ --fresh asks for a fresh build, and no service of shop is built from source.
  Deploy without it.
```

Rows compared: 3 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 9 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `stop-named-key-plain`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; shop runs deploy 6; certs/server.key, a private key, named in web's source.include, and no yes on this machine.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildStops, panel 8 (New · C19 and with no terminal)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env, .env.local and certs/server.key, which lo
ok like they hold secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
zekno.app.json names certs/server.key to send, and no one said yes to that on this machine. Run `zek
no deploy` once at a terminal to answer. Nothing was signed.
```

Rows compared: 0 the same, 0 differ. Not compared: 16 rows of the program above the board's frame and 0 below it; 18 rows of the board's other commands or frames.

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.

## BuildSettingsFaults

The faults of a settings file that builds, and what older programs say of one (C22 to C30, F5, F8 to F10).

### `fault-root-above`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; web's source.root `../..`, and no git repository zekno can follow.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSettingsFaults, panel 1 (New · C22 to C29 · faults of a settings file that builds)

```text
$ zekno deploy
✖ zekno.app.json could not be read as settings.
  web, source.root: use the folder of zekno.app.json or one inside it.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `fault-root-link`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; web's source.root `shared`, a link to a folder outside.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSettingsFaults, panel 1 (New · C22 to C29 · faults of a settings file that builds)

```text
$ zekno deploy
✖ zekno.app.json could not be read as settings.
  web, source.root: it leads outside the repository through a link. zekno does not follow it there.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `fault-dockerfile-outside`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; web's build.dockerfile `../Dockerfile`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSettingsFaults, panel 1 (New · C22 to C29 · faults of a settings file that builds)

```text
$ zekno deploy
✖ zekno.app.json could not be read as settings.
  web, build.dockerfile: use a path inside the folder sent, such as Dockerfile.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `fault-image-and-build`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; web has source.image as well as its build.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSettingsFaults, panel 1 (New · C22 to C29 · faults of a settings file that builds)

```text
$ zekno deploy
✖ zekno.app.json could not be read as settings.
  web: set source.image or build, not both.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `fault-neither`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; web has neither source.image nor a build.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSettingsFaults, panel 4 (Changed · C26 · a service with neither an image nor a build)

```text
$ zekno deploy
✖ zekno.app.json could not be read as settings.
  web, source.image: a service needs an image or a build, such as ghcr.io/acme/web:1.4.2.
```

Rows compared: 3 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 3 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `fault-neither-plain`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; shop runs deploy 6; web has neither source.image nor a build.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildSettingsFaults, panel 4 (Changed · C26 · a service with neither an image nor a build)

```text
$ zekno deploy 2>&1 | cat
zekno.app.json could not be read as settings. web, source.image: a service needs an image or a build
, such as ghcr.io/acme/web:1.4.2.
```

Rows compared: 2 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 3 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.

### `fault-timeout`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; web's build.timeout 9000.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSettingsFaults, panel 1 (New · C22 to C29 · faults of a settings file that builds)

```text
$ zekno deploy
✖ zekno.app.json could not be read as settings.
  web, build.timeout: use a number of seconds from 1 to 7200.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `fault-network`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; web's build.network `wifi`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSettingsFaults, panel 1 (New · C22 to C29 · faults of a settings file that builds)

```text
$ zekno deploy
✖ zekno.app.json could not be read as settings.
  web, build.network: use internet or none.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `fault-reserved-image`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; worker runs the image `zekno.invalid/shop:1` in place of its build.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSettingsFaults, panel 1 (New · C22 to C29 · faults of a settings file that builds)

```text
$ zekno deploy
✖ zekno.app.json could not be read as settings.
  worker, source.image: zekno.invalid is reserved for the images zekno builds.
```

Rows compared: 2 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 28 rows of the board's other commands or frames.

```diff
-   web, source.image: zekno.invalid is reserved for the images zekno builds.
```

Differences from the board:

- (b) the walk names the image on worker, so the place is `worker, source.image`; the board's is web's.

### `fault-railpack`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; web's build.builder `railpack`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSettingsFaults, panel 6 (New · F5 · a settings file that names Railpack, read by a zekno of step 1)

```text
$ zekno deploy
✖ web is built with Railpack, and zekno.app.json also names a Dockerfile for it.
  A Railpack build reads no Dockerfile. Run zekno settings unset web.dockerfile, or zekno settings
  set web.builder dockerfile to build with it. Nothing was signed.
```

Rows compared: 0 the same, 0 differ. Not compared: 4 rows of the program above the board's frame and 0 below it; 6 rows of the board's other commands or frames.

Differences from the board:

- (b) the board draws what a zekno of step 1 says of a file that names Railpack (F5). This zekno is step 2's and knows the builder; the scene's file still names a Dockerfile for web, so it stops at I36 of 2026-12-01, `web is built with Railpack, and zekno.app.json also names a Dockerfile for it.` F5 is said only by a zekno of step 1, which the walk does not run, so no row of the board's is in the drawing.

### `fault-railpack-plain`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; shop runs deploy 6; web's build.builder `railpack`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildSettingsFaults, panel 6 (New · F5 · a settings file that names Railpack, read by a zekno of step 1)

```text
$ zekno deploy 2>&1 | cat
web is built with Railpack, and zekno.app.json also names a Dockerfile for it. A Railpack build read
s no Dockerfile. Run `zekno settings unset web.dockerfile`, or `zekno settings set web.builder docke
rfile` to build with it. Nothing was signed.
```

Rows compared: 0 the same, 0 differ. Not compared: 4 rows of the program above the board's frame and 0 below it; 6 rows of the board's other commands or frames.

Differences from the board:

- (b) as `fault-railpack`, with no terminal: I36's sentences of 2026-12-01 in place of F5's.

## BuildRunner

The runner's new refusals, and what old and new programs say to each other (R11 to R14, F1, F4, F6, F7, F11 to F14).

### `runner-mismatch`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"pack_mismatch"}`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRunner, panel 1 (New · the runner refuses what does not match)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ What this deploy sent to build does not match what it signed.
  Nothing of it ran. Run zekno deploy again.
```

Rows compared: 28 the same, 4 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (b) B7 is said for `.env.local` too: the board's folder has both files but draws B7 for `.env` only, where B7's row asks for each `.env` or `.env.*` left out (BuildDeploy draws both).

### `runner-mismatch-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"pack_mismatch"}`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 2 (New · the same, with no terminal)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
What this deploy sent to build does not match what it signed. Nothing of it ran. Run zekno deploy ag
ain.
```

Rows compared: 13 the same, 5 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Left out by .dockerignore: .next, node_modules.
+ Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
+ secrets.
- Left out by .dockerignore: node_modules, .next.
- Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.
- (b) B7 is said for `.env.local` too: the board's folder has both files but draws B7 for `.env` only, where B7's row asks for each `.env` or `.env.*` left out (BuildDeploy draws both).

### `runner-docker-old`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"docker_too_old","docker":{"engine":"28.5.0","buildx":"0.34.1"}}`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRunner, panel 3 (New · the runner's new refusals)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The server's Docker is older than 29.5, too old to build.
  Nothing of this deploy ran. Update Docker on that server; zekno doctor shows its version.
```

Rows compared: 0 the same, 0 differ. Not compared: 30 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- (b) this panel draws its rows in a form walk.ts does not read; compared by eye, the words are the board's.

### `runner-docker-old-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"docker_too_old","docker":{"engine":"28.5.0","buildx":"0.34.1"}}`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 4 (New · R12 and R13, with no terminal)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
The server's Docker is older than 29.5, too old to build. Nothing of this deploy ran. Update Docker
on that server; zekno doctor shows its version.
```

Rows compared: 2 the same, 2 differ. Not compared: 14 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- The server's Docker has no build plugin, so it cannot build. Nothing of this deploy ran. Run zekno d
- octor to see what to install.
```

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.

### `runner-no-plugin`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"no_build_plugin"}`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRunner, panel 3 (New · the runner's new refusals)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The server's Docker has no build plugin, so it cannot build.
  Nothing of this deploy ran. Run zekno doctor to see what to install.
```

Rows compared: 0 the same, 0 differ. Not compared: 30 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- (b) this panel draws its rows in a form walk.ts does not read; compared by eye, the words are the board's.

### `runner-no-plugin-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"no_build_plugin"}`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 4 (New · R12 and R13, with no terminal)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
The server's Docker has no build plugin, so it cannot build. Nothing of this deploy ran. Run zekno d
octor to see what to install.
```

Rows compared: 2 the same, 2 differ. Not compared: 14 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- The server's Docker is older than 29.5, too old to build. Nothing of this deploy ran. Update Docker
- on that server; zekno doctor shows its version.
```

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.

### `runner-low-disk`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"low_disk","disk":{"free":1400000000,"floor":3221225472}}`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRunner, panel 3 (New · the runner's new refusals)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ prod-1 has 1.4 GB of free disk, below the 3 GB a build needs.
  Nothing of this deploy ran. Free some space on prod-1, then run zekno deploy again.
```

Rows compared: 0 the same, 0 differ. Not compared: 30 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- (b) this panel draws its rows in a form walk.ts does not read; compared by eye, the words are the board's.

### `runner-low-disk-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"low_disk","disk":{"free":1400000000,"floor":3221225472}}`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 5 (New · R14, with no terminal)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
prod-1 has 1.4 GB of free disk, below the 3 GB a build needs. Nothing of this deploy ran. Free some
space on prod-1, then run zekno deploy again.
```

Rows compared: 2 the same, 0 differ. Not compared: 14 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.

### `runner-old-version`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the runner's answer to `version` given in its place: 0.1.1, protocol 5.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRunner, panel 7 (New · a deploy that builds, to runner 0.1.1)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
✖ The runner on prod-1 is version 0.1.1, too old to build from source.
  Run zekno server update prod-1, then run zekno deploy again. Nothing was signed.
```

Rows compared: 3 the same, 15 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   files     1,204 files, 18 MB
+   largest   src 9 MB, public 6 MB, prisma 1 MB
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
+             .env, .env.local (they look like they hold secrets)
+   builds    web and worker, one build with Dockerfile
+   reads     API_URL (a plain variable)
+ ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
```

Differences from the board:

- (b) the board draws F1 alone; the program says the summary first, then F1, as every stop before signing at a terminal does. F1's words are the board's.

### `runner-old-version-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; the runner's answer to `version` given in its place: 0.1.1, protocol 5.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 8 (New · the same, with no terminal)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
The runner on prod-1 is version 0.1.1, too old to build from source. Run `zekno server update prod-1
`, then run `zekno deploy` again. Nothing was signed.
```

Rows compared: 3 the same, 13 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
+ Left out by .dockerignore: .next, node_modules.
+ Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
+ secrets.
+ web and worker are built once, with Dockerfile.
+ The build of web reads API_URL.
+ The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
+ To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+ .env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
+ import .env`.
+ .env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
+ ecret import .env.local`.
+ web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
```

Differences from the board:

- (b) as `runner-old-version`, with no terminal.

### `runner-docker-known-old`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; prod-1's Docker says 28.5.0, as `builder` tells zekno before signing.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRunner, panel 9 (New · a Docker too old to build)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
✖ prod-1 runs Docker 28.5.0, and building needs Docker 29.5 or newer.
  Update Docker on prod-1, then run zekno deploy again. Nothing was signed.
```

Rows compared: 2 the same, 17 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   files     1,204 files, 18 MB
+   largest   src 9 MB, public 6 MB, prisma 1 MB
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
+             .env, .env.local (they look like they hold secrets)
+   builds    web and worker, one build with Dockerfile
+   reads     API_URL (a plain variable)
+ ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
+ ✖ prod-1 runs Docker 28.5.0, and building needs Docker 29.5 or newer.
- ✖ prod-1 runs Docker 28.5, and building needs Docker 29.5 or newer.
```

Differences from the board:

- (b) as `runner-old-version`: the summary first, then F4.
- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`. Since step 2 the runner this zekno installs, and prod-1's, is 0.1.2-dev.2, where the boards of step 1 draw 0.1.2-dev.1.

### `runner-docker-known-old-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; prod-1's Docker says 28.5.0.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 10 (New · the same, with no terminal)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
prod-1 runs Docker 28.5.0, and building needs Docker 29.5 or newer. Update Docker on prod-1, then ru
n `zekno deploy` again. Nothing was signed.
```

Rows compared: 1 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 15 below it; 0 rows of the board's other commands or frames.

```diff
- prod-1 runs Docker 28.5, and building needs Docker 29.5 or newer. Update Docker on prod-1, then run
- `zekno deploy` again. Nothing was signed.
```

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`. Since step 2 the runner this zekno installs, and prod-1's, is 0.1.2-dev.2, where the boards of step 1 draw 0.1.2-dev.1.

### `runner-status-old`

- How: `run` of the CLI at the stand-in terminal, in shop's folder; shop runs deploy 6; the runner's answer to `version` given in its place: 0.1.1, protocol 5; `zekno status`.
- Command: `zekno status`, exit status 0
- Compared with: BuildRunner, panel 16 (Kept · zekno status meets runner 0.1.1)

```text
$ zekno status
! The runner on prod-1 is version 0.1.1, older than this zekno's 0.1.2-dev.2. Deploys still work.
  Some of what this zekno does needs the newer runner: run `zekno server update prod-1`. This zekno
  carries a development release.
prod-1 ● reachable team list v2
shop  deploy 6  ● stopped
shop/DATABASE_URL  version 1
shop/SESSION_KEY   version 1
```

Rows compared: 6 the same, 5 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ! The runner on prod-1 is version 0.1.1, older than this zekno's 0.1.2-dev.2. Deploys still work.
-   Using prod-1, your only server.
- ! The runner on prod-1 is version 0.1.1, older than this zekno's 0.1.2-dev.1. Deploys still work.
+ shop  deploy 6  ● stopped
- shop  deploy 6  ● running
```

Differences from the board:

- (b) `● stopped`: the stand-in's `ps` was not told the services run in this scene. The board's `Using prod-1, your only server.` is not said, since the folder is linked to prod-1.
- (b) this zekno installs runner 0.1.2-dev.2 since step 2, where the board, step 1's, says 0.1.2-dev.1.

### `runner-invalid-state`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"invalid_state"}`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRunner, panel 20 (Kept · the runner's refusals that stay)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The runner's stored state is damaged or incomplete, so it refuses to act.
```

Rows compared: 0 the same, 0 differ. Not compared: 29 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- (b) this panel draws its rows in a form walk.ts does not read; compared by eye, the words are the board's.

### `runner-invalid-state-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"invalid_state"}`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 22 (Kept · F12, with no terminal)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
The runner's stored state is damaged or incomplete, so it refuses to act.
```

Rows compared: 1 the same, 0 differ. Not compared: 14 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

## BuildDeploy

The deploy while it runs and how it ends (D1 to D20).

### `deploy-building`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the builder's `RUN` step never ends (`hang`), within a limit of 10 seconds; the screen the moment `⠹ Building` shows with a line of that step under it; the deploy then ends at the limit.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildDeploy, panel 1 (New · while it builds)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting

  #7 0.000 still building 0
```

Rows compared: 26 the same, 5 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
-   #9 [build 4/7] RUN npm ci
```

Differences from the board:

- (b) the live line is a line of the stand-in's step that never ends (`#7 0.000 still building 0`), where the board draws `#9 [build 4/7] RUN npm ci`.
- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.

### `deploy-sending`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the screen the moment the live line says `sending the code`.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildDeploy, panel 2 (New · while the code is sent)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ⠹ Sent  ○ Building  ○ Starting

  sending the code  0 of 1 MB
```

Rows compared: 11 the same, 1 differ. Not compared: 17 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
-   sending the code  6 of 18 MB
```

Differences from the board:

- (b) the live line read `sending the code  0 of 1 MB`: the server keeps deploy 6's pieces, so zekno sends only the piece that changed, and counts what it sends. The board's `6 of 18 MB` is a first upload.

### `deploy-two-builds`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; then worker built with docker/worker.Dockerfile; the builder's `RUN` step never ends, within 10 seconds; the screen the moment a builder's line shows under `⠹ Building`; the deploy then ends at the limit.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildDeploy, panel 5 (New · two builds in one deploy)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,205 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web with Dockerfile, worker with docker/worker.Dockerfile
  reads     web: API_URL
            worker: API_URL
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web with Dockerfile, worker with docker/worker.Do… │
│ sends     1,205 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting

  worker  #7 0.000 still building 0
```

Rows compared: 10 the same, 3 differ. Not compared: 21 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
+ │ sends     1,205 files, 18 MB                                 │
- │ sends     1,204 files, 18 MB                                 │
-   web  #9 [build 4/7] RUN npm ci
```

Differences from the board:

- (b) the live line is a line of the stand-in's step, after the service, as D5 has it.

### `deploy-reused`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; nothing changed since deploy 6 was built; the screen as deploy 7 ended.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildDeploy, panel 7 (New · every build reused: built nothing, sent nothing)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Reused  ✔ Started

  web  reused the build of deploy 6, nothing sent

✔ shop is live on prod-1 in 1.1s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 14 the same, 2 differ. Not compared: 17 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ shop is live on prod-1 in 1.1s
- ✔ shop is live on prod-1 in 4.2s
```

Differences from the board:

- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).

### `deploy-first-result`

- How: `run` of the CLI at the stand-in terminal, 100 columns; shop's folder with its Dockerfile and no settings file, nothing set up on this machine; Enter at A7, then the first deploy's questions answered as the docs' capture `first-deploy` answers them (Ada, deploy@203.0.113.7, prod-1, shop, y); the screen as deploy 1 ended.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildDeploy, panel 8 (New · the result, then how to reach the app)

```text
$ zekno deploy
  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.
Sends this folder to your server  sealed, so only your server can open it
  files     1,203 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
Writes zekno.app.json
  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
  Networking    port        3000, not published
  web is given PORT=3000, to match its port.
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/.next                                                                  │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
✔ Build  port 3000
✔ Written zekno.app.json and .dockerignore
  Nothing is set up on this machine yet. Three things first: your key, a server, this app.

? Your name › Ada
✔ Key created. It is in your system keychain.
  Team code    QMBQ-EC30-PWVE-BGP3-3AQ7
  Identifies your team. A server checks it before it agrees to obey your team.

? Where is the server? › deploy@203.0.113.7
? A name for it › prod-1
✔ Connected over SSH
✔ Docker with Compose found
✔ Runner installed  1 MB, checksum verified
✔ Added prod-1 to the signed team list
  Server code  3ZHD-2MXK-MB6X-25PG-9Z0V
  Identifies this server's key. Teammates compare it before they trust the server.
  You reached this server over SSH, so its identity rests on SSH's host verification.

? Name for this app › shop
? Remember this folder? It writes zekno.json, so it always deploys shop to prod-1. (y/N) yes
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web with Dockerfile
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  PORT reaches only the running app, not the build of web. A build reads a plain variable only when
  the Dockerfile declares it with ARG.
  This signature does not cover what the build downloads while it runs, such as base images named by
  tag and packages.

╭─ Deploy 1 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  1 service: web                     │
│ builds    web with Dockerfile                                │
│ sends     1,204 files, 18 MB                                 │
│ secrets   none                                               │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 2.0s
  zekno logs to watch it, zekno rollback to undo
  web listens on port 3000, but nothing outside prod-1 can reach it yet. Give it a domain with zekno
  domain add <domain>, then run zekno deploy again.
```

Rows compared: 14 the same, 2 differ. Not compared: 62 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ shop is live on prod-1 in 2.0s
- ✔ shop is live on prod-1 in 1m 12s
```

Differences from the board:

- (b) `in 1.3s`: the stand-in builds in a second, so D8's form past one minute does not show. D9's words are the board's.

### `deploy-first-plain`

- How: `run` of the CLI: `zekno settings init` at the stand-in terminal in shop's folder with its Dockerfile (Enter at its question and at the service's name), on a machine with prod-1 added; then `zekno deploy --app shop --server prod-1` with no terminal.
- Command: `zekno deploy --app shop --server prod-1 2>&1 | cat`, exit status 0
- Compared with: BuildDeploy, panel 9 (New · the same, with no terminal)

```text
$ zekno deploy --app shop --server prod-1 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json; .env and .env.local, which look like they hold secrets.
web is built with Dockerfile.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
PORT reaches only the running app, not the build of web. A build reads a plain variable only when th
e Dockerfile declares it with ARG.
This signature does not cover what the build downloads while it runs, such as base images named by t
ag and packages.
Deploy 1 of shop is running on prod-1 with no secrets.
```

Rows compared: 1 the same, 2 differ. Not compared: 16 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- web listens on port 3000, but nothing outside prod-1 can reach it yet. Give it a domain with `zekno
- domain add <domain>`, then run `zekno deploy` again.
```

Differences from the board:

- (c) with no terminal, D10 is not said after the first deploy of a settings file `zekno settings init` wrote at a terminal: no D9 line reaches standard error. Whether `settings init` counts as "a settings file zekno wrote" (FR-002c) is for the maintainer.

### `deploy-domain`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; then shop.example.com given to web with `zekno domain add` (y), the server's address, DNS and HTTPS from test/support/domain-stand-ins.ts; nothing else changed; the screen as deploy 7 ended.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildDeploy, panel 10 (New · a domain given, deployed again)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
✔ shop.example.com points to prod-1  203.0.113.7

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
│ domains   shop.example.com                                   │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Reused  ✔ Started

  web  reused the build of deploy 6, nothing sent

✔ shop is live on prod-1 in 1.9s
✔ https://shop.example.com is live  certificate until 17 Feb 2027
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 16 the same, 2 differ. Not compared: 18 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ shop is live on prod-1 in 1.9s
- ✔ shop is live on prod-1 in 4.2s
```

Differences from the board:

- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).
- (b) read again on 2026-12-01: web's build is reused, as the board draws. zekno's own files are never sent since 2026-11-29, so the change `zekno domain add` makes to zekno.app.json leaves the folder sent as it was; drawn on 2026-11-29, the deploy built web again.

### `deploy-ctrl-c-building`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the builder's `RUN` step never ends; Ctrl-C (SIGINT to the process, as a terminal sends it) once a line of that step shows under `⠹ Building`; the screen the moment D15 shows. The walk's process listens for SIGINT itself, so the run is not ended by the signal.
- Command: `zekno deploy`, exit status -1
- Compared with: BuildDeploy, panel 12 (New · Ctrl-C while it builds)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting

  #7 0.000 still building 0

! Ctrl-C does not stop this deploy: prod-1 goes on building web, and starts deploy 7 if the build
  succeeds. Run zekno status to see how it ends.
```

Rows compared: 14 the same, 2 differ. Not compared: 17 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+   #7 0.000 still building 0
-   #9 [build 4/7] RUN npm ci
```

Differences from the board:

- (b) the live line is a line of the stand-in's step. D15's words are the board's.

### `deploy-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since.
- Command: `zekno deploy 2>&1 | cat`, exit status 0
- Compared with: BuildDeploy, panel 15 (Changed · with no terminal, a deploy that builds)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
Deploy 7 of shop is running on prod-1 with 2 secrets.
```

Rows compared: 12 the same, 8 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Left out by .dockerignore: .next, node_modules.
+ Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
+ secrets.
- Left out by .dockerignore: node_modules, .next.
- Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
- remote: #9 [build 4/7] RUN npm ci
- remote: #9 DONE 38.1s
- remote: #11 [build 6/7] RUN npm run build
```

Differences from the board:

- (b) the builder's lines are the stand-in for Docker's own (a busybox build of three steps), not node's.

### `deploy-rollback`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; deploy 7 built from changed code; then `zekno rollback --to 6` at the terminal, the screen as it ended.
- Command: `zekno rollback --to 6`, exit status 0
- Compared with: BuildDeploy, panel 16 (New · a rollback that reuses a kept build)

```text
$ zekno rollback --to 6
  Rolling back shop to what deploy 6 ran.

╭─ Deploy 8 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Reused  ✔ Started

  web  reused the build of deploy 6, nothing sent

✔ shop is live on prod-1 in 0.7s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 10 the same, 8 differ. Not compared: 2 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno rollback --to 4
-   Rolling back shop to what deploy 4 ran.
+ ╭─ Deploy 8 ───────────────────────────────────────────────────╮
- ╭─ Deploy 7 ───────────────────────────────────────────────────╮
+   web  reused the build of deploy 6, nothing sent
-   web  reused the build of deploy 4, nothing sent
+ ✔ shop is live on prod-1 in 0.7s
- ✔ shop is live on prod-1 in 4.2s
```

Differences from the board:

- (b) the walk rolls back to deploy 6 from deploy 7, so `Deploy 8` and `the build of deploy 6`; the board's example rolls back to deploy 4.
- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).

## BuildFailed

A failed build (E1 to E6).

### `failed-step`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the builder's `RUN npm ci` step fails (`fail: step`); the screen as the deploy ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFailed, panel 1 (New · A step failed, and a deploy runs · E1, E3 to E6)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The build of web failed on prod-1. shop still runs deploy 6.
  Number 7 is used, so the next deploy will be 8.

╭─ Docker said ────────────────────────────────────────────────╮
│ step   [build 3/3] RUN npm ci                                │
│ error  process "/bin/sh -c npm ci" did not complete          │
│        successfully: exit code: 1                            │
│ #1 [internal] load build definition from Dockerfile          │
│ #1 DONE 0.0s                                                 │
│ #2 [internal] load metadata for                              │
│ docker.io/library/busybox:1.36.1                             │
│ #2 DONE 0.0s                                                 │
│ #3 [internal] load .dockerignore                             │
│ #3 DONE 0.0s                                                 │
│ #4 [build 1/3] FROM                                          │
│ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
│ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
│ #4 CACHED                                                    │
│ #5 [internal] load build context                             │
│ #5 transferring context: 17.97MB done                        │
│ #5 DONE 0.0s                                                 │
│ #6 [build 2/3] COPY . .                                      │
│ #6 DONE 0.0s                                                 │
│ #7 [build 3/3] RUN npm ci                                    │
│ #7 0.000 npm error code E404                                 │
│ #7 ERROR: process "/bin/sh -c npm ci" did not complete       │
│ successfully: exit code: 1                                   │
│ ERROR: failed to build: failed to solve: process "/bin/sh -c │
│  npm ci" did not complete successfully: exit code: 1         │
╰──────────────────────────────────────────────────────────────╯

Read the whole output with zekno logs --build. Fix the build, then run zekno deploy again.
```

Rows compared: 35 the same, 83 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+ │ step   [build 3/3] RUN npm ci                                │
- │ Showing the last 40 of the builder's 1,252 lines.            │
- │ step   RUN npm ci  (Dockerfile, line 9)                      │
+ │ #1 [internal] load build definition from Dockerfile          │
+ │ #1 DONE 0.0s                                                 │
+ │ #2 [internal] load metadata for                              │
+ │ docker.io/library/busybox:1.36.1                             │
+ │ #2 DONE 0.0s                                                 │
+ │ #3 [internal] load .dockerignore                             │
+ │ #3 DONE 0.0s                                                 │
+ │ #4 [build 1/3] FROM                                          │
+ │ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
+ │ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
+ │ #4 CACHED                                                    │
+ │ #5 [internal] load build context                             │
+ │ #5 transferring context: 17.97MB done                        │
+ │ #5 DONE 0.0s                                                 │
+ │ #6 [build 2/3] COPY . .                                      │
+ │ #6 DONE 0.0s                                                 │
+ │ #7 [build 3/3] RUN npm ci                                    │
+ │ #7 0.000 npm error code E404                                 │
+ │ #7 ERROR: process "/bin/sh -c npm ci" did not complete       │
- │ #6 [build 2/7] WORKDIR /app                                  │
- │ #6 DONE 0.2s                                                 │
- │ #7 [runtime 2/4] RUN apt-get update && apt-get install -y    │
- │ --no-install-recommends tini                                 │
- │ #8 [build 3/7] COPY package.json package-lock.json ./        │
- │ #8 DONE 0.0s                                                 │
- │ #9 [build 4/7] RUN npm ci                                    │
- │ #7 0.512 Get:1 http://deb.debian.org/debian trixie InRelease │
- │ [140 kB]                                                     │
- │ #7 0.633 Get:2 http://deb.debian.org/debian trixie-updates   │
- │ InRelease [47.3 kB]                                          │
- │ #7 0.701 Get:3 http://deb.debian.org/debian-security         │
- │ trixie-security InRelease [43.4 kB]                          │
- │ #7 1.208 Get:4 http://deb.debian.org/debian trixie/main      │
- │ amd64 Packages [9670 kB]                                     │
- │ #9 3.904 npm error code E404                                 │
- │ #9 3.904 npm error 404 Not Found - GET                       │
- │ https://registry.npmjs.org/zod/-/zod-3.25.99.tgz - Not found │
- │ #9 3.904 npm error 404                                       │
- │ #9 3.904 npm error 404                                       │
- │ 'zod@https://registry.npmjs.org/zod/-/zod-3.25.99.tgz' is    │
- │ not in this registry.                                        │
- │ #9 3.904 npm error 404                                       │
- │ #9 3.904 npm error 404 Note that you can also install from a │
- │ #9 3.904 npm error 404 tarball, folder, http url, or git     │
- │ url.                                                         │
- │ #9 3.911 npm error A complete log of this run can be found   │
- │ in: /root/.npm/_logs/2026-11-26T10_41_07_118Z-debug-0.log    │
- │ #9 ERROR: process "/bin/sh -c npm ci" did not complete       │
- │ #7 CANCELED                                                  │
- │ ------                                                       │
- │  > [build 4/7] RUN npm ci:                                   │
- │ 3.904 npm error code E404                                    │
- │ 3.904 npm error 404 Not Found - GET                          │
- │ https://registry.npmjs.org/zod/-/zod-3.25.99.tgz - Not found │
- │ 3.904 npm error 404                                          │
- │ 3.904 npm error 404                                          │
- │ 'zod@https://registry.npmjs.org/zod/-/zod-3.25.99.tgz' is    │
- │ not in this registry.                                        │
- │ 3.904 npm error 404                                          │
- │ 3.904 npm error 404 Note that you can also install from a    │
- │ 3.904 npm error 404 tarball, folder, http url, or git url.   │
- │ 3.911 npm error A complete log of this run can be found in:  │
- │ /root/.npm/_logs/2026-11-26T10_41_07_118Z-debug-0.log        │
- │ ------                                                       │
- │ Dockerfile:9                                                 │
- │ --------------------                                         │
- │    7 |                                                       │
- │    8 |     # A clean install from the lock file              │
- │    9 | >>> RUN npm ci                                        │
- │   10 |     COPY . .                                          │
- │   11 |     RUN npm run build                                 │
- │ --------------------                                         │
+ │  npm ci" did not complete successfully: exit code: 1         │
- │ npm ci" did not complete successfully: exit code: 1          │
```

Differences from the board:

- (b) B7 is said for `.env.local` too: the board's folder has both files but draws B7 for `.env` only, where B7's row asks for each `.env` or `.env.*` left out (BuildDeploy draws both).
- (b) the `step` row names the step as the stand-in's BuildKit names it, `[build 3/3] RUN npm ci`, with no `(Dockerfile, line 9)`: the stand-in gives no source line. Whether real BuildKit's answer lets the program say the line is for the checks on Linux.
- (b) the stand-in's builder writes fewer than 40 lines, so E4 does not show.
- (b) the builder's lines are the stand-in for Docker's own (a busybox build of three steps), not node's.

### `failed-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; the builder's `RUN npm ci` step fails.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildFailed, panel 3 (New · With no terminal · E18 for E1)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
The build of web failed on prod-1. shop still runs deploy 6.
```

Rows compared: 1 the same, 16 differ. Not compared: 14 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- remote: 3.904 npm error 404 tarball, folder, http url, or git url.
- remote: 3.911 npm error A complete log of this run can be found in: /root/.npm/_logs/2026-11-26T10_4
- 1_07_118Z-debug-0.log
- remote: ------
- remote: Dockerfile:9
- remote: --------------------
- remote:    7 |
- remote:    8 |     # A clean install from the lock file
- remote:    9 | >>> RUN npm ci
- remote:   10 |     COPY . .
- remote:   11 |     RUN npm run build
- remote: --------------------
- remote: ERROR: failed to build: failed to solve: process "/bin/sh -c npm ci" did not complete succes
- sfully: exit code: 1
- remote: step   RUN npm ci  (Dockerfile, line 9)
- remote: error  process "/bin/sh -c npm ci" did not complete successfully: exit code: 1
```

Differences from the board:

- (b) the builder's lines are the stand-in for Docker's own (a busybox build of three steps), not node's.
- (b) the `step` row names the step as the stand-in's BuildKit names it, `[build 3/3] RUN npm ci`, with no `(Dockerfile, line 9)`: the stand-in gives no source line. Whether real BuildKit's answer lets the program say the line is for the checks on Linux.

### `failed-nothing-runs`

- How: `run` of the CLI at the stand-in terminal, in shop's folder, nothing deployed yet; y at B24; the builder's `RUN npm ci` step fails; the screen as the deploy ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFailed, panel 4 (New · A step failed, and nothing runs yet · E2)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  NODE_ENV, PORT, DATABASE_URL and SESSION_KEY reach only the running app, not the build of web. A
  build reads a plain variable only when the Dockerfile declares it with ARG.
  NODE_ENV and DATABASE_URL reach only the running app, not the build of worker. A build reads a
  plain variable only when the Dockerfile declares it with ARG.
  This signature does not cover what the build downloads while it runs, such as base images named by
  tag and packages.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N) yes

╭─ Deploy 1 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The build of web failed on prod-1. shop has no deploy running yet.
  Number 1 is used, so the next deploy will be 2.

╭─ Docker said ────────────────────────────────────────────────╮
│ step   [build 3/3] RUN npm ci                                │
│ error  process "/bin/sh -c npm ci" did not complete          │
│        successfully: exit code: 1                            │
│ #1 [internal] load build definition from Dockerfile          │
│ #1 DONE 0.0s                                                 │
│ #2 [internal] load metadata for                              │
│ docker.io/library/busybox:1.36.1                             │
│ #2 DONE 0.0s                                                 │
│ #3 [internal] load .dockerignore                             │
│ #3 DONE 0.0s                                                 │
│ #4 [build 1/3] FROM                                          │
│ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
│ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
│ #4 CACHED                                                    │
│ #5 [internal] load build context                             │
│ #5 transferring context: 17.97MB done                        │
│ #5 DONE 0.0s                                                 │
│ #6 [build 2/3] COPY . .                                      │
│ #6 DONE 0.0s                                                 │
│ #7 [build 3/3] RUN npm ci                                    │
│ #7 0.000 npm error code E404                                 │
│ #7 ERROR: process "/bin/sh -c npm ci" did not complete       │
│ successfully: exit code: 1                                   │
│ ERROR: failed to build: failed to solve: process "/bin/sh -c │
│  npm ci" did not complete successfully: exit code: 1         │
╰──────────────────────────────────────────────────────────────╯

Read the whole output with zekno logs --build. Fix the build, then run zekno deploy again.
```

Rows compared: 13 the same, 77 differ. Not compared: 34 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ │ step   [build 3/3] RUN npm ci                                │
- │ Showing the last 40 of the builder's 1,252 lines.            │
- │ step   RUN npm ci  (Dockerfile, line 9)                      │
+ │ #1 [internal] load build definition from Dockerfile          │
+ │ #1 DONE 0.0s                                                 │
+ │ #2 [internal] load metadata for                              │
+ │ docker.io/library/busybox:1.36.1                             │
+ │ #2 DONE 0.0s                                                 │
+ │ #3 [internal] load .dockerignore                             │
+ │ #3 DONE 0.0s                                                 │
+ │ #4 [build 1/3] FROM                                          │
+ │ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
+ │ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
+ │ #4 CACHED                                                    │
+ │ #5 [internal] load build context                             │
+ │ #5 transferring context: 17.97MB done                        │
+ │ #5 DONE 0.0s                                                 │
+ │ #6 [build 2/3] COPY . .                                      │
+ │ #6 DONE 0.0s                                                 │
+ │ #7 [build 3/3] RUN npm ci                                    │
+ │ #7 0.000 npm error code E404                                 │
+ │ #7 ERROR: process "/bin/sh -c npm ci" did not complete       │
- │ #6 [build 2/7] WORKDIR /app                                  │
- │ #6 DONE 0.2s                                                 │
- │ #7 [runtime 2/4] RUN apt-get update && apt-get install -y    │
- │ --no-install-recommends tini                                 │
- │ #8 [build 3/7] COPY package.json package-lock.json ./        │
- │ #8 DONE 0.0s                                                 │
- │ #9 [build 4/7] RUN npm ci                                    │
- │ #7 0.512 Get:1 http://deb.debian.org/debian trixie InRelease │
- │ [140 kB]                                                     │
- │ #7 0.633 Get:2 http://deb.debian.org/debian trixie-updates   │
- │ InRelease [47.3 kB]                                          │
- │ #7 0.701 Get:3 http://deb.debian.org/debian-security         │
- │ trixie-security InRelease [43.4 kB]                          │
- │ #7 1.208 Get:4 http://deb.debian.org/debian trixie/main      │
- │ amd64 Packages [9670 kB]                                     │
- │ #9 3.904 npm error code E404                                 │
- │ #9 3.904 npm error 404 Not Found - GET                       │
- │ https://registry.npmjs.org/zod/-/zod-3.25.99.tgz - Not found │
- │ #9 3.904 npm error 404                                       │
- │ #9 3.904 npm error 404                                       │
- │ 'zod@https://registry.npmjs.org/zod/-/zod-3.25.99.tgz' is    │
- │ not in this registry.                                        │
- │ #9 3.904 npm error 404                                       │
- │ #9 3.904 npm error 404 Note that you can also install from a │
- │ #9 3.904 npm error 404 tarball, folder, http url, or git     │
- │ url.                                                         │
- │ #9 3.911 npm error A complete log of this run can be found   │
- │ in: /root/.npm/_logs/2026-11-26T10_41_07_118Z-debug-0.log    │
- │ #9 ERROR: process "/bin/sh -c npm ci" did not complete       │
- │ #7 CANCELED                                                  │
- │ ------                                                       │
- │  > [build 4/7] RUN npm ci:                                   │
- │ 3.904 npm error code E404                                    │
- │ 3.904 npm error 404 Not Found - GET                          │
- │ https://registry.npmjs.org/zod/-/zod-3.25.99.tgz - Not found │
- │ 3.904 npm error 404                                          │
- │ 3.904 npm error 404                                          │
- │ 'zod@https://registry.npmjs.org/zod/-/zod-3.25.99.tgz' is    │
- │ not in this registry.                                        │
- │ 3.904 npm error 404                                          │
- │ 3.904 npm error 404 Note that you can also install from a    │
- │ 3.904 npm error 404 tarball, folder, http url, or git url.   │
- │ 3.911 npm error A complete log of this run can be found in:  │
- │ /root/.npm/_logs/2026-11-26T10_41_07_118Z-debug-0.log        │
- │ ------                                                       │
- │ Dockerfile:9                                                 │
- │ --------------------                                         │
- │    7 |                                                       │
- │    8 |     # A clean install from the lock file              │
- │    9 | >>> RUN npm ci                                        │
- │   10 |     COPY . .                                          │
- │   11 |     RUN npm run build                                 │
- │ --------------------                                         │
+ │  npm ci" did not complete successfully: exit code: 1         │
- │ npm ci" did not complete successfully: exit code: 1          │
```

Differences from the board:

- (b) the `step` row names the step as the stand-in's BuildKit names it, `[build 3/3] RUN npm ci`, with no `(Dockerfile, line 9)`: the stand-in gives no source line. Whether real BuildKit's answer lets the program say the line is for the checks on Linux.
- (b) the stand-in's builder writes fewer than 40 lines, so E4 does not show.
- (b) the builder's lines are the stand-in for Docker's own (a busybox build of three steps), not node's.

## BuildFailedWhy

Each reason a build fails, the busy server, `zekno logs --build` and `--json` (E7 to E20).

### `why-memory`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the build is killed, exit code 137 (`fail: killed`); the screen as the deploy ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFailedWhy, panel 2 (New · Out of memory · E8)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The build of web ran out of memory on prod-1 and was stopped.
  Number 7 is used, so the next deploy will be 8.

╭─ Docker said ────────────────────────────────────────────────╮
│ #1 [internal] load build definition from Dockerfile          │
│ #1 DONE 0.0s                                                 │
│ #2 [internal] load metadata for                              │
│ docker.io/library/busybox:1.36.1                             │
│ #2 DONE 0.0s                                                 │
│ #3 [internal] load .dockerignore                             │
│ #3 DONE 0.0s                                                 │
│ #4 [build 1/3] FROM                                          │
│ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
│ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
│ #4 CACHED                                                    │
│ #5 [internal] load build context                             │
│ #5 transferring context: 17.97MB done                        │
│ #5 DONE 0.0s                                                 │
│ #6 [build 2/3] COPY . .                                      │
│ #6 DONE 0.0s                                                 │
│ #7 [build 3/3] RUN npm ci                                    │
│ #7 0.000 Killed                                              │
│ #7 ERROR: process "/bin/sh -c npm ci" did not complete       │
│ successfully: exit code: 137                                 │
│ ERROR: failed to build: failed to solve: process "/bin/sh -c │
│  npm ci" did not complete successfully: exit code: 137       │
╰──────────────────────────────────────────────────────────────╯

A build shares prod-1's memory, processor and disk with the apps running there, and one that runs
out of memory can make prod-1 stop other programs, shop among them. zekno status shows whether shop
still runs deploy 6. Give prod-1 more memory or swap space, then run zekno deploy again.
```

Rows compared: 8 the same, 29 differ. Not compared: 26 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ╭─ Docker said ────────────────────────────────────────────────╮
+ │ #1 [internal] load build definition from Dockerfile          │
+ │ #1 DONE 0.0s                                                 │
+ │ #2 [internal] load metadata for                              │
+ │ docker.io/library/busybox:1.36.1                             │
+ │ #2 DONE 0.0s                                                 │
+ │ #3 [internal] load .dockerignore                             │
+ │ #3 DONE 0.0s                                                 │
+ │ #4 [build 1/3] FROM                                          │
+ │ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
+ │ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
+ │ #4 CACHED                                                    │
+ │ #5 [internal] load build context                             │
+ │ #5 transferring context: 17.97MB done                        │
+ │ #5 DONE 0.0s                                                 │
+ │ #6 [build 2/3] COPY . .                                      │
+ │ #6 DONE 0.0s                                                 │
+ │ #7 [build 3/3] RUN npm ci                                    │
+ │ #7 0.000 Killed                                              │
+ │ #7 ERROR: process "/bin/sh -c npm ci" did not complete       │
+ │ successfully: exit code: 137                                 │
+ │ ERROR: failed to build: failed to solve: process "/bin/sh -c │
+ │  npm ci" did not complete successfully: exit code: 137       │
+ ╰──────────────────────────────────────────────────────────────╯
+ 
- The build of web ran out of memory on prod-1 and was stopped. A build shares prod-1's memory, proces
- sor and disk with the apps running there, and one that runs out of memory can make prod-1 stop other
-  programs, shop among them. `zekno status` shows whether shop still runs deploy 6. Give prod-1 more
- memory or swap space, then run `zekno deploy` again.
```

Differences from the board:

- (b) the board draws no `Docker said` panel for this reason; lines.md part E puts it before the row's own lines, and the program draws it. (c) for this reason its panel has no `step` and `error` rows.
- (b) the builder's lines are the stand-in for Docker's own (a busybox build of three steps), not node's.

### `why-time-limit`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; web's and worker's build.timeout 5 seconds, and the builder's `RUN` step never ends (`hang`); the screen as the deploy ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFailedWhy, panel 3 (New · The time limit · E9)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The build of web was stopped on prod-1 at its time limit of 5 seconds. shop still runs deploy 6.
  Number 7 is used, so the next deploy will be 8.

╭─ Docker said ────────────────────────────────────────────────╮
│ #1 [internal] load build definition from Dockerfile          │
│ #1 DONE 0.0s                                                 │
│ #2 [internal] load metadata for                              │
│ docker.io/library/busybox:1.36.1                             │
│ #2 DONE 0.0s                                                 │
│ #3 [internal] load .dockerignore                             │
│ #3 DONE 0.0s                                                 │
│ #4 [build 1/3] FROM                                          │
│ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
│ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
│ #4 CACHED                                                    │
│ #5 [internal] load build context                             │
│ #5 transferring context: 17.97MB done                        │
│ #5 DONE 0.0s                                                 │
│ #6 [build 2/3] COPY . .                                      │
│ #6 DONE 0.0s                                                 │
│ #7 [build 3/3] RUN npm ci                                    │
│ #7 0.000 still building 0                                    │
│ #7 0.000 still building 1                                    │
│ #7 0.000 still building 2                                    │
│ #7 0.000 still building 3                                    │
│ #7 0.000 still building 4                                    │
│ #7 0.000 still building 5                                    │
│ #7 0.000 still building 6                                    │
│ #7 0.000 still building 7                                    │
│ #7 0.000 still building 8                                    │
│ #7 0.000 still building 9                                    │
│ #7 0.000 still building 10                                   │
│ #7 0.000 still building 11                                   │
│ #7 0.000 still building 12                                   │
│ #7 0.000 still building 13                                   │
│ #7 0.000 still building 14                                   │
│ #7 0.000 still building 15                                   │
│ #7 0.000 still building 16                                   │
│ #7 0.000 still building 17                                   │
│ #7 0.000 still building 18                                   │
│ #7 0.000 still building 19                                   │
│ #7 0.000 still building 20                                   │
│ #7 0.000 still building 21                                   │
│ #7 0.000 still building 22                                   │
│ #7 CANCELED                                                  │
╰──────────────────────────────────────────────────────────────╯

Raise the limit with zekno settings set web.build-timeout <seconds>, up to 7200, or make the build
faster.
```

Rows compared: 6 the same, 49 differ. Not compared: 26 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✖ The build of web was stopped on prod-1 at its time limit of 5 seconds. shop still runs deploy 6.
- ✖ The build of web was stopped on prod-1 at its time limit of 30 minutes. shop still runs deploy 6.
+ ╭─ Docker said ────────────────────────────────────────────────╮
+ │ #1 [internal] load build definition from Dockerfile          │
+ │ #1 DONE 0.0s                                                 │
+ │ #2 [internal] load metadata for                              │
+ │ docker.io/library/busybox:1.36.1                             │
+ │ #2 DONE 0.0s                                                 │
+ │ #3 [internal] load .dockerignore                             │
+ │ #3 DONE 0.0s                                                 │
+ │ #4 [build 1/3] FROM                                          │
+ │ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
+ │ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
+ │ #4 CACHED                                                    │
+ │ #5 [internal] load build context                             │
+ │ #5 transferring context: 17.97MB done                        │
+ │ #5 DONE 0.0s                                                 │
+ │ #6 [build 2/3] COPY . .                                      │
+ │ #6 DONE 0.0s                                                 │
+ │ #7 [build 3/3] RUN npm ci                                    │
+ │ #7 0.000 still building 0                                    │
+ │ #7 0.000 still building 1                                    │
+ │ #7 0.000 still building 2                                    │
+ │ #7 0.000 still building 3                                    │
+ │ #7 0.000 still building 4                                    │
+ │ #7 0.000 still building 5                                    │
+ │ #7 0.000 still building 6                                    │
+ │ #7 0.000 still building 7                                    │
+ │ #7 0.000 still building 8                                    │
+ │ #7 0.000 still building 9                                    │
+ │ #7 0.000 still building 10                                   │
+ │ #7 0.000 still building 11                                   │
+ │ #7 0.000 still building 12                                   │
+ │ #7 0.000 still building 13                                   │
+ │ #7 0.000 still building 14                                   │
+ │ #7 0.000 still building 15                                   │
+ │ #7 0.000 still building 16                                   │
+ │ #7 0.000 still building 17                                   │
+ │ #7 0.000 still building 18                                   │
+ │ #7 0.000 still building 19                                   │
+ │ #7 0.000 still building 20                                   │
+ │ #7 0.000 still building 21                                   │
+ │ #7 0.000 still building 22                                   │
+ │ #7 CANCELED                                                  │
+ ╰──────────────────────────────────────────────────────────────╯
+ 
- The build of web was stopped on prod-1 at its time limit of 30 minutes. shop still runs deploy 6. Ra
- ise the limit with `zekno settings set web.build-timeout <seconds>`, up to 7200, or make the build f
- aster.
```

Differences from the board:

- (b) `5 seconds`: the walk's limit, so the scene ends in seconds; the board's is 30 minutes.
- (b) the board draws no `Docker said` panel for this reason; lines.md part E puts it before the row's own lines, and the program draws it. (c) for this reason its panel has no `step` and `error` rows.

### `why-disk`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the builder runs out of disk (`fail: no_space`); the screen as the deploy ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFailedWhy, panel 4 (New · Disk · E10)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The build of web was stopped on prod-1: free disk fell below 3 GB. shop still runs deploy 6.
  Number 7 is used, so the next deploy will be 8.

╭─ Docker said ────────────────────────────────────────────────╮
│ #1 [internal] load build definition from Dockerfile          │
│ #1 DONE 0.0s                                                 │
│ #2 [internal] load metadata for                              │
│ docker.io/library/busybox:1.36.1                             │
│ #2 DONE 0.0s                                                 │
│ #3 [internal] load .dockerignore                             │
│ #3 DONE 0.0s                                                 │
│ #4 [build 1/3] FROM                                          │
│ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
│ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
│ #4 CACHED                                                    │
│ #5 [internal] load build context                             │
│ #5 transferring context: 17.97MB done                        │
│ #5 DONE 0.0s                                                 │
│ #6 [build 2/3] COPY . .                                      │
│ #6 DONE 0.0s                                                 │
│ #7 [build 3/3] RUN npm ci                                    │
│ #7 0.000 npm error nospc ENOSPC: no space left on device,    │
│ write                                                        │
│ #7 ERROR: failed to copy files: copy file range failed: no   │
│ space left on device                                         │
│ ERROR: failed to build: failed to solve: failed to copy      │
│ files: copy file range failed: no space left on device       │
╰──────────────────────────────────────────────────────────────╯

Free some space on prod-1, then run zekno deploy again.
```

Rows compared: 6 the same, 28 differ. Not compared: 26 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ╭─ Docker said ────────────────────────────────────────────────╮
+ │ #1 [internal] load build definition from Dockerfile          │
+ │ #1 DONE 0.0s                                                 │
+ │ #2 [internal] load metadata for                              │
+ │ docker.io/library/busybox:1.36.1                             │
+ │ #2 DONE 0.0s                                                 │
+ │ #3 [internal] load .dockerignore                             │
+ │ #3 DONE 0.0s                                                 │
+ │ #4 [build 1/3] FROM                                          │
+ │ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
+ │ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
+ │ #4 CACHED                                                    │
+ │ #5 [internal] load build context                             │
+ │ #5 transferring context: 17.97MB done                        │
+ │ #5 DONE 0.0s                                                 │
+ │ #6 [build 2/3] COPY . .                                      │
+ │ #6 DONE 0.0s                                                 │
+ │ #7 [build 3/3] RUN npm ci                                    │
+ │ #7 0.000 npm error nospc ENOSPC: no space left on device,    │
+ │ write                                                        │
+ │ #7 ERROR: failed to copy files: copy file range failed: no   │
+ │ space left on device                                         │
+ │ ERROR: failed to build: failed to solve: failed to copy      │
+ │ files: copy file range failed: no space left on device       │
+ ╰──────────────────────────────────────────────────────────────╯
+ 
- The build of web was stopped on prod-1: free disk fell below 3 GB. shop still runs deploy 6. Free so
- me space on prod-1, then run `zekno deploy` again.
```

Differences from the board:

- (b) the board draws no `Docker said` panel for this reason; lines.md part E puts it before the row's own lines, and the program draws it. (c) for this reason its panel has no `step` and `error` rows.
- (b) the builder's lines are the stand-in for Docker's own (a busybox build of three steps), not node's.

### `why-processor`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the image built is for ARM64 (`arch: arm64`), prod-1 x86-64; the screen as the deploy ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildFailedWhy, panel 5 (New · Another processor · E11)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The image built for web is for ARM64, and prod-1 is x86-64. shop still runs deploy 6.
  Number 7 is used, so the next deploy will be 8.

╭─ Docker said ────────────────────────────────────────────────╮
│ #1 [internal] load build definition from Dockerfile          │
│ #1 DONE 0.0s                                                 │
│ #2 [internal] load metadata for                              │
│ docker.io/library/busybox:1.36.1                             │
│ #2 DONE 0.0s                                                 │
│ #3 [internal] load .dockerignore                             │
│ #3 DONE 0.0s                                                 │
│ #4 [build 1/3] FROM                                          │
│ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
│ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
│ #4 CACHED                                                    │
│ #5 [internal] load build context                             │
│ #5 transferring context: 17.97MB done                        │
│ #5 DONE 0.0s                                                 │
│ #6 [build 2/3] COPY . .                                      │
│ #6 DONE 0.0s                                                 │
│ #7 [build 3/3] RUN npm ci                                    │
│ #7 0.000 added 42 packages in 3s                             │
│ #7 DONE 0.0s                                                 │
│ #8 exporting to image                                        │
│ #8 exporting layers done                                     │
│ #8 exporting manifest sha256:09801d7885ef949896ffa89ae1db6cc │
│ 50c98435d21ad99e046fe37cc393bf33d done                       │
│ #8 exporting config sha256:5ea0ed8dca951bf58857aadabb0256c69 │
│ fcf8739270c96bb4c7c0b03ea5e3853 done                         │
│ #8 naming to zekno.invalid/shop:148a3f7949814e9696d4b09811bf │
│ 880e2d918faf80934473de5de2163ce36836 done                    │
│ #8 DONE 0.0s                                                 │
╰──────────────────────────────────────────────────────────────╯

Remove --platform from the FROM lines of the Dockerfile, then run zekno deploy again.
```

Rows compared: 6 the same, 33 differ. Not compared: 26 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ╭─ Docker said ────────────────────────────────────────────────╮
+ │ #1 [internal] load build definition from Dockerfile          │
+ │ #1 DONE 0.0s                                                 │
+ │ #2 [internal] load metadata for                              │
+ │ docker.io/library/busybox:1.36.1                             │
+ │ #2 DONE 0.0s                                                 │
+ │ #3 [internal] load .dockerignore                             │
+ │ #3 DONE 0.0s                                                 │
+ │ #4 [build 1/3] FROM                                          │
+ │ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
+ │ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
+ │ #4 CACHED                                                    │
+ │ #5 [internal] load build context                             │
+ │ #5 transferring context: 17.97MB done                        │
+ │ #5 DONE 0.0s                                                 │
+ │ #6 [build 2/3] COPY . .                                      │
+ │ #6 DONE 0.0s                                                 │
+ │ #7 [build 3/3] RUN npm ci                                    │
+ │ #7 0.000 added 42 packages in 3s                             │
+ │ #7 DONE 0.0s                                                 │
+ │ #8 exporting to image                                        │
+ │ #8 exporting layers done                                     │
+ │ #8 exporting manifest sha256:09801d7885ef949896ffa89ae1db6cc │
+ │ 50c98435d21ad99e046fe37cc393bf33d done                       │
+ │ #8 exporting config sha256:5ea0ed8dca951bf58857aadabb0256c69 │
+ │ fcf8739270c96bb4c7c0b03ea5e3853 done                         │
+ │ #8 naming to zekno.invalid/shop:148a3f7949814e9696d4b09811bf │
+ │ 880e2d918faf80934473de5de2163ce36836 done                    │
+ │ #8 DONE 0.0s                                                 │
+ ╰──────────────────────────────────────────────────────────────╯
+ 
- The image built for web is for ARM64, and prod-1 is x86-64. shop still runs deploy 6. Remove --platf
- orm from the FROM lines of the Dockerfile, then run `zekno deploy` again.
```

Differences from the board:

- (b) the board draws no `Docker said` panel for this reason; lines.md part E puts it before the row's own lines, and the program draws it. (c) for this reason its panel has no `step` and `error` rows.

### `why-cache-used`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; `zekno deploy --fresh`, and the build's record shows a cached step (`cachedStep`); the screen as the deploy ended.
- Command: `zekno deploy --fresh`, exit status 1
- Compared with: BuildFailedWhy, panel 6 (New · A fresh build that used the cache · E12)

```text
$ zekno deploy --fresh
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  The build of web is fresh: every base image is fetched again, and no cached step is used.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one fresh build with Dockerfile    │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The fresh build of web used a cached step, so it counts as failed. shop still runs deploy 6.
  Number 7 is used, so the next deploy will be 8.

╭─ Docker said ────────────────────────────────────────────────╮
│ #1 [internal] load build definition from Dockerfile          │
│ #1 DONE 0.0s                                                 │
│ #2 [internal] load metadata for                              │
│ docker.io/library/busybox:1.36.1                             │
│ #2 DONE 0.0s                                                 │
│ #3 [internal] load .dockerignore                             │
│ #3 DONE 0.0s                                                 │
│ #4 [build 1/3] FROM                                          │
│ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
│ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
│ #4 CACHED                                                    │
│ #5 [internal] load build context                             │
│ #5 transferring context: 17.97MB done                        │
│ #5 DONE 0.0s                                                 │
│ #6 [build 2/3] COPY . .                                      │
│ #6 CACHED                                                    │
│ #7 [build 3/3] RUN npm ci                                    │
│ #7 CACHED                                                    │
│ #8 exporting to image                                        │
│ #8 exporting layers done                                     │
│ #8 exporting manifest sha256:463606b034861aefdd87192ea74c9bc │
│ 1e0105dd49adf2812f9327e277d8bbc61 done                       │
│ #8 exporting config sha256:b441260083bd6f884a9728c86eff8096b │
│ 16ab422420c35213879bde8d744f92d done                         │
│ #8 naming to zekno.invalid/shop:66440987b1d2d78293e143740afb │
│ d339e8517405eb3932f2d60f53b93ae556d0 done                    │
│ #8 DONE 0.0s                                                 │
╰──────────────────────────────────────────────────────────────╯

Run zekno deploy --fresh again. If it says so again, run zekno doctor.
```

Rows compared: 6 the same, 32 differ. Not compared: 27 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ╭─ Docker said ────────────────────────────────────────────────╮
+ │ #1 [internal] load build definition from Dockerfile          │
+ │ #1 DONE 0.0s                                                 │
+ │ #2 [internal] load metadata for                              │
+ │ docker.io/library/busybox:1.36.1                             │
+ │ #2 DONE 0.0s                                                 │
+ │ #3 [internal] load .dockerignore                             │
+ │ #3 DONE 0.0s                                                 │
+ │ #4 [build 1/3] FROM                                          │
+ │ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
+ │ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
+ │ #4 CACHED                                                    │
+ │ #5 [internal] load build context                             │
+ │ #5 transferring context: 17.97MB done                        │
+ │ #5 DONE 0.0s                                                 │
+ │ #6 [build 2/3] COPY . .                                      │
+ │ #6 CACHED                                                    │
+ │ #7 [build 3/3] RUN npm ci                                    │
+ │ #7 CACHED                                                    │
+ │ #8 exporting to image                                        │
+ │ #8 exporting layers done                                     │
+ │ #8 exporting manifest sha256:463606b034861aefdd87192ea74c9bc │
+ │ 1e0105dd49adf2812f9327e277d8bbc61 done                       │
+ │ #8 exporting config sha256:b441260083bd6f884a9728c86eff8096b │
+ │ 16ab422420c35213879bde8d744f92d done                         │
+ │ #8 naming to zekno.invalid/shop:66440987b1d2d78293e143740afb │
+ │ d339e8517405eb3932f2d60f53b93ae556d0 done                    │
+ │ #8 DONE 0.0s                                                 │
+ ╰──────────────────────────────────────────────────────────────╯
+ 
- The fresh build of web used a cached step, so it counts as failed. shop still runs deploy 6. Run `ze
- kno deploy --fresh` again. If it says so again, run `zekno doctor`.
```

Differences from the board:

- (b) the board draws no `Docker said` panel for this reason; lines.md part E puts it before the row's own lines, and the program draws it. (c) for this reason its panel has no `step` and `error` rows.

### `why-logs-build`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the build of deploy 7 failed at a terminal (`fail: step`); then `zekno logs --build`.
- Command: `zekno logs --build`, exit status 0
- Compared with: BuildFailedWhy, panel 12 (New · zekno logs --build · E16)

```text
$ zekno logs --build
  #1 [internal] load build definition from Dockerfile
  #1 DONE 0.0s
  #2 [internal] load metadata for docker.io/library/busybox:1.36.1
  #2 DONE 0.0s
  #3 [internal] load .dockerignore
  #3 DONE 0.0s
  #4 [build 1/3] FROM docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee199857f03fa3a95c8ed
  e2ffd4cc2cdb5b94e566b11662
  #4 CACHED
  #5 [internal] load build context
  #5 transferring context: 17.97MB done
  #5 DONE 0.0s
  #6 [build 2/3] COPY . .
  #6 DONE 0.0s
  #7 [build 3/3] RUN npm ci
  #7 0.000 npm error code E404
  #7 ERROR: process "/bin/sh -c npm ci" did not complete successfully: exit code: 1
  ERROR: failed to build: failed to solve: process "/bin/sh -c npm ci" did not complete
  successfully: exit code: 1
```

Rows compared: 1 the same, 13 differ. Not compared: 0 rows of the program above the board's frame and 19 below it; 0 rows of the board's other commands or frames.

```diff
- #1 [internal] load build definition from Dockerfile
- #1 transferring dockerfile: 1.02kB done
- #1 DONE 0.0s
- #2 [internal] load metadata for docker.io/library/node:22-slim
- #2 DONE 0.6s
- #3 [internal] load .dockerignore
- #3 transferring context: 74B done
- #3 DONE 0.0s
- #4 [build 1/7] FROM docker.io/library/node:22-slim
- #4 resolve docker.io/library/node:22-slim 0.1s done
- #5 [internal] load build context
- #5 transferring context: 18.04MB 0.4s done
- #5 DONE 0.4s
```

Differences from the board:

- (b) the builder's lines are the stand-in for Docker's own (a busybox build of three steps), not node's.

### `why-nothing-saved`

- How: `run` of the CLI at the stand-in terminal, in shop's folder; shop built and deployed with no terminal only, so nothing is saved; `zekno logs --build`.
- Command: `zekno logs --build`, exit status 1
- Compared with: BuildFailedWhy, panel 13 (New · Nothing saved · E17)

```text
$ zekno logs --build
✖ This machine has no build output for shop.
  zekno saves the output of an app's last build when you deploy it at a terminal.
```

Rows compared: 3 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- This machine has no build output for shop. zekno saves the output of an app's last build when you de
- ploy it at a terminal.
```

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.

### `why-json`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; `zekno deploy --json`, the builder's `RUN npm ci` step fails.
- Command: `zekno deploy --json 2>&1 | cat`, exit status 1
- Compared with: BuildFailedWhy, panel 14 (New · --json · E19)

```text
$ zekno deploy --json 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
{"outcome":"build_failed","app":"shop","sequence":7,"build":{"key":"148a3f7949814e9696d4b09811bf880e
2d918faf80934473de5de2163ce36836","reason":"step_failed"},"server":"prod-1"}
```

Rows compared: 0 the same, 0 differ. Not compared: 16 rows of the program above the board's frame and 0 below it; 3 rows of the board's other commands or frames.

Differences from the board:

- (b) the board writes the key short (`3f9a1c2b7d4e…`); the program writes it whole, and its own fields (`app`, `sequence`, `server`) beside E19's.

## BuildSettings

The Build section of `zekno settings`, piped, `set` and `unset`, the values refused, `settings compose`, `settings init` and the help (G1 to G26).

### `settings-built`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web and worker built with Dockerfile, the `runner` stage, 3600 seconds; `zekno settings `.
- Command: `zekno settings`, exit status 0
- Compared with: BuildSettings, panel 3 (Changed · zekno settings, a built service (G9))

```text
$ zekno settings
  shop  from zekno.app.json

  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
                stage       runner
                time limit  60 minutes
  Networking    port        3000, not published
  Variables     secrets     DATABASE_URL, SESSION_KEY
                plain       API_URL=https://api.shop.example.com
                            NODE_ENV=production

  worker
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
                stage       runner
                time limit  60 minutes
  Deploy        start       bun run worker
```

Rows compared: 21 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `settings-piped`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; web and worker built with Dockerfile, the `runner` stage, 3600 seconds.
- Command: `zekno settings 2>&1 | cat`, exit status 0
- Compared with: BuildSettings, panel 5 (New · Piped (G11))

```text
$ zekno settings 2>&1 | cat
web	source.root	.
web	build.builder	dockerfile
web	build.dockerfile	Dockerfile
web	build.stage	runner
web	build.timeout	3600
web	networking.port	3000
web	variables.secrets	DATABASE_URL,SESSION_KEY
web	variables.plain.API_URL	https://api.shop.example.com
web	variables.plain.NODE_ENV	production
worker	source.root	.
worker	build.builder	dockerfile
worker	build.dockerfile	Dockerfile
worker	build.stage	runner
worker	build.timeout	3600
worker	deploy.start	bun run worker
```

Rows compared: 0 the same, 0 differ. Not compared: 16 rows of the program above the board's frame and 0 below it; 16 rows of the board's other commands or frames.

Differences from the board:

- (b) the board draws each tab as spaces; the program writes tabs. The words are the board's.

### `settings-to-build`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web runs ghcr.io/example/shop-web:1.4.2; `zekno settings set web.builder dockerfile`, y at the question.
- Command: `zekno settings set web.builder dockerfile`, exit status 0
- Compared with: BuildSettings, panel 7 (New · From an image to a build, and back (G12, G13, G15))

```text
$ zekno settings set web.builder dockerfile
  web · source  ghcr.io/example/shop-web:1.4.2 → built with Dockerfile
? Write this to zekno.app.json? Nothing is deployed until you deploy. (y/N) yes
✔ Written  Run zekno deploy to use it.
```

Rows compared: 4 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `settings-to-image`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.image ghcr.io/example/shop-web:1.4.2`, y at the question.
- Command: `zekno settings set web.image ghcr.io/example/shop-web:1.4.2`, exit status 0
- Compared with: BuildSettings, panel 7 (New · From an image to a build, and back (G12, G13, G15))

```text
$ zekno settings set web.image ghcr.io/example/shop-web:1.4.2
  web · source  built with Dockerfile → ghcr.io/example/shop-web:1.4.2
? Write this to zekno.app.json? Nothing is deployed until you deploy. (y/N) yes
✔ Written  Run zekno deploy to use it.
```

Rows compared: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 5 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `settings-dockerfile`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.dockerfile docker/web.Dockerfile`, y at the question.
- Command: `zekno settings set web.dockerfile docker/web.Dockerfile`, exit status 0
- Compared with: BuildSettings, panel 8 (New · Other changes, in today's form (G14, G15))

```text
$ zekno settings set web.dockerfile docker/web.Dockerfile
  web · Dockerfile path  Dockerfile → docker/web.Dockerfile
? Write this to zekno.app.json? Nothing is deployed until you deploy. (y/N) yes
✔ Written  Run zekno deploy to use it.
```

Rows compared: 4 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 9 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `settings-timeout`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.build-timeout 3600`, y at the question.
- Command: `zekno settings set web.build-timeout 3600`, exit status 0
- Compared with: BuildSettings, panel 8 (New · Other changes, in today's form (G14, G15))

```text
$ zekno settings set web.build-timeout 3600
  web · build time limit  30 minutes → 60 minutes
? Write this to zekno.app.json? Nothing is deployed until you deploy. (y/N) yes
✔ Written  Run zekno deploy to use it.
```

Rows compared: 4 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 9 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `settings-network`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.build-network none`, y at the question.
- Command: `zekno settings set web.build-network none`, exit status 0
- Compared with: BuildSettings, panel 8 (New · Other changes, in today's form (G14, G15))

```text
$ zekno settings set web.build-network none
  web · build network  internet → none
? Write this to zekno.app.json? Nothing is deployed until you deploy. (y/N) yes
✔ Written  Run zekno deploy to use it.
```

Rows compared: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 10 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `settings-unset-image`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web runs an image and has no build; `zekno settings unset web.image`.
- Command: `zekno settings unset web.image`, exit status 2
- Compared with: BuildSettings, panel 10 (Changed · The same three (G16, G18, G19))

```text
$ zekno settings unset web.image
✖ A service needs an image or a build, so source.image cannot be unset.
  To build it instead, run zekno settings set web.builder dockerfile.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 11 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `settings-unknown`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web runs an image; `zekno settings set web.context .`.
- Command: `zekno settings set web.context .`, exit status 2
- Compared with: BuildSettings, panel 10 (Changed · The same three (G16, G18, G19))

```text
$ zekno settings set web.context .
✖ There is no such setting.
  The settings are image, root, builder, dockerfile, stage, build-timeout, build-network,
  build-secrets, include, start, restart, memory, cpus, health, health-timeout, port, publish,
  domains, secrets, plain.<NAME> and volumes.<name>.
```

Rows compared: 0 the same, 0 differ. Not compared: 5 rows of the program above the board's frame and 0 below it; 15 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `settings-build-key`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web runs an image; `zekno settings set web.build dockerfile`.
- Command: `zekno settings set web.build dockerfile`, exit status 2
- Compared with: BuildSettings, panel 10 (Changed · The same three (G16, G18, G19))

```text
$ zekno settings set web.build dockerfile
✖ There is no such setting.
  The settings are image, root, builder, dockerfile, stage, build-timeout, build-network,
  build-secrets, include, start, restart, memory, cpus, health, health-timeout, port, publish,
  domains, secrets, plain.<NAME> and volumes.<name>.
```

Rows compared: 0 the same, 0 differ. Not compared: 5 rows of the program above the board's frame and 0 below it; 15 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `settings-not-builder`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.builder docker`.
- Command: `zekno settings set web.builder docker`, exit status 2
- Compared with: BuildSettings, panel 11 (New · Values not allowed (G20))

```text
$ zekno settings set web.builder docker
✖ That is not a builder.
  Use dockerfile or railpack.
```

Rows compared: 2 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 27 rows of the board's other commands or frames.

```diff
-   Use dockerfile.
- 
```

Differences from the board:

- (b) step 1's panel draws `Use dockerfile.`; since step 2 the program says `Use dockerfile or railpack.`, as BuildSettings' panel 22 draws it (`railpack-set-builder`).

### `settings-railpack`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.builder railpack`, y at the question.
- Command: `zekno settings set web.builder railpack`, exit status 0
- Compared with: no panel of BuildSettings draws this state

```text
$ zekno settings set web.builder railpack
  web · builder  Dockerfile → Railpack
? Write this to zekno.app.json? Nothing is deployed until you deploy. (y/N) yes
✔ Written  Run zekno deploy to use it.
```

Differences from the board:

- (b) step 1 refused this value, as BuildSettings' panel 11 draws it (G20, `This version of zekno does not know the builder railpack.`). With step 2 built the program takes it: G14's change of 2026-12-01, `web · builder  Dockerfile → Railpack`, then the question before writing. No board the walk reads draws that row; it is on `BuildNewLines1201Step2`.

### `settings-not-dockerfile`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.dockerfile ../Dockerfile`.
- Command: `zekno settings set web.dockerfile ../Dockerfile`, exit status 2
- Compared with: BuildSettings, panel 11 (New · Values not allowed (G20))

```text
$ zekno settings set web.dockerfile ../Dockerfile
✖ That is not a Dockerfile path.
  Use a path inside the folder sent, such as Dockerfile or docker/web.Dockerfile.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `settings-not-stage`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.stage the runner`.
- Command: `zekno settings set web.stage the runner`, exit status 2
- Compared with: BuildSettings, panel 11 (New · Values not allowed (G20))

```text
$ zekno settings set web.stage the runner
✖ That is not a stage name.
  Use the name after AS in a FROM line of the Dockerfile.
```

Rows compared: 0 the same, 0 differ. Not compared: 3 rows of the program above the board's frame and 0 below it; 31 rows of the board's other commands or frames.

Differences from the board:

- (b) the typed command row shows `the runner` without the quotes a shell takes off. G20's words are the board's.

### `settings-not-timeout`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.build-timeout 9000`.
- Command: `zekno settings set web.build-timeout 9000`, exit status 2
- Compared with: BuildSettings, panel 11 (New · Values not allowed (G20))

```text
$ zekno settings set web.build-timeout 9000
✖ That is not a time limit.
  Use a number of seconds from 1 to 7200.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `settings-not-network`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.build-network host`.
- Command: `zekno settings set web.build-network host`, exit status 2
- Compared with: BuildSettings, panel 11 (New · Values not allowed (G20))

```text
$ zekno settings set web.build-network host
✖ That is not a build network.
  Use internet or none.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `settings-not-root`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.root ../blog`.
- Command: `zekno settings set web.root ../blog`, exit status 2
- Compared with: BuildSettings, panel 11 (New · Values not allowed (G20))

```text
$ zekno settings set web.root ../blog
✖ That is not a root directory.
  Use a folder inside this git repository, such as . or apps/web.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `settings-unset-builder`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings unset web.builder`.
- Command: `zekno settings unset web.builder`, exit status 2
- Compared with: BuildSettings, panel 12 (New · Unset the builder (G17))

```text
$ zekno settings unset web.builder
✖ A service needs an image or a build, so build.builder cannot be unset.
  To run an image instead, run zekno settings set web.image <image>.
```

Rows compared: 3 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `settings-help`

- How: `run` of the CLI at the stand-in terminal, 100 columns: `zekno --help`.
- Command: `zekno --help`, exit status 0
- Compared with: BuildSettings, panel 15 (New · The help gains its lines (G26))
- Also compared with: BuildSettings, panel 26 (New · The help (G26) · STEP 2)

```text
$ zekno --help
  zekno: deploy to your own servers. Secrets are encrypted and deploys are signed on this machine.

    zekno init --name <you>
    zekno server add <name> --ssh <user@host> [--runner-path <path>]
    zekno server add <name> --ssh <user@host> --runner-file <path>  (development only)
    zekno server add <name> --local [--home <dir>]
    zekno server update <name> [--yes]
    zekno server ls
    zekno secret set <NAME> [--app <app>] [--server <name>] [--stdin]
    zekno secret import <file> [--app <app>] [--server <name>] [--yes]
    zekno secret rm <NAME> [--app <app>] [--server <name>]
    zekno secret ls [--app <app>] [--server <name>]
    zekno deploy [--app <app>] [--server <name>] [-f <compose file>] [--json]
    zekno deploy --skip-dns-check
    zekno deploy --fresh
    zekno rollback [--app <app>] [--server <name>] [--to <number>] [--json]
    zekno status [--server <name>] [--json]
    zekno logs [--app <app>] [--server <name>] [--tail <n>] [--no-follow]
    zekno logs --build [--app <app>] [--server <name>]
    zekno link [--app <app>] [--server <name>] [-f <compose file>] [--force] [--yes]
    zekno settings [--json]
    zekno settings set <service>.<setting> <value> [--yes]
    zekno settings unset <service>.<setting> [--yes]
    zekno settings compose
    zekno settings init
    zekno settings plan
    zekno domain [--json]
    zekno domain add <domain> [--service <name>] [--yes]
    zekno domain rm <domain> [--yes]
    zekno add [<template>] [--name <service>] [--for <service>] [--app <app>] [--server <name>]
  [--yes]
    zekno add --list [--json]
    zekno add <template> --show [--json]
    zekno doctor [--server <name>] [--json]
    zekno doctor --builds
    zekno version [--json]
    zekno --version [--json]

  In a folder linked with `zekno link`, --app, --server and -f come from its zekno.json. Flags win
  over it.
  At a terminal a command asks for a server or an app it was not given, and `zekno deploy` sets up
  what a first deploy needs. In a script it asks nothing.
```

Rows compared: 42 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+     zekno settings plan
```

Rows compared with BuildSettings, panel 26: 6 the same, 22 differ. Not compared: 0 rows of the program above the board's frame and 16 below it; 0 rows of the board's other commands or frames.

```diff
+   zekno: deploy to your own servers. Secrets are encrypted and deploys are signed on this machine.
+ 
+     zekno init --name <you>
+     zekno server add <name> --ssh <user@host> [--runner-path <path>]
+     zekno server add <name> --ssh <user@host> --runner-file <path>  (development only)
+     zekno server add <name> --local [--home <dir>]
+     zekno server update <name> [--yes]
+     zekno server ls
+     zekno secret set <NAME> [--app <app>] [--server <name>] [--stdin]
+     zekno secret import <file> [--app <app>] [--server <name>] [--yes]
+     zekno secret rm <NAME> [--app <app>] [--server <name>]
+     zekno secret ls [--app <app>] [--server <name>]
+     zekno deploy [--app <app>] [--server <name>] [-f <compose file>] [--json]
+     zekno deploy --skip-dns-check
+     zekno deploy --fresh
+     zekno rollback [--app <app>] [--server <name>] [--to <number>] [--json]
+     zekno status [--server <name>] [--json]
+     zekno logs [--app <app>] [--server <name>] [--tail <n>] [--no-follow]
+     zekno logs --build [--app <app>] [--server <name>]
+     zekno link [--app <app>] [--server <name>] [-f <compose file>] [--force] [--yes]
+     zekno settings init
-     zekno settings init
```

Differences from the board:

- (b) since step 2 the help has the line `zekno settings plan`, which panel 15, step 1's, does not draw. Panel 26 draws it before `zekno settings init`; the program adds it after, as its last settings line: a line of the help is never edited, a feature adds its own (G26). The other rows are the boards'.

## BuildStatus

`zekno status`, `zekno doctor` and `zekno rollback` (G27 to G44).

### `status-built`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6, built; `zekno status`.
- Command: `zekno status`, exit status 0
- Compared with: BuildStatus, panel 2 (Changed · zekno status, a built app (G27 to G29))

```text
$ zekno status
prod-1 ● reachable team list v2
shop  deploy 6  ● running
  web  built today 17:43 with Dockerfile
  worker  built today 17:43 with Dockerfile
  prod-1 says: image 8bcc5cc0b3ca, Docker 29.8.2 with BuildKit 0.31.1, base
  busybox:1.36.1@sha256:73aa…1662
shop/DATABASE_URL  version 1
shop/SESSION_KEY   version 1
```

Rows compared: 4 the same, 10 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
-   Using prod-1, your only server.
+ shop  deploy 6  ● running
+   web  built today 17:43 with Dockerfile
+   worker  built today 17:43 with Dockerfile
+   prod-1 says: image 8bcc5cc0b3ca, Docker 29.8.2 with BuildKit 0.31.1, base
+   busybox:1.36.1@sha256:73aa…1662
- shop  deploy 7  ● running
-   web  built today 10:28 with Dockerfile
-   prod-1 says: image 3f9a1c2b7d4e, Docker 29.8.2 with BuildKit 0.31.1, cache used, base
-   node:22-slim@sha256:4c2e…9a1f
```

Differences from the board:

- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).
- (b) the record's base is the stand-in's busybox and it reports no cached step, so `cache used` is not said; the board's base is node:22-slim.
- (c) the program says a line for each built service, web and worker, from one build; the board draws web's only. For the maintainer.

### `status-failed`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the build of deploy 7 ran out of memory (`fail: killed`) at a terminal; `zekno status`.
- Command: `zekno status`, exit status 0
- Compared with: BuildStatus, panel 3 (New · The latest build failed (G30))

```text
$ zekno status
prod-1 ● reachable team list v2
shop  deploy 7  ● running
  web  built today 17:43 with Dockerfile
  worker  built today 17:43 with Dockerfile
  prod-1 says: image f7291c1f6069, Docker 29.8.2 with BuildKit 0.31.1, base
  busybox:1.36.1@sha256:73aa…1662
  deploy 7  ✖ build failed: out of memory
shop/DATABASE_URL  version 1
shop/SESSION_KEY   version 1
```

Rows compared: 5 the same, 15 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
-   Using prod-1, your only server.
+   web  built today 17:43 with Dockerfile
+   worker  built today 17:43 with Dockerfile
+   prod-1 says: image f7291c1f6069, Docker 29.8.2 with BuildKit 0.31.1, base
+   busybox:1.36.1@sha256:73aa…1662
+   deploy 7  ✖ build failed: out of memory
-   web  built today 10:28 with Dockerfile
-   prod-1 says: image 3f9a1c2b7d4e, Docker 29.8.2 with BuildKit 0.31.1, cache used, base
-   node:22-slim@sha256:4c2e…9a1f
-   deploy 8  ✖ build failed: out of memory
- shop  deploy 7  ● running
-   web  built today 10:28 with Dockerfile
-   prod-1 says: image 3f9a1c2b7d4e, Docker 29.8.2 with BuildKit 0.31.1, cache used, base
-   node:22-slim@sha256:4c2e…9a1f
-   deploy 8  ✖ build failed: the runner restarted
```

Differences from the board:

- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).
- (c) as `status-built`, a line for each service.
- (b) the board's frame also draws G30's restart, which is BuildNewLines'.

### `status-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the build of deploy 7 ran out of memory; `zekno status`.
- Command: `zekno status 2>&1 | cat`, exit status 0
- Compared with: BuildStatus, panel 4 (New · No terminal (G32))

```text
$ zekno status 2>&1 | cat
prod-1: team list version 2
shop	deploy 7	running
build	shop	web	6	built	dockerfile	2026-12-27T17:43:58.994Z	2bf2d581e8c2	29.8.2
build	shop	worker	6	built	dockerfile	2026-12-27T17:43:58.994Z	2bf2d581e8c2	29.8.2
build	shop	web	7	failed	out_of_memory
build	shop	worker	7	failed	out_of_memory
shop/DATABASE_URL	version 1
shop/SESSION_KEY	version 1
```

Rows compared: 1 the same, 8 differ. Not compared: 1 rows of the program above the board's frame and 7 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno status | cat
- Using prod-1, your only server.
- shop    deploy 7        running
- build   shop    web     7       built   dockerfile      2026-11-26T10:28:00Z    3f9a1c2b7d4e    29.8
- .2  cached
- build   shop    web     8       failed  out_of_memory
- shop/DATABASE_URL       version 1
- shop/SESSION_KEY        version 1
```

Differences from the board:

- (b) as `status-failed`, with no terminal; the board draws tabs as spaces.

### `doctor-built`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6, built; `zekno doctor`, the disk about 133 GB free.
- Command: `zekno doctor`, exit status 0
- Compared with: BuildStatus, panel 6 (Changed · zekno doctor, a server that holds a built app (G33, G37, G39))

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.2
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.2
✔ Builds         Docker 29.8.2 with its build plugin, x86-64
✔ Build disk     6 GB in built images and build cache
✔ Memory         4 GB
✔ Disk           133 GB free

  No problems, no warnings.
```

Rows compared: 15 the same, 4 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ zekno          0.1.0, installs runner 0.1.2-dev.2
- ✔ zekno          0.1.2-dev.1, installs runner 0.1.2-dev.1
+ ✔ Runner         0.1.2-dev.2
- ✔ Runner         0.1.2-dev.1
```

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`. Since step 2 the runner this zekno installs, and prod-1's, is 0.1.2-dev.2, where the boards of step 1 draw 0.1.2-dev.1.

### `doctor-small`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6, built; prod-1 with 1 GB of memory and 1 GB of free disk; `zekno doctor`.
- Command: `zekno doctor`, exit status 0
- Compared with: BuildStatus, panel 7 (New · A small server (G38, G39))

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.2
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.2
✔ Builds         Docker 29.8.2 with its build plugin, x86-64
✔ Build disk     6 GB in built images and build cache
! Memory         1 GB, less than 2 GB
                 Give prod-1 more memory or swap space before it builds
! Disk           1 GB free
                 Free some space on prod-1 before the next deploy

  No problems, 2 warnings.
```

Rows compared: 15 the same, 8 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ zekno          0.1.0, installs runner 0.1.2-dev.2
- ✔ zekno          0.1.2-dev.1, installs runner 0.1.2-dev.1
+ ✔ Runner         0.1.2-dev.2
- ✔ Runner         0.1.2-dev.1
+ ! Disk           1 GB free
+                  Free some space on prod-1 before the next deploy
- ! Disk           1 GB free, below the 3 GB a build needs
-                  Free some space on prod-1 before the next build
```

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`. Since step 2 the runner this zekno installs, and prod-1's, is 0.1.2-dev.2, where the boards of step 1 draw 0.1.2-dev.1.
- (b) the Disk line is today's (`1 GB free`, `before the next deploy`), where the board draws G38: the Disk line's free disk comes from the stand-in's `df`, and, as read in the code, not shown by a test, the build's floor is checked on what the runner's `builder` measures of the stand-in's Docker root, a folder on the Mac's own disk, above the floor. The walk could not make both say 1 GB.

### `doctor-old-docker`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6, built; then prod-1's Docker says 28.5.0; `zekno doctor`.
- Command: `zekno doctor`, exit status 1
- Compared with: BuildStatus, panel 9 (New · When prod-1 cannot build (G34, G34a, G35, G36))

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.2
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.2
✖ Builds         Docker 28.5.0, older than the 29.5 building needs
                 Update Docker on prod-1
✔ Build disk     6 GB in built images and build cache
✔ Memory         4 GB
✔ Disk           133 GB free

  1 problem, no warnings.
```

Rows compared: 2 the same, 14 differ. Not compared: 12 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
- ✖ Builds         Docker 28.5, older than the 29.5 building needs
+ ✔ Build disk     6 GB in built images and build cache
+ ✔ Memory         4 GB
+ ✔ Disk           133 GB free
- ✖ Builds         build plugin 0.30.1, older than the 0.34.1 building needs
-                  Update Docker's build plugin (docker-buildx-plugin) on prod-1
- 
- ✖ Builds         Docker has no build plugin
-                  Install Docker's build plugin (docker-buildx-plugin) on prod-1
- 
- ! Runner         0.1.1, older than this zekno's 0.1.2-dev.1
-                  Run zekno server update prod-1
- ✖ Builds         runner 0.1.1 does not build
-                  Run zekno server update prod-1
```

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`. Since step 2 the runner this zekno installs, and prod-1's, is 0.1.2-dev.2, where the boards of step 1 draw 0.1.2-dev.1.

### `doctor-no-plugin`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6, built; then prod-1's Docker has no build plugin; `zekno doctor`.
- Command: `zekno doctor`, exit status 1
- Compared with: BuildStatus, panel 9 (New · When prod-1 cannot build (G34, G34a, G35, G36))

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.2
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.2
✖ Builds         Docker has no build plugin
                 Install Docker's build plugin (docker-buildx-plugin) on prod-1
–  Build disk    not checked
✔ Memory         4 GB
✔ Disk           133 GB free

  1 problem, no warnings.
```

Rows compared: 4 the same, 16 differ. Not compared: 6 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
- ✖ Builds         Docker 28.5, older than the 29.5 building needs
-                  Update Docker on prod-1
+   prod-1  deploy@203.0.113.7
+ ✔ Reachable      over SSH
+ ✔ Docker         Compose 2.40.3
+ ✔ Runner         0.1.2-dev.2
- ✖ Builds         build plugin 0.30.1, older than the 0.34.1 building needs
-                  Update Docker's build plugin (docker-buildx-plugin) on prod-1
- 
+ –  Build disk    not checked
+ ✔ Memory         4 GB
+ ✔ Disk           133 GB free
- ! Runner         0.1.1, older than this zekno's 0.1.2-dev.1
-                  Run zekno server update prod-1
- ✖ Builds         runner 0.1.1 does not build
-                  Run zekno server update prod-1
```

Differences from the board:

- (c) with no build plugin, Build disk reads `not checked`, its mark `–` followed by two spaces, as today's rows not checked are; no board draws it.

### `doctor-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6, built; `zekno doctor`.
- Command: `zekno doctor 2>&1 | cat`, exit status 0
- Compared with: BuildStatus, panel 11 (New · No terminal (G42))

```text
$ zekno doctor 2>&1 | cat
this machine	zekno	good	0.1.0, installs runner 0.1.2-dev.2
this machine	key	good	in your system keychain
this machine	profile	good	verified, team list v2
this machine	folder	good	linked to shop on prod-1, zekno.app.json is readable
prod-1	reachable	good	over SSH
prod-1	docker	good	Compose 2.40.3
prod-1	runner	good	0.1.2-dev.2
prod-1	builds	good	Docker 29.8.2 with its build plugin, x86-64
prod-1	build_disk	good	6 GB in built images and build cache
prod-1	memory	good	4 GB
prod-1	disk	good	133 GB free
No problems, no warnings.
```

Rows compared: 1 the same, 10 differ. Not compared: 12 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno doctor | cat
- this machine    zekno   good    0.1.2-dev.1, installs runner 0.1.2-dev.1
- this machine    key     good    in your system keychain
- this machine    profile good    verified, team list v2
- this machine    folder  good    linked to shop on prod-1, zekno.app.json is readable
- prod-1  reachable       good    over SSH
- prod-1  docker  good    Compose 2.40.3
- prod-1  runner  good    0.1.2-dev.1
- prod-1  builds  good    Docker 29.8.2 with its build plugin, x86-64
- prod-1  disk    good    133 GB free
```

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`. Since step 2 the runner this zekno installs, and prod-1's, is 0.1.2-dev.2, where the boards of step 1 draw 0.1.2-dev.1.
- (b) the board draws tabs as spaces.

## BuildAppDeploy

The full-screen app's deploy screen (J1 to J9).

### `app-deploy-building`

- How: the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the builder's steps 1.5 s apart; `d` on Home, the window the moment the stage row reads Building with the builder's line under it.
- Command: `zekno`, exit status 0
- Compared with: BuildAppDeploy, panel 2 (Changed · J1 to J4, J8, J9 · while it builds)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                           11.2s

   Sends this folder to prod-1  sealed, so only prod-1 can open it
     files     1,204 files, 18 MB
     largest   src 9 MB, public 6 MB, prisma 1 MB
   ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any
     time.
     To pin it, write node:22-slim@sha256:<digest> in its FROM line.

   ╭─ Deploy 7 ───────────────────────────────────────────────────╮
   │ app       shop                                               │
   │ server    prod-1                                             │
   │ from      ~/code/shop/zekno.app.json                         │
   │ builds    web and worker, one build with Dockerfile          │
   │ sends     1,204 files, 18 MB                                 │
   │ secrets   2 (DATABASE_URL, SESSION_KEY)                      │
   │ replaces  deploy 6                                           │
   ╰──────────────────────────────────────────────────────────────╯

   ✔ Checked   ✔ Signed   ✔ Sent   ⠹ Building   ○ Starting

   #8 DONE 0.0s


   Leaving this screen does not cancel the deploy. Quitting zekno waits for it to finish.


 o show Docker's output  esc back, deploy keeps going
```

Rows compared: 25 the same, 10 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                           11.2s
-  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                           41.6s
+    ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any
+      time.
+      To pin it, write node:22-slim@sha256:<digest> in its FROM line.
-      left out  node_modules, .next (.dockerignore)
-                .git (zekno's own rule)
-                .env, .env.local (they look like they hold secrets)
+    #8 DONE 0.0s
-    #9 [build 4/7] RUN npm ci
```

Differences from the board:

- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).
- (b) J4: the warning B14 is kept and the block's last rows give way, as decided on 2026-11-28; the board still draws the block from its start. The live line is the stand-in's.

### `app-deploy-built`

- How: the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; `d` on Home, the window once deploy 7 ended.
- Command: `zekno`, exit status 0
- Compared with: BuildAppDeploy, panel 2 (Changed · J1 to J4, J8, J9 · while it builds)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            2.1s

   Sends this folder to prod-1  sealed, so only prod-1 can open it
     files     1,204 files, 18 MB
     largest   src 9 MB, public 6 MB, prisma 1 MB
     left out  .next, node_modules (.dockerignore)
               .git, zekno.app.json, zekno.json (zekno's own rule)
               .env, .env.local (they look like they hold secrets)
     builds    web and worker, one build with Dockerfile
   ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any
     time.
     To pin it, write node:22-slim@sha256:<digest> in its FROM line.

   ╭─ Deploy 7 ───────────────────────────────────────────────────╮
   │ app       shop                                               │
   │ server    prod-1                                             │
   │ from      ~/code/shop/zekno.app.json                         │
   │ builds    web and worker, one build with Dockerfile          │
   │ sends     1,204 files, 18 MB                                 │
   │ secrets   2 (DATABASE_URL, SESSION_KEY)                      │
   │ replaces  deploy 6                                           │
   ╰──────────────────────────────────────────────────────────────╯

   ✔ Checked   ✔ Signed   ✔ Sent   ✔ Built   ✔ Started

   ✔ shop is live on prod-1 in 2.1s

 o show Docker's output  esc back
```

Rows compared: 20 the same, 19 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            2.1s
-  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                           41.6s
+      left out  .next, node_modules (.dockerignore)
+                .git, zekno.app.json, zekno.json (zekno's own rule)
-      left out  node_modules, .next (.dockerignore)
-                .git (zekno's own rule)
+      builds    web and worker, one build with Dockerfile
+    ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any
+      time.
+      To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+    ✔ Checked   ✔ Signed   ✔ Sent   ✔ Built   ✔ Started
-    ✔ Checked   ✔ Signed   ✔ Sent   ⠹ Building   ○ Starting
+    ✔ shop is live on prod-1 in 2.1s
-    #9 [build 4/7] RUN npm ci
- 
-    Leaving this screen does not cancel the deploy. Quitting zekno waits for it to finish.
- 
- 
-  o show Docker's output  esc back, deploy keeps going
```

Differences from the board:

- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).
- (b) the board draws the screen while it builds; the scene's is the end.

### `app-deploy-reused`

- How: the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; nothing changed since; `d` on Home, the window once deploy 7 ended.
- Command: `zekno`, exit status 0
- Compared with: BuildAppDeploy, panel 6 (New · J2, J3 · every build reused, once the deploy ended)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            1.0s

   Sends this folder to prod-1  sealed, so only prod-1 can open it
     files     1,204 files, 18 MB
     largest   src 9 MB, public 6 MB, prisma 1 MB
   ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any
     time.
     To pin it, write node:22-slim@sha256:<digest> in its FROM line.

   ╭─ Deploy 7 ───────────────────────────────────────────────────╮
   │ app       shop                                               │
   │ server    prod-1                                             │
   │ from      ~/code/shop/zekno.app.json                         │
   │ builds    web and worker, one build with Dockerfile          │
   │ sends     1,204 files, 18 MB                                 │
   │ secrets   2 (DATABASE_URL, SESSION_KEY)                      │
   │ replaces  deploy 6                                           │
   ╰──────────────────────────────────────────────────────────────╯

   ✔ Checked   ✔ Signed   ✔ Sent   ✔ Reused   ✔ Started

   web  reused the build of deploy 6, nothing sent

   ✔ shop is live on prod-1 in 1.0s



 o show Docker's output  esc back
```

Rows compared: 25 the same, 10 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            1.0s
-  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            6.1s
+    ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any
+      time.
+      To pin it, write node:22-slim@sha256:<digest> in its FROM line.
-      left out  node_modules, .next (.dockerignore)
-                .git (zekno's own rule)
-                .env, .env.local (they look like they hold secrets)
+    ✔ shop is live on prod-1 in 1.0s
-    ✔ shop is live on prod-1 in 6.1s
```

Differences from the board:

- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).
- (b) J4, as `app-deploy-building`.

### `app-deploy-failed`

- How: the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the builder's `RUN npm ci` fails; `d` on Home, the window once deploy 7 ended.
- Command: `zekno`, exit status 0
- Compared with: BuildAppDeploy, panel 9 (New · J6, J7 · a failed build)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            1.9s

   ╭─ Deploy 7 ───────────────────────────────────────────────────╮
   │ app       shop                                               │
   │ server    prod-1                                             │
   │ from      ~/code/shop/zekno.app.json                         │
   │ builds    web and worker, one build with Dockerfile          │
   │ sends     1,204 files, 18 MB                                 │
   │ secrets   2 (DATABASE_URL, SESSION_KEY)                      │
   │ replaces  deploy 6                                           │
   ╰──────────────────────────────────────────────────────────────╯

   ✔ Checked   ✔ Signed   ✔ Sent   ✖ Building   ○ Starting

   ✖ The build of web failed on prod-1. shop still runs deploy 6.
     Number 7 is used, so the next deploy will be 8.

   ╭─ Docker said ──────────────────────────────────────────────────────────────────────────────╮
   │ step   [build 3/3] RUN npm ci                                                              │
   │ error  process "/bin/sh -c npm ci" did not complete successfully: exit code: 1             │
   │ ERROR: failed to build: failed to solve: process "/bin/sh -c npm ci" did not complete      │
   │ successfully: exit code: 1                                                                 │
   ╰────────────────────────────────────────────────────────────────────────────────────────────╯

   Read the whole output with zekno logs --build. Fix the build, then run zekno deploy again.


 o show Docker's output  esc back
```

Rows compared: 26 the same, 8 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            1.9s
-  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                          1m 48s
+    │ step   [build 3/3] RUN npm ci                                                              │
-    │ Showing the last 40 of the builder's 1,252 lines.                                          │
-    │ step   RUN npm ci  (Dockerfile, line 9)                                                    │
+    │ ERROR: failed to build: failed to solve: process "/bin/sh -c npm ci" did not complete      │
+    │ successfully: exit code: 1                                                                 │
-    │ #9 12.41 npm ERR! Unable to authenticate, need: Basic realm="npm"                          │
```

Differences from the board:

- (b) the `step` row names the step as the stand-in's BuildKit names it, `[build 3/3] RUN npm ci`, with no `(Dockerfile, line 9)`: the stand-in gives no source line. Whether real BuildKit's answer lets the program say the line is for the checks on Linux.
- (b) the stand-in's builder writes fewer than 40 lines, so E4 does not show.
- (b) the builder's lines are the stand-in for Docker's own (a busybox build of three steps), not node's.

### `app-deploy-output`

- How: the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder (scene/build.ts), linked to shop on prod-1; as `app-deploy-failed`, then `o`.
- Command: `zekno`, exit status 0
- Compared with: BuildAppDeploy, panel 7 (Kept · J5 · o shows the builder's lines)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            2.1s

   ╭─ Deploy 7 ───────────────────────────────────────────────────╮
   │ app       shop                                               │
   │ server    prod-1                                             │
   │ from      ~/code/shop/zekno.app.json                         │
   │ builds    web and worker, one build with Dockerfile          │
   │ sends     1,204 files, 18 MB                                 │
   │ secrets   2 (DATABASE_URL, SESSION_KEY)                      │
   │ replaces  deploy 6                                           │
   ╰──────────────────────────────────────────────────────────────╯

   ✔ Checked   ✔ Signed   ✔ Sent   ✖ Building   ○ Starting

   ✖ The build of web failed on prod-1. shop still runs deploy 6.
     Number 7 is used, so the next deploy will be 8.

   ╭─ Docker said ──────────────────────────────────────────────────────────────────────────────╮
   │ step   [build 3/3] RUN npm ci                                                              │
   │ error  process "/bin/sh -c npm ci" did not complete successfully: exit code: 1             │
   │ ERROR: failed to build: failed to solve: process "/bin/sh -c npm ci" did not complete      │
   │ successfully: exit code: 1                                                                 │
   ╰────────────────────────────────────────────────────────────────────────────────────────────╯

   Read the whole output with zekno logs --build. Fix the build, then run zekno deploy again.


 o hide Docker's output  esc back
```

Rows compared: 18 the same, 23 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            2.1s
-  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                           48.3s
+    ✔ Checked   ✔ Signed   ✔ Sent   ✖ Building   ○ Starting
+ 
+    ✖ The build of web failed on prod-1. shop still runs deploy 6.
+      Number 7 is used, so the next deploy will be 8.
-    ✔ Checked   ✔ Signed   ✔ Sent   ⠹ Building   ○ Starting
+    ╭─ Docker said ──────────────────────────────────────────────────────────────────────────────╮
+    │ step   [build 3/3] RUN npm ci                                                              │
+    │ error  process "/bin/sh -c npm ci" did not complete successfully: exit code: 1             │
+    │ ERROR: failed to build: failed to solve: process "/bin/sh -c npm ci" did not complete      │
+    │ successfully: exit code: 1                                                                 │
-    ╭─ Docker's output ──────────────────────────────────────────────────────────────────────────╮
-    │ #6 [build 1/7] FROM docker.io/library/node:22-slim                                         │
-    │ #7 [build 2/7] WORKDIR /app                                                                │
-    │ #8 [build 3/7] COPY package.json package-lock.json ./                                      │
-    │ #9 [build 4/7] RUN npm ci                                                                  │
-    │ #9 3.104 npm warn deprecated inflight@1.0.6                                                │
-    │ #9 11.80 added 1318 packages in 11s                                                        │
+    Read the whole output with zekno logs --build. Fix the build, then run zekno deploy again.
-    Leaving this screen does not cancel the deploy. Quitting zekno waits for it to finish.
- 
-  o hide Docker's output  esc back, deploy keeps going
```

Differences from the board:

- (b) the board draws `o` while it builds, with `Docker's output`; the scene presses `o` after the build failed, where the screen keeps `Docker said`. J5's words are kept.

## BuildAppScreens

`d` in a folder that needs a first deploy, the app screen and the settings screen (J10 to J20).

### `app-d-dockerfile`

- How: the app at 100 by 30 in shop's folder with its Dockerfile and no settings file, on a machine with prod-1 added; `d` on Home, the window once the app answered.
- Command: `zekno`, exit status 0
- Compared with: BuildAppScreens, panel 2 (Changed · J10 · d in a folder with a Dockerfile and no settings file)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  Ada's team            team list v2  pre-alpha, unaudited

 ╭──────────────────────╮ ╭──────────────────────────────────────────╮ ╭──────────────────────────╮
 │ Servers              │ │ Apps on prod-1                         0 │ │                          │
 │                      │ │                                          │ │                          │
 │ ❯ prod-1           ● │ │ Nothing deployed to prod-1 from this     │ │ No app selected.         │
 │   deploy@203.0.113.7 │ │ machine yet.                             │ │                          │
 │   + add a server     │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 ╰──────────────────────╯ ╰──────────────────────────────────────────╯ ╰──────────────────────────╯

 ✖ This folder has a Dockerfile and no settings file.
   Run zekno deploy here once to set it up.

 ↑↓ move  ←→ pane  enter open  a add  ? help  q quit
```

Rows compared: 7 the same, 45 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  Ada's team            team list v2  pre-alpha, unaudited
-  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop                       ● running deploy 6
+  ╭──────────────────────╮ ╭──────────────────────────────────────────╮ ╭──────────────────────────╮
+  │ Servers              │ │ Apps on prod-1                         0 │ │                          │
+  │                      │ │                                          │ │                          │
+  │ ❯ prod-1           ● │ │ Nothing deployed to prod-1 from this     │ │ No app selected.         │
+  │   deploy@203.0.113.7 │ │ machine yet.                             │ │                          │
+  │   + add a server     │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  ╰──────────────────────╯ ╰──────────────────────────────────────────╯ ╰──────────────────────────╯
-  ╭───────────────────────────────────────────────────────────╮ ╭──────────────────────────────────╮
-  │ Deploys                                  last 50 are kept │ │ Secrets                          │
-  │                                                           │ │                                  │
-  │   no.   result                             when           │ │   DATABASE_URL       version 1   │
-  │ ❯ 6     ● running now                      today 10:28    │ │   SESSION_KEY        version 1   │
-  │   5     ✔ started                          today 09:12    │ │   + set a secret                 │
-  │                                                           │ │                                  │
-  │                                                           │ │                                  │
-  │                                                           │ │                                  │
-  │                                                           │ │                                  │
-  │                                                           │ │                                  │
-  │                                                           │ │                                  │
-  │                                                           │ │                                  │
-  │                                                           │ │                                  │
-  │ ───────────────────────────────────────────────────────── │ │                                  │
-  │ deploy 6  signed by Ada, from team list v2                │ │                                  │
-  │ services  web (ghcr.io/example/shop-web:1.4.2)            │ │ Values are never shown. To       │
-  │ secrets   DATABASE_URL v1, SESSION_KEY v1                 │ │ change one, set it again.        │
-  ╰───────────────────────────────────────────────────────────╯ ╰──────────────────────────────────╯
- 
-  d deploy  r roll back to selected  l logs  s set secret  x remove secret  e settings  tab pane
-  esc back
```

Differences from the board:

- (b) the board draws J10 over shop's app screen; the walk's machine has nothing deployed, so it is over Home. J10's words are the board's.

### `app-b24`

- How: the app at 100 by 30 in shop's folder (scene/build.ts), linked to shop on prod-1, nothing deployed yet; `d` on Home, the window while B24 is open in the panel of "Remember this folder?".
- Command: `zekno`, exit status 0
- Compared with: BuildAppScreens, panel 3 (New · J12 · B24 with choice J-a (a))

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy            pre-alpha, unaudited

 ╭─ Send this folder to prod-1 and build it there? ─────────────────────────╮
 │ Sends this folder to prod-1  sealed, so only prod-1 can open it          │
 │   files     1,204 files, 18 MB                                           │
 │   largest   src 9 MB, public 6 MB, prisma 1 MB                           │
 │   left out  .next, node_modules (.dockerignore)                          │
 │             .git, zekno.app.json, zekno.json (zekno's own rule)          │
 │             .env, .env.local (they look like they hold secrets)          │
 │   builds    web and worker, one build with Dockerfile                    │
 │   reads     API_URL (a plain variable)                                   │
 │ ! The Dockerfile of web starts from node:22-slim, a tag that can point   │
 │   to another image at any time.                                          │
 │   To pin it, write node:22-slim@sha256:<digest> in its FROM line.        │
 │                                                                          │
 │ zekno asks once for each folder on this machine.                         │
 │                                                                          │
 │ y deploy  n do not deploy                                                │
 ╰──────────────────────────────────────────────────────────────────────────╯








 y deploy  n do not deploy
```

Rows compared: 28 the same, 4 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+  │   left out  .next, node_modules (.dockerignore)                          │
+  │             .git, zekno.app.json, zekno.json (zekno's own rule)          │
-  │   left out  node_modules, .next (.dockerignore)                          │
-  │             .git (zekno's own rule)                                      │
```

Differences from the board:

- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).

### `app-screen-failed`

- How: the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the build of deploy 7 failed at a terminal; shop's screen opened from Home.
- Command: `zekno`, exit status 0
- Compared with: BuildAppScreens, panel 7 (Changed · J13, J14 · a build that failed)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop                       ● running deploy 7

 ╭───────────────────────────────────────────────────────────╮ ╭──────────────────────────────────╮
 │ Deploys                                  last 50 are kept │ │ Secrets                          │
 │                                                           │ │                                  │
 │   no.   result                             when           │ │   DATABASE_URL       version 1   │
 │ ❯ 7     ✖ build failed                     today 17:44    │ │   SESSION_KEY        version 1   │
 │   6     ✔ started                          today 17:44    │ │   + set a secret                 │
 │   1     ✔ started                          today 17:44    │ │                                  │
 │                                                           │ │                                  │
 │                                                           │ │                                  │
 │                                                           │ │                                  │
 │                                                           │ │                                  │
 │                                                           │ │                                  │
 │                                                           │ │                                  │
 │                                                           │ │                                  │
 │                                                           │ │                                  │
 │                                                           │ │                                  │
 │                                                           │ │                                  │
 │ ───────────────────────────────────────────────────────── │ │                                  │
 │ deploy 7  signed by Ada, from team list v2                │ │                                  │
 │ services  web, worker (built with Dockerfile)             │ │ Values are never shown. To       │
 │ secrets   DATABASE_URL v1, SESSION_KEY v1                 │ │ change one, set it again.        │
 ╰───────────────────────────────────────────────────────────╯ ╰──────────────────────────────────╯


 d deploy  r roll back to selected  l logs  s set secret  x remove secret  e settings  tab pane
 esc back
```

Rows compared: 26 the same, 8 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop                       ● running deploy 7
-  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop                       ● running deploy 6
+  │ ❯ 7     ✖ build failed                     today 17:44    │ │   SESSION_KEY        version 1   │
+  │   6     ✔ started                          today 17:44    │ │   + set a secret                 │
+  │   1     ✔ started                          today 17:44    │ │                                  │
-  │ ❯ 7     ✖ build failed                     today 10:41    │ │   SESSION_KEY        version 1   │
-  │   6     ● running now                      today 10:28    │ │   + set a secret                 │
-  │   5     ✔ started                          today 09:12    │ │                                  │
```

Differences from the board:

- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).
- (b) the walk's deploys are 1, 6 and 7, as `shopAtSix` makes them.

### `app-settings-build`

- How: the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; shop's screen, then `e` for its settings.
- Command: `zekno`, exit status 0
- Compared with: BuildAppScreens, panel 9 (Changed · J15 to J17 · Source and the Build section)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › settings            ● running deploy 6

 ╭────────────────────╮ ╭─────────────────────────────────────────────────────────────────────────╮
 │ Services           │ │ web                                                      zekno.app.json │
 │ ❯ web              │ │ Source                                                                  │
 │   worker           │ │ ❯ root        . (the folder of zekno.app.json)                          │
 │                    │ │   include     none                                                      │
 │                    │ │ Build                                                                   │
 │                    │ │   builder     Dockerfile                                                │
 │                    │ │   dockerfile  Dockerfile                                                │
 │                    │ │   stage       the last stage                                            │
 │                    │ │   time limit  30 minutes                                                │
 │                    │ │   network     internet                                                  │
 │                    │ │   secrets     none                                                      │
 │                    │ │ Deploy                                                                  │
 │                    │ │   start       the image's own                                           │
 │                    │ │   restart     no                                                        │
 │                    │ │   memory      no limit                                                  │
 │                    │ │   cpus        no limit                                                  │
 │                    │ │   health      not set                                                   │
 │                    │ │   ↓ 10 more                                                             │
 │                    │ │                                                                         │
 │ One app, one file: │ │ ─────────────────────────────────────────────────────────────────────── │
 │ zekno.app.json     │ │ A change is written to the file. It runs after the next deploy.         │
 ╰────────────────────╯ ╰─────────────────────────────────────────────────────────────────────────╯


 ↑↓ move  enter change  tab services  c Compose text  d deploy  esc back
```

Rows compared: 21 the same, 18 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+  │   worker           │ │ ❯ root        . (the folder of zekno.app.json)                          │
-  │   worker           │ │   root        .                                                         │
+  │                    │ │   dockerfile  Dockerfile                                                │
-  │                    │ │ ❯ dockerfile  Dockerfile.dev  ! changed, not deployed (was Dockerfile)  │
+  │                    │ │   secrets     none                                                      │
+  │                    │ │   start       the image's own                                           │
+  │                    │ │   restart     no                                                        │
+  │                    │ │   memory      no limit                                                  │
+  │                    │ │   cpus        no limit                                                  │
-  │                    │ │   start       bun run start                                             │
-  │                    │ │   restart     on failure                                                │
-  │                    │ │   memory      1g  ! changed, not deployed (was 512m)                    │
-  │                    │ │   cpus        1                                                         │
+  │                    │ │   ↓ 10 more                                                             │
+  │                    │ │                                                                         │
-  │                    │ │ Networking                                                              │
-  │                    │ │   port        3000                                                      │
-  │                    │ │   ↓ 7 more                                                              │
```

Differences from the board:

- (b) the board draws a changed Dockerfile path and today's settings of the docs' capture (start, memory); the walk's shop has none of them, so the rows not set read in their dim words.

## BuildNewLines

The rows of step 1 written after the approval of 2026-11-27 and approved on 2026-11-28 (T186).

### `new-a5a`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no settings file, nothing set up on this machine; .gitignore lists dist, and the Dockerfile copies dist; the screen while A7 is open, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLines, panel 1 (New · A5 and A5a · the proposed .dockerignore, and a line dropped from it)

```text
$ zekno deploy
  This folder has a Dockerfile, and no zekno.app.json or compose.yaml.
Sends this folder to your server  sealed, so only your server can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
Writes zekno.app.json
  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
  Networking    port        3000, not published
  web is given PORT=3000, to match its port.
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/.next                                                                  │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
  dist is not in the proposed .dockerignore: the Dockerfile copies it.
? Build this folder on your server? This writes zekno.app.json and .dockerignore.
  ❯ Build, port 3000  the port the Dockerfile names
    Build, another port
    Build, no port    for a worker that nothing reaches
    Don't build       nothing is written
  ↑↓ move   enter choose   esc leave
```

Rows compared: 2 the same, 12 differ. Not compared: 15 rows of the program above the board's frame and 6 below it; 0 rows of the board's other commands or frames.

```diff
+ ╭───────────────────────────────────────────────────────────────────────────╮
+ │ # Written by zekno deploy. What is listed here is not sent to the server. │
+ │ **/.next                                                                  │
+ │ **/node_modules                                                           │
+ │ **/.venv                                                                  │
+ ╰───────────────────────────────────────────────────────────────────────────╯
-   ╭───────────────────────────────────────────────────────────────────────────╮
-   │ # Written by zekno deploy. What is listed here is not sent to the server. │
-   │ **/node_modules                                                           │
-   │ .next                                                                     │
-   │ **/.venv                                                                  │
-   ╰───────────────────────────────────────────────────────────────────────────╯
```

Differences from the board:

- (a), not fixed here: the board draws an empty row after A1 and another before the question, and sets the `.dockerignore` box in by two columns; the program draws no empty row and the box at the left edge. `apps/cli/test/scenarios/build-first-deploy-terminal.test.ts` (T140, T152) pins the program's form, so the change belongs to that lane, once the maintainer says which is right.
- (b) A5's box is drawn under BuildNewLines (T186): the proposal writes .gitignore's `.next` as `**/.next` and lists it before the dependency folders.

### `new-a14`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no settings file, nothing set up on this machine; no file named Dockerfile: Dockerfile.prod (EXPOSE 3000) and worker.Dockerfile at its top; the screen while A14 is open, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLines, panel 2 (New · A14 · no file named Dockerfile, two at the top of the folder)

```text
$ zekno deploy
? Build from which Dockerfile?
  ❯ Dockerfile.prod  names port 3000
    worker.Dockerfile
  ↑↓ move   enter choose   esc leave
```

Rows compared: 5 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `new-b15`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the Dockerfile's first line `# syntax=docker/dockerfile:1`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLines, panel 3 (New · B15 · a # syntax= line, refused before signing)

```text
$ zekno deploy
✖ The Dockerfile of web asks for another Dockerfile version with # syntax= (line 1).
  prod-1 builds only with the version built into its Docker. Remove that line, then deploy again.
  Nothing was signed.
```

Rows compared: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `new-b26-git`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; .git named in web's source.include; the screen while B26 is open, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLines, panel 5 (New · B26 · sending .git, the first time)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local, .git (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
? Send .git to prod-1? It carries the repository's history and configuration, and zekno.app.json
  names it. (y/N)
```

Rows compared: 2 the same, 0 differ. Not compared: 16 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `new-b30`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; deploy 7 made with `--fresh` at a terminal; then, the code unchanged, the runner's answers to `builds` rewritten to report no fresh build; the screen as deploy 8 ended.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildNewLines, panel 6 (New · B30 · prod-1 reports an older fresh build, or none)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
! prod-1 reports no fresh build of web, and this machine's history has one from deploy 7. zekno
  signs that one.

╭─ Deploy 8 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Reused  ✔ Started

  web  reused the build of deploy 7, nothing sent

✔ shop is live on prod-1 in 1.0s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 1 the same, 4 differ. Not compared: 31 rows of the program above the board's frame and 2 below it; 0 rows of the board's other commands or frames.

```diff
- ! prod-1 reports an older fresh build of web than this machine's history: deploy 3, not deploy 5.
-   zekno signs the one from deploy 5.
- ! prod-1 reports no fresh build of web, and this machine's history has one from deploy 5. zekno
-   signs that one.
```

Differences from the board:

- (b) B30's second form, `reports no fresh build`, with the walk's deploy 7; its first form, an older fresh build, is not drawn.

### `new-c7`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; a file public/fonts/<120 letters>/<80 letters>/inter-variable-latin-ext.woff2, whose path no `/` splits into 155 and 100 bytes.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLines, panel 8 (Changed · C7 · a path the pack's form cannot hold)

```text
$ zekno deploy
✖ public/fonts/fffffffffffffffff…fffffffffffffffffffffffffffff cannot be sent: its path is too long.
  Rename it, or list it in .dockerignore. Nothing was signed.
```

Rows compared: 2 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✖ public/fonts/fffffffffffffffff…fffffffffffffffffffffffffffff cannot be sent: its path is too long.
- ✖ public/fonts/…/inter-variable-latin-ext.woff2 cannot be sent: its path is too long.
```

Differences from the board:

- (b) the walk's long path makes the folder itself too long, so C7 names the folder, shortened in its middle; the board names the file under it.

### `new-c19-git`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; .git named in web's source.include, and no yes on this machine.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildNewLines, panel 9 (New · C19 · .git named, no terminal, no earlier yes)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: zekno.app.json, zekno.json; .env, .env.local and .git, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
zekno.app.json names .git to send, and no one said yes to that on this machine. Run `zekno deploy` o
nce at a terminal to answer. Nothing was signed.
```

Rows compared: 2 the same, 1 differ. Not compared: 14 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.

### `new-c21a`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; web's and worker's build.dockerfile left out, and the folder holds Dockerfile, Dockerfile.prod and api/Dockerfile.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLines, panel 10 (New · C21a · several Dockerfiles, none named)

```text
$ zekno deploy
✖ zekno.app.json names no Dockerfile for web, and the folder sent holds several.
  They are Dockerfile, Dockerfile.prod and api/Dockerfile. Set one with zekno settings set
  web.dockerfile <path>. Nothing was signed.
```

Rows compared: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `new-c21c`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; `zekno deploy --app shop-`; shop- has no secret yet, so its two values are typed when asked.
- Command: `zekno deploy --app shop-`, exit status 1
- Compared with: BuildNewLines, panel 12 (New · C21c · an app whose name ends with a hyphen)

```text
$ zekno deploy --app shop-
! zekno.app.json expects 2 values that have no secret yet.
? Value for DATABASE_URL (shop- on prod-1): (hidden)
? Value for SESSION_KEY (shop- on prod-1): (hidden)
✖ The app shop- cannot be built, since an image name cannot end with a hyphen.
  Deploy it under a name that ends with a letter or a digit, with zekno deploy --app <app>. Nothing
  was signed.
```

Rows compared: 3 the same, 1 differ. Not compared: 4 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno deploy
```

Differences from the board:

- (c) at a terminal, C21c comes only after zekno asked for the values of shop-'s two secrets; with no terminal it is said at once. Whether the values typed were kept was not looked at. For the maintainer.

### `new-r12a`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `docker_too_old` with Docker 29.8.2 and its build plugin 0.30.1.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLines, panel 13 (New · R12a · the runner refuses: build plugin too old)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The server's Docker build plugin is older than 0.34.1, too old to build.
  Nothing of this deploy ran. Update it on that server; zekno doctor shows its version.
```

Rows compared: 13 the same, 0 differ. Not compared: 17 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `new-e20`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the build stopped by the source policy (`fail: denied`); the screen as the deploy ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLines, panel 20 (New · E20 · a build that named a reserved image)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The build of web named an image built for another app, so it failed. shop still runs deploy 6.
  Number 7 is used, so the next deploy will be 8.

╭─ Docker said ────────────────────────────────────────────────╮
│ #1 [internal] load build definition from Dockerfile          │
│ #1 DONE 0.0s                                                 │
│ #2 [internal] load metadata for                              │
│ docker.io/library/busybox:1.36.1                             │
│ #2 DONE 0.0s                                                 │
│ #3 [internal] load .dockerignore                             │
│ #3 DONE 0.0s                                                 │
│ #4 [build 1/3] FROM                                          │
│ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
│ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
│ #4 CACHED                                                    │
│ #5 [internal] load build context                             │
│ #5 transferring context: 17.97MB done                        │
│ #5 DONE 0.0s                                                 │
│ #6 [build 2/3] COPY . .                                      │
│ #6 DONE 0.0s                                                 │
│ #7 [build 3/3] RUN npm ci                                    │
│ #7 ERROR: zekno.invalid/blog:k1: failed to resolve source    │
│ metadata for zekno.invalid/blog:k1: could not resolve image  │
│ due to policy: source "docker-image://zekno.invalid/blog:k1" │
│  denied by policy: source denied by policy                   │
│ ERROR: failed to build: failed to solve:                     │
│ zekno.invalid/blog:k1: failed to resolve source metadata for │
│  zekno.invalid/blog:k1: could not resolve image due to       │
│ policy: source "docker-image://zekno.invalid/blog:k1" denied │
│  by policy: source denied by policy                          │
╰──────────────────────────────────────────────────────────────╯

One of its base images names an image under zekno.invalid, such as in an ONBUILD line. Start from
other base images, then run zekno deploy again.
```

Rows compared: 7 the same, 29 differ. Not compared: 26 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ╭─ Docker said ────────────────────────────────────────────────╮
+ │ #1 [internal] load build definition from Dockerfile          │
+ │ #1 DONE 0.0s                                                 │
+ │ #2 [internal] load metadata for                              │
+ │ docker.io/library/busybox:1.36.1                             │
+ │ #2 DONE 0.0s                                                 │
+ │ #3 [internal] load .dockerignore                             │
+ │ #3 DONE 0.0s                                                 │
+ │ #4 [build 1/3] FROM                                          │
+ │ docker.io/library/busybox:1.36.1@sha256:73aaf090f3d85aa34ee1 │
+ │ 99857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662                 │
+ │ #4 CACHED                                                    │
+ │ #5 [internal] load build context                             │
+ │ #5 transferring context: 17.97MB done                        │
+ │ #5 DONE 0.0s                                                 │
+ │ #6 [build 2/3] COPY . .                                      │
+ │ #6 DONE 0.0s                                                 │
+ │ #7 [build 3/3] RUN npm ci                                    │
+ │ #7 ERROR: zekno.invalid/blog:k1: failed to resolve source    │
+ │ metadata for zekno.invalid/blog:k1: could not resolve image  │
+ │ due to policy: source "docker-image://zekno.invalid/blog:k1" │
+ │  denied by policy: source denied by policy                   │
+ │ ERROR: failed to build: failed to solve:                     │
+ │ zekno.invalid/blog:k1: failed to resolve source metadata for │
+ │  zekno.invalid/blog:k1: could not resolve image due to       │
+ │ policy: source "docker-image://zekno.invalid/blog:k1" denied │
+ │  by policy: source denied by policy                          │
+ ╰──────────────────────────────────────────────────────────────╯
+ 
```

Differences from the board:

- (b) the `step` row names the step as the stand-in's BuildKit names it, `[build 3/3] RUN npm ci`, with no `(Dockerfile, line 9)`: the stand-in gives no source line. Whether real BuildKit's answer lets the program say the line is for the checks on Linux.
- (b) the builder's lines are the stand-in for Docker's own (a busybox build of three steps), not node's.

### `new-f4a`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; prod-1's build plugin says v0.30.1, as `builder` tells zekno before signing.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLines, panel 21 (New · F4a · the build plugin is too old, known before signing)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
✖ prod-1 runs Docker's build plugin 0.30.1, and building needs 0.34.1 or newer.
  Update Docker's build plugin on prod-1, then run zekno deploy again. Nothing was signed.
```

Rows compared: 3 the same, 15 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   files     1,204 files, 18 MB
+   largest   src 9 MB, public 6 MB, prisma 1 MB
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
+             .env, .env.local (they look like they hold secrets)
+   builds    web and worker, one build with Dockerfile
+   reads     API_URL (a plain variable)
+ ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
```

Differences from the board:

- (b) the summary comes first, then F4a, as `runner-old-version`.

### `new-g20`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; `zekno settings set web.image zekno.invalid/shop:3f9a1c2b7d4e`.
- Command: `zekno settings set web.image zekno.invalid/shop:3f9a1c2b7d4e`, exit status 2
- Compared with: BuildNewLines, panel 22 (New · G20 · an image name under zekno.invalid)

```text
$ zekno settings set web.image zekno.invalid/shop:3f9a1c2b7d4e
✖ That is not an image name you can set.
  zekno.invalid is reserved for the images zekno builds.
```

Rows compared: 3 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `new-g22`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; `zekno settings compose`.
- Command: `zekno settings compose`, exit status 0
- Compared with: BuildNewLines, panel 23 (New · G22 · settings compose, a Dockerfile build with no secret)

```text
$ zekno settings compose
services:
  "web":
    image: "zekno.invalid/shop:148a3f7949814e9696d4b09811bf880e2d918faf80934473de5de2163ce36836"
    pull_policy: "never"
    expose: ["3000"]
    environment:
      "DATABASE_URL": "${DATABASE_URL}"
      "SESSION_KEY": "${SESSION_KEY}"
      "API_URL": "https://api.shop.example.com"
      "NODE_ENV": "production"
      "PORT": "3000"
  "worker":
    image: "zekno.invalid/shop:148a3f7949814e9696d4b09811bf880e2d918faf80934473de5de2163ce36836"
    pull_policy: "never"
    command: ["bun", "run", "worker"]
    environment:
      "DATABASE_URL": "${DATABASE_URL}"
      "API_URL": "https://api.shop.example.com"
      "NODE_ENV": "production"

  web's image name comes from the code in this folder. A fresh build, made from any machine, changes
  it.
  worker's image name comes from the code in this folder. A fresh build, made from any machine,
  changes it.
```

Rows compared: 7 the same, 17 differ. Not compared: 0 rows of the program above the board's frame and 2 below it; 0 rows of the board's other commands or frames.

```diff
+     image: "zekno.invalid/shop:148a3f7949814e9696d4b09811bf880e2d918faf80934473de5de2163ce36836"
+     pull_policy: "never"
+     expose: ["3000"]
+     environment:
+       "DATABASE_URL": "${DATABASE_URL}"
+       "SESSION_KEY": "${SESSION_KEY}"
+       "API_URL": "https://api.shop.example.com"
+       "NODE_ENV": "production"
+       "PORT": "3000"
+   "worker":
+     image: "zekno.invalid/shop:148a3f7949814e9696d4b09811bf880e2d918faf80934473de5de2163ce36836"
-     image: "zekno.invalid/shop:3f9a1c2b7d4e…"
+     command: ["bun", "run", "worker"]
+     environment:
+       "DATABASE_URL": "${DATABASE_URL}"
+       "API_URL": "https://api.shop.example.com"
+       "NODE_ENV": "production"
```

Differences from the board:

- (b) the image key is the walk's. (c) G22's note is said for web and for worker, which share one build; the board draws web's.

### `new-g22-fresh`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; deploy 7 made with `--fresh` at a terminal; then `zekno settings compose`.
- Command: `zekno settings compose`, exit status 0
- Compared with: BuildNewLines, panel 24 (New · G22 · settings compose, a fresh build in this machine's history)

```text
$ zekno settings compose
services:
  "web":
    image: "zekno.invalid/shop:<made at deploy>"
    pull_policy: "never"
    expose: ["3000"]
    environment:
      "DATABASE_URL": "${DATABASE_URL}"
      "SESSION_KEY": "${SESSION_KEY}"
      "API_URL": "https://api.shop.example.com"
      "NODE_ENV": "production"
      "PORT": "3000"
  "worker":
    image: "zekno.invalid/shop:<made at deploy>"
    pull_policy: "never"
    command: ["bun", "run", "worker"]
    environment:
      "DATABASE_URL": "${DATABASE_URL}"
      "API_URL": "https://api.shop.example.com"
      "NODE_ENV": "production"

  web's image name is made at deploy, since web had a fresh build that prod-1 reports.
  worker's image name is made at deploy, since worker had a fresh build that prod-1 reports.
```

Rows compared: 7 the same, 15 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
+     expose: ["3000"]
+     environment:
+       "DATABASE_URL": "${DATABASE_URL}"
+       "SESSION_KEY": "${SESSION_KEY}"
+       "API_URL": "https://api.shop.example.com"
+       "NODE_ENV": "production"
+       "PORT": "3000"
+   "worker":
+     image: "zekno.invalid/shop:<made at deploy>"
+     pull_policy: "never"
+     command: ["bun", "run", "worker"]
+     environment:
+       "DATABASE_URL": "${DATABASE_URL}"
+       "API_URL": "https://api.shop.example.com"
+       "NODE_ENV": "production"
```

Differences from the board:

- (c) as `new-g22`, a note for each service.

### `new-g25`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no settings file and no .dockerignore, on a machine with prod-1 added; `zekno settings init`, Enter at its question and at `? Service name › web`.
- Command: `zekno settings init`, exit status 0
- Compared with: BuildNewLines, panel 25 (New · G25 · settings init that also wrote a .dockerignore)

```text
$ zekno settings init
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/.next                                                                  │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
✔ Build  port 3000
? Service name › web
✔ Written zekno.app.json and .dockerignore  Run zekno deploy to use it.
```

Rows compared: 4 the same, 7 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Writes .dockerignore  drawn from .gitignore, plus dependency folders
+ ╭───────────────────────────────────────────────────────────────────────────╮
+ │ # Written by zekno deploy. What is listed here is not sent to the server. │
+ │ **/.next                                                                  │
+ │ **/node_modules                                                           │
+ │ **/.venv                                                                  │
+ ╰───────────────────────────────────────────────────────────────────────────╯
```

Differences from the board:

- None: the words and the order are the board's.

### `new-g26`

- How: `run` of the CLI at the stand-in terminal, 100 columns: `zekno --help`.
- Command: `zekno --help`, exit status 0
- Compared with: BuildNewLines, panel 27 (Changed · G26 · the help's line for the saved output of a build)

```text
$ zekno --help
  zekno: deploy to your own servers. Secrets are encrypted and deploys are signed on this machine.

    zekno init --name <you>
    zekno server add <name> --ssh <user@host> [--runner-path <path>]
    zekno server add <name> --ssh <user@host> --runner-file <path>  (development only)
    zekno server add <name> --local [--home <dir>]
    zekno server update <name> [--yes]
    zekno server ls
    zekno secret set <NAME> [--app <app>] [--server <name>] [--stdin]
    zekno secret import <file> [--app <app>] [--server <name>] [--yes]
    zekno secret rm <NAME> [--app <app>] [--server <name>]
    zekno secret ls [--app <app>] [--server <name>]
    zekno deploy [--app <app>] [--server <name>] [-f <compose file>] [--json]
    zekno deploy --skip-dns-check
    zekno deploy --fresh
    zekno rollback [--app <app>] [--server <name>] [--to <number>] [--json]
    zekno status [--server <name>] [--json]
    zekno logs [--app <app>] [--server <name>] [--tail <n>] [--no-follow]
    zekno logs --build [--app <app>] [--server <name>]
    zekno link [--app <app>] [--server <name>] [-f <compose file>] [--force] [--yes]
    zekno settings [--json]
    zekno settings set <service>.<setting> <value> [--yes]
    zekno settings unset <service>.<setting> [--yes]
    zekno settings compose
    zekno settings init
    zekno settings plan
    zekno domain [--json]
    zekno domain add <domain> [--service <name>] [--yes]
    zekno domain rm <domain> [--yes]
    zekno add [<template>] [--name <service>] [--for <service>] [--app <app>] [--server <name>]
  [--yes]
    zekno add --list [--json]
    zekno add <template> --show [--json]
    zekno doctor [--server <name>] [--json]
    zekno doctor --builds
    zekno version [--json]
    zekno --version [--json]

  In a folder linked with `zekno link`, --app, --server and -f come from its zekno.json. Flags win
  over it.
  At a terminal a command asks for a server or an app it was not given, and `zekno deploy` sets up
  what a first deploy needs. In a script it asks nothing.
```

Rows compared: 6 the same, 15 differ. Not compared: 0 rows of the program above the board's frame and 22 below it; 0 rows of the board's other commands or frames.

```diff
+   zekno: deploy to your own servers. Secrets are encrypted and deploys are signed on this machine.
+ 
+     zekno init --name <you>
+     zekno server add <name> --ssh <user@host> [--runner-path <path>]
+     zekno server add <name> --ssh <user@host> --runner-file <path>  (development only)
+     zekno server add <name> --local [--home <dir>]
+     zekno server update <name> [--yes]
+     zekno server ls
+     zekno secret set <NAME> [--app <app>] [--server <name>] [--stdin]
+     zekno secret import <file> [--app <app>] [--server <name>] [--yes]
+     zekno secret rm <NAME> [--app <app>] [--server <name>]
+     zekno secret ls [--app <app>] [--server <name>]
+     zekno deploy [--app <app>] [--server <name>] [-f <compose file>] [--json]
+     zekno deploy --skip-dns-check
+     zekno deploy --fresh
```

Differences from the board:

- None in the board's rows, five lines of the help from `zekno rollback` to `zekno link`: the words and the order are the board's. The help's other lines stand above and below them, step 2's `zekno settings plan` among those below.

### `new-g30`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6, web and worker running; the runner's answers to `builds` rewritten so its `last` is deploy 8, `build_failed`, `runner_restarted`; `zekno status`.
- Command: `zekno status`, exit status 0
- Compared with: BuildNewLines, panel 29 (New · G30 · zekno status, the runner restarted during the build)

```text
$ zekno status
prod-1 ● reachable team list v2
shop  deploy 6  ● running
  web  built today 17:45 with Dockerfile
  worker  built today 17:45 with Dockerfile
  prod-1 says: image 636ec16aaca5, Docker 29.8.2 with BuildKit 0.31.1, base
  busybox:1.36.1@sha256:73aa…1662
  deploy 8  ✖ build failed: the runner restarted
shop/DATABASE_URL  version 1
shop/SESSION_KEY   version 1
```

Rows compared: 5 the same, 10 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
-   Using prod-1, your only server.
+ shop  deploy 6  ● running
+   web  built today 17:45 with Dockerfile
+   worker  built today 17:45 with Dockerfile
+   prod-1 says: image 636ec16aaca5, Docker 29.8.2 with BuildKit 0.31.1, base
+   busybox:1.36.1@sha256:73aa…1662
- shop  deploy 7  ● running
-   web  built today 10:28 with Dockerfile
-   prod-1 says: image 3f9a1c2b7d4e, Docker 29.8.2 with BuildKit 0.31.1, cache used, base
-   node:22-slim@sha256:4c2e…9a1f
```

Differences from the board:

- (b) deploy numbers, times, image keys and dates are the walk's (deploy 1 where nothing ran before, `in 0.5s`, `today 17:29`).
- (b) the runner's `builds` answer was rewritten to say the restart; the line for each service is as `status-built`.

### `new-g34a`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; then prod-1's build plugin says v0.30.1; `zekno doctor`.
- Command: `zekno doctor`, exit status 1
- Compared with: BuildNewLines, panel 30 (New · G34a · zekno doctor, the build plugin too old)

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.2
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.2
✖ Builds         build plugin 0.30.1, older than the 0.34.1 building needs
                 Update Docker's build plugin (docker-buildx-plugin) on prod-1
✔ Build disk     15 MB in built images and build cache
✔ Memory         4 GB
✔ Disk           133 GB free

  1 problem, no warnings.
```

Rows compared: 2 the same, 0 differ. Not compared: 11 rows of the program above the board's frame and 5 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`. Since step 2 the runner this zekno installs, and prod-1's, is 0.1.2-dev.2, where the boards of step 1 draw 0.1.2-dev.1.

### `new-g39a`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the runner's answer to `builder` rewritten to count one stale record (`stale: 1`); `zekno doctor`.
- Command: `zekno doctor`, exit status 0
- Compared with: BuildNewLines, panel 31 (New · G39a · zekno doctor, a build record that still runs)

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.2
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.2
✔ Builds         Docker 29.8.2 with its build plugin, x86-64
✔ Build disk     15 MB in built images and build cache
✔ Memory         4 GB
! Build records  1 still runs in Docker after its build was stopped
                 The runner tries again to remove it at each deploy
✔ Disk           133 GB free

  No problems, 1 warning.
```

Rows compared: 2 the same, 0 differ. Not compared: 14 rows of the program above the board's frame and 3 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`. Since step 2 the runner this zekno installs, and prod-1's, is 0.1.2-dev.2, where the boards of step 1 draw 0.1.2-dev.1.

### `new-g43`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; deploy 7 built from changed code; then `zekno rollback --to 6`, the runner's answer to `builds` with `check` rewritten to say each key `gone`.
- Command: `zekno rollback --to 6`, exit status 1
- Compared with: BuildNewLines, panel 32 (New · G43 · the build is no longer kept, found before signing)

```text
$ zekno rollback --to 6
  Rolling back shop to what deploy 6 ran.
✖ prod-1 no longer keeps the build of deploy 6.
  To go back to it, deploy that code again from a checkout. Nothing was signed.
```

Rows compared: 1 the same, 3 differ. Not compared: 3 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno rollback --to 1
-   Rolling back shop to what deploy 1 ran.
- ✖ prod-1 no longer keeps the build of deploy 1.
```

Differences from the board:

- (b) the walk rolls back to deploy 6; the board's example is deploy 1.

### `new-g44`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; deploy 7 built from changed code; then `zekno rollback --to 6`, the runner's answer to `builds` with `check` rewritten to say each key `changed`.
- Command: `zekno rollback --to 6`, exit status 1
- Compared with: BuildNewLines, panel 33 (New · G44 · the kept image changed, found before signing)

```text
$ zekno rollback --to 6
  Rolling back shop to what deploy 6 ran.
✖ The image prod-1 kept for deploy 6 has changed since it was built, so prod-1 will not run it.
  To go back to it, deploy that code again from a checkout. Nothing was signed.
```

Rows compared: 1 the same, 3 differ. Not compared: 3 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno rollback --to 4
-   Rolling back shop to what deploy 4 ran.
- ✖ The image prod-1 kept for deploy 4 has changed since it was built, so prod-1 will not run it.
```

Differences from the board:

- (b) the walk rolls back to deploy 6; the board's example is deploy 4.

## BuildSecrets

Step 1b (T211): naming a build secret, the first deploy whose build reads it and its question, no, Esc and no terminal, H3 and H7, the stops, the refusals at `zekno settings set`, B19, and G45 and G46 with no terminal (H1 to H14, H17 to H19, B19, C31, G45, G46). Panel 3 is a note with no rows (H8); panel 15 is compared in `rollback-g45` and `rollback-g46`; panels 18 and 19 are BuildNewLinesLater's rows, drawn there.

### `secrets-set`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; web and worker built with Dockerfile (BuildSettings' file); `zekno settings set web.build-secrets NPM_TOKEN`, y at the question.
- Command: `zekno settings set web.build-secrets NPM_TOKEN`, exit status 0
- Compared with: BuildSecrets, panel 1 (New · naming a build secret · STEP 1B)

```text
$ zekno settings set web.build-secrets NPM_TOKEN
  web · build secrets  none → NPM_TOKEN
? Write this to zekno.app.json? Nothing is deployed until you deploy. (y/N) yes
✔ Written  Run zekno deploy to use it.
```

Rows compared: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `secrets-set-plain`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; web and worker built with Dockerfile; `zekno settings set web.build-secrets NPM_TOKEN --yes`.
- Command: `zekno settings set web.build-secrets NPM_TOKEN --yes 2>&1 | cat`, exit status 0
- Compared with: BuildSecrets, panel 2 (New · with no terminal · STEP 1B)

```text
$ zekno settings set web.build-secrets NPM_TOKEN --yes 2>&1 | cat
web · build secrets  none → NPM_TOKEN
Written  Run zekno deploy to use it.
```

Rows compared: 2 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno settings set web.build-secrets NPM_TOKEN --yes | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.

### `secrets-first-deploy`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; NPM_TOKEN then named in web's build secrets, set on prod-1 to a marker, and read by the Dockerfile's `RUN npm ci`; the code changed since; y at H4; the screen as deploy 7 ended.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildSecrets, panel 4 (New · the first deploy after it is named · STEP 1B)
- Also compared with: BuildSummary, panel 19 (New · B10's build secret · STEP 1B)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web with Dockerfile, worker with Dockerfile
  reads     web: API_URL
            web: NPM_TOKEN (a build secret)
            worker: API_URL
! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
  NPM_TOKEN during the build.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
? Give NPM_TOKEN to the build of web? A build that reads a secret and reaches the internet can send
  it anywhere, and no signature prevents it. (y/N) yes
  It starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN during the build.
  zekno asks once on this machine for each secret, service, app and server.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web with Dockerfile, worker with Dockerfile        │
│ sends     1,204 files, 18 MB                                 │
│ secrets   3                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 2.9s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 22 the same, 25 differ. Not compared: 0 rows of the program above the board's frame and 2 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
+   builds    web with Dockerfile, worker with Dockerfile
+   reads     web: API_URL
+             web: NPM_TOKEN (a build secret)
+             worker: API_URL
-   builds    web and worker, one build with Dockerfile
-   reads     API_URL (a plain variable)
-             NPM_TOKEN (a build secret)
+ ! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
+   time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
- 
+ │ builds    web with Dockerfile, worker with Dockerfile        │
- │ builds    web and worker, one build with Dockerfile          │
+ ✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started
- ✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting
-   #9 [build 4/7] RUN --mount=type=secret,id=NPM_TOKEN npm ci
```

Rows compared with BuildSummary, panel 19: 5 the same, 7 differ. Not compared: 0 rows of the program above the board's frame and 33 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
-   builds    web and worker, one build with Dockerfile
-   reads     API_URL (a plain variable)
-             NPM_TOKEN (a build secret)
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, as in step 1's scenes: the program sorts the names it lists, and no row of lines.md says the order.
- (b) zekno's own rule lists `.git, zekno.app.json, zekno.json`, where the board draws `.git`: zekno's own files are never sent and are listed under that rule since 2026-11-29, after the board was drawn (tasks.md, Open notes, the proofs of step 1); no sentence is new.
- (b) the board names NPM_TOKEN in web's build secrets only, as its `zekno settings set web.build-secrets NPM_TOKEN` does, yet draws one build for web and worker. A build holds its secrets, so web's build and the worker's differ: the program says B9's form for two builds (`web with Dockerfile, worker with Dockerfile`), B10's form for two builds, each row starting with its service, and B14 for the worker's build too.
- (c) with two builds, H2's row reads `web: NPM_TOKEN (a build secret)`: the program keeps the kind in brackets for a build secret, where B10's form for two builds drops it for a plain variable (`web: API_URL`). No row gives that line; for the maintainer.
- (b) the notes said at every deploy from this folder, B7 for `.env` and for `.env.local` and B11 for PORT, which the board leaves out; BuildSummary draws them.
- (b) the board sets an empty row before H4; the program draws none before a question, as BuildSummary's panel 1 draws B24 right after the notes.
- (b) the board draws a moment while it builds (`⠹ Building` and the builder's step); the scene's screen is the end of the run.
- (b) BuildSummary's panel 19 draws the summary's first rows: its differences are those above.

### `secrets-no`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; NPM_TOKEN then named in web's build secrets, set on prod-1 to a marker, and read by the Dockerfile's `RUN npm ci`; the code changed since; n at H4; the screen as the command ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSecrets, panel 5 (Kept · no to the question, esc or ctrl-c · STEP 1B)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web with Dockerfile, worker with Dockerfile
  reads     web: API_URL
            web: NPM_TOKEN (a build secret)
            worker: API_URL
! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
  NPM_TOKEN during the build.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
? Give NPM_TOKEN to the build of web? A build that reads a secret and reaches the internet can send
  it anywhere, and no signature prevents it. (y/N) no
  It starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN during the build.
  zekno asks once on this machine for each secret, service, app and server.
✖ Nothing was done.
```

Rows compared: 13 the same, 26 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
+   builds    web with Dockerfile, worker with Dockerfile
+   reads     web: API_URL
+             web: NPM_TOKEN (a build secret)
+             worker: API_URL
-   builds    web and worker, one build with Dockerfile
-   reads     API_URL (a plain variable)
-             NPM_TOKEN (a build secret)
+ ! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
+   time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
- 
- ? Give NPM_TOKEN to the build of web? A build that reads a secret and reaches the internet can send
-   it anywhere, and no signature prevents it. (y/N) no
-   It starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN during the build.
-   zekno asks once on this machine for each secret, service, app and server.
- ✖ Nothing more was done.
-   What was set up so far is kept: run zekno deploy again to carry on.
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, as in step 1's scenes: the program sorts the names it lists, and no row of lines.md says the order.
- (b) zekno's own rule lists `.git, zekno.app.json, zekno.json`, where the board draws `.git`: zekno's own files are never sent and are listed under that rule since 2026-11-29, after the board was drawn (tasks.md, Open notes, the proofs of step 1); no sentence is new.
- (b) the board names NPM_TOKEN in web's build secrets only, as its `zekno settings set web.build-secrets NPM_TOKEN` does, yet draws one build for web and worker. A build holds its secrets, so web's build and the worker's differ: the program says B9's form for two builds (`web with Dockerfile, worker with Dockerfile`), B10's form for two builds, each row starting with its service, and B14 for the worker's build too.
- (b) the notes said at every deploy from this folder, B7 for `.env` and for `.env.local` and B11 for PORT, which the board leaves out; BuildSummary draws them.
- (b) the board sets an empty row before H4; the program draws none before a question, as BuildSummary's panel 1 draws B24 right after the notes.
- (b) the board draws both of H6's forms, one after the other; this run made nothing, so the scene says the first, `✖ Nothing was done.` The second is said once the run made the key, a server or a value (B25), as a first deploy on a machine with nothing set up would; it is not drawn.

### `secrets-esc-first`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; nothing deployed yet; NPM_TOKEN named in web's build secrets, set on prod-1 to a marker, and read by the Dockerfile; the first deploy from the folder on this machine, y at B24, then Esc at H4; the screen as the command ended.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSecrets, panel 5 (Kept · no to the question, esc or ctrl-c · STEP 1B)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web with Dockerfile, worker with Dockerfile
  reads     web: API_URL
            web: NPM_TOKEN (a build secret)
            worker: API_URL
! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
  NPM_TOKEN during the build.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  NODE_ENV, PORT, DATABASE_URL and SESSION_KEY reach only the running app, not the build of web. A
  build reads a plain variable only when the Dockerfile declares it with ARG.
  NODE_ENV and DATABASE_URL reach only the running app, not the build of worker. A build reads a
  plain variable only when the Dockerfile declares it with ARG.
  This signature does not cover what the build downloads while it runs, such as base images named by
  tag and packages.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N) yes
? Give NPM_TOKEN to the build of web? A build that reads a secret and reaches the internet can send
  it anywhere, and no signature prevents it. (y/N)
  It starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN during the build.
  zekno asks once on this machine for each secret, service, app and server.
✖ Nothing was done.
```

Rows compared: 12 the same, 36 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
+   builds    web with Dockerfile, worker with Dockerfile
+   reads     web: API_URL
+             web: NPM_TOKEN (a build secret)
+             worker: API_URL
-   builds    web and worker, one build with Dockerfile
-   reads     API_URL (a plain variable)
-             NPM_TOKEN (a build secret)
+ ! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
+   time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
+   NODE_ENV, PORT, DATABASE_URL and SESSION_KEY reach only the running app, not the build of web. A
+   build reads a plain variable only when the Dockerfile declares it with ARG.
+   NODE_ENV and DATABASE_URL reach only the running app, not the build of worker. A build reads a
+   plain variable only when the Dockerfile declares it with ARG.
+   This signature does not cover what the build downloads while it runs, such as base images named by
+   tag and packages.
+ ? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
+   (y/N) yes
- 
+   it anywhere, and no signature prevents it. (y/N)
-   it anywhere, and no signature prevents it. (y/N) no
- ? Give NPM_TOKEN to the build of web? A build that reads a secret and reaches the internet can send
-   it anywhere, and no signature prevents it. (y/N) no
-   It starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN during the build.
-   zekno asks once on this machine for each secret, service, app and server.
- ✖ Nothing more was done.
-   What was set up so far is kept: run zekno deploy again to carry on.
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, as in step 1's scenes: the program sorts the names it lists, and no row of lines.md says the order.
- (b) zekno's own rule lists `.git, zekno.app.json, zekno.json`, where the board draws `.git`: zekno's own files are never sent and are listed under that rule since 2026-11-29, after the board was drawn (tasks.md, Open notes, the proofs of step 1); no sentence is new.
- (b) the board names NPM_TOKEN in web's build secrets only, as its `zekno settings set web.build-secrets NPM_TOKEN` does, yet draws one build for web and worker. A build holds its secrets, so web's build and the worker's differ: the program says B9's form for two builds (`web with Dockerfile, worker with Dockerfile`), B10's form for two builds, each row starting with its service, and B14 for the worker's build too.
- (b) the first deploy from the folder on this machine also says B20 for each build, B21 and B24 before H4, which the board's later deploy does not.
- (b) Esc leaves H4's line with no answer after `(y/N)`, as Esc leaves every question; the board draws `no`.
- (b) Esc at H4 after the yes at B24 says `✖ Nothing was done.`: B25's second form is for a run that made the key, a server or a value, and a yes kept in agreed.json is none of them (lines.md B25 and H6).

### `secrets-no-terminal`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; NPM_TOKEN then named in web's build secrets, set on prod-1 to a marker, and read by the Dockerfile's `RUN npm ci`; the code changed since; no yes to H4 on this machine.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildSecrets, panel 6 (New · no terminal, no yes on this machine · STEP 1B)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web is built with Dockerfile.
worker is built with Dockerfile.
The build of web reads API_URL and the build secret NPM_TOKEN.
The build of worker reads API_URL.
The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN
during the build.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any time
.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
The build of web reads NPM_TOKEN, and no one said yes to that on this machine. Run `zekno deploy` on
ce at a terminal to answer. Nothing was signed.
```

Rows compared: 2 the same, 1 differ. Not compared: 20 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.
- (b) with no terminal the summary's sentences (B29) come first, counted above the board's frame; the stop's words are the board's.
- (b) read again on 2026-12-01: with no terminal, B29 says what each build reads with its build secret, `The build of web reads API_URL and the build secret NPM_TOKEN.`, and with two builds `web is built with Dockerfile.` and `worker is built with Dockerfile.`, B29's forms of 2026-11-29; the board draws neither.

### `secrets-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; NPM_TOKEN then set again to another marker.
- Command: `zekno deploy 2>&1 | cat`, exit status 0
- Compared with: BuildSecrets, panel 7 (New · h3 and h7 as plain sentences · STEP 1B)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web is built with Dockerfile.
worker is built with Dockerfile.
The build of web reads API_URL and the build secret NPM_TOKEN.
The build of worker reads API_URL.
The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN
during the build.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any time
.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
NPM_TOKEN was set again, and the build of web reads it, so web is sent and built again.
Deploy 7 of shop is running on prod-1 with 3 secrets.
```

Rows compared: 4 the same, 9 differ. Not compared: 9 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
+ The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any time
+ .
+ To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+ .env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
+ import .env`.
+ .env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
+ ecret import .env.local`.
+ web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.
- (b) between H3 and H7 the program says B14 for the worker's build and the notes B7 and B11, which the board leaves out (`secrets-first-deploy` says why); the rows above the board's frame are B29's sentences.
- (b) read again on 2026-12-01: with no terminal, B29 says what each build reads with its build secret, `The build of web reads API_URL and the build secret NPM_TOKEN.`, and with two builds `web is built with Dockerfile.` and `worker is built with Dockerfile.`, B29's forms of 2026-11-29; the board draws neither.

### `secrets-set-again`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; NPM_TOKEN then set again to another marker (`zekno secret set` with no terminal, its rows not kept); the screen as deploy 7 ended.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildSecrets, panel 8 (New · a later deploy after NPM_TOKEN was set again · STEP 1B), its command 2

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web with Dockerfile, worker with Dockerfile
  reads     web: API_URL
            web: NPM_TOKEN (a build secret)
            worker: API_URL
! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
  NPM_TOKEN during the build.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  NPM_TOKEN was set again, and the build of web reads it, so web is sent and built again.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web with Dockerfile, worker with Dockerfile        │
│ sends     1,204 files, 18 MB                                 │
│ secrets   3                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 3.0s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 19 the same, 24 differ. Not compared: 0 rows of the program above the board's frame and 2 below it; 3 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
+   builds    web with Dockerfile, worker with Dockerfile
+   reads     web: API_URL
+             web: NPM_TOKEN (a build secret)
+             worker: API_URL
-   builds    web and worker, one build with Dockerfile
-   reads     API_URL (a plain variable)
-             NPM_TOKEN (a build secret)
+ ! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
+   time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
+ │ builds    web with Dockerfile, worker with Dockerfile        │
- │ builds    web and worker, one build with Dockerfile          │
+ ✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started
- ✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting
-   #9 [build 4/7] RUN --mount=type=secret,id=NPM_TOKEN npm ci
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, as in step 1's scenes: the program sorts the names it lists, and no row of lines.md says the order.
- (b) zekno's own rule lists `.git, zekno.app.json, zekno.json`, where the board draws `.git`: zekno's own files are never sent and are listed under that rule since 2026-11-29, after the board was drawn (tasks.md, Open notes, the proofs of step 1); no sentence is new.
- (b) the board names NPM_TOKEN in web's build secrets only, as its `zekno settings set web.build-secrets NPM_TOKEN` does, yet draws one build for web and worker. A build holds its secrets, so web's build and the worker's differ: the program says B9's form for two builds (`web with Dockerfile, worker with Dockerfile`), B10's form for two builds, each row starting with its service, and B14 for the worker's build too.
- (b) the notes said at every deploy from this folder, B7 for `.env` and for `.env.local` and B11 for PORT, which the board leaves out; BuildSummary draws them.
- (b) the board draws a moment while it builds (`⠹ Building` and the builder's step); the scene's screen is the end of the run.
- (b) the board's first command, `zekno secret set NPM_TOKEN`, is not drawn: the walk sets a marker with no terminal and keeps no rows of it, and the version would be the walk's.

### `secrets-credential`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; nothing deployed yet; web's build names GIT_AUTH_TOKEN.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSecrets, panel 9 (New · stops at zekno deploy · STEP 1B), its command 1

```text
$ zekno deploy
✖ GIT_AUTH_TOKEN cannot be given to a build: the builder would send it to the hosts it fetches from.
  Set it under another name. Nothing was signed.
```

Rows compared: 3 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 13 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's. H10 is said before the summary, as the board draws it.

### `secrets-credential-plain`

- How: `run` of the CLI with no terminal, in shop's folder; nothing deployed yet; web's build names GIT_AUTH_TOKEN.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildSecrets, panel 10 (New · with no terminal · STEP 1B), its command 1

```text
$ zekno deploy 2>&1 | cat
GIT_AUTH_TOKEN cannot be given to a build: the builder would send it to the hosts it fetches from. S
et it under another name. Nothing was signed.
```

Rows compared: 2 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 11 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.

### `secrets-not-set`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; NPM_TOKEN then named in web's build secrets and read by the Dockerfile, never set on prod-1; a deploy at a terminal, y at H4, stopped with H12; then `zekno deploy` again.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSecrets, panel 9 (New · stops at zekno deploy · STEP 1B), its command 2

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web with Dockerfile, worker with Dockerfile
  reads     web: API_URL
            web: NPM_TOKEN (a build secret)
            worker: API_URL
! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
  NPM_TOKEN during the build.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
✖ The build of web reads NPM_TOKEN, and shop has no secret of that name on prod-1.
  Set it with zekno secret set NPM_TOKEN, or take it off web's build secrets. Nothing was signed.
```

Rows compared: 3 the same, 21 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 13 rows of the board's other commands or frames.

```diff
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   files     1,204 files, 18 MB
+   largest   src 9 MB, public 6 MB, prisma 1 MB
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
+             .env, .env.local (they look like they hold secrets)
+   builds    web with Dockerfile, worker with Dockerfile
+   reads     web: API_URL
+             web: NPM_TOKEN (a build secret)
+             worker: API_URL
+ ! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
+   NPM_TOKEN during the build.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+ ! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
+   time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
```

Differences from the board:

- (b) at a terminal the summary comes first, then the stop, as every stop found after the summary does (step 1's `runner-old-version`); the board draws the stop alone. The summary's rows are those of `summary-secret-later`, and the stop's words are the board's.
- (b) the first deploy after NPM_TOKEN was named asked H4 and kept the yes before it stopped with H12, so this second deploy asks nothing, as the board draws it.

### `secrets-not-set-plain`

- How: `run` of the CLI with no terminal, in shop's folder; as `secrets-not-set`, the second deploy with no terminal.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildSecrets, panel 10 (New · with no terminal · STEP 1B), its command 2

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web is built with Dockerfile.
worker is built with Dockerfile.
The build of web reads API_URL and the build secret NPM_TOKEN.
The build of worker reads API_URL.
The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN
during the build.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any time
.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
The build of web reads NPM_TOKEN, and shop has no secret of that name on prod-1. Set it with `zekno
secret set NPM_TOKEN`, or take it off web's build secrets. Nothing was signed.
```

Rows compared: 2 the same, 1 differ. Not compared: 20 rows of the program above the board's frame and 0 below it; 11 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.
- (b) with no terminal the summary's sentences (B29) come first, counted above the board's frame; the stop's words are the board's.

### `secrets-removed`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; then `zekno secret rm NPM_TOKEN`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSecrets, panel 9 (New · stops at zekno deploy · STEP 1B), its command 3

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web with Dockerfile, worker with Dockerfile
  reads     web: API_URL
            web: NPM_TOKEN (a build secret)
            worker: API_URL
! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
  NPM_TOKEN during the build.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
✖ The build of web reads NPM_TOKEN, which was removed from shop.
  Set it again with zekno secret set NPM_TOKEN, or take it off web's build secrets. Nothing was
  signed.
```

Rows compared: 4 the same, 21 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 12 rows of the board's other commands or frames.

```diff
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   files     1,204 files, 18 MB
+   largest   src 9 MB, public 6 MB, prisma 1 MB
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
+             .env, .env.local (they look like they hold secrets)
+   builds    web with Dockerfile, worker with Dockerfile
+   reads     web: API_URL
+             web: NPM_TOKEN (a build secret)
+             worker: API_URL
+ ! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
+   NPM_TOKEN during the build.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+ ! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
+   time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
```

Differences from the board:

- (b) at a terminal the summary comes first, then the stop, as every stop found after the summary does (step 1's `runner-old-version`); the board draws the stop alone. The summary's rows are those of `summary-secret-later`, and the stop's words are the board's.

### `secrets-removed-plain`

- How: `run` of the CLI with no terminal, in shop's folder; as `secrets-removed`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildSecrets, panel 10 (New · with no terminal · STEP 1B), its command 3

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web is built with Dockerfile.
worker is built with Dockerfile.
The build of web reads API_URL and the build secret NPM_TOKEN.
The build of worker reads API_URL.
The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN
during the build.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any time
.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
The build of web reads NPM_TOKEN, which was removed from shop. Set it again with `zekno secret set N
PM_TOKEN`, or take it off web's build secrets. Nothing was signed.
```

Rows compared: 2 the same, 1 differ. Not compared: 20 rows of the program above the board's frame and 0 below it; 11 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.
- (b) with no terminal the summary's sentences (B29) come first, counted above the board's frame; the stop's words are the board's.

### `secrets-too-many`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; nothing deployed yet; web's build names 33 secrets, S1 to S33.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSecrets, panel 9 (New · stops at zekno deploy · STEP 1B), its command 4

```text
$ zekno deploy
✖ zekno.app.json could not be read as settings.
  web, build.secrets: at most 32 names.
```

Rows compared: 3 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 13 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `secrets-too-many-plain`

- How: `run` of the CLI with no terminal, in shop's folder; as `secrets-too-many`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildSecrets, panel 10 (New · with no terminal · STEP 1B), its command 4

```text
$ zekno deploy 2>&1 | cat
zekno.app.json could not be read as settings. web, build.secrets: at most 32 names.
```

Rows compared: 1 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 12 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.

### `secrets-set-credential`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; web and worker built with Dockerfile; `zekno settings set web.build-secrets GIT_AUTH_TOKEN`.
- Command: `zekno settings set web.build-secrets GIT_AUTH_TOKEN`, exit status 2
- Compared with: BuildSecrets, panel 11 (New · refused at zekno settings set · STEP 1B), its command 1

```text
$ zekno settings set web.build-secrets GIT_AUTH_TOKEN
✖ GIT_AUTH_TOKEN cannot be given to a build: the builder would send it to the hosts it fetches from.
  Set it under another name.
```

Rows compared: 3 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `secrets-set-credential-plain`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; web and worker built with Dockerfile; `zekno settings set web.build-secrets GIT_AUTH_TOKEN --yes`.
- Command: `zekno settings set web.build-secrets GIT_AUTH_TOKEN --yes 2>&1 | cat`, exit status 2
- Compared with: BuildSecrets, panel 12 (New · with no terminal · STEP 1B), its command 1

```text
$ zekno settings set web.build-secrets GIT_AUTH_TOKEN --yes 2>&1 | cat
GIT_AUTH_TOKEN cannot be given to a build: the builder would send it to the hosts it fetches from. S
et it under another name.
```

Rows compared: 2 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 3 rows of the board's other commands or frames.

```diff
- $ zekno settings set web.build-secrets GIT_AUTH_TOKEN --yes | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.

### `secrets-set-too-many`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; web and worker built with Dockerfile; `zekno settings set web.build-secrets` with 33 names, S1 to S33.
- Command: `zekno settings set web.build-secrets S1,S2,S3,S4,S5,S6,S7,S8,S9,S10,S11,S12,S13,S14,S15,S16,S17,S18,S19,S20,S21,S22,S23,S24,S25,S26,S27,S28,S29,S30,S31,S32,S33`, exit status 2
- Compared with: BuildSecrets, panel 11 (New · refused at zekno settings set · STEP 1B), its command 2

```text
$ zekno settings set web.build-secrets S1,S2,S3,S4,S5,S6,S7,S8,S9,S10,S11,S12,S13,S14,S15,S16,S17,S18,S19,S20,S21,S22,S23,S24,S25,S26,S27,S28,S29,S30,S31,S32,S33
✖ That change cannot be written.
  web, build.secrets: at most 32 names.
```

Rows compared: 2 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

```diff
- $ zekno settings set web.build-secrets <33 names>
```

Differences from the board:

- (b) the typed command names the 33 names, S1 to S33, where the board writes `<33 names>`.

### `secrets-set-too-many-plain`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; as `secrets-set-too-many`, with `--yes`.
- Command: `zekno settings set web.build-secrets S1,S2,S3,S4,S5,S6,S7,S8,S9,S10,S11,S12,S13,S14,S15,S16,S17,S18,S19,S20,S21,S22,S23,S24,S25,S26,S27,S28,S29,S30,S31,S32,S33 --yes 2>&1 | cat`, exit status 2
- Compared with: BuildSecrets, panel 12 (New · with no terminal · STEP 1B), its command 2

```text
$ zekno settings set web.build-secrets S1,S2,S3,S4,S5,S6,S7,S8,S9,S10,S11,S12,S13,S14,S15,S16,S17,S18,S19,S20,S21,S22,S23,S24,S25,S26,S27,S28,S29,S30,S31,S32,S33 --yes 2>&1 | cat
That change cannot be written. web, build.secrets: at most 32 names.
```

Rows compared: 1 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

```diff
- $ zekno settings set web.build-secrets <33 names> --yes | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.
- (b) the 33 names, as `secrets-set-too-many`.

### `secrets-arg`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the Dockerfile then declares ARG SESSION_KEY, a secret of shop; the screen as deploy 7 ended.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildSecrets, panel 14 (Changed · the same from step 1b · STEP 1B), its command 1
- Also compared with: BuildSummary, panel 20 (New · B18, with how a build reads a secret · STEP 1B)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The build of web is not given SESSION_KEY: it is a secret of shop, and a secret never reaches a
  build through ARG. To give it to the build, run zekno settings set web.build-secrets SESSION_KEY,
  and read it in the Dockerfile with RUN --mount=type=secret,id=SESSION_KEY.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web and worker, one build with Dockerfile          │
│ sends     1,204 files, 18 MB                                 │
│ secrets   2                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 2.0s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 23 the same, 12 differ. Not compared: 0 rows of the program above the board's frame and 2 below it; 11 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
+ ✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started
- ✔ Checked  ✔ Signed  ✔ Sent  ⠹ Building  ○ Starting
-   #9 [build 4/7] RUN npm ci
```

Rows compared with BuildSummary, panel 20: 3 the same, 0 differ. Not compared: 11 rows of the program above the board's frame and 19 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- (b) `left out` lists `.next, node_modules`, as in step 1's scenes: the program sorts the names it lists, and no row of lines.md says the order.
- (b) zekno's own rule lists `.git, zekno.app.json, zekno.json`, where the board draws `.git`: zekno's own files are never sent and are listed under that rule since 2026-11-29, after the board was drawn (tasks.md, Open notes, the proofs of step 1); no sentence is new.
- (b) the notes said at every deploy from this folder, B7 for `.env` and for `.env.local` and B11 for PORT, which the board leaves out; BuildSummary draws them.
- (b) the board draws a moment while it builds (`⠹ Building` and the builder's step); the scene's screen is the end of the run.
- None against BuildSummary's panel 20: B19's words are the board's.

### `secrets-arg-plain`

- How: `run` of the CLI with no terminal, in shop's folder; as `secrets-arg`.
- Command: `zekno deploy 2>&1 | cat`, exit status 0
- Compared with: BuildSecrets, panel 14 (Changed · the same from step 1b · STEP 1B), its command 2

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
The build of web is not given SESSION_KEY: it is a secret of shop, and a secret never reaches a buil
d through ARG. To give it to the build, run `zekno settings set web.build-secrets SESSION_KEY`, and
read it in the Dockerfile with RUN --mount=type=secret,id=SESSION_KEY.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
Deploy 7 of shop is running on prod-1 with 2 secrets.
```

Rows compared: 8 the same, 6 differ. Not compared: 1 rows of the program above the board's frame and 6 below it; 27 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
+ Left out by .dockerignore: .next, node_modules.
+ Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
+ secrets.
- Left out by .dockerignore: node_modules, .next.
- Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.
- (b) `left out` lists `.next, node_modules`, as in step 1's scenes: the program sorts the names it lists, and no row of lines.md says the order.
- (b) zekno's own rule lists `.git, zekno.app.json, zekno.json`, where the board draws `.git`: zekno's own files are never sent and are listed under that rule since 2026-11-29, after the board was drawn (tasks.md, Open notes, the proofs of step 1); no sentence is new.

### `secrets-g45-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; deploys 4 and 6 made with no terminal, each from changed code, so shop runs deploy 6; NPM_TOKEN then set again to another marker; `zekno rollback --to 4`.
- Command: `zekno rollback --to 4 2>&1 | cat`, exit status 1
- Compared with: BuildSecrets, panel 17 (New · with no terminal · STEP 1B), its command 1

```text
$ zekno rollback --to 4 2>&1 | cat
NPM_TOKEN was set again after deploy 4 of shop was built, so prod-1 cannot reuse that build. To go b
ack to it, deploy that code again from a checkout. Nothing was signed.
Rolling back shop to what deploy 4 ran.
```

Rows compared: 2 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 1 below it; 8 rows of the board's other commands or frames.

```diff
- $ zekno rollback --to 4 | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.
- (b) with no terminal the walk draws standard error first, so `Rolling back shop to what deploy 4 ran.`, on standard output, comes after G45 and below the board's frame; the board leaves that line out.

### `secrets-g46-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; deploys 4 and 6 made with no terminal, each from changed code, so shop runs deploy 6; then `zekno secret rm NPM_TOKEN`; `zekno rollback --to 4`.
- Command: `zekno rollback --to 4 2>&1 | cat`, exit status 1
- Compared with: BuildSecrets, panel 17 (New · with no terminal · STEP 1B), its command 2

```text
$ zekno rollback --to 4 2>&1 | cat
NPM_TOKEN was removed after deploy 4 of shop was built, so prod-1 cannot reuse that build. To go bac
k to it, deploy that code again from a checkout. Nothing was signed.
Rolling back shop to what deploy 4 ran.
```

Rows compared: 2 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 1 below it; 8 rows of the board's other commands or frames.

```diff
- $ zekno rollback --to 4 | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.
- (b) as `secrets-g45-plain`, `Rolling back shop to what deploy 4 ran.` after G46.

## BuildSummary, step 1b

B10's build secret (H2) at a later deploy whose build reads one (panel 19). Panel 19 is also compared in `secrets-first-deploy`, and panel 20, B18 with how a build reads a secret, in `secrets-arg`. Panel 21 is step 2's.

### `summary-secret-later`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; the screen as deploy 7 ended, H4 not asked again.
- Command: `zekno deploy`, exit status 0
- Compared with: BuildSummary, panel 19 (New · B10's build secret · STEP 1B)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web with Dockerfile, worker with Dockerfile
  reads     web: API_URL
            web: NPM_TOKEN (a build secret)
            worker: API_URL
! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
  NPM_TOKEN during the build.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web with Dockerfile, worker with Dockerfile        │
│ sends     1,204 files, 18 MB                                 │
│ secrets   3                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 3.1s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 5 the same, 7 differ. Not compared: 0 rows of the program above the board's frame and 29 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
-   builds    web and worker, one build with Dockerfile
-   reads     API_URL (a plain variable)
-             NPM_TOKEN (a build secret)
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, as in step 1's scenes: the program sorts the names it lists, and no row of lines.md says the order.
- (b) zekno's own rule lists `.git, zekno.app.json, zekno.json`, where the board draws `.git`: zekno's own files are never sent and are listed under that rule since 2026-11-29, after the board was drawn (tasks.md, Open notes, the proofs of step 1); no sentence is new.
- (b) the board names NPM_TOKEN in web's build secrets only, as its `zekno settings set web.build-secrets NPM_TOKEN` does, yet draws one build for web and worker. A build holds its secrets, so web's build and the worker's differ: the program says B9's form for two builds (`web with Dockerfile, worker with Dockerfile`), B10's form for two builds, each row starting with its service, and B14 for the worker's build too.
- (b) the rows below the board's frame (H3, the notes, the panel and the result) are those of `secrets-first-deploy` with no question: H4 is not asked again for the same secret, service, app and server.

## BuildSettings, step 1b

The secrets row (G9), piped (G11), and G18's list with `build-secrets`. Panel 16 is a table of words with no rows; panel 18, G22's note for a build with build secrets, is compared in `later-g22`. Panels 21 to 26 are step 2's.

### `settings-secrets`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web and worker built with Dockerfile, the `runner` stage, 3600 seconds, web's build naming NPM_TOKEN; `zekno settings`.
- Command: `zekno settings`, exit status 0
- Compared with: BuildSettings, panel 17 (New · The secrets row (G9) · STEP 1B)

```text
$ zekno settings
  shop  from zekno.app.json

  web
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
                stage       runner
                time limit  60 minutes
                secrets     NPM_TOKEN
  Networking    port        3000, not published

  worker
  Source        root        .
  Build         builder     Dockerfile
                dockerfile  Dockerfile
                stage       runner
                time limit  60 minutes
  Deploy        start       bun run worker
```

Rows compared: 10 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 9 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's. The board's frame ends at web's secrets row; web's port and the worker follow it.

### `settings-secrets-piped`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; as `settings-secrets`.
- Command: `zekno settings 2>&1 | cat`, exit status 0
- Compared with: BuildSettings, panel 19 (New · Piped (G11) · STEP 1B)

```text
$ zekno settings 2>&1 | cat
web	source.root	.
web	build.builder	dockerfile
web	build.dockerfile	Dockerfile
web	build.stage	runner
web	build.timeout	3600
web	build.secrets	NPM_TOKEN
web	networking.port	3000
worker	source.root	.
worker	build.builder	dockerfile
worker	build.dockerfile	Dockerfile
worker	build.stage	runner
worker	build.timeout	3600
worker	deploy.start	bun run worker
```

Rows compared: 0 the same, 0 differ. Not compared: 14 rows of the program above the board's frame and 0 below it; 7 rows of the board's other commands or frames.

Differences from the board:

- (b) the board draws each tab as spaces; the program writes tabs. The words are the board's, and web's port and the worker's lines follow the board's frame.

### `settings-secrets-unknown`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web runs an image; `zekno settings set web.context .`.
- Command: `zekno settings set web.context .`, exit status 2
- Compared with: BuildSettings, panel 20 (Changed · A setting not known (G18) · STEP 1B)

```text
$ zekno settings set web.context .
✖ There is no such setting.
  The settings are image, root, builder, dockerfile, stage, build-timeout, build-network,
  build-secrets, include, start, restart, memory, cpus, health, health-timeout, port, publish,
  domains, secrets, plain.<NAME> and volumes.<name>.
```

Rows compared: 5 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

## BuildStatus, step 1b

`zekno rollback` to a deploy whose build read a secret set again since (G45) or removed since (G46). Panels 16 to 18 are step 2's.

### `rollback-g45`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; deploys 4 and 6 made with no terminal, each from changed code, so shop runs deploy 6; NPM_TOKEN then set again to another marker; `zekno rollback --to 4`.
- Command: `zekno rollback --to 4`, exit status 1
- Compared with: BuildStatus, panel 14 (New · Set again since (G45) · STEP 1B)
- Also compared with: BuildSecrets, panel 15 (New · a rollback after the secret changed · STEP 1B), its command 1

```text
$ zekno rollback --to 4
  Rolling back shop to what deploy 4 ran.
✖ NPM_TOKEN was set again after deploy 4 of shop was built, so prod-1 cannot reuse that build.
  To go back to it, deploy that code again from a checkout. Nothing was signed.
```

Rows compared: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Rows compared with BuildSecrets, panel 15: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

```diff
+   Rolling back shop to what deploy 4 ran.
```

Differences from the board:

- None against BuildStatus: the words and the order are the board's.
- (b) the board draws G45 and G46 without `Rolling back shop to what deploy 4 ran.`, which BuildStatus draws before them.

### `rollback-g46`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; deploys 4 and 6 made with no terminal, each from changed code, so shop runs deploy 6; then `zekno secret rm NPM_TOKEN`; `zekno rollback --to 4`.
- Command: `zekno rollback --to 4`, exit status 1
- Compared with: BuildStatus, panel 15 (New · Removed since (G46) · STEP 1B)
- Also compared with: BuildSecrets, panel 15 (New · a rollback after the secret changed · STEP 1B), its command 2

```text
$ zekno rollback --to 4
  Rolling back shop to what deploy 4 ran.
✖ NPM_TOKEN was removed after deploy 4 of shop was built, so prod-1 cannot reuse that build.
  To go back to it, deploy that code again from a checkout. Nothing was signed.
```

Rows compared: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Rows compared with BuildSecrets, panel 15: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

```diff
+   Rolling back shop to what deploy 4 ran.
```

Differences from the board:

- None against BuildStatus: the words and the order are the board's.
- (b) the board draws G45 and G46 without `Rolling back shop to what deploy 4 ran.`, which BuildStatus draws before them.

## BuildAppScreens, step 1b

H4 in the panel of "Remember this folder?" (J12), and the Build section's secrets row and its question (J16, J18). Panels 17 and 18 are step 2's.

### `app-h4`

- How: the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; NPM_TOKEN then named in web's build secrets, set on prod-1 to a marker, and read by the Dockerfile; `d` on Home, the window while H4 is open in the panel of "Remember this folder?".
- Command: `zekno`, exit status 0
- Compared with: BuildAppScreens, panel 15 (New · J12 · H4 with choice J-a (a) · STEP 1B)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy            pre-alpha, unaudited

 ╭─ Give NPM_TOKEN to the build of web? ────────────────────────────────────╮
 │ A build that reads a secret and reaches the internet can send it         │
 │ anywhere, and no signature prevents it.                                  │
 │                                                                          │
 │ It starts from node:22-slim by tag: whoever controls that tag can read   │
 │ NPM_TOKEN during the build.                                              │
 │                                                                          │
 │ zekno asks once on this machine for each secret, service, app and        │
 │ server.                                                                  │
 │                                                                          │
 │ y deploy  n do not deploy                                                │
 ╰──────────────────────────────────────────────────────────────────────────╯













 y deploy  n do not deploy
```

Rows compared: 30 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's, row by row.

### `app-secrets-row`

- How: the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; shop's screen, `e` for its settings, down to web's `secrets` row, Enter, NPM_TOKEN typed. The field's cursor, drawn in reverse, is drawn plain: the stored screens know no reverse look.
- Command: `zekno`, exit status 0
- Compared with: BuildAppScreens, panel 16 (New · J16, J18 · secrets in the Build section · STEP 1B)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › settings            ● running deploy 6

 ╭────────────────────────────────────────────────────────────────────────────────────────────────╮
 │ web                                                                             zekno.app.json │
 │ Build                                                                                          │
 │   builder     Dockerfile                                                                       │
 │   dockerfile  Dockerfile                                                                       │
 │   stage       the last stage                                                                   │
 │   time limit  30 minutes                                                                       │
 │   network     internet                                                                         │
 │ ❯ secrets     none                                                                             │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │ ╭────────────────────────────────────────────────────────────────────────────────────────────╮ │
 │ │ Change a setting  web · build secrets                                                      │ │
 │ │ ? Build secrets › NPM_TOKEN                                                                │ │
 │ ╰────────────────────────────────────────────────────────────────────────────────────────────╯ │
 ╰────────────────────────────────────────────────────────────────────────────────────────────────╯


 enter next  esc back
```

Rows compared: 30 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's, row by row. The field's cursor, which Ink draws in reverse after `NPM_TOKEN`, is drawn plain.

## BuildNewLinesLater, step 1b

The rows of step 1b written after the approval of 2026-11-27 and approved on 2026-11-28 (T212): R12b, F4b, G22's note for a build with build secrets, and H20; H21 is F4b and R12b. BuildRunner's panels 24, 25, 28 and 29, BuildSettings' panel 18 and BuildSecrets' panels 18 and 19 draw the same rows and are compared here. Panel 13, K29's step 1b form, is a docs row, and panels 1 to 8 are step 1's docs rows; the docs are not drawn here. Panels 14 to 21 are step 2's.

### `later-r12b`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"docker_unchecked","docker":{"engine":"29.12.0","buildx":"0.39.1"}}`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLinesLater, panel 9 (New · R12b · the runner refuses: docker_unchecked · STEP 1B)
- Also compared with: BuildRunner, panel 24 (New · the runner refuses a Docker it was not checked with · STEP 1B)
- Also compared with: BuildSecrets, panel 19 (New · a docker newer than the check covered · STEP 1B), its command 1

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web with Dockerfile, worker with Dockerfile
  reads     web: API_URL
            web: NPM_TOKEN (a build secret)
            worker: API_URL
! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
  NPM_TOKEN during the build.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.

╭─ Deploy 7 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  2 services: web, worker            │
│ builds    web with Dockerfile, worker with Dockerfile        │
│ sends     1,204 files, 18 MB                                 │
│ secrets   3                                                  │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting

✖ The server's Docker is newer than this runner was checked with for build secrets.
  Nothing of this deploy ran. Run zekno doctor to see its version, and update the runner once a
  newer one is out.
```

Rows compared: 12 the same, 4 differ. Not compared: 23 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ │ builds    web with Dockerfile, worker with Dockerfile        │
- │ builds    web and worker, one build with Dockerfile          │
+ │ secrets   3                                                  │
- │ secrets   2                                                  │
```

Rows compared with BuildRunner, panel 24: 12 the same, 4 differ. Not compared: 23 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ │ builds    web with Dockerfile, worker with Dockerfile        │
- │ builds    web and worker, one build with Dockerfile          │
+ │ secrets   3                                                  │
- │ secrets   2                                                  │
```

Rows compared with BuildSecrets, panel 19: 15 the same, 26 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 8 rows of the board's other commands or frames.

```diff
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   files     1,204 files, 18 MB
+   largest   src 9 MB, public 6 MB, prisma 1 MB
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
+             .env, .env.local (they look like they hold secrets)
+   builds    web with Dockerfile, worker with Dockerfile
+   reads     web: API_URL
+             web: NPM_TOKEN (a build secret)
+             worker: API_URL
+ ! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
+   NPM_TOKEN during the build.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+ ! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
+   time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
- ✖ prod-1 runs Docker 29.12.0, newer than this runner was checked with for build secrets.
-   A build that reads a secret waits for a runner checked with that version: run zekno server update
-   prod-1 once one is out, or take NPM_TOKEN off web's build secrets. Nothing was signed.
+ │ builds    web with Dockerfile, worker with Dockerfile        │
- │ builds    web and worker, one build with Dockerfile          │
```

Differences from the board:

- (b) `builds` names two builds, as `secrets-first-deploy` says why.
- (b) `secrets 3`: NPM_TOKEN is a secret of shop that the deploy lists, as BuildSecrets' panel 4 counts it; this board and BuildRunner's panel 24 draw `secrets 2`.
- (b) the summary above the board's frame is that of `summary-secret-later`.
- (b) BuildSecrets' panel 19 draws F4b and R12b after one prompt; R12b's rows are the board's, and F4b is drawn by `later-f4b`.

### `later-r12b-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"docker_unchecked","docker":{"engine":"29.12.0","buildx":"0.39.1"}}`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 25 (New · the same, with no terminal · STEP 1B)
- Also compared with: BuildSecrets, panel 19 (New · a docker newer than the check covered · STEP 1B), its command 3

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web is built with Dockerfile.
worker is built with Dockerfile.
The build of web reads API_URL and the build secret NPM_TOKEN.
The build of worker reads API_URL.
The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN
during the build.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any time
.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
The server's Docker is newer than this runner was checked with for build secrets. Nothing of this de
ploy ran. Run zekno doctor to see its version, and update the runner once a newer one is out.
```

Rows compared: 2 the same, 0 differ. Not compared: 20 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Rows compared with BuildSecrets, panel 19: 2 the same, 1 differ. Not compared: 20 rows of the program above the board's frame and 0 below it; 24 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) with no terminal the summary's sentences (B29) come first, counted above the board's frame; the stop's words are the board's.
- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.

### `later-r12b-app`

- How: the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder, linked to shop on prod-1; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; web and the worker running; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"docker_unchecked","docker":{"engine":"29.12.0","buildx":"0.39.1"}}`; `d` on Home, the window once the deploy ended.
- Command: `zekno`, exit status 0
- Compared with: no panel of BuildNewLinesLater draws this state

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            0.6s

   Sends this folder to prod-1  sealed, so only prod-1 can open it
     files     1,204 files, 18 MB
   ! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
     NPM_TOKEN during the build.
     To pin it, write node:22-slim@sha256:<digest> in its FROM line.
   ! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at
     any time.
     To pin it, write node:22-slim@sha256:<digest> in its FROM line.

   ╭─ Deploy 7 ───────────────────────────────────────────────────╮
   │ app       shop                                               │
   │ server    prod-1                                             │
   │ from      ~/code/shop/zekno.app.json                         │
   │ builds    web with Dockerfile, worker with Dockerfile        │
   │ sends     1,204 files, 18 MB                                 │
   │ secrets   3 (DATABASE_URL, NPM_TOKEN, SESSION_KEY)           │
   │ replaces  deploy 6                                           │
   ╰──────────────────────────────────────────────────────────────╯

   ✔ Checked   ✔ Signed   ✔ Sent   ✖ Building   ○ Starting

   ✖ The server's Docker is newer than this runner was checked with for build secrets.
     Nothing of this deploy ran. Run zekno doctor to see its version, and update the runner once
     a newer one is out.

 o show Docker's output  esc back
```

Differences from the board:

- (c) no board draws R12b in the app: the deploy panel at `✖ Building`, with R12b's words under it, as the app draws a runner's refusal. For the maintainer.

### `later-f4b`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; prod-1's Docker then says 29.12.0, as `builder` tells zekno before signing.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLinesLater, panel 10 (New · F4b · a Docker newer than the check covered, known before signing · STEP 1B)
- Also compared with: BuildRunner, panel 28 (New · a Docker newer than the check covered · STEP 1B)
- Also compared with: BuildSecrets, panel 19 (New · a docker newer than the check covered · STEP 1B), its command 1

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git, zekno.app.json, zekno.json (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web with Dockerfile, worker with Dockerfile
  reads     web: API_URL
            web: NPM_TOKEN (a build secret)
            worker: API_URL
! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
  NPM_TOKEN during the build.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
  time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
✖ prod-1 runs Docker 29.12.0, newer than this runner was checked with for build secrets.
  A build that reads a secret waits for a runner checked with that version: run zekno server update
  prod-1 once one is out, or take NPM_TOKEN off web's build secrets. Nothing was signed.
```

Rows compared: 4 the same, 21 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   files     1,204 files, 18 MB
+   largest   src 9 MB, public 6 MB, prisma 1 MB
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
+             .env, .env.local (they look like they hold secrets)
+   builds    web with Dockerfile, worker with Dockerfile
+   reads     web: API_URL
+             web: NPM_TOKEN (a build secret)
+             worker: API_URL
+ ! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
+   NPM_TOKEN during the build.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+ ! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
+   time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
```

Rows compared with BuildRunner, panel 28: 4 the same, 21 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   files     1,204 files, 18 MB
+   largest   src 9 MB, public 6 MB, prisma 1 MB
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
+             .env, .env.local (they look like they hold secrets)
+   builds    web with Dockerfile, worker with Dockerfile
+   reads     web: API_URL
+             web: NPM_TOKEN (a build secret)
+             worker: API_URL
+ ! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
+   NPM_TOKEN during the build.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+ ! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
+   time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
```

Rows compared with BuildSecrets, panel 19: 4 the same, 36 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 8 rows of the board's other commands or frames.

```diff
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   files     1,204 files, 18 MB
+   largest   src 9 MB, public 6 MB, prisma 1 MB
+   left out  .next, node_modules (.dockerignore)
+             .git, zekno.app.json, zekno.json (zekno's own rule)
+             .env, .env.local (they look like they hold secrets)
+   builds    web with Dockerfile, worker with Dockerfile
+   reads     web: API_URL
+             web: NPM_TOKEN (a build secret)
+             worker: API_URL
+ ! The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read
+   NPM_TOKEN during the build.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+ ! The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any
+   time.
+   To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
+   import .env.
+   .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
+   secret import .env.local.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
- 
- ╭─ Deploy 7 ───────────────────────────────────────────────────╮
- │ app       shop                                               │
- │ server    prod-1                                             │
- │ from      zekno.app.json  2 services: web, worker            │
- │ builds    web and worker, one build with Dockerfile          │
- │ sends     1,204 files, 18 MB                                 │
- │ secrets   3                                                  │
- ╰──────────────────────────────────────────────────────────────╯
- 
- ✔ Checked  ✔ Signed  ✔ Sent  ✖ Building  ○ Starting
- 
- ✖ The server's Docker is newer than this runner was checked with for build secrets.
-   Nothing of this deploy ran. Run zekno doctor to see its version, and update the runner once a
-   newer one is out.
```

Differences from the board:

- (b) at a terminal the summary comes first, then the stop, as every stop found after the summary does (step 1's `runner-old-version`); the board draws the stop alone. The summary's rows are those of `summary-secret-later`, and the stop's words are the board's.
- (b) against BuildSecrets' panel 19: F4b stops before signing, so R12b's frame, which that panel draws after F4b, does not follow.

### `later-f4b-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; prod-1's Docker then says 29.12.0.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 29 (New · the same, with no terminal · STEP 1B)
- Also compared with: BuildSecrets, panel 19 (New · a docker newer than the check covered · STEP 1B), its command 2

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
secrets.
web is built with Dockerfile.
worker is built with Dockerfile.
The build of web reads API_URL and the build secret NPM_TOKEN.
The build of worker reads API_URL.
The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN
during the build.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any time
.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
prod-1 runs Docker 29.12.0, newer than this runner was checked with for build secrets. A build that
reads a secret waits for a runner checked with that version: run `zekno server update prod-1` once o
ne is out, or take NPM_TOKEN off web's build secrets. Nothing was signed.
```

Rows compared: 4 the same, 19 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
+ Left out by .dockerignore: .next, node_modules.
+ Left out by zekno: .git, zekno.app.json, zekno.json; .env and .env.local, which look like they hold
+ secrets.
+ web is built with Dockerfile.
+ worker is built with Dockerfile.
+ The build of web reads API_URL and the build secret NPM_TOKEN.
+ The build of worker reads API_URL.
+ The Dockerfile of web starts from node:22-slim by tag: whoever controls that tag can read NPM_TOKEN
+ during the build.
+ To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+ The Dockerfile of worker starts from node:22-slim, a tag that can point to another image at any time
+ .
+ To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+ .env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
+ import .env`.
+ .env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
+ ecret import .env.local`.
+ web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
```

Rows compared with BuildSecrets, panel 19: 3 the same, 1 differ. Not compared: 20 rows of the program above the board's frame and 0 below it; 23 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) with no terminal the summary's sentences (B29) come first, counted above the board's frame; the stop's words are the board's.
- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.

### `later-g22`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1, nothing deployed; NPM_TOKEN named in web's build secrets, set on prod-1 to a marker, and read by the Dockerfile; `zekno settings compose`.
- Command: `zekno settings compose`, exit status 0
- Compared with: BuildNewLinesLater, panel 11 (New · G22 · settings compose, a build with build secrets · STEP 1B)
- Also compared with: BuildSettings, panel 18 (New · zekno settings compose, a build with build secrets (G22) · STEP 1B)

```text
$ zekno settings compose
services:
  "web":
    image: "zekno.invalid/shop:<made at deploy>"
    pull_policy: "never"
    expose: ["3000"]
    environment:
      "DATABASE_URL": "${DATABASE_URL}"
      "SESSION_KEY": "${SESSION_KEY}"
      "API_URL": "https://api.shop.example.com"
      "NODE_ENV": "production"
      "PORT": "3000"
  "worker":
    image: "zekno.invalid/shop:5b86247429807a4cb7fefe9bc468e061666aa610038c0e1cb2245369bd09777f"
    pull_policy: "never"
    command: ["bun", "run", "worker"]
    environment:
      "DATABASE_URL": "${DATABASE_URL}"
      "API_URL": "https://api.shop.example.com"
      "NODE_ENV": "production"

  web's image name is made at deploy, from the versions of its build secrets on prod-1.
  worker's image name comes from the code in this folder. A fresh build, made from any machine,
  changes it.
```

Rows compared: 7 the same, 15 differ. Not compared: 0 rows of the program above the board's frame and 2 below it; 0 rows of the board's other commands or frames.

```diff
+     expose: ["3000"]
+     environment:
+       "DATABASE_URL": "${DATABASE_URL}"
+       "SESSION_KEY": "${SESSION_KEY}"
+       "API_URL": "https://api.shop.example.com"
+       "NODE_ENV": "production"
+       "PORT": "3000"
+   "worker":
+     image: "zekno.invalid/shop:5b86247429807a4cb7fefe9bc468e061666aa610038c0e1cb2245369bd09777f"
+     pull_policy: "never"
+     command: ["bun", "run", "worker"]
+     environment:
+       "DATABASE_URL": "${DATABASE_URL}"
+       "API_URL": "https://api.shop.example.com"
+       "NODE_ENV": "production"
```

Rows compared with BuildSettings, panel 18: 7 the same, 15 differ. Not compared: 0 rows of the program above the board's frame and 2 below it; 0 rows of the board's other commands or frames.

```diff
+     expose: ["3000"]
+     environment:
+       "DATABASE_URL": "${DATABASE_URL}"
+       "SESSION_KEY": "${SESSION_KEY}"
+       "API_URL": "https://api.shop.example.com"
+       "NODE_ENV": "production"
+       "PORT": "3000"
+   "worker":
+     image: "zekno.invalid/shop:5b86247429807a4cb7fefe9bc468e061666aa610038c0e1cb2245369bd09777f"
+     pull_policy: "never"
+     command: ["bun", "run", "worker"]
+     environment:
+       "DATABASE_URL": "${DATABASE_URL}"
+       "API_URL": "https://api.shop.example.com"
+       "NODE_ENV": "production"
```

Differences from the board:

- (b) the board's frame draws web's `image` and `pull_policy` lines only; the program writes web's whole service, then the worker's, as step 1's `new-g22` does.
- (c) the worker's build reads no build secret, so its image line has its key, the walk's, and step 1's note (`worker's image name comes from the code in this folder. …`) follows web's; the board draws web's only. For the maintainer.

### `later-h20`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; the Dockerfile's first line then `# syntax=docker/dockerfile:1`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildNewLinesLater, panel 12 (New · H20 · a # syntax= line in a build that reads a secret · STEP 1B)
- Also compared with: BuildSecrets, panel 18 (New · a # syntax= line in a build that reads a secret · STEP 1B), its command 1

```text
$ zekno deploy
✖ The build of web reads NPM_TOKEN, and its Dockerfile has a # syntax= line (line 1).
  A build that reads a secret uses only the Dockerfile version built into prod-1's Docker. Remove
  that line, then deploy again. Nothing was signed.
```

Rows compared: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Rows compared with BuildSecrets, panel 18: 4 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's. H20 is said before the summary, as the board draws it.

### `later-h20-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; the Dockerfile's first line then `# syntax=docker/dockerfile:1`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildSecrets, panel 18 (New · a # syntax= line in a build that reads a secret · STEP 1B), its command 2

```text
$ zekno deploy 2>&1 | cat
The build of web reads NPM_TOKEN, and its Dockerfile has a # syntax= line (line 1). A build that rea
ds a secret uses only the Dockerfile version built into prod-1's Docker. Remove that line, then depl
oy again. Nothing was signed.
```

Rows compared: 3 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), so the first row differs.

### `later-h20-app`

- How: the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder, linked to shop on prod-1; shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6; the code changed since; web and the worker running; the Dockerfile's first line then `# syntax=docker/dockerfile:1`; `d` on Home, the window once the deploy ended.
- Command: `zekno`, exit status 0
- Compared with: no panel of BuildNewLinesLater draws this state

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            0.0s

   ╭─ Deploy ─────────────────────────────────────────────────────╮
   │ app       shop                                               │
   │ server    prod-1                                             │
   │ from      ~/code/shop/zekno.app.json                         │
   │ secrets   none                                               │
   ╰──────────────────────────────────────────────────────────────╯

   ✖ Checked   ○ Signed   ○ Sent   ○ Starting

   ✖ The build of web reads NPM_TOKEN, and its Dockerfile has a # syntax= line (line 1).
     A build that reads a secret uses only the Dockerfile version built into prod-1's Docker.
     Remove that line, then deploy again. Nothing was signed.













 o show Docker's output  esc back
```

Differences from the board:

- (c) no board draws H20 in the app: the deploy panel at `✖ Checked`, with H20's words under it, as part C's stops are drawn there. Its panel reads `secrets none`, since nothing was listed before the stop, and its keys offer `o show Docker's output`, though nothing was built. For the maintainer.

## BuildRailpack

Step 2 (T254): the first question in a folder with no Dockerfile, its no, the same with no terminal, and `zekno settings plan` at a terminal, piped and for a service built with a Dockerfile (I1, I3, I5 to I7 of 2026-12-01, A13, A16, G23, G24). Since 2026-12-27 also, after those: the first question with both programs kept (I2), the fetch while it runs, at a first deploy and with settings that chose Railpack (I5, I18), a kept copy that changed on disk (I17), the second question and what its answer leaves (I8), the short plan in the summary and its warnings (I9, I10, I14 to I16), a later deploy whose plan changed (I11 to I13), `zekno settings init` (I29), and a deploy with no terminal. Every panel of this board is compared in a scene.

### `railpack-first-question`

- How: `zekno deploy` at a terminal in `~/code/shop` with no Dockerfile, no settings file and no Compose file, prod-1 added, neither Railpack nor mise on this machine; drawn while the first question shows, then left with Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpack, panel 1 (New · the first question · STEP 2)

```text
$ zekno deploy
? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
  (y/N)
  Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
  and Railpack runs mise, a program that looks up language versions online.
```

Rows compared: 2 the same, 4 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
+ ? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
+   (y/N)
- ? Fetch Railpack (24 MB) to find out how to build this folder? There is no Dockerfile here. (y/N)
-   and Railpack looks up language versions online.
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the board draws the approved I1 and I3, which name Railpack alone; the program says their forms of 2026-12-01, which name mise too (lines.md, "Written on 2026-12-01, step 2", I1 and I3, pick 1). The question then wraps at 100 columns, its `(y/N)` on the next row.

### `railpack-first-no`

- How: The same, answered no at the first question.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpack, panel 3 (Kept · no to the first question at a terminal · STEP 2)

```text
$ zekno deploy
? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
  (y/N) no
  Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
  and Railpack runs mise, a program that looks up language versions online.
✖ Nothing was done.
```

Rows compared: 3 the same, 5 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
+   (y/N) no
- ? Fetch Railpack (24 MB) to find out how to build this folder? There is no Dockerfile here. (y/N) no
+   and Railpack runs mise, a program that looks up language versions online.
-   and Railpack looks up language versions online.
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the board draws the approved I1 and I3, which name Railpack alone; the program says their forms of 2026-12-01, which name mise too (lines.md, "Written on 2026-12-01, step 2", I1 and I3, pick 1). The question then wraps at 100 columns, its `(y/N)` on the next row.

### `railpack-no-terminal`

- How: `zekno deploy --app shop --server prod-1` with no terminal in the same folder (`zekno link` needs a Compose file, so the app and the server are named): nothing is fetched or run (A16).
- Command: `zekno deploy --app shop --server prod-1 2>&1 | cat`, exit status 1
- Compared with: BuildRailpack, panel 19 (Kept · no terminal, or --json, no dockerfile · STEP 2)

```text
$ zekno deploy --app shop --server prod-1 2>&1 | cat
No Compose file at /Users/ada/code/shop/compose.yaml. Point to one with `-f <file>`.
```

Rows compared: 1 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`), and names the app and the server, since `zekno link` needs a Compose file.

### `railpack-settings-plan`

- How: `zekno settings plan` at a terminal, `web` built with Railpack by its settings, neither program on this machine yet: both are fetched, Railpack runs, and the plan is printed.
- Command: `zekno settings plan`, exit status 0
- Compared with: BuildRailpack, panel 12 (New · zekno settings plan · STEP 2)
- Also compared with: BuildSettings, panel 24 (New · zekno settings plan (G23) · STEP 2)

```text
$ zekno settings plan
✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
✔ Railpack found a Node app  Node 22.12.0, npm
{"$schema":"https://schema.railpack.com","caches":{"apt":{"directory":"/var/cache/apt","type":"locke
d"},"apt-lists":{"directory":"/var/lib/apt/lists","type":"locked"},"node-modules":{"directory":"/app
/node_modules/.cache","type":"shared"},"npm-install":{"directory":"/root/.npm","type":"shared"}},"de
ploy":{"base":{"step":"packages:apt:runtime"},"inputs":[{"include":["/mise/shims","/mise/installs","
/usr/local/bin/mise","/etc/mise/config.toml","/root/.local/state/mise"],"step":"packages:mise"},{"in
clude":["/app/node_modules"],"step":"build"},{"exclude":["node_modules",".yarn"],"include":["/root/.
cache","."],"step":"build"}],"startCommand":"npm run
start","variables":{"CI":"true","NODE_ENV":"production","NPM_CONFIG_FETCH_RETRIES":"5","NPM_CONFIG_F
UND":"false","NPM_CONFIG_PRODUCTION":"false","NPM_CONFIG_UPDATE_NOTIFIER":"false","RAILPACK_VERSION"
:"0.44.0"}},"exclude":["node_modules"],"steps":[{"assets":{"generated-mise-toml":"[tools]\n  node =
\"22.12.0\"\n\n[settings]\n  idiomatic_version_file_enable_tools = [\"python\", \"node\", \"ruby\",
\"elixir\", \"go\", \"java\", \"yarn\", \"pnpm\", \"bun\", \"deno\", \"dotnet\", \"rust\"]\n
minimum_release_age = \"14d\"\n  paranoid = true\n  trusted_config_paths = [\"/app\"]\n
[settings.node]\n    verify = false\n"},"commands":[{"path":"/mise/shims"},{"customName":"create
mise config","name":"generated-mise-toml","path":"/etc/mise/config.toml"},{"cmd":"mise
install","customName":"install mise packages: node"}],"inputs":[{"image":"ghcr.io/railwayapp/railpac
k-builder:mise-2026.11.12@sha256:4444444444444444444444444444444444444444444444444444444444444444"}]
,"name":"packages:mise","variables":{"MISE_CACHE_DIR":"/mise/cache","MISE_CONFIG_DIR":"/mise","MISE_
DATA_DIR":"/mise","MISE_INSTALLS_DIR":"/mise/installs","MISE_SHIMS_DIR":"/mise/shims"}},{"caches":["
npm-install"],"commands":[{"path":"/app/node_modules/.bin"},{"cmd":"mkdir -p
/app/node_modules/.cache"},{"dest":"package-lock.json","src":"package-lock.json"},{"dest":"package.j
son","src":"package.json"},{"cmd":"npm install"}],"inputs":[{"step":"packages:mise"}],"name":"instal
l","variables":{"CI":"true","NODE_ENV":"production","NPM_CONFIG_FETCH_RETRIES":"5","NPM_CONFIG_FUND"
:"false","NPM_CONFIG_PRODUCTION":"false","NPM_CONFIG_UPDATE_NOTIFIER":"false"}},{"caches":["node-mod
ules"],"inputs":[{"step":"install"},{"include":["."],"local":true}],"name":"build","secrets":["*"]},
{"caches":["apt","apt-lists"],"commands":[{"cmd":"sh -c 'apt-get update && apt-get install -y
libatomic1'","customName":"install apt packages:
libatomic1"}],"inputs":[{"image":"ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12@sha256:5555555
555555555555555555555555555555555555555555555555555555555"}],"name":"packages:apt:runtime"}]}
```

Rows compared: 1 the same, 52 differ. Not compared: 0 rows of the program above the board's frame and 32 below it; 0 rows of the board's other commands or frames.

```diff
- {
-   "steps": [
-     {
-       "name": "packages:mise",
-       "inputs": [
-         {
-           "image": "ghcr.io/railwayapp/railpack-builder@sha256:1f0b…"
-         }
-       ],
-       "assets": {
-         "mise.toml": "[tools]\nnode = \"22.23.5\"\n"
-       },
-       "commands": [
-         {
-           "cmd": "mise install"
-         }
-       ]
-     },
-     {
-       "name": "install",
-       "inputs": [
-         {
-           "step": "packages:mise"
-         }
-       ],
-       "commands": [
-         {
-           "cmd": "npm ci"
-         }
-       ]
-     },
-     {
-       "name": "build",
-       "inputs": [
-         {
-           "step": "install"
-         }
-       ],
-       "commands": [
-         {
-           "cmd": "npm run build"
-         }
-       ]
-     }
-   ],
-   "deploy": {
-     "base": {
-       "image": "ghcr.io/railwayapp/railpack-runtime@sha256:9d47…"
-     },
-     "startCommand": "npm run start"
-   }
- }
```

Rows compared with BuildSettings, panel 24: 1 the same, 19 differ. Not compared: 0 rows of the program above the board's frame and 32 below it; 0 rows of the board's other commands or frames.

```diff
- {
-   "steps": [
-     {
-       "name": "packages:mise",
-       "commands": [{ "cmd": "mise install node@22.23.5" }]
-     },
-     {
-       "name": "install",
-       "commands": [{ "cmd": "npm ci" }]
-     },
-     {
-       "name": "build",
-       "commands": [{ "cmd": "npm run build" }]
-     }
-   ],
-   "deploy": {
-     "startCmd": "npm run start"
-   }
- }
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the board draws an example plan, pretty-printed, with stand-in digests; the program prints the committed plan of `node-railpack` with the stand-in pin's digests, in the one form zekno signs, one line, as G23 of 2026-12-01 says with no terminal. At a terminal no row says how the plan is laid out; for the maintainer.
- (c) I7's line, `✔ Railpack found a Node app  Node 22.12.0, npm`, from the info file a check kept, after the fetch lines; the board's panel draws the plan alone.

### `railpack-settings-plan-piped`

- How: `zekno settings plan` with no terminal, the same settings.
- Command: `zekno settings plan 2>&1 | cat`, exit status 0
- Compared with: BuildRailpack, panel 13 (New · piped · STEP 2)

```text
$ zekno settings plan 2>&1 | cat
Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
Railpack found a Node app  Node 22.12.0, npm
{"$schema":"https://schema.railpack.com","caches":{"apt":{"directory":"/var/cache/apt","type":"locke
d"},"apt-lists":{"directory":"/var/lib/apt/lists","type":"locked"},"node-modules":{"directory":"/app
/node_modules/.cache","type":"shared"},"npm-install":{"directory":"/root/.npm","type":"shared"}},"de
ploy":{"base":{"step":"packages:apt:runtime"},"inputs":[{"include":["/mise/shims","/mise/installs","
/usr/local/bin/mise","/etc/mise/config.toml","/root/.local/state/mise"],"step":"packages:mise"},{"in
clude":["/app/node_modules"],"step":"build"},{"exclude":["node_modules",".yarn"],"include":["/root/.
cache","."],"step":"build"}],"startCommand":"npm run start","variables":{"CI":"true","NODE_ENV":"pro
duction","NPM_CONFIG_FETCH_RETRIES":"5","NPM_CONFIG_FUND":"false","NPM_CONFIG_PRODUCTION":"false","N
PM_CONFIG_UPDATE_NOTIFIER":"false","RAILPACK_VERSION":"0.44.0"}},"exclude":["node_modules"],"steps":
[{"assets":{"generated-mise-toml":"[tools]\n  node = \"22.12.0\"\n\n[settings]\n  idiomatic_version_
file_enable_tools = [\"python\", \"node\", \"ruby\", \"elixir\", \"go\", \"java\", \"yarn\", \"pnpm\
", \"bun\", \"deno\", \"dotnet\", \"rust\"]\n  minimum_release_age = \"14d\"\n  paranoid = true\n  t
rusted_config_paths = [\"/app\"]\n  [settings.node]\n    verify = false\n"},"commands":[{"path":"/mi
se/shims"},{"customName":"create mise config","name":"generated-mise-toml","path":"/etc/mise/config.
toml"},{"cmd":"mise install","customName":"install mise packages: node"}],"inputs":[{"image":"ghcr.i
o/railwayapp/railpack-builder:mise-2026.11.12@sha256:44444444444444444444444444444444444444444444444
44444444444444444"}],"name":"packages:mise","variables":{"MISE_CACHE_DIR":"/mise/cache","MISE_CONFIG
_DIR":"/mise","MISE_DATA_DIR":"/mise","MISE_INSTALLS_DIR":"/mise/installs","MISE_SHIMS_DIR":"/mise/s
hims"}},{"caches":["npm-install"],"commands":[{"path":"/app/node_modules/.bin"},{"cmd":"mkdir -p /ap
p/node_modules/.cache"},{"dest":"package-lock.json","src":"package-lock.json"},{"dest":"package.json
","src":"package.json"},{"cmd":"npm install"}],"inputs":[{"step":"packages:mise"}],"name":"install",
"variables":{"CI":"true","NODE_ENV":"production","NPM_CONFIG_FETCH_RETRIES":"5","NPM_CONFIG_FUND":"f
alse","NPM_CONFIG_PRODUCTION":"false","NPM_CONFIG_UPDATE_NOTIFIER":"false"}},{"caches":["node-module
s"],"inputs":[{"step":"install"},{"include":["."],"local":true}],"name":"build","secrets":["*"]},{"c
aches":["apt","apt-lists"],"commands":[{"cmd":"sh -c 'apt-get update && apt-get install -y libatomic
1'","customName":"install apt packages: libatomic1"}],"inputs":[{"image":"ghcr.io/railwayapp/railpac
k-runtime:mise-2026.11.12@sha256:5555555555555555555555555555555555555555555555555555555555555555"}]
,"name":"packages:apt:runtime"}]}
```

Rows compared: 0 the same, 0 differ. Not compared: 32 rows of the program above the board's frame and 0 below it; 13 rows of the board's other commands or frames.

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) with no terminal the fetch lines and I7 come first on standard error, counted above the board's frame; the plan is one line, as G23 of 2026-12-01 says.

### `railpack-plan-dockerfile`

- How: `zekno settings plan` at a terminal, `web` built with a Dockerfile by its settings (G24).
- Command: `zekno settings plan`, exit status 1
- Compared with: BuildRailpack, panel 14 (New · a service built with a dockerfile · STEP 2)
- Also compared with: BuildSettings, panel 25 (New · No plan to print (G24) · STEP 2)

```text
$ zekno settings plan
✖ web is built from a Dockerfile, so it has no Railpack plan.
```

Rows compared: 2 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 2 rows of the board's other commands or frames.

Rows compared with BuildSettings, panel 25: 2 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `railpack-kept-question`

- How: `zekno deploy` at a terminal in the folder with no settings file, after a deploy there that was answered yes at the first question and left with Esc at the second, so Railpack and mise are both kept on this machine; drawn while the first question is open (I2), then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpack, panel 2 (New · railpack already on this machine · STEP 2)

```text
$ zekno deploy
? Run Railpack to find out how to build this folder? There is no Dockerfile here. (y/N)
  Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
  and Railpack runs mise, a program that looks up language versions online.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
-   and Railpack looks up language versions online.
```

Differences from the board:

- (b) I2 is the board's, word for word; I3 under it is its form of 2026-12-01, which names mise too (lines.md, "Written on 2026-12-01, step 2", I3, pick 1), where the board draws the approved I3.

### `railpack-first-fetching`

- How: `zekno deploy` at a terminal in the folder with no settings file, neither program on this machine, yes to the first question; Railpack's release file never comes, and the screen is kept while the fetch line shows (I5). The command is left running.
- Command: `zekno deploy`, exit status -1
- Compared with: BuildRailpack, panel 4 (New · yes: while it fetches · STEP 2)

```text
$ zekno deploy
? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
  (y/N) yes
  Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
  and Railpack runs mise, a program that looks up language versions online.
⠹ Fetching Railpack 1.2.3…
```

Rows compared: 2 the same, 6 differ. Not compared: 0 rows of the program above the board's frame and 2 below it; 0 rows of the board's other commands or frames.

```diff
+ ? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
+   (y/N) yes
- ? Fetch Railpack (24 MB) to find out how to build this folder? There is no Dockerfile here. (y/N)
-   yes
-   and Railpack looks up language versions online.
- ⠹ Fetching Railpack 0.43.1…
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the board draws the approved I1 and I3, which name Railpack alone; the program says their forms of 2026-12-01, which name mise too (lines.md, "Written on 2026-12-01, step 2", I1 and I3, pick 1). The question then wraps at 100 columns, its `(y/N)` on the next row.
- (b) the spinner's frame is the first, `⠋`, where the board draws `⠹`: the screen is kept the moment the line shows.

### `railpack-settings-fetching`

- How: `zekno deploy` at a terminal, `web` built with Railpack by its settings, neither program on this machine; Railpack's release file never comes, and the screen is kept while the fetch line shows (I18, I5). The command is left running.
- Command: `zekno deploy`, exit status -1
- Compared with: BuildRailpack, panel 5 (New · settings that chose railpack, on a machine without it · STEP 2), its command 1

```text
$ zekno deploy
⠹ Fetching Railpack 1.2.3…
```

Rows compared: 1 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 3 rows of the board's other commands or frames.

```diff
- ⠹ Fetching Railpack 0.43.1…
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the spinner's frame, as `railpack-first-fetching`.

### `railpack-settings-fetched`

- How: `zekno deploy` at a terminal, the same settings, neither program on this machine: both are fetched and Railpack runs (I6, I7); drawn while B24's question is open under the summary, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpack, panel 5 (New · settings that chose railpack, on a machine without it · STEP 2), its command 2

```text
$ zekno deploy
✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
✔ Railpack found a Node app  Node 22.12.0, npm
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     3 files, 1 MB
  left out  zekno.app.json, zekno.json (zekno's own rule)
  builds    web with Railpack 1.2.3
  reads     API_URL (a plain variable)
            PORT (a plain variable)
Railpack's plan for web
  language  Node 22.12.0, with npm
  start     npm run start
  images    railpack-builder and railpack-runtime, pinned by this zekno
  Run zekno settings plan to read the whole plan.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  This signature does not cover what the build downloads while it runs, such as packages and
  language tools.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N)
```

Rows compared: 1 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 19 below it; 2 rows of the board's other commands or frames.

```diff
- ✔ Railpack 0.43.1 fetched  24 MB from Railpack's release on GitHub, checksum verified
- ✔ Railpack found a Node app  Node 22.23.5, npm
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the Node version is the kept info file's, 22.12.0, where the board says 22.23.5.
- (b) mise's fetch line under Railpack's, I6 of 2026-12-01; the board draws the approved I6, Railpack's alone.
- (b) the deploy goes on under the board's frame: the summary and B24's question, open when the screen was kept.

### `railpack-kept-changed`

- How: `zekno deploy` at a terminal, `web` built with Railpack by its settings, after a `zekno settings plan` that fetched both programs, and with the kept `railpack` then written over on disk (I17, then I6); drawn while B24's question is open, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpack, panel 6 (New · the copy on this machine changed on disk · STEP 2)

```text
$ zekno deploy
! The copy of Railpack on this machine changed since zekno checked it, so zekno fetches it again.
✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
✔ Railpack found a Node app  Node 22.12.0, npm
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     3 files, 1 MB
  left out  zekno.app.json, zekno.json (zekno's own rule)
  builds    web with Railpack 1.2.3
  reads     API_URL (a plain variable)
            PORT (a plain variable)
Railpack's plan for web
  language  Node 22.12.0, with npm
  start     npm run start
  images    railpack-builder and railpack-runtime, pinned by this zekno
  Run zekno settings plan to read the whole plan.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  This signature does not cover what the build downloads while it runs, such as packages and
  language tools.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N)
```

Rows compared: 2 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 18 below it; 0 rows of the board's other commands or frames.

```diff
- ✔ Railpack 0.43.1 fetched  24 MB from Railpack's release on GitHub, checksum verified
- ✔ Railpack found a Node app  Node 22.23.5, npm
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the Node version is the kept info file's, 22.12.0, where the board says 22.23.5.
- (b) the deploy goes on under the board's frame: the summary and B24's question, open when the screen was kept.

### `railpack-kept-changed-mise`

- How: The same, with the kept mise written over on disk and Railpack's copy as fetched (I17 of 2026-12-01 for mise, then I6 for mise).
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpack, panel 6 (New · the copy on this machine changed on disk · STEP 2)

```text
$ zekno deploy
! The copy of mise on this machine changed since zekno checked it, so zekno fetches it again.
✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
✔ Railpack found a Node app  Node 22.12.0, npm
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     3 files, 1 MB
  left out  zekno.app.json, zekno.json (zekno's own rule)
  builds    web with Railpack 1.2.3
  reads     API_URL (a plain variable)
            PORT (a plain variable)
Railpack's plan for web
  language  Node 22.12.0, with npm
  start     npm run start
  images    railpack-builder and railpack-runtime, pinned by this zekno
  Run zekno settings plan to read the whole plan.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  This signature does not cover what the build downloads while it runs, such as packages and
  language tools.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N)
```

Rows compared: 1 the same, 3 differ. Not compared: 0 rows of the program above the board's frame and 19 below it; 0 rows of the board's other commands or frames.

```diff
- ! The copy of Railpack on this machine changed since zekno checked it, so zekno fetches it again.
- ✔ Railpack 0.43.1 fetched  24 MB from Railpack's release on GitHub, checksum verified
- ✔ Railpack found a Node app  Node 22.23.5, npm
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the Node version is the kept info file's, 22.12.0, where the board says 22.23.5.
- (b) the board draws I17 and I6 for Railpack; this scene's changed copy is mise's, so both lines name mise (I17 and I6 of 2026-12-01).
- (b) the deploy goes on under the board's frame: the summary and B24's question, open when the screen was kept.

### `railpack-second-question`

- How: `zekno deploy` at a terminal in the folder with no settings file, neither program on this machine, yes to the first question: both are fetched, Railpack runs, and the screen is kept while the second question is open (I8); then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpack, panel 7 (New · the fetch line, what railpack found, the second question · STEP 2)

```text
$ zekno deploy
? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
  (y/N) yes
  Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
  and Railpack runs mise, a program that looks up language versions online.
✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
✔ Railpack found a Node app  Node 22.12.0, npm
Sends this folder to your server  sealed, so only your server can open it
  files     3 files, 1 MB
Writes zekno.app.json
  web
  Source        root      .
  Build         builder   Railpack
  Networking    port      3000, not published
  web is given PORT=3000, to match its port.
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
? Build this folder on your server with Railpack? This writes zekno.app.json and .dockerignore.
  ❯ Build, port 3000  a default: zekno sets PORT to it
    Build, another port
    Build, no port    for a worker that nothing reaches
    Don't build       nothing is written
  ↑↓ move   enter choose   esc leave
```

Rows compared: 16 the same, 30 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
+   (y/N) yes
- ? Fetch Railpack (24 MB) to find out how to build this folder? There is no Dockerfile here. (y/N)
-   yes
+   and Railpack runs mise, a program that looks up language versions online.
+ ✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
+ ✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
+ ✔ Railpack found a Node app  Node 22.12.0, npm
-   and Railpack looks up language versions online.
- ✔ Railpack 0.43.1 fetched  24 MB from Railpack's release on GitHub, checksum verified
- ✔ Railpack found a Node app  Node 22.23.5, npm
- 
+   files     3 files, 1 MB
-   files     1,204 files, 18 MB
-   largest   src 9 MB, public 6 MB, prisma 1 MB
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
-             .env, .env.local (they look like they hold secrets)
+ ╭───────────────────────────────────────────────────────────────────────────╮
+ │ # Written by zekno deploy. What is listed here is not sent to the server. │
+ │ **/node_modules                                                           │
+ │ **/.venv                                                                  │
+ ╰───────────────────────────────────────────────────────────────────────────╯
-   ╭───────────────────────────────────────────────────────────────────────────╮
-   │ # Written by zekno deploy. What is listed here is not sent to the server. │
-   │ node_modules                                                              │
-   │ .next                                                                     │
-   │ .venv                                                                     │
-   ╰───────────────────────────────────────────────────────────────────────────╯
- 
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the board draws the approved I1 and I3, which name Railpack alone; the program says their forms of 2026-12-01, which name mise too (lines.md, "Written on 2026-12-01, step 2", I1 and I3, pick 1). The question then wraps at 100 columns, its `(y/N)` on the next row.
- (b) the Node version is the kept info file's, 22.12.0, where the board says 22.23.5.
- (b) the summary is the walk's folder's: 3 files, no `largest` row, `left out` naming zekno's two files (the form of 2026-12-01, said once above), and no `.env` beside them, so B7 is not said; the board draws the example's 1,204 files.
- (b) A5's box is the form of step 1's rows written after the approval (BuildNewLines, T186): at the left edge, the names as `**/node_modules` and `**/.venv`; the walk's folder has no `.gitignore`, so no `.next`.
- (a), not fixed here: the board draws an empty row after I7 and another before the question; the program draws none, as at a first deploy with a Dockerfile (`blank` in walk/classes.ts, for the maintainer to say which is right).

### `railpack-second-answer`

- How: The same, with Enter at the second question on `Build, port 3000`: the two files are written; then Esc at the question of the app's name, so nothing is deployed.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpack, panel 8 (New · what the answer leaves · STEP 2)

```text
$ zekno deploy
? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
  (y/N) yes
  Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
  and Railpack runs mise, a program that looks up language versions online.
✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
✔ Railpack found a Node app  Node 22.12.0, npm
Sends this folder to your server  sealed, so only your server can open it
  files     3 files, 1 MB
Writes zekno.app.json
  web
  Source        root      .
  Build         builder   Railpack
  Networking    port      3000, not published
  web is given PORT=3000, to match its port.
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
✔ Build  port 3000
✔ Written zekno.app.json and .dockerignore

  Using prod-1, your only server.
? Name for this app › shop
✖ Nothing was done.
```

Rows compared: 2 the same, 0 differ. Not compared: 22 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None in the board's two rows. Above them are the rows of `railpack-second-question`, and below them the question of the app's name, left with Esc.
- (c) Esc at `? Name for this app ›` after the two files were written says `✖ Nothing was done.`, as `first-build-port` of step 1 does at `? Your name ›`: the habit of lines.md (B25) says `Nothing more was done. …` once this run made something. No board draws it; for the maintainer.

### `railpack-summary-plan`

- How: `zekno deploy` at a terminal, `web` built with Railpack by its settings, both programs kept on this machine by a `zekno settings plan` before; drawn while B24's question is open under the summary with the short plan (I9, I10, I15), then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpack, panel 9 (New · the short plan in the summary · STEP 2)

```text
$ zekno deploy
✔ Railpack found a Node app  Node 22.12.0, npm
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     3 files, 1 MB
  left out  zekno.app.json, zekno.json (zekno's own rule)
  builds    web with Railpack 1.2.3
  reads     API_URL (a plain variable)
            PORT (a plain variable)
Railpack's plan for web
  language  Node 22.12.0, with npm
  start     npm run start
  images    railpack-builder and railpack-runtime, pinned by this zekno
  Run zekno settings plan to read the whole plan.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  This signature does not cover what the build downloads while it runs, such as packages and
  language tools.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N)
```

Rows compared: 8 the same, 17 differ. Not compared: 2 rows of the program above the board's frame and 2 below it; 0 rows of the board's other commands or frames.

```diff
+   files     3 files, 1 MB
+   left out  zekno.app.json, zekno.json (zekno's own rule)
+   builds    web with Railpack 1.2.3
+   reads     API_URL (a plain variable)
+             PORT (a plain variable)
-   files     1,204 files, 18 MB
-   largest   src 9 MB, public 6 MB, prisma 1 MB
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
-             .env, .env.local (they look like they hold secrets)
-   builds    web with Railpack 0.43.1
+   language  Node 22.12.0, with npm
-   language  Node 22.23.5, with npm
-   install   npm ci
-   build     npm run build
-   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
-   import .env.
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the Node version is the kept info file's, 22.12.0, where the board says 22.23.5.
- (b) the summary is the walk's folder's: 3 files, no `largest` row, `left out` naming zekno's two files (the form of 2026-12-01, said once above), and no `.env` beside them, so B7 is not said; the board draws the example's 1,204 files.
- (b) B10's `reads` row is drawn, `API_URL` and `PORT` as plain variables: the walk's settings hold one plain variable and a port; the board's example draws no `reads` row.
- (b) the short plan has no `install` and no `build` row: I9 of 2026-12-01 leaves both unsaid in this version, and says why; the board draws the approved I9, with both.

### `railpack-later-changed`

- How: `zekno deploy` at a terminal, `web` built with Railpack by its settings and started with `bun run start` by them, after a deploy at a terminal answered yes at B24, deploy 1; then the stand-in `railpack` writes Node 22.12.1 where it wrote 22.12.0, in its plan and its info file (I11, I12).
- Command: `zekno deploy`, exit status 0
- Compared with: BuildRailpack, panel 10 (New · a later deploy: the plan changed, and why · STEP 2)

```text
$ zekno deploy
✔ Railpack found a Node app  Node 22.12.1, npm
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     3 files, 1 MB
  left out  zekno.app.json, zekno.json (zekno's own rule)
  builds    web with Railpack 1.2.3
  reads     API_URL (a plain variable)
            PORT (a plain variable)
Railpack's plan for web
  language  Node 22.12.1, with npm
  start     bun run start
  images    railpack-builder and railpack-runtime, pinned by this zekno
  Run zekno settings plan to read the whole plan.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  Railpack now picks Node 22.12.1 (was 22.12.0), so web is sent and built again.

╭─ Deploy 2 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  1 service: web                     │
│ builds    web with Railpack 1.2.3                            │
│ sends     3 files, 1 MB                                      │
│ secrets   none                                               │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 1.5s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 6 the same, 24 differ. Not compared: 0 rows of the program above the board's frame and 15 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ Railpack found a Node app  Node 22.12.1, npm
- ✔ Railpack found a Node app  Node 22.23.6, npm
- 
+   files     3 files, 1 MB
+   left out  zekno.app.json, zekno.json (zekno's own rule)
+   builds    web with Railpack 1.2.3
+   reads     API_URL (a plain variable)
+             PORT (a plain variable)
-   files     1,204 files, 18 MB
-   largest   src 9 MB, public 6 MB, prisma 1 MB
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
-             .env, .env.local (they look like they hold secrets)
-   builds    web with Railpack 0.43.1
+   language  Node 22.12.1, with npm
+   start     bun run start
-   language  Node 22.23.6, with npm
-   install   npm ci
-   build     npm run build
-   start     npm run start
-   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
-   import .env.
-   web starts with bun run start from zekno.app.json, not with npm run start from the plan.
-   Railpack now picks Node 22.23.6 (was 22.23.5), so web is sent and built again.
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the summary is the walk's folder's: 3 files, no `largest` row, `left out` naming zekno's two files (the form of 2026-12-01, said once above), and no `.env` beside them, so B7 is not said; the board draws the example's 1,204 files.
- (b) B10's `reads` row is drawn, `API_URL` and `PORT` as plain variables: the walk's settings hold one plain variable and a port; the board's example draws no `reads` row.
- (b) the short plan has no `install` and no `build` row: I9 of 2026-12-01 leaves both unsaid in this version, and says why; the board draws the approved I9, with both.
- (b) the versions are the walk's: the stand-in `railpack` writes Node 22.12.1 where it wrote 22.12.0, so I12 reads `Railpack now picks Node 22.12.1 (was 22.12.0), so web is sent and built again.`, in the board's words.
- (b) I11 is not said: by its row of 2026-12-01 zekno gives the settings' start command to `railpack prepare`, so no plan made without it is there to name; I9's `start` row says `bun run start`, the command that runs.
- (b) no empty row after I7, as `railpack-second-question` says.
- (b) under the board's frame the deploy runs to its end, built by the runner's stand-in for Docker, whose build lines are not Railpack's.

### `railpack-later-plan`

- How: `zekno deploy` at a terminal, `web` built with Railpack by its settings, after a deploy at a terminal answered yes at B24, deploy 1; then the stand-in `railpack` writes `node server.js` as its plan's start command where it wrote `npm run start`, the Node version as before (I13).
- Command: `zekno deploy`, exit status 0
- Compared with: BuildRailpack, panel 10 (New · a later deploy: the plan changed, and why · STEP 2)

```text
$ zekno deploy
✔ Railpack found a Node app  Node 22.12.0, npm
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     3 files, 1 MB
  left out  zekno.app.json, zekno.json (zekno's own rule)
  builds    web with Railpack 1.2.3
  reads     API_URL (a plain variable)
            PORT (a plain variable)
Railpack's plan for web
  language  Node 22.12.0, with npm
  start     node server.js
  images    railpack-builder and railpack-runtime, pinned by this zekno
  Run zekno settings plan to read the whole plan.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  Railpack's plan for web changed since deploy 1, so web is sent and built again. Run zekno settings
  plan to read it.

╭─ Deploy 2 ───────────────────────────────────────────────────╮
│ app       shop                                               │
│ server    prod-1                                             │
│ from      zekno.app.json  1 service: web                     │
│ builds    web with Railpack 1.2.3                            │
│ sends     3 files, 1 MB                                      │
│ secrets   none                                               │
╰──────────────────────────────────────────────────────────────╯

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 1.5s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 6 the same, 24 differ. Not compared: 0 rows of the program above the board's frame and 16 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ Railpack found a Node app  Node 22.12.0, npm
- ✔ Railpack found a Node app  Node 22.23.6, npm
- 
+   files     3 files, 1 MB
+   left out  zekno.app.json, zekno.json (zekno's own rule)
+   builds    web with Railpack 1.2.3
+   reads     API_URL (a plain variable)
+             PORT (a plain variable)
-   files     1,204 files, 18 MB
-   largest   src 9 MB, public 6 MB, prisma 1 MB
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
-             .env, .env.local (they look like they hold secrets)
-   builds    web with Railpack 0.43.1
+   language  Node 22.12.0, with npm
+   start     node server.js
-   language  Node 22.23.6, with npm
-   install   npm ci
-   build     npm run build
-   start     npm run start
-   .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
-   import .env.
-   web starts with bun run start from zekno.app.json, not with npm run start from the plan.
-   Railpack now picks Node 22.23.6 (was 22.23.5), so web is sent and built again.
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the summary is the walk's folder's: 3 files, no `largest` row, `left out` naming zekno's two files (the form of 2026-12-01, said once above), and no `.env` beside them, so B7 is not said; the board draws the example's 1,204 files.
- (b) B10's `reads` row is drawn, `API_URL` and `PORT` as plain variables: the walk's settings hold one plain variable and a port; the board's example draws no `reads` row.
- (b) the short plan has no `install` and no `build` row: I9 of 2026-12-01 leaves both unsaid in this version, and says why; the board draws the approved I9, with both.
- (b) the board draws I12, a changed Node version; this scene's plan changed in its start command only, so the program says I13, `Railpack's plan for web changed since deploy 1, so web is sent and built again. Run zekno settings plan to read it.`, which no panel of this board draws.
- (b) under the board's frame the deploy runs to its end, built by the runner's stand-in for Docker, whose build lines are not Railpack's.

### `railpack-summary-no-lockfile`

- How: `zekno deploy` at a terminal, `web` built with Railpack by its settings, the folder with no `package-lock.json` and the plain variable `GIT_AUTH_TOKEN` in the settings (I14, I16); drawn while B24's question is open, then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpack, panel 11 (New · no lockfile, and a plain variable not given · STEP 2)

```text
$ zekno deploy
✔ Railpack found a Node app  Node 22.12.0, npm
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     2 files, 1 MB
  left out  zekno.app.json, zekno.json (zekno's own rule)
  builds    web with Railpack 1.2.3
  reads     API_URL (a plain variable)
            PORT (a plain variable)
Railpack's plan for web
  language  Node 22.12.0, with npm
  start     npm run start
  images    railpack-builder and railpack-runtime, pinned by this zekno
  Run zekno settings plan to read the whole plan.
! This folder has no lockfile, so prod-1 may install package versions you have not tested. Run npm
  install and commit package-lock.json.
! The build of web is not given GIT_AUTH_TOKEN: the builder would send it to the hosts it fetches
  from.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  This signature does not cover what the build downloads while it runs, such as packages and
  language tools.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N)
```

Rows compared: 8 the same, 4 differ. Not compared: 8 rows of the program above the board's frame and 5 below it; 0 rows of the board's other commands or frames.

```diff
+   language  Node 22.12.0, with npm
-   language  Node 22.23.5, with npm
-   install   npm install
-   build     npm run build
```

Differences from the board:

- (b) the Node version is the kept info file's, 22.12.0, where the board says 22.23.5.
- (b) the short plan has no `install` and no `build` row: I9 of 2026-12-01 leaves both unsaid in this version, and says why; the board draws the approved I9, with both.
- (b) the board's `install   npm install` is a row I9 no longer says; I14 and I16 are the board's, word for word.
- (c) I14 and I16 stand above B20's note of the port and I15, which the board's frame does not draw.

### `railpack-init`

- How: `zekno settings init` at a terminal in the folder with no settings file, neither program on this machine, yes to the first question (I29); drawn while its second question is open, then Esc.
- Command: `zekno settings init`, exit status 1
- Compared with: BuildRailpack, panel 15 (New · zekno settings init in a folder with no dockerfile · STEP 2)

```text
$ zekno settings init
? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
  (y/N) yes
  Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
  and Railpack runs mise, a program that looks up language versions online.
✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
✔ Railpack found a Node app  Node 22.12.0, npm
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
? Build this folder on your server with Railpack? This writes zekno.app.json and .dockerignore.
  ❯ Build, port 3000      a default: zekno sets PORT to it
    Build, another port
    Build, no port        for a worker that nothing reaches
    Run an image instead  asks for its name
  ↑↓ move   enter choose   esc leave
```

Rows compared: 7 the same, 19 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
+   (y/N) yes
- ? Fetch Railpack (24 MB) to find out how to build this folder? There is no Dockerfile here. (y/N)
-   yes
+   and Railpack runs mise, a program that looks up language versions online.
+ ✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
+ ✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
+ ✔ Railpack found a Node app  Node 22.12.0, npm
+ Writes .dockerignore  drawn from .gitignore, plus dependency folders
+ ╭───────────────────────────────────────────────────────────────────────────╮
+ │ # Written by zekno deploy. What is listed here is not sent to the server. │
+ │ **/node_modules                                                           │
+ │ **/.venv                                                                  │
+ ╰───────────────────────────────────────────────────────────────────────────╯
+ ? Build this folder on your server with Railpack? This writes zekno.app.json and .dockerignore.
-   and Railpack looks up language versions online.
- ✔ Railpack 0.43.1 fetched  24 MB from Railpack's release on GitHub, checksum verified
- ✔ Railpack found a Node app  Node 22.23.5, npm
- ? Build this folder on your server with Railpack? This writes zekno.app.json.
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the board draws the approved I1 and I3, which name Railpack alone; the program says their forms of 2026-12-01, which name mise too (lines.md, "Written on 2026-12-01, step 2", I1 and I3, pick 1). The question then wraps at 100 columns, its `(y/N)` on the next row.
- (b) the Node version is the kept info file's, 22.12.0, where the board says 22.23.5.
- (b) the question ends `This writes zekno.app.json and .dockerignore.` under A5's box: I29 of 2026-12-01 proposes a `.dockerignore` at `zekno settings init` as G25 does for a folder with a Dockerfile; the board draws the approved I29, which writes the settings file alone.
- (b) A5's box is the form of step 1's rows written after the approval (BuildNewLines, T186): at the left edge, the names as `**/node_modules` and `**/.venv`; the walk's folder has no `.gitignore`, so no `.next`.

### `railpack-init-written`

- How: The same, with Enter on `Build, port 3000` and Enter at the service's name, `web`.
- Command: `zekno settings init`, exit status 0
- Compared with: BuildRailpack, panel 16 (New · build, port 3000, then today's questions · STEP 2)

```text
$ zekno settings init
? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
  (y/N) yes
  Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
  and Railpack runs mise, a program that looks up language versions online.
✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
✔ Railpack found a Node app  Node 22.12.0, npm
Writes .dockerignore  drawn from .gitignore, plus dependency folders
╭───────────────────────────────────────────────────────────────────────────╮
│ # Written by zekno deploy. What is listed here is not sent to the server. │
│ **/node_modules                                                           │
│ **/.venv                                                                  │
╰───────────────────────────────────────────────────────────────────────────╯
✔ Build  port 3000
? Service name › web
✔ Written zekno.app.json and .dockerignore  Run zekno deploy to use it.
```

Rows compared: 4 the same, 18 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
+ ? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
+   (y/N) yes
- ? Fetch Railpack (24 MB) to find out how to build this folder? There is no Dockerfile here. (y/N)
-   yes
+   and Railpack runs mise, a program that looks up language versions online.
+ ✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
+ ✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
+ ✔ Railpack found a Node app  Node 22.12.0, npm
+ Writes .dockerignore  drawn from .gitignore, plus dependency folders
+ ╭───────────────────────────────────────────────────────────────────────────╮
+ │ # Written by zekno deploy. What is listed here is not sent to the server. │
+ │ **/node_modules                                                           │
+ │ **/.venv                                                                  │
+ ╰───────────────────────────────────────────────────────────────────────────╯
-   and Railpack looks up language versions online.
- ✔ Railpack 0.43.1 fetched  24 MB from Railpack's release on GitHub, checksum verified
- ✔ Railpack found a Node app  Node 22.23.5, npm
- ✔ Written zekno.app.json  Run zekno deploy to use it.
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the board draws the approved I1 and I3, which name Railpack alone; the program says their forms of 2026-12-01, which name mise too (lines.md, "Written on 2026-12-01, step 2", I1 and I3, pick 1). The question then wraps at 100 columns, its `(y/N)` on the next row.
- (b) the Node version is the kept info file's, 22.12.0, where the board says 22.23.5.
- (b) IN3 reads `✔ Written zekno.app.json and .dockerignore  Run zekno deploy to use it.`, I29 of 2026-12-01, as `railpack-init` says.
- (b) A5's box is the form of step 1's rows written after the approval (BuildNewLines, T186): at the left edge, the names as `**/node_modules` and `**/.venv`; the walk's folder has no `.gitignore`, so no `.next`.

### `railpack-init-no`

- How: `zekno settings init` at a terminal in the same folder, no to the first question: it asks for an image; drawn while that question is open, then Esc.
- Command: `zekno settings init`, exit status 1
- Compared with: BuildRailpack, panel 17 (New · no to the first question · STEP 2)

```text
$ zekno settings init
? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
  (y/N) no
  Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
  and Railpack runs mise, a program that looks up language versions online.
? Image ›
```

Rows compared: 3 the same, 5 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
+   (y/N) no
- ? Fetch Railpack (24 MB) to find out how to build this folder? There is no Dockerfile here. (y/N) no
+   and Railpack runs mise, a program that looks up language versions online.
-   and Railpack looks up language versions online.
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the board draws the approved I1 and I3, which name Railpack alone; the program says their forms of 2026-12-01, which name mise too (lines.md, "Written on 2026-12-01, step 2", I1 and I3, pick 1). The question then wraps at 100 columns, its `(y/N)` on the next row.
- (b) the answer `no` stands on the question's second row: the question of 2026-12-01 is longer than 100 columns with its `(y/N)`.

### `railpack-plain-deploy`

- How: `zekno deploy` with no terminal, `web` built with Railpack by its settings, neither program on this machine: the fetch lines and what Railpack found on standard error, then the summary's sentences and the deploy.
- Command: `zekno deploy 2>&1 | cat`, exit status 0
- Compared with: BuildRailpack, panel 18 (New · no terminal: the fetch line and what railpack found · STEP 2)

```text
$ zekno deploy 2>&1 | cat
Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
Railpack found a Node app  Node 22.12.0, npm
Sends 3 files, 1 MB to prod-1.
Left out by zekno: zekno.app.json, zekno.json.
web is built with Railpack 1.2.3.
The build of web reads API_URL and PORT.
Railpack's plan for web: language Node 22.12.0, with npm; start npm run start; images railpack-build
er and railpack-runtime, pinned by this zekno.
Run `zekno settings plan` to read the whole plan.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
This signature does not cover what the build downloads while it runs, such as packages and language
tools.
Deploy 1 of shop is running on prod-1 with no secrets.
```

Rows compared: 0 the same, 0 differ. Not compared: 15 rows of the program above the board's frame and 0 below it; 3 rows of the board's other commands or frames.

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the Node version is the kept info file's, 22.12.0, where the board says 22.23.5.
- (b) the board's prompt pipes standard output only (`| cat`); the walk's pipes both (`2>&1 | cat`). With the versions the stand-in's and mise's line between them, walk.ts finds no row of the board's three in the drawing, so it counts every row above the frame: read by eye, the first and third rows are the board's I6 and I7 in their plain form.
- (b) under them, the summary's sentences and the deploy's last sentence: the deploy runs to its end, built by the runner's stand-in for Docker.

## BuildRailpackStops

Step 2's stops before signing (T254, T255): the file fetched does not match, the fetch failed, no plan at a first deploy, an image the pin lacks, a fresh build, and a plan zekno cannot read whole, at a terminal and with no terminal (I20, I21, I24, I25, I26). BuildNewLinesLater's panels 15 and 16 draw I24's and I25's forms and are compared here. Panel 5, a runner of step 1, is compared in `railpack-runner-step-one`; panel 4 (I23) is not drawn.

### `railpack-stop-checksum`

- How: `zekno deploy` at a terminal, `web` built with Railpack by its settings; the Railpack file fetched has one byte more than the pin's (I20).
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpackStops, panel 1 (New · the file fetched does not match · STEP 2)

```text
$ zekno deploy
✖ The Railpack 1.2.3 file on Railpack's release does not match the checksum this zekno carries.
  zekno deleted it and ran nothing. A folder with a Dockerfile still deploys. Nothing was signed.
```

Rows compared: 2 the same, 6 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✖ The Railpack 1.2.3 file on Railpack's release does not match the checksum this zekno carries.
- ? Fetch Railpack (24 MB) to find out how to build this folder? There is no Dockerfile here. (y/N)
-   yes
-   Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
-   and Railpack looks up language versions online.
- ✖ The Railpack 0.43.1 file on Railpack's release does not match the checksum this zekno carries.
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the scene's settings already choose Railpack, so no question is asked and the fetch lines come first (I18, with I5 and I6 of 2026-12-01); the board draws the same stop after a first question, a state the walk did not set.

### `railpack-stop-fetch`

- How: The same, with a fetch that reaches nothing (I21).
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpackStops, panel 2 (New · the fetch failed · STEP 2)

```text
$ zekno deploy
✖ zekno could not fetch Railpack 1.2.3 from Railpack's release.
  Check this machine's connection, then deploy again. A folder with a Dockerfile still deploys.
  Nothing was signed.
```

Rows compared: 3 the same, 6 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✖ zekno could not fetch Railpack 1.2.3 from Railpack's release.
- ? Fetch Railpack (24 MB) to find out how to build this folder? There is no Dockerfile here. (y/N)
-   yes
-   Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
-   and Railpack looks up language versions online.
- ✖ zekno could not fetch Railpack 0.43.1 from Railpack's release.
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the scene's settings already choose Railpack, so no question is asked and the fetch lines come first (I18, with I5 and I6 of 2026-12-01); the board draws the same stop after a first question, a state the walk did not set.

### `railpack-stop-no-plan-first`

- How: `zekno deploy` at a terminal in the folder with no settings file, yes to the first question; the stand-in `railpack` makes no plan and says why (I24, its form at a first deploy).
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpackStops, panel 3 (New · railpack cannot make a plan, at a first deploy · STEP 2)
- Also compared with: BuildNewLinesLater, panel 15 (New · I24 · Railpack makes no plan at a first deploy · STEP 2)

```text
$ zekno deploy
? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
  (y/N) yes
  Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
  and Railpack runs mise, a program that looks up language versions online.
✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
✖ Railpack cannot tell how to build this folder: no start command was found.
  Add a Dockerfile, or read what Railpack needs at https://www.zekno.dev/docs/building#railpack.
  Nothing was signed.
```

Rows compared: 5 the same, 9 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
+   (y/N) yes
- ? Fetch Railpack (24 MB) to find out how to build this folder? There is no Dockerfile here. (y/N)
-   yes
+   and Railpack runs mise, a program that looks up language versions online.
+ ✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
+ ✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
-   and Railpack looks up language versions online.
- ✔ Railpack 0.43.1 fetched  24 MB from Railpack's release on GitHub, checksum verified
```

Rows compared with BuildNewLinesLater, panel 15: 4 the same, 6 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ? Fetch Railpack and mise (1 MB) to find out how to build this folder? There is no Dockerfile here.
+   (y/N) yes
+   Railpack is a program made by Railway. zekno runs it on this machine, on the files it would send,
+   and Railpack runs mise, a program that looks up language versions online.
+ ✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
+ ✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the board draws the approved I1 and I3, which name Railpack alone; the program says their forms of 2026-12-01, which name mise too (lines.md, "Written on 2026-12-01, step 2", I1 and I3, pick 1). The question then wraps at 100 columns, its `(y/N)` on the next row.
- (b) the fetch lines for Railpack and mise come first, counted as rows the board leaves out: the scene fetches both, since neither is on the walk's machine.

### `railpack-stop-image`

- How: `zekno deploy` at a terminal, `web` built with Railpack; the plan's deploy base names `ghcr.io/acme/base:1`, an image the pin lacks (I25).
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpackStops, panel 6 (New · the plan, at a later deploy · STEP 2)

```text
$ zekno deploy
✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
✖ Railpack's plan for web names ghcr.io/acme/base:1, an image this zekno does not pin.
  Remove it from railpack.json, or build web with a Dockerfile. Nothing was signed.
```

Rows compared: 3 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 9 rows of the board's other commands or frames.

```diff
+ ✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
+ ✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the fetch lines for Railpack and mise come first, counted as rows the board leaves out: the scene fetches both, since neither is on the walk's machine.

### `railpack-stop-fresh`

- How: `zekno deploy --fresh` at a terminal, `web` built with Railpack (I26).
- Command: `zekno deploy --fresh`, exit status 1
- Compared with: BuildRailpackStops, panel 7 (New · what a railpack build cannot do yet · STEP 2)

```text
$ zekno deploy --fresh
✖ web is built with Railpack, and this version of zekno cannot make a fresh Railpack build yet.
  Deploy without --fresh, or build web with a Dockerfile. Nothing was signed.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- (b) the board ends its frame with an empty row; the program draws none after the stop.

### `railpack-stop-unreadable`

- How: `zekno deploy` at a terminal, `web` built with Railpack; the plan has a key core's strict schema does not know (I25, its form for a plan zekno cannot read whole).
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRailpackStops, panel 8 (New · a plan zekno cannot read whole · STEP 2)
- Also compared with: BuildNewLinesLater, panel 16 (New · I25 · a plan zekno cannot read whole · STEP 2)

```text
$ zekno deploy
✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
✖ Railpack's plan for web has a part this zekno cannot read.
  zekno signs only a plan it can check whole. Build web with a Dockerfile, or remove what
  railpack.json adds. Nothing was signed.
```

Rows compared: 4 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
+ ✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
```

Rows compared with BuildNewLinesLater, panel 16: 4 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
+ ✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the fetch lines for Railpack and mise come first, counted as rows the board leaves out: the scene fetches both, since neither is on the walk's machine.

### `railpack-stop-plain`

- How: `zekno deploy` with no terminal, `web` built with Railpack, the Railpack file fetched changed (I20 on standard error).
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRailpackStops, panel 9 (New · with no terminal · STEP 2)

```text
$ zekno deploy 2>&1 | cat
The Railpack 1.2.3 file on Railpack's release does not match the checksum this zekno carries. zekno
deleted it and ran nothing. A folder with a Dockerfile still deploys. Nothing was signed.
```

Rows compared: 0 the same, 0 differ. Not compared: 3 rows of the program above the board's frame and 0 below it; 19 rows of the board's other commands or frames.

Differences from the board:

- (b) the board's panel draws other commands with no terminal; the stop's sentences are I20's, on standard error, cut every 100 columns as the boards draw them.

### `railpack-later-i25`

- How: `zekno deploy` with no terminal, `web` built with Railpack, a plan with a key core does not know (I25 for a plan zekno cannot read whole, on standard error).
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildNewLinesLater, panel 16 (New · I25 · a plan zekno cannot read whole · STEP 2)

```text
$ zekno deploy 2>&1 | cat
Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
Railpack's plan for web has a part this zekno cannot read. zekno signs only a plan it can check whol
e. Build web with a Dockerfile, or remove what railpack.json adds. Nothing was signed.
```

Rows compared: 0 the same, 0 differ. Not compared: 5 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) with no terminal the fetch lines come first on standard error, counted above the board's frame; the stop's words are the board's.

## BuildSummary, step 2

B9's row for a Railpack build, with secrets that reach only the running app (panel 21).

### `railpack-summary-secrets`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no Dockerfile, `web` built with Railpack by its settings, linked to shop on prod-1; web's settings name the secrets DATABASE_URL and SESSION_KEY, both set on prod-1; `zekno deploy`, drawn while B24's question is open under the summary (B9's Railpack row), then Esc.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildSummary, panel 21 (New · B9's Railpack row · STEP 2)

```text
$ zekno deploy
✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
✔ Railpack found a Node app  Node 22.12.0, npm
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     3 files, 1 MB
  left out  zekno.app.json, zekno.json (zekno's own rule)
  builds    web with Railpack 1.2.3
  reads     API_URL (a plain variable)
            PORT (a plain variable)
Railpack's plan for web
  language  Node 22.12.0, with npm
  start     npm run start
  images    railpack-builder and railpack-runtime, pinned by this zekno
  Run zekno settings plan to read the whole plan.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
  DATABASE_URL and SESSION_KEY reach only the running app, not the build of web.
  This signature does not cover what the build downloads while it runs, such as packages and
  language tools.
? Send this folder to prod-1 and build it there? zekno asks once for each folder on this machine.
  (y/N)
```

Rows compared: 3 the same, 20 differ. Not compared: 0 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ Railpack 1.2.3 fetched  1 MB from Railpack's release on GitHub, checksum verified
+ ✔ mise 2026.11.12 fetched  1 MB from mise's release on GitHub, checksum verified
+ ✔ Railpack found a Node app  Node 22.12.0, npm
+   files     3 files, 1 MB
+   left out  zekno.app.json, zekno.json (zekno's own rule)
+   builds    web with Railpack 1.2.3
+   reads     API_URL (a plain variable)
+             PORT (a plain variable)
+ Railpack's plan for web
+   language  Node 22.12.0, with npm
+   start     npm run start
+   images    railpack-builder and railpack-runtime, pinned by this zekno
+   Run zekno settings plan to read the whole plan.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
-   files     1,204 files, 18 MB
-   largest   src 9 MB, public 6 MB, prisma 1 MB
-   left out  node_modules, .next (.dockerignore)
-             .git (zekno's own rule)
-             .env, .env.local (they look like they hold secrets)
-   builds    web with Railpack 0.43.1
```

Differences from the board:

- (b) the versions and sizes are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, each file 1 MB, where the board says Railpack 0.43.1 and 24 MB.
- (b) the summary is the walk's folder's: 3 files, no `largest` row, `left out` naming zekno's two files (the form of 2026-12-01, said once above), and no `.env` beside them, so B7 is not said; the board draws the example's 1,204 files.
- (b) B10's `reads` row is drawn, `API_URL` and `PORT` as plain variables: the walk's settings hold one plain variable and a port; the board's example draws no `reads` row.
- (b) the scene fetches both programs first, and draws `reads`, the short plan and B20's note of the port between `builds` and B9's sentence, which is the board's, word for word.
- (b) the short plan has no `install` and no `build` row: I9 of 2026-12-01 leaves both unsaid in this version, and says why; the board draws the approved I9, with both.

## BuildRunner, step 2

A Railpack build to a runner of step 1, at a terminal and with no terminal (F2; panels 30 and 31, and BuildRailpackStops' panels 5 and 9).

### `railpack-runner-step-one`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no Dockerfile, `web` built with Railpack by its settings, linked to shop on prod-1; shop deployed once at a terminal, yes at B24, deploy 1; then the runner's answer to `version` given in its place: 0.1.2-dev.1 of protocol 6, step 1's; `zekno deploy` (F2).
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRunner, panel 30 (New · a Railpack build to a runner of step 1 · STEP 2)
- Also compared with: BuildRailpackStops, panel 5 (New · a runner of step 1 · STEP 2)

```text
$ zekno deploy
✔ Railpack found a Node app  Node 22.12.0, npm
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     3 files, 1 MB
  left out  zekno.app.json, zekno.json (zekno's own rule)
  builds    web with Railpack 1.2.3
  reads     API_URL (a plain variable)
            PORT (a plain variable)
Railpack's plan for web
  language  Node 22.12.0, with npm
  start     npm run start
  images    railpack-builder and railpack-runtime, pinned by this zekno
  Run zekno settings plan to read the whole plan.
  web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
✖ The runner on prod-1 is version 0.1.2-dev.1, too old to build with Railpack.
  Run zekno server update prod-1, then run zekno deploy again. Nothing was signed.
```

Rows compared: 3 the same, 13 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ Railpack found a Node app  Node 22.12.0, npm
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   files     3 files, 1 MB
+   left out  zekno.app.json, zekno.json (zekno's own rule)
+   builds    web with Railpack 1.2.3
+   reads     API_URL (a plain variable)
+             PORT (a plain variable)
+ Railpack's plan for web
+   language  Node 22.12.0, with npm
+   start     npm run start
+   images    railpack-builder and railpack-runtime, pinned by this zekno
+   Run zekno settings plan to read the whole plan.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
```

Rows compared with BuildRailpackStops, panel 5: 3 the same, 13 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ Railpack found a Node app  Node 22.12.0, npm
+ Sends this folder to prod-1  sealed, so only prod-1 can open it
+   files     3 files, 1 MB
+   left out  zekno.app.json, zekno.json (zekno's own rule)
+   builds    web with Railpack 1.2.3
+   reads     API_URL (a plain variable)
+             PORT (a plain variable)
+ Railpack's plan for web
+   language  Node 22.12.0, with npm
+   start     npm run start
+   images    railpack-builder and railpack-runtime, pinned by this zekno
+   Run zekno settings plan to read the whole plan.
+   web is given PORT=3000, to match its port. To change both, run zekno settings set web.port <port>.
```

Differences from the board:

- (b) the board draws F2 alone under the command; the program says I7 and the summary first, then F2 in the board's words.

### `railpack-runner-step-one-plain`

- How: The same with no terminal.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 31 (New · the same, with no terminal · STEP 2)
- Also compared with: BuildRailpackStops, panel 9 (New · with no terminal · STEP 2), its command 5

```text
$ zekno deploy 2>&1 | cat
Railpack found a Node app  Node 22.12.0, npm
Sends 3 files, 1 MB to prod-1.
Left out by zekno: zekno.app.json, zekno.json.
web is built with Railpack 1.2.3.
The build of web reads API_URL and PORT.
Railpack's plan for web: language Node 22.12.0, with npm; start npm run start; images railpack-build
er and railpack-runtime, pinned by this zekno.
Run `zekno settings plan` to read the whole plan.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
The runner on prod-1 is version 0.1.2-dev.1, too old to build with Railpack. Run `zekno server updat
e prod-1`, then run `zekno deploy` again. Nothing was signed.
```

Rows compared: 3 the same, 9 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Railpack found a Node app  Node 22.12.0, npm
+ Sends 3 files, 1 MB to prod-1.
+ Left out by zekno: zekno.app.json, zekno.json.
+ web is built with Railpack 1.2.3.
+ The build of web reads API_URL and PORT.
+ Railpack's plan for web: language Node 22.12.0, with npm; start npm run start; images railpack-build
+ er and railpack-runtime, pinned by this zekno.
+ Run `zekno settings plan` to read the whole plan.
+ web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
```

Rows compared with BuildRailpackStops, panel 9: 2 the same, 1 differ. Not compared: 10 rows of the program above the board's frame and 0 below it; 16 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) as `railpack-runner-step-one`: I7 and the summary's sentences come first, then F2, in the board's words.
- (b) BuildRailpackStops' prompt pipes standard output only (`| cat`); the walk's pipes both.

## BuildSettings, step 2

`zekno settings` for a service built with Railpack (G10), a builder that is not one and a Railpack build with no network (G20, G21), and `zekno settings compose` (G22's note for a Railpack build, which BuildNewLinesLater's panel 14 draws too; T255). Panels 24 and 25, `zekno settings plan`, are compared in `railpack-settings-plan` and `railpack-plan-dockerfile`; panel 26, the help, in `settings-help`.

### `railpack-settings`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no Dockerfile, `web` built with Railpack by its settings, linked to shop on prod-1; `zekno settings` (G10).
- Command: `zekno settings`, exit status 0
- Compared with: BuildSettings, panel 21 (New · The builder Railpack (G10) · STEP 2)

```text
$ zekno settings
  shop  from zekno.app.json

  web
  Build         builder   Railpack
  Networking    port      3000, not published
  Variables     plain     API_URL=https://api.shop.example.com
```

Rows compared: 6 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
-   Source        root      .
```

Differences from the board:

- (b) the walk's settings file names no `root`, so no Source row is drawn, and it holds the plain variable API_URL, so a Variables row is; the Build row is the board's.

### `railpack-set-builder`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no Dockerfile, `web` built with Railpack by its settings, linked to shop on prod-1; `zekno settings set web.builder docker` (G20).
- Command: `zekno settings set web.builder docker`, exit status 2
- Compared with: BuildSettings, panel 22 (Changed · The builder sentence, and a Railpack build with no network (G20, G21) · STEP 2), its command 1

```text
$ zekno settings set web.builder docker
✖ That is not a builder.
  Use dockerfile or railpack.
```

Rows compared: 3 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `railpack-set-network`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no Dockerfile, `web` built with Railpack by its settings, linked to shop on prod-1; `zekno settings set web.build-network none` (G21).
- Command: `zekno settings set web.build-network none`, exit status 2
- Compared with: BuildSettings, panel 22 (Changed · The builder sentence, and a Railpack build with no network (G20, G21) · STEP 2), its command 2

```text
$ zekno settings set web.build-network none
✖ That change cannot be written.
  web, build.network: a Railpack build downloads its tools, so it needs the internet.
```

Rows compared: 3 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 4 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `railpack-compose`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no Dockerfile, `web` built with Railpack by its settings, linked to shop on prod-1; `zekno settings compose` (G22's note for a Railpack build).
- Command: `zekno settings compose`, exit status 0
- Compared with: BuildSettings, panel 23 (New · zekno settings compose, a Railpack build (G22) · STEP 2)
- Also compared with: BuildNewLinesLater, panel 14 (New · G22 · settings compose, a Railpack build · STEP 2)

```text
$ zekno settings compose
services:
  "web":
    image: "zekno.invalid/shop:<made at deploy>"
    pull_policy: "never"
    expose: ["3000"]
    environment:
      "API_URL": "https://api.shop.example.com"
      "PORT": "3000"

  web's image name is made at deploy, from Railpack's plan.
```

Rows compared: 7 the same, 4 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+     expose: ["3000"]
+     environment:
+       "API_URL": "https://api.shop.example.com"
+       "PORT": "3000"
```

Rows compared with BuildNewLinesLater, panel 14: 7 the same, 4 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+     expose: ["3000"]
+     environment:
+       "API_URL": "https://api.shop.example.com"
+       "PORT": "3000"
```

Differences from the board:

- (b) the walk's settings give web a port and a plain variable, so `expose` and `environment` are drawn; the image's name, `pull_policy` and G22's note are the board's, on both boards.

## BuildStatus, step 2

`zekno status` of an app built with Railpack (G31), and `zekno doctor` on a machine that holds Railpack and mise, holds a changed copy, or holds none (G40; panels 16 to 18).

### `railpack-status`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no Dockerfile, `web` built with Railpack by its settings, linked to shop on prod-1; shop deployed once at a terminal, yes at B24, deploy 1, web running as Docker says; `zekno status` (G31).
- Command: `zekno status`, exit status 0
- Compared with: BuildStatus, panel 16 (New · zekno status, a Railpack build (G31) · STEP 2)

```text
$ zekno status
prod-1 ● reachable team list v2
shop  deploy 1  ● running
  web  built today 17:48 with Railpack 1.2.3
  prod-1 says: image 7f7509184f3d, Docker 29.8.2 with BuildKit 0.31.1, base
  busybox:1.36.1@sha256:73aa…1662, built by Railpack's image sha256:3333…
```

Rows compared: 2 the same, 6 differ. Not compared: 0 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

```diff
-   Using prod-1, your only server.
- shop  deploy 7  ● running
-   web  built today 10:28 with Railpack 0.43.1
-   prod-1 says: … built by Railpack's image sha256:1f0b…
- shop/DATABASE_URL  version 1
- shop/SESSION_KEY   version 1
```

Differences from the board:

- (b) Railpack's version is the stand-in pin's, 1.2.3, where the board says 0.43.1.
- (b) deploy numbers, times and image keys are the walk's (deploy 1 where the board says 7, `today` at the hour of the drawing).
- (b) the board's first row, `Using prod-1, your only server.`, is not drawn, as in `status-built` of step 1, drawn in a folder linked to shop on prod-1.
- (b) `prod-1 says:` names what the stand-in's record holds (its image, Docker 29.8.2 with BuildKit 0.31.1, the base busybox) before `built by Railpack's image`, where the board shortens it to `…`; the digest is the stand-in pin's.
- (b) the walk's shop has no secrets, so no secret rows are drawn.

### `railpack-doctor`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no Dockerfile, `web` built with Railpack by its settings, linked to shop on prod-1; shop deployed once, deploy 1; `zekno doctor`, the disk about 133 GB free: this machine holds Railpack and mise (G40).
- Command: `zekno doctor`, exit status 0
- Compared with: BuildStatus, panel 18 (New · zekno doctor, this machine holds Railpack (G40) · STEP 2)

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.2
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable
✔ Railpack       1.2.3, checksum verified
✔ mise           2026.11.12, checksum verified

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.2
✔ Builds         Docker 29.8.2 with its build plugin, x86-64
✔ Build disk     6 GB in built images and build cache
✔ Memory         4 GB
✔ Disk           133 GB free

  No problems, no warnings.
```

Rows compared: 16 the same, 5 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ zekno          0.1.0, installs runner 0.1.2-dev.2
- ✔ zekno          0.1.2-dev.2, installs runner 0.1.2-dev.2
+ ✔ Railpack       1.2.3, checksum verified
+ ✔ mise           2026.11.12, checksum verified
- ✔ Railpack       0.43.1, checksum verified
```

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.2.
- (b) Railpack's version is the stand-in pin's, 1.2.3, where the board says 0.43.1.
- (b) mise has a row beside Railpack's, G40 of 2026-12-01 (pick 1); the board draws the approved G40, Railpack's row alone.

### `railpack-doctor-changed`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no Dockerfile, `web` built with Railpack by its settings, linked to shop on prod-1; shop deployed once, deploy 1; then the kept `railpack` written over on disk; `zekno doctor` (G40, changed).
- Command: `zekno doctor`, exit status 0
- Compared with: BuildStatus, panel 17 (New · The Railpack line, changed or not fetched (G40) · STEP 2)

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.2
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable
! Railpack       1.2.3 changed since it was fetched
                 zekno fetches it again at the next deploy that needs it
✔ mise           2026.11.12, checksum verified

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.2
✔ Builds         Docker 29.8.2 with its build plugin, x86-64
✔ Build disk     6 GB in built images and build cache
✔ Memory         4 GB
✔ Disk           133 GB free

  No problems, 1 warning.
```

Rows compared: 2 the same, 4 differ. Not compared: 7 rows of the program above the board's frame and 10 below it; 0 rows of the board's other commands or frames.

```diff
- ! Railpack       0.43.1 changed since it was fetched
+ ✔ mise           2026.11.12, checksum verified
- – Railpack       not fetched on this machine
-                  zekno fetches it at the first deploy that needs it
```

Differences from the board:

- (b) Railpack's version is the stand-in pin's, 1.2.3, where the board says 0.43.1.
- (b) mise has a row beside Railpack's, G40 of 2026-12-01 (pick 1); the board draws the approved G40, Railpack's row alone.
- (b) the board's panel draws two rows of two lines, changed and not fetched; this scene draws the first, in the board's words, in the whole report.

### `railpack-doctor-not-fetched`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder with no Dockerfile, `web` built with Railpack by its settings, linked to shop on prod-1; nothing deployed and neither program fetched on this machine; `zekno doctor --builds`, since without `--builds` the two rows are left out until Railpack is fetched (G40, not fetched).
- Command: `zekno doctor --builds`, exit status 0
- Compared with: BuildStatus, panel 17 (New · The Railpack line, changed or not fetched (G40) · STEP 2)

```text
$ zekno doctor --builds
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.2
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable
–  Railpack      not fetched on this machine
                 zekno fetches it at the first deploy that needs it
–  mise          not fetched on this machine
                 zekno fetches it at the first deploy that needs it

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.2
✔ Builds         Docker 29.8.2 with its build plugin, x86-64
✔ Image store    containerd, which Railpack builds need
✔ Build disk     6 GB in built images and build cache
✔ Memory         4 GB
✔ Disk           133 GB free

  No problems, no warnings.
```

Rows compared: 1 the same, 4 differ. Not compared: 20 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
- ! Railpack       0.43.1 changed since it was fetched
-                  zekno fetches it again at the next deploy that needs it
- – Railpack       not fetched on this machine
-                  zekno fetches it at the first deploy that needs it
```

Differences from the board:

- (b) mise has a row beside Railpack's, G40 of 2026-12-01 (pick 1); the board draws the approved G40, Railpack's row alone.
- (b) as `railpack-doctor-changed`, for the second row. It is drawn with `--builds`: without it the rows are left out until this machine has fetched Railpack (G40 of 2026-12-01).
- (c) the mark `–` is followed by two spaces, as today's rows not checked are (`doctor-no-plugin`); the board draws one.
- (c) with `--builds` and Docker 29.8.2 the report has the row `✔ Image store    containerd, which Railpack builds need` (G50 of 2026-12-01), which no panel of this board draws.

## BuildAppScreens, step 2

`d` in a folder with no Dockerfile and no settings file (J10), and the Builder question of the settings screen (J18; panels 17 and 18).

### `railpack-app-d`

- How: the app at 100 by 30 in shop's folder with no Dockerfile, no Compose file and no settings file, on a machine with prod-1 added; `d` on Home, the window once the app answered (J10).
- Command: `zekno`, exit status 0
- Compared with: BuildAppScreens, panel 17 (Changed · J10 · d in a folder with no Dockerfile · STEP 2)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  Ada's team            team list v2  pre-alpha, unaudited

 ╭──────────────────────╮ ╭──────────────────────────────────────────╮ ╭──────────────────────────╮
 │ Servers              │ │ Apps on prod-1                         0 │ │                          │
 │                      │ │                                          │ │                          │
 │ ❯ prod-1           ● │ │ Nothing deployed to prod-1 from this     │ │ No app selected.         │
 │   deploy@203.0.113.7 │ │ machine yet.                             │ │                          │
 │   + add a server     │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 │                      │ │                                          │ │                          │
 ╰──────────────────────╯ ╰──────────────────────────────────────────╯ ╰──────────────────────────╯

 ✖ This folder has no settings file.
   Run zekno deploy here once to set it up.

 ↑↓ move  ←→ pane  enter open  a add  ? help  q quit
```

Rows compared: 5 the same, 24 differ. Not compared: 3 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
-  ╰───────────────────────────────────────────────────────────╯ ╰──────────────────────────────────╯
+  ╭──────────────────────╮ ╭──────────────────────────────────────────╮ ╭──────────────────────────╮
+  │ Servers              │ │ Apps on prod-1                         0 │ │                          │
+  │                      │ │                                          │ │                          │
+  │ ❯ prod-1           ● │ │ Nothing deployed to prod-1 from this     │ │ No app selected.         │
+  │   deploy@203.0.113.7 │ │ machine yet.                             │ │                          │
+  │   + add a server     │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  │                      │ │                                          │ │                          │
+  ╰──────────────────────╯ ╰──────────────────────────────────────────╯ ╰──────────────────────────╯
-  d deploy  r roll back to selected  l logs  s set secret  x remove secret  e settings  tab pane
-  esc back
```

Differences from the board:

- (b) the board draws J10 over shop's app screen; the walk's machine has nothing deployed, so it is over Home, with Home's keys in the last row. J10's words are the board's.

### `railpack-app-builder`

- How: the app at 100 by 30 in the same folder, `web` built with Railpack by its settings, deployed once, deploy 1; shop's screen, `e` for its settings, down to web's `builder` row, Enter: the Builder question (J18).
- Command: `zekno`, exit status 0
- Compared with: BuildAppScreens, panel 18 (New · J18 · the Builder question · STEP 2)

```text
 ▀▀▀█ ▄▀▀▄ █ ▄▀ █▀▀▄ ▄▀▀▄      █ ▄▀▀▄ █   █
 ▄▀▀  █▀▀▀ █▀▄  █  █ █  █   ▄▀▀█ █▀▀▀  █ █
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › settings            ● running deploy 1

 ╭────────────────────────────────────────────────────────────────────────────────────────────────╮
 │ web                                                                             zekno.app.json │
 │ Build                                                                                          │
 │ ❯ builder     Railpack                                                                         │
 │   time limit  30 minutes                                                                       │
 │   network     internet                                                                         │
 │   secrets     none                                                                             │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │                                                                                                │
 │ ╭────────────────────────────────────────────────────────────────────────────────────────────╮ │
 │ │ Change a setting  web · builder                                                            │ │
 │ │ ? Builder › railpack                                                                       │ │
 │ ╰────────────────────────────────────────────────────────────────────────────────────────────╯ │
 ╰────────────────────────────────────────────────────────────────────────────────────────────────╯


 enter next  esc back
```

Rows compared: 1 the same, 7 differ. Not compared: 28 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
-    ╭────────────────────────────────────────────────────────────────────────────────────────────╮
-    │ Change a setting  web · builder                                                            │
-    │ ? Builder                                                                                  │
-    │   ❯ Dockerfile                                                                             │
-    │     Railpack                                                                               │
-    ╰────────────────────────────────────────────────────────────────────────────────────────────╯
-  ↑↓ move  enter choose  esc back
```

Differences from the board:

- (a), not fixed here: the board draws the Builder question as a list of two, `Dockerfile` and `Railpack`, with `↑↓ move  enter choose  esc back`; the program asks it as it asks every row of the Build section, a field to type in, filled with the value the file holds (`railpack`), with `enter next  esc back`. No new words are needed for the list; for the maintainer to say which is right.
- (b) the board's frame is the question's panel alone; the scene draws the whole window. The field's cursor, which Ink draws in reverse, is drawn plain.
