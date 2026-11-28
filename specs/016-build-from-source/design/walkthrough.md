# Feature 016, step 1: the walkthrough (T185, T186), captured from the real program

Drawn by `driver.ts` (one scene per process) and `walk.ts`, both in this folder, with the scenes in `walk/`, run with `bun --no-env-file walk.ts` from this folder. Each scene ran with `FORCE_COLOR=3`, `TZ=UTC`, `NO_COLOR` unset and a temporary folder of its own as `TMPDIR`, removed after it. The imports are relative paths into `apps/cli`, so nothing here names this machine.

Every single-command scene is `run` of `apps/cli/src/cli/cli.ts` with `inkUi` on the stand-in terminal of `apps/cli/test/support/terminal.ts` (100 columns, interactive), or with `plainUi` for no terminal; every app scene is the app's store, effects and `AppView` as `apps/cli/test/screens/scene/app.ts` opens them (100 by 30). The world is the docs' example world (`apps/cli/test/screens/scene/server.ts`): the stand-in server `prod-1` at `deploy@203.0.113.7`, reached over its stand-in `ssh`, whose release is this repository's runner, with the runner's stand-in for Docker (`apps/runner/test/support/docker/`), which builds; the runner's work folders for builds in a temporary folder. shop is built from source as `apps/cli/test/screens/scene/build.ts` writes it, with lines.md's example values: `web` on port 3000 and `worker`, one build with `Dockerfile` (`FROM node:22-slim`, `ARG API_URL`, `EXPOSE 3000`, `RUN npm ci` on line 9), 1,204 files and 18 MB sent (src 9 MB, public 6 MB, prisma 1 MB), `node_modules` and `.next` left out by `.dockerignore`, `.git`, `.env` and `.env.local` by zekno; `DATABASE_URL` and `SESSION_KEY` set; the stand-in Docker says Docker Engine 29.8.2 on x86-64 with 4 GB of memory. Keys in `memoryKeyStore()`, profiles in temporary folders. No real server, network, Docker, keychain or `~/.zekno`.

Arrangements that are the walk's own: the runner's number set in its `state.json` as deploys from elsewhere would leave it (014's `setNumber`), so shop runs deploy 6 and the next is 7, as the boards say; a deploy with no terminal first, so that state exists, and the code changed between deploys so each builds; the stand-in for Docker told how a build ends (`nextBuilds`), and the runner's answers rewritten or answered in its place by `apps/cli/test/support/build-session.ts` where a scene says so.

Conventions, as 015's walkthrough: the first row is the typed command, dim whole, where the boards draw only `$ ` dim; it is compared by its text. With no terminal, standard error comes first, then standard output, each line cut every 100 columns as the boards draw them. Trailing empty rows are left out. Rows are compared by their text, the spinner drawn as the boards draw it (`⠹`); the looks are in `walk/built.json`, and a difference of looks is named only where it was seen. A board's frame often starts at the panel or ends before the result: the rows above or below it are counted, not compared. In each `diff` block, `-` is a row only the board has, `+` a row only the program has.

Classes of a difference: (a) the program is wrong, fixed with a test that fails first; (b) the board shows what the program cannot know, or a value the walk did not set; (c) a state the program shows that no board covers. (b) and (c) are for the maintainer.

Rows of lines.md's section "Written after the approval of 2026-11-27" (A5's lines, A5a, A14's form with no `Dockerfile`, B15, B26's `.git` form, B30, C7's long path, C19's `.git` form, C21a to C21c, R12a, D14, D19, D20, E15a, E20, F4a, G20's `zekno.invalid` form, G22's notes, G25's `.dockerignore` form, G26's `logs` line, G30's restart, G34a, G39a, G43 and G44 found before signing) are skipped on the boards of T185 and drawn under BuildNewLines (T186). A draft of 2026-11-28 (lines.md, "Written on 2026-11-28") is in no scene.

No row of any capture holds a path, user name or host name of this machine: walk.ts refuses a scene whose rows hold its temporary folder, `/private/`, `/var/folders`, a `/Users/` other than the boards' `/Users/ada`, or this machine's user or host name, and with no terminal the walk's home is shown as the boards' `/Users/ada`.

Not drawn, each for the reason given, and listed for the maintainer: B12 (a folder of 184 MB); C2 (61,240 files); C3 and C4 (with a `.dockerignore` of `*` zekno still sends the Dockerfile and the `.dockerignore` and deploys, so C4 could not be reached; C3 likewise); C6 (a file changed while it is read); C21b (it names the person's home folder, a path of this machine); D3 (a second round of pieces); D14 and D20 (the upload is over before a Ctrl-C can reach it; a rewritten `pack_missing` makes the runner start the deploy first); D16 (a connection dropped during the build); D19, E15 and E15a (another app's build that holds the server while shop waits); E7 (the stand-in for Docker has no failure for a file the Dockerfile copies and zekno left out); E13 (a team list taken during the build); F7 to F10 (zekno 0.1.1 itself); F11; G36 and the Runner line of F14 (`zekno doctor` against runner 0.1.1); G43 and G44 found by the runner; J8 past one minute; J12 for B26; J17 to J19 (changes made on the settings screen); BuildRunner's panels 13 to 15, 17, 19 and 21, the kept lines of 015 and zekno 0.1.1. "Today's" panels are compared only where a scene draws them anyway.

Drawn against: ae608c5 docs(016): the night's records, the board of 2026-11-28 and its drafts, with changes in apps/ or packages/ not committed yet.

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
            .git (zekno's own rule)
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

✔ shop is live on prod-1 in 1.4s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 28 the same, 11 differ. Not compared: 0 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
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
            .git (zekno's own rule)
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

✔ shop is live on prod-1 in 1.0s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 24 the same, 6 differ. Not compared: 0 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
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
            .git (zekno's own rule)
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

✔ shop is live on prod-1 in 1.7s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 7 the same, 5 differ. Not compared: 0 rows of the program above the board's frame and 34 below it; 0 rows of the board's other commands or frames.

```diff
+   files     1,205 files, 18 MB
-   files     1,204 files, 18 MB
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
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
            .git (zekno's own rule)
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

✔ shop is live on prod-1 in 1.1s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 24 the same, 6 differ. Not compared: 0 rows of the program above the board's frame and 4 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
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
            .git (zekno's own rule)
            .env, .env.local (they look like they hold secrets)
  builds    web and worker, one build with Dockerfile
  reads     API_URL (a plain variable)
! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
  To pin it, write node:22-slim@sha256:<digest> in its FROM line.
! The build of web is not given HTTP_PROXY: the builder would read that name as a setting of its
  own.
! The build of web is not given DOCKER_HOST: zekno reserves that name for itself.
! The build of web is not given SESSION_KEY: it is a secret of shop, and a secret never reaches a
  build through ARG.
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

✔ shop is live on prod-1 in 1.1s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 7 the same, 5 differ. Not compared: 9 rows of the program above the board's frame and 24 below it; 0 rows of the board's other commands or frames.

```diff
- ! This deploy sends 184 MB. Largest: public 120 MB, data 40 MB. To send less, list what the build
-   does not need in .dockerignore.
- ! This folder has changes that are not committed yet. They are sent and built too.
- ! prod-1 ignores the # syntax= line of web's Dockerfile. It reads the file with the Dockerfile
-   version built into its Docker.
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
            .git (zekno's own rule)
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

✔ shop is live on prod-1 in 1.7s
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
            .git (zekno's own rule)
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

Rows compared: 7 the same, 13 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+   files     1,203 files, 18 MB
-   files     1,204 files, 18 MB
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
+             .env, .env.local, certs/server.key (they look like they hold secrets)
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
            .git (zekno's own rule)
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
            .git (zekno's own rule)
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
  files      1,204 files, 18 MB
  largest    src 9 MB, public 6 MB, prisma 1 MB
  left out   .next, node_modules (.dockerignore)
             .git (zekno's own rule)
             .env, .env.local (they look like they hold secrets)
  also sent  certs/server.key (zekno.app.json names it, and you agreed on this machine)
  .env was left out: it looks like it holds secrets. To give its values to the app, run zekno secret
  import .env.
  .env.local was left out: it looks like it holds secrets. To give its values to the app, run zekno
  secret import .env.local.
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files      1,203 files, 18 MB
  largest    src 9 MB, public 6 MB, prisma 1 MB
  left out   .next, node_modules (.dockerignore)
             .git (zekno's own rule)
             .env, .env.local, certs/server.key (they look like they hold secrets)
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

✔ shop is live on prod-1 in 1.4s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 7 the same, 4 differ. Not compared: 0 rows of the program above the board's frame and 37 below it; 0 rows of the board's other commands or frames.

```diff
+   left out   .next, node_modules (.dockerignore)
-   left out   node_modules, .next (.dockerignore)
-   builds     web and worker, one build with Dockerfile
-   reads      API_URL (a plain variable)
```

Differences from the board:

- (b) `left out` lists `.next, node_modules`, where the board draws the example's `node_modules, .next`: the program sorts the names it lists, and no row of lines.md says the order.

### `summary-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; API_URL changed since.
- Command: `zekno deploy 2>&1 | cat`, exit status 0
- Compared with: BuildSummary, panel 17 (New · no terminal: the same facts as sentences)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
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

Rows compared: 11 the same, 5 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
+ Left out by .dockerignore: .next, node_modules.
- Left out by .dockerignore: node_modules, .next.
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
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
web is built once, with Dockerfile.
worker is built once, with docker/worker.Dockerfile.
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

Rows compared: 8 the same, 15 differ. Not compared: 2 rows of the program above the board's frame and 7 below it; 0 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
- Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
+ Left out by .dockerignore: .next, node_modules.
- Left out by .dockerignore: node_modules, .next.
+ web is built once, with Dockerfile.
+ worker is built once, with docker/worker.Dockerfile.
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
- (c) for two builds the program says `web is built once, with Dockerfile.` and `worker is built once, with docker/worker.Dockerfile.`; B29 gives only the form for services that share a build. For the maintainer.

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
Left out by zekno: .git; .env, .env.local and certs/server.key, which look like they hold secrets.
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

Rows compared: 0 the same, 0 differ. Not compared: 15 rows of the program above the board's frame and 0 below it; 18 rows of the board's other commands or frames.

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
✖ zekno.app.json builds web with Railpack, which this version of zekno does not know.
  Update zekno to use it.
```

Rows compared: 3 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 3 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `fault-railpack-plain`

- How: `run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; shop runs deploy 6; web's build.builder `railpack`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildSettingsFaults, panel 6 (New · F5 · a settings file that names Railpack, read by a zekno of step 1)

```text
$ zekno deploy 2>&1 | cat
zekno.app.json builds web with Railpack, which this version of zekno does not know. Update zekno to
use it.
```

Rows compared: 2 the same, 1 differ. Not compared: 1 rows of the program above the board's frame and 0 below it; 3 rows of the board's other commands or frames.

```diff
- $ zekno deploy | cat
```

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.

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
            .git (zekno's own rule)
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

Rows compared: 29 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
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
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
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

Rows compared: 14 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Left out by .dockerignore: .next, node_modules.
- Left out by .dockerignore: node_modules, .next.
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
            .git (zekno's own rule)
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
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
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

Rows compared: 2 the same, 2 differ. Not compared: 13 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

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
            .git (zekno's own rule)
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
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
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

Rows compared: 2 the same, 2 differ. Not compared: 13 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
- The server's Docker is older than 29.5, too old to build. Nothing of this deploy ran. Update Docker
- on that server; zekno doctor shows its version.
```

Differences from the board:

- (b) the program's lines are the same; the board's frame draws other commands of the panel, not compared.

### `runner-low-disk`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"low_disk","disk":{"free":1400000000,"floor":2000000000}}`.
- Command: `zekno deploy`, exit status 1
- Compared with: BuildRunner, panel 3 (New · the runner's new refusals)

```text
$ zekno deploy
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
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

✖ prod-1 has 1.4 GB of free disk, below the 2 GB a build needs.
  Nothing of this deploy ran. Free some space on prod-1, then run zekno deploy again.
```

Rows compared: 0 the same, 0 differ. Not compared: 30 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- (b) this panel draws its rows in a form walk.ts does not read; compared by eye, the words are the board's.

### `runner-low-disk-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; the runner's answer to `deploy` given in its place: `{"outcome":"refused","reason":"low_disk","disk":{"free":1400000000,"floor":2000000000}}`.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 5 (New · R14, with no terminal)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
prod-1 has 1.4 GB of free disk, below the 2 GB a build needs. Nothing of this deploy ran. Free some
space on prod-1, then run zekno deploy again.
```

Rows compared: 2 the same, 0 differ. Not compared: 13 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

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
            .git (zekno's own rule)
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
+             .git (zekno's own rule)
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
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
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

Rows compared: 3 the same, 12 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
+ Left out by .dockerignore: .next, node_modules.
+ Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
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
            .git (zekno's own rule)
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
+             .git (zekno's own rule)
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
- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`.

### `runner-docker-known-old-plain`

- How: `run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since; prod-1's Docker says 28.5.0.
- Command: `zekno deploy 2>&1 | cat`, exit status 1
- Compared with: BuildRunner, panel 10 (New · the same, with no terminal)

```text
$ zekno deploy 2>&1 | cat
Sends 1,204 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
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

Rows compared: 1 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 14 below it; 0 rows of the board's other commands or frames.

```diff
- prod-1 runs Docker 28.5, and building needs Docker 29.5 or newer. Update Docker on prod-1, then run
- `zekno deploy` again. Nothing was signed.
```

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`.

### `runner-status-old`

- How: `run` of the CLI at the stand-in terminal, in shop's folder; shop runs deploy 6; the runner's answer to `version` given in its place: 0.1.1, protocol 5; `zekno status`.
- Command: `zekno status`, exit status 0
- Compared with: BuildRunner, panel 16 (Kept · zekno status meets runner 0.1.1)

```text
$ zekno status
! The runner on prod-1 is version 0.1.1, older than this zekno's 0.1.2-dev.1. Deploys still work.
  Some of what this zekno does needs the newer runner: run `zekno server update prod-1`. This zekno
  carries a development release.
prod-1 ● reachable team list v2
shop  deploy 6  ● stopped
shop/DATABASE_URL  version 1
shop/SESSION_KEY   version 1
```

Rows compared: 7 the same, 3 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
-   Using prod-1, your only server.
+ shop  deploy 6  ● stopped
- shop  deploy 6  ● running
```

Differences from the board:

- (b) `● stopped`: the stand-in's `ps` was not told the services run in this scene. The board's `Using prod-1, your only server.` is not said, since the folder is linked to prod-1.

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
            .git (zekno's own rule)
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
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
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

Rows compared: 1 the same, 0 differ. Not compared: 13 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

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
            .git (zekno's own rule)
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

Rows compared: 27 the same, 3 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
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
            .git (zekno's own rule)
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
            .git (zekno's own rule)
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
            .git (zekno's own rule)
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

✔ shop is live on prod-1 in 0.5s
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 14 the same, 2 differ. Not compared: 17 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ shop is live on prod-1 in 0.5s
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
  files     1,201 files, 18 MB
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
  Team code    0TWQ-1921-4WBW-E5T2-FVHA
  Identifies your team. A server checks it before it agrees to obey your team.

? Where is the server? › deploy@203.0.113.7
? A name for it › prod-1
✔ Connected over SSH
✔ Docker with Compose found
✔ Runner installed  1 MB, checksum verified
✔ Added prod-1 to the signed team list
  Server code  YJHJ-P0WK-5Q7N-EADK-Q29K
  Identifies this server's key. Teammates compare it before they trust the server.
  You reached this server over SSH, so its identity rests on SSH's host verification.

? Name for this app › shop
? Remember this folder? It writes zekno.json, so it always deploys shop to prod-1. (y/N) yes
Sends this folder to prod-1  sealed, so only prod-1 can open it
  files     1,204 files, 18 MB
  largest   src 9 MB, public 6 MB, prisma 1 MB
  left out  .next, node_modules (.dockerignore)
            .git (zekno's own rule)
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

✔ shop is live on prod-1 in 1.3s
  zekno logs to watch it, zekno rollback to undo
  web listens on port 3000, but nothing outside prod-1 can reach it yet. Give it a domain with zekno
  domain add <domain>, then run zekno deploy again.
```

Rows compared: 14 the same, 2 differ. Not compared: 62 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ shop is live on prod-1 in 1.3s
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
Sends 1,203 files, 18 MB to prod-1. Largest: src 9 MB, public 6 MB, prisma 1 MB.
Left out by .dockerignore: .next, node_modules.
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
web is built once, with Dockerfile.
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
            .git (zekno's own rule)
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

✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started

✔ shop is live on prod-1 in 1.6s
✔ https://shop.example.com is live  certificate until 17 Feb 2027
  zekno logs to watch it, zekno rollback to undo
```

Rows compared: 13 the same, 6 differ. Not compared: 18 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ Checked  ✔ Signed  ✔ Sent  ✔ Built  ✔ Started
- ✔ Checked  ✔ Signed  ✔ Sent  ✔ Reused  ✔ Started
+ ✔ shop is live on prod-1 in 1.6s
-   web  reused the build of deploy 6, nothing sent
- 
- ✔ shop is live on prod-1 in 4.2s
```

Differences from the board:

- (c) the deploy built web again, where the board says every build is reused once a domain is given: `zekno domain add` changes zekno.app.json, and the build's key depends on the folder sent, which holds zekno.app.json. For the maintainer: whether the settings file is meant to be in the folder sent.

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
            .git (zekno's own rule)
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
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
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

Rows compared: 13 the same, 5 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ Left out by .dockerignore: .next, node_modules.
- Left out by .dockerignore: node_modules, .next.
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

✔ shop is live on prod-1 in 0.4s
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
+ ✔ shop is live on prod-1 in 0.4s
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
            .git (zekno's own rule)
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

Rows compared: 36 the same, 81 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+   left out  .next, node_modules (.dockerignore)
-   left out  node_modules, .next (.dockerignore)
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
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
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

Rows compared: 1 the same, 16 differ. Not compared: 13 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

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
            .git (zekno's own rule)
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
            .git (zekno's own rule)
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
            .git (zekno's own rule)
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
│ #7 0.201 still building 1                                    │
│ #7 0.403 still building 2                                    │
│ #7 0.605 still building 3                                    │
│ #7 0.807 still building 4                                    │
│ #7 1.007 still building 5                                    │
│ #7 1.210 still building 6                                    │
│ #7 1.412 still building 7                                    │
│ #7 1.614 still building 8                                    │
│ #7 1.816 still building 9                                    │
│ #7 2.018 still building 10                                   │
│ #7 2.221 still building 11                                   │
│ #7 2.423 still building 12                                   │
│ #7 2.625 still building 13                                   │
│ #7 2.827 still building 14                                   │
│ #7 3.029 still building 15                                   │
│ #7 3.231 still building 16                                   │
│ #7 3.433 still building 17                                   │
│ #7 3.635 still building 18                                   │
│ #7 3.837 still building 19                                   │
│ #7 4.037 still building 20                                   │
│ #7 4.238 still building 21                                   │
│ #7 4.440 still building 22                                   │
│ #7 4.642 still building 23                                   │
│ #7 CANCELED                                                  │
╰──────────────────────────────────────────────────────────────╯

Raise the limit with zekno settings set web.build-timeout <seconds>, up to 7200, or make the build
faster.
```

Rows compared: 6 the same, 50 differ. Not compared: 26 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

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
+ │ #7 0.201 still building 1                                    │
+ │ #7 0.403 still building 2                                    │
+ │ #7 0.605 still building 3                                    │
+ │ #7 0.807 still building 4                                    │
+ │ #7 1.007 still building 5                                    │
+ │ #7 1.210 still building 6                                    │
+ │ #7 1.412 still building 7                                    │
+ │ #7 1.614 still building 8                                    │
+ │ #7 1.816 still building 9                                    │
+ │ #7 2.018 still building 10                                   │
+ │ #7 2.221 still building 11                                   │
+ │ #7 2.423 still building 12                                   │
+ │ #7 2.625 still building 13                                   │
+ │ #7 2.827 still building 14                                   │
+ │ #7 3.029 still building 15                                   │
+ │ #7 3.231 still building 16                                   │
+ │ #7 3.433 still building 17                                   │
+ │ #7 3.635 still building 18                                   │
+ │ #7 3.837 still building 19                                   │
+ │ #7 4.037 still building 20                                   │
+ │ #7 4.238 still building 21                                   │
+ │ #7 4.440 still building 22                                   │
+ │ #7 4.642 still building 23                                   │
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
            .git (zekno's own rule)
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

✖ The build of web was stopped on prod-1: free disk fell below 2 GB. shop still runs deploy 6.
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
- The build of web was stopped on prod-1: free disk fell below 2 GB. shop still runs deploy 6. Free so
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
            .git (zekno's own rule)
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
│ #8 exporting manifest sha256:01bc3e4e9b8e2fc367e2cf92e1eb635 │
│ e63c7b69f97fcbf2dee62e3c160b73093 done                       │
│ #8 exporting config sha256:d87b3343e578a1685105474721fbd0989 │
│ e66628fd566c95b90b26413deea0a18 done                         │
│ #8 naming to zekno.invalid/shop:eacd7b69472b93ee081bd919219a │
│ 1f1d5ce897d4592b1638841ec52f52480347 done                    │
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
+ │ #8 exporting manifest sha256:01bc3e4e9b8e2fc367e2cf92e1eb635 │
+ │ e63c7b69f97fcbf2dee62e3c160b73093 done                       │
+ │ #8 exporting config sha256:d87b3343e578a1685105474721fbd0989 │
+ │ e66628fd566c95b90b26413deea0a18 done                         │
+ │ #8 naming to zekno.invalid/shop:eacd7b69472b93ee081bd919219a │
+ │ 1f1d5ce897d4592b1638841ec52f52480347 done                    │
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
            .git (zekno's own rule)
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
│ #8 exporting manifest sha256:c13b922be301316f74486f79a7f979c │
│ 2c776600410b8302ac30474f7b5c7495f done                       │
│ #8 exporting config sha256:57c5e76cdee9bba666a9e79a8206dc570 │
│ 667c029a0f1f65cd7ebcadd875a91b2 done                         │
│ #8 naming to zekno.invalid/shop:14f41b741c7af01a2a59596bc47d │
│ 2110df60485d69422e5e35f033d3001c75f7 done                    │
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
+ │ #8 exporting manifest sha256:c13b922be301316f74486f79a7f979c │
+ │ 2c776600410b8302ac30474f7b5c7495f done                       │
+ │ #8 exporting config sha256:57c5e76cdee9bba666a9e79a8206dc570 │
+ │ 667c029a0f1f65cd7ebcadd875a91b2 done                         │
+ │ #8 naming to zekno.invalid/shop:14f41b741c7af01a2a59596bc47d │
+ │ 2110df60485d69422e5e35f033d3001c75f7 done                    │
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
Left out by zekno: .git; .env and .env.local, which look like they hold secrets.
web and worker are built once, with Dockerfile.
The build of web reads API_URL.
The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any time.
To pin it, write node:22-slim@sha256:<digest> in its FROM line.
.env was left out: it looks like it holds secrets. To give its values to the app, run `zekno secret
import .env`.
.env.local was left out: it looks like it holds secrets. To give its values to the app, run `zekno s
ecret import .env.local`.
web is given PORT=3000, to match its port. To change both, run `zekno settings set web.port <port>`.
{"outcome":"build_failed","app":"shop","sequence":7,"build":{"key":"9027f834173f1d8d7e1fbf8a10fa59c6
55d8e950b3cf27b90fa03a939fe43fbb","reason":"step_failed"},"server":"prod-1"}
```

Rows compared: 0 the same, 0 differ. Not compared: 15 rows of the program above the board's frame and 0 below it; 3 rows of the board's other commands or frames.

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
  The settings are image, root, builder, dockerfile, stage, build-timeout, build-network, include,
  start, restart, memory, cpus, health, health-timeout, port, publish, domains, secrets,
  plain.<NAME> and volumes.<name>.
```

Rows compared: 5 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 9 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `settings-build-key`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web runs an image; `zekno settings set web.build dockerfile`.
- Command: `zekno settings set web.build dockerfile`, exit status 2
- Compared with: BuildSettings, panel 10 (Changed · The same three (G16, G18, G19))

```text
$ zekno settings set web.build dockerfile
✖ There is no such setting.
  The settings are image, root, builder, dockerfile, stage, build-timeout, build-network, include,
  start, restart, memory, cpus, health, health-timeout, port, publish, domains, secrets,
  plain.<NAME> and volumes.<name>.
```

Rows compared: 5 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 10 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

### `settings-not-builder`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.builder docker`.
- Command: `zekno settings set web.builder docker`, exit status 2
- Compared with: BuildSettings, panel 11 (New · Values not allowed (G20))

```text
$ zekno settings set web.builder docker
✖ That is not a builder.
  Use dockerfile.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

### `settings-railpack`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1; web built with Dockerfile; `zekno settings set web.builder railpack`.
- Command: `zekno settings set web.builder railpack`, exit status 2
- Compared with: BuildSettings, panel 11 (New · Values not allowed (G20))

```text
$ zekno settings set web.builder railpack
✖ This version of zekno does not know the builder railpack.
  Update zekno to use it.
```

Rows compared: 3 the same, 1 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 27 rows of the board's other commands or frames.

```diff
- 
```

Differences from the board:

- None: the words and the order are the board's.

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

Rows compared: 42 the same, 0 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- None: the words and the order are the board's.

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
  web  built today 17:29 with Dockerfile
  worker  built today 17:29 with Dockerfile
  prod-1 says: image 167b172e400c, Docker 29.8.2 with BuildKit 0.31.1, base
  busybox:1.36.1@sha256:73aa…1662
shop/DATABASE_URL  version 1
shop/SESSION_KEY   version 1
```

Rows compared: 4 the same, 10 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
-   Using prod-1, your only server.
+ shop  deploy 6  ● running
+   web  built today 17:29 with Dockerfile
+   worker  built today 17:29 with Dockerfile
+   prod-1 says: image 167b172e400c, Docker 29.8.2 with BuildKit 0.31.1, base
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
  web  built today 17:29 with Dockerfile
  worker  built today 17:29 with Dockerfile
  prod-1 says: image 1a5337b45296, Docker 29.8.2 with BuildKit 0.31.1, base
  busybox:1.36.1@sha256:73aa…1662
  deploy 7  ✖ build failed: out of memory
shop/DATABASE_URL  version 1
shop/SESSION_KEY   version 1
```

Rows compared: 5 the same, 15 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
-   Using prod-1, your only server.
+   web  built today 17:29 with Dockerfile
+   worker  built today 17:29 with Dockerfile
+   prod-1 says: image 1a5337b45296, Docker 29.8.2 with BuildKit 0.31.1, base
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
build	shop	web	6	built	dockerfile	2026-11-28T17:29:22.580Z	19c28860b393	29.8.2
build	shop	worker	6	built	dockerfile	2026-11-28T17:29:22.580Z	19c28860b393	29.8.2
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
✔ zekno          0.1.0, installs runner 0.1.2-dev.1
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.1
✔ Builds         Docker 29.8.2 with its build plugin, x86-64
✔ Build disk     6 GB in built images and build cache
✔ Memory         4 GB
✔ Disk           133 GB free

  No problems, no warnings.
```

Rows compared: 16 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ zekno          0.1.0, installs runner 0.1.2-dev.1
- ✔ zekno          0.1.2-dev.1, installs runner 0.1.2-dev.1
```

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`.

### `doctor-small`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6, built; prod-1 with 1 GB of memory and 1 GB of free disk; `zekno doctor`.
- Command: `zekno doctor`, exit status 0
- Compared with: BuildStatus, panel 7 (New · A small server (G38, G39))

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.1
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.1
✔ Builds         Docker 29.8.2 with its build plugin, x86-64
✔ Build disk     6 GB in built images and build cache
! Memory         1 GB, less than 2 GB
                 Give prod-1 more memory or swap space before it builds
! Disk           1 GB free
                 Free some space on prod-1 before the next deploy

  No problems, 2 warnings.
```

Rows compared: 16 the same, 6 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+ ✔ zekno          0.1.0, installs runner 0.1.2-dev.1
- ✔ zekno          0.1.2-dev.1, installs runner 0.1.2-dev.1
+ ! Disk           1 GB free
+                  Free some space on prod-1 before the next deploy
- ! Disk           1 GB free, below the 2 GB a build needs
-                  Free some space on prod-1 before the next build
```

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`.
- (b) the Disk line is today's (`1 GB free`, `before the next deploy`), where the board draws G38: the Disk line's free disk comes from the stand-in's `df`, and, as read in the code, not shown by a test, the build's floor is checked on what the runner's `builder` measures of the stand-in's Docker root, a folder on the Mac's own disk, above the floor. The walk could not make both say 1 GB.

### `doctor-old-docker`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6, built; then prod-1's Docker says 28.5.0; `zekno doctor`.
- Command: `zekno doctor`, exit status 1
- Compared with: BuildStatus, panel 9 (New · When prod-1 cannot build (G34, G34a, G35, G36))

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.1
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.1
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

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`.

### `doctor-no-plugin`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6, built; then prod-1's Docker has no build plugin; `zekno doctor`.
- Command: `zekno doctor`, exit status 1
- Compared with: BuildStatus, panel 9 (New · When prod-1 cannot build (G34, G34a, G35, G36))

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.1
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.1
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
+ ✔ Runner         0.1.2-dev.1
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
this machine	zekno	good	0.1.0, installs runner 0.1.2-dev.1
this machine	key	good	in your system keychain
this machine	profile	good	verified, team list v2
this machine	folder	good	linked to shop on prod-1, zekno.app.json is readable
prod-1	reachable	good	over SSH
prod-1	docker	good	Compose 2.40.3
prod-1	runner	good	0.1.2-dev.1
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

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`.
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
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                           10.0s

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

   ✔ Checked   ✔ Signed   ✔ Sent   ✔ Built   ⠹ Starting

   #8 DONE 0.0s


   Leaving this screen does not cancel the deploy. Quitting zekno waits for it to finish.


 o show Docker's output  esc back, deploy keeps going
```

Rows compared: 24 the same, 12 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                           10.0s
-  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                           41.6s
+    ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any
+      time.
+      To pin it, write node:22-slim@sha256:<digest> in its FROM line.
-      left out  node_modules, .next (.dockerignore)
-                .git (zekno's own rule)
-                .env, .env.local (they look like they hold secrets)
+    ✔ Checked   ✔ Signed   ✔ Sent   ✔ Built   ⠹ Starting
-    ✔ Checked   ✔ Signed   ✔ Sent   ⠹ Building   ○ Starting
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
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            1.0s

   Sends this folder to prod-1  sealed, so only prod-1 can open it
     files     1,204 files, 18 MB
     largest   src 9 MB, public 6 MB, prisma 1 MB
     left out  .next, node_modules (.dockerignore)
               .git (zekno's own rule)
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

   ✔ shop is live on prod-1 in 1.0s

 o show Docker's output  esc back
```

Rows compared: 21 the same, 17 differ. Not compared: 0 rows of the program above the board's frame and 1 below it; 0 rows of the board's other commands or frames.

```diff
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            1.0s
-  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                           41.6s
+      left out  .next, node_modules (.dockerignore)
-      left out  node_modules, .next (.dockerignore)
+      builds    web and worker, one build with Dockerfile
+    ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any
+      time.
+      To pin it, write node:22-slim@sha256:<digest> in its FROM line.
+    ✔ Checked   ✔ Signed   ✔ Sent   ✔ Built   ✔ Started
-    ✔ Checked   ✔ Signed   ✔ Sent   ⠹ Building   ○ Starting
+    ✔ shop is live on prod-1 in 1.0s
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
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            0.5s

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

   ✔ shop is live on prod-1 in 0.5s



 o show Docker's output  esc back
```

Rows compared: 25 the same, 10 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            0.5s
-  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            6.1s
+    ! The Dockerfile of web starts from node:22-slim, a tag that can point to another image at any
+      time.
+      To pin it, write node:22-slim@sha256:<digest> in its FROM line.
-      left out  node_modules, .next (.dockerignore)
-                .git (zekno's own rule)
-                .env, .env.local (they look like they hold secrets)
+    ✔ shop is live on prod-1 in 0.5s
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
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            0.9s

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
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            0.9s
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
 ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            1.0s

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
+  ▀▀▀▀  ▀▀▀ ▀  ▀ ▀  ▀  ▀▀  ▀  ▀▀▀  ▀▀▀   ▀  › prod-1 › shop › deploy                            1.0s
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
 │             .git (zekno's own rule)                                      │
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

Rows compared: 29 the same, 2 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+  │   left out  .next, node_modules (.dockerignore)                          │
-  │   left out  node_modules, .next (.dockerignore)                          │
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
 │ ❯ 7     ✖ build failed                     today 17:29    │ │   SESSION_KEY        version 1   │
 │   6     ✔ started                          today 17:29    │ │   + set a secret                 │
 │   1     ✔ started                          today 17:29    │ │                                  │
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
+  │ ❯ 7     ✖ build failed                     today 17:29    │ │   SESSION_KEY        version 1   │
+  │   6     ✔ started                          today 17:29    │ │   + set a secret                 │
+  │   1     ✔ started                          today 17:29    │ │                                  │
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
 │                    │ │ Deploy                                                                  │
 │                    │ │   start       the image's own                                           │
 │                    │ │   restart     no                                                        │
 │                    │ │   memory      no limit                                                  │
 │                    │ │   cpus        no limit                                                  │
 │                    │ │   health      not set                                                   │
 │                    │ │ Networking                                                              │
 │                    │ │   port        3000                                                      │
 │                    │ │   ↓ 8 more                                                              │
 │ One app, one file: │ │ ─────────────────────────────────────────────────────────────────────── │
 │ zekno.app.json     │ │ A change is written to the file. It runs after the next deploy.         │
 ╰────────────────────╯ ╰─────────────────────────────────────────────────────────────────────────╯


 ↑↓ move  enter change  tab services  c Compose text  d deploy  esc back
```

Rows compared: 23 the same, 14 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
+  │   worker           │ │ ❯ root        . (the folder of zekno.app.json)                          │
-  │   worker           │ │   root        .                                                         │
+  │                    │ │   dockerfile  Dockerfile                                                │
-  │                    │ │ ❯ dockerfile  Dockerfile.dev  ! changed, not deployed (was Dockerfile)  │
+  │                    │ │   start       the image's own                                           │
+  │                    │ │   restart     no                                                        │
+  │                    │ │   memory      no limit                                                  │
+  │                    │ │   cpus        no limit                                                  │
-  │                    │ │   start       bun run start                                             │
-  │                    │ │   restart     on failure                                                │
-  │                    │ │   memory      1g  ! changed, not deployed (was 512m)                    │
-  │                    │ │   cpus        1                                                         │
+  │                    │ │   ↓ 8 more                                                              │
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
  files     1,202 files, 18 MB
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

Rows compared: 2 the same, 0 differ. Not compared: 15 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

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
            .git (zekno's own rule)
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

✔ shop is live on prod-1 in 0.5s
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
Left out by zekno: .env, .env.local and .git, which look like they hold secrets.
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

Rows compared: 2 the same, 1 differ. Not compared: 13 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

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
            .git (zekno's own rule)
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
            .git (zekno's own rule)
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
            .git (zekno's own rule)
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
+             .git (zekno's own rule)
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
    image: "zekno.invalid/shop:fecc6fea4837a1fdeb9ea1267e6c992c46234f85778fe6ad33b4c11304d629ea"
    pull_policy: "never"
    expose: ["3000"]
    environment:
      "DATABASE_URL": "${DATABASE_URL}"
      "SESSION_KEY": "${SESSION_KEY}"
      "API_URL": "https://api.shop.example.com"
      "NODE_ENV": "production"
      "PORT": "3000"
  "worker":
    image: "zekno.invalid/shop:fecc6fea4837a1fdeb9ea1267e6c992c46234f85778fe6ad33b4c11304d629ea"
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
+     image: "zekno.invalid/shop:fecc6fea4837a1fdeb9ea1267e6c992c46234f85778fe6ad33b4c11304d629ea"
+     pull_policy: "never"
+     expose: ["3000"]
+     environment:
+       "DATABASE_URL": "${DATABASE_URL}"
+       "SESSION_KEY": "${SESSION_KEY}"
+       "API_URL": "https://api.shop.example.com"
+       "NODE_ENV": "production"
+       "PORT": "3000"
+   "worker":
+     image: "zekno.invalid/shop:fecc6fea4837a1fdeb9ea1267e6c992c46234f85778fe6ad33b4c11304d629ea"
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

Rows compared: 6 the same, 15 differ. Not compared: 0 rows of the program above the board's frame and 21 below it; 0 rows of the board's other commands or frames.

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

- None: the words and the order are the board's.

### `new-g30`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6, web and worker running; the runner's answers to `builds` rewritten so its `last` is deploy 8, `build_failed`, `runner_restarted`; `zekno status`.
- Command: `zekno status`, exit status 0
- Compared with: BuildNewLines, panel 29 (New · G30 · zekno status, the runner restarted during the build)

```text
$ zekno status
prod-1 ● reachable team list v2
shop  deploy 6  ● running
  web  built today 17:30 with Dockerfile
  worker  built today 17:30 with Dockerfile
  prod-1 says: image e66c67494f51, Docker 29.8.2 with BuildKit 0.31.1, base
  busybox:1.36.1@sha256:73aa…1662
  deploy 8  ✖ build failed: the runner restarted
shop/DATABASE_URL  version 1
shop/SESSION_KEY   version 1
```

Rows compared: 5 the same, 10 differ. Not compared: 0 rows of the program above the board's frame and 0 below it; 0 rows of the board's other commands or frames.

```diff
-   Using prod-1, your only server.
+ shop  deploy 6  ● running
+   web  built today 17:30 with Dockerfile
+   worker  built today 17:30 with Dockerfile
+   prod-1 says: image e66c67494f51, Docker 29.8.2 with BuildKit 0.31.1, base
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
✔ zekno          0.1.0, installs runner 0.1.2-dev.1
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.1
✖ Builds         build plugin 0.30.1, older than the 0.34.1 building needs
                 Update Docker's build plugin (docker-buildx-plugin) on prod-1
✔ Build disk     15 MB in built images and build cache
✔ Memory         4 GB
✔ Disk           133 GB free

  1 problem, no warnings.
```

Rows compared: 2 the same, 0 differ. Not compared: 11 rows of the program above the board's frame and 5 below it; 0 rows of the board's other commands or frames.

Differences from the board:

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`.

### `new-g39a`

- How: `run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the runner's answer to `builder` rewritten to count one stale record (`stale: 1`); `zekno doctor`.
- Command: `zekno doctor`, exit status 0
- Compared with: BuildNewLines, panel 31 (New · G39a · zekno doctor, a build record that still runs)

```text
$ zekno doctor
  This machine
✔ zekno          0.1.0, installs runner 0.1.2-dev.1
✔ Key            in your system keychain
✔ Profile        verified, team list v2
✔ This folder    linked to shop on prod-1, zekno.app.json is readable

  prod-1  deploy@203.0.113.7
✔ Reachable      over SSH
✔ Docker         Compose 2.40.3
✔ Runner         0.1.2-dev.1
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

- (b) the CLI's own version is 0.1.0 in this repository, where the board draws 0.1.2-dev.1; Docker's version is the walk's `28.5.0`, where the board writes `28.5`.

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
