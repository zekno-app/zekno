/**
 * The words above the scenes of walkthrough.md, and the boards in the order
 * their scenes are written, each with a line on what its scenes cover.
 */

/**
 * The parts of walkthrough.md, each a board or a board's step 1b panels:
 * the boards of step 1 (T185), the board of the rows written after the
 * approval (T186), then step 1b's (T211, T212).
 */
export const BOARDS: { name: string; about: string }[] = [
  {
    name: "BuildFirstDeploy",
    about:
      "The first `zekno deploy` in a folder with a Dockerfile and no settings file, and `zekno settings init` there (A1 to A18, G25).",
  },
  {
    name: "BuildSummary",
    about:
      "The summary before signing, its warnings and notes, the questions of a first deploy from a folder, and its plain sentences (B1 to B30).",
  },
  {
    name: "BuildStops",
    about: "The stops before signing (C1 to C21c).",
  },
  {
    name: "BuildSettingsFaults",
    about:
      "The faults of a settings file that builds, and what older programs say of one (C22 to C30, F5, F8 to F10).",
  },
  {
    name: "BuildRunner",
    about:
      "The runner's new refusals, and what old and new programs say to each other (R11 to R14, F1, F4, F6, F7, F11 to F14).",
  },
  {
    name: "BuildDeploy",
    about: "The deploy while it runs and how it ends (D1 to D20).",
  },
  {
    name: "BuildFailed",
    about: "A failed build (E1 to E6).",
  },
  {
    name: "BuildFailedWhy",
    about:
      "Each reason a build fails, the busy server, `zekno logs --build` and `--json` (E7 to E20).",
  },
  {
    name: "BuildSettings",
    about:
      "The Build section of `zekno settings`, piped, `set` and `unset`, the values refused, `settings compose`, `settings init` and the help (G1 to G26).",
  },
  {
    name: "BuildStatus",
    about: "`zekno status`, `zekno doctor` and `zekno rollback` (G27 to G44).",
  },
  {
    name: "BuildAppDeploy",
    about: "The full-screen app's deploy screen (J1 to J9).",
  },
  {
    name: "BuildAppScreens",
    about:
      "`d` in a folder that needs a first deploy, the app screen and the settings screen (J10 to J20).",
  },
  {
    name: "BuildNewLines",
    about:
      "The rows of step 1 written after the approval of 2026-11-27 and approved on 2026-11-28 (T186).",
  },
  {
    name: "BuildSecrets",
    about:
      "Step 1b (T211): naming a build secret, the first deploy whose build reads it and its question, no, Esc and no terminal, H3 and H7, the stops, the refusals at `zekno settings set`, B19, and G45 and G46 with no terminal (H1 to H14, H17 to H19, B19, C31, G45, G46). Panel 3 is a note with no rows (H8); panel 15 is compared in `rollback-g45` and `rollback-g46`; panels 18 and 19 are BuildNewLinesLater's rows, drawn there.",
  },
  {
    name: "BuildSummary, step 1b",
    about:
      "B10's build secret (H2) at a later deploy whose build reads one (panel 19). Panel 19 is also compared in `secrets-first-deploy`, and panel 20, B18 with how a build reads a secret, in `secrets-arg`. Panel 21 is step 2's.",
  },
  {
    name: "BuildSettings, step 1b",
    about:
      "The secrets row (G9), piped (G11), and G18's list with `build-secrets`. Panel 16 is a table of words with no rows; panel 18, G22's note for a build with build secrets, is compared in `later-g22`. Panels 21 to 26 are step 2's.",
  },
  {
    name: "BuildStatus, step 1b",
    about:
      "`zekno rollback` to a deploy whose build read a secret set again since (G45) or removed since (G46). Panels 16 to 18 are step 2's.",
  },
  {
    name: "BuildAppScreens, step 1b",
    about:
      "H4 in the panel of \"Remember this folder?\" (J12), and the Build section's secrets row and its question (J16, J18). Panels 17 and 18 are step 2's.",
  },
  {
    name: "BuildNewLinesLater, step 1b",
    about:
      "The rows of step 1b written after the approval of 2026-11-27 and approved on 2026-11-28 (T212): R12b, F4b, G22's note for a build with build secrets, and H20; H21 is F4b and R12b. BuildRunner's panels 24, 25, 28 and 29, BuildSettings' panel 18 and BuildSecrets' panels 18 and 19 draw the same rows and are compared here. Panel 13, K29's step 1b form, is a docs row, and panels 1 to 8 are step 1's docs rows; the docs are not drawn here. Panels 14 to 21 are step 2's.",
  },
  {
    name: "BuildRailpack",
    about:
      "Step 2 (T254): the first question in a folder with no Dockerfile, its no, the same with no terminal, and `zekno settings plan` at a terminal, piped and for a service built with a Dockerfile (I1, I3, I5 to I7 of 2026-12-01, A13, A16, G23, G24). Since 2026-12-27 also, after those: the first question with both programs kept (I2), the fetch while it runs, at a first deploy and with settings that chose Railpack (I5, I18), a kept copy that changed on disk (I17), the second question and what its answer leaves (I8), the short plan in the summary and its warnings (I9, I10, I14 to I16), a later deploy whose plan changed (I11 to I13), `zekno settings init` (I29), and a deploy with no terminal. Every panel of this board is compared in a scene.",
  },
  {
    name: "BuildRailpackStops",
    about:
      "Step 2's stops before signing (T254, T255): the file fetched does not match, the fetch failed, no plan at a first deploy, an image the pin lacks, a fresh build, and a plan zekno cannot read whole, at a terminal and with no terminal (I20, I21, I24, I25, I26). BuildNewLinesLater's panels 15 and 16 draw I24's and I25's forms and are compared here. Panel 5, a runner of step 1, is compared in `railpack-runner-step-one`; panel 4 (I23) is not drawn.",
  },
  {
    name: "BuildSummary, step 2",
    about:
      "B9's row for a Railpack build, with secrets that reach only the running app (panel 21).",
  },
  {
    name: "BuildRunner, step 2",
    about:
      "A Railpack build to a runner of step 1, at a terminal and with no terminal (F2; panels 30 and 31, and BuildRailpackStops' panels 5 and 9).",
  },
  {
    name: "BuildSettings, step 2",
    about:
      "`zekno settings` for a service built with Railpack (G10), a builder that is not one and a Railpack build with no network (G20, G21), and `zekno settings compose` (G22's note for a Railpack build, which BuildNewLinesLater's panel 14 draws too; T255). Panels 24 and 25, `zekno settings plan`, are compared in `railpack-settings-plan` and `railpack-plan-dockerfile`; panel 26, the help, in `settings-help`.",
  },
  {
    name: "BuildStatus, step 2",
    about:
      "`zekno status` of an app built with Railpack (G31), and `zekno doctor` on a machine that holds Railpack and mise, holds a changed copy, or holds none (G40; panels 16 to 18).",
  },
  {
    name: "BuildAppScreens, step 2",
    about:
      "`d` in a folder with no Dockerfile and no settings file (J10), and the Builder question of the settings screen (J18; panels 17 and 18).",
  },
]

/** The opening of walkthrough.md, with the commits the scenes were drawn against. */
export const HEADER = (
  drawn: string
): string => `# Feature 016, steps 1, 1b and 2: the walkthrough (T185, T186, T211, T212, T254, T255), captured from the real program

Drawn by \`driver.ts\` (one scene per process) and \`walk.ts\`, both in this folder, with the scenes in \`walk/\`, run with \`bun --no-env-file walk.ts\` from this folder. Each scene ran with \`FORCE_COLOR=3\`, \`TZ=UTC\`, \`NO_COLOR\` unset and a temporary folder of its own as \`TMPDIR\`, removed after it. The imports are relative paths into \`apps/cli\`, so nothing here names this machine.

Every single-command scene is \`run\` of \`apps/cli/src/cli/cli.ts\` with \`inkUi\` on the stand-in terminal of \`apps/cli/test/support/terminal.ts\` (100 columns, interactive), or with \`plainUi\` for no terminal; every app scene is the app's store, effects and \`AppView\` as \`apps/cli/test/screens/scene/app.ts\` opens them (100 by 30). The world is the docs' example world (\`apps/cli/test/screens/scene/server.ts\`): the stand-in server \`prod-1\` at \`deploy@203.0.113.7\`, reached over its stand-in \`ssh\`, whose release is this repository's runner, with the runner's stand-in for Docker (\`apps/runner/test/support/docker/\`), which builds; the runner's work folders for builds in a temporary folder. shop is built from source as \`apps/cli/test/screens/scene/build.ts\` writes it, with lines.md's example values: \`web\` on port 3000 and \`worker\`, one build with \`Dockerfile\` (\`FROM node:22-slim\`, \`ARG API_URL\`, \`EXPOSE 3000\`, \`RUN npm ci\` on line 9), 1,204 files and 18 MB sent (src 9 MB, public 6 MB, prisma 1 MB), \`node_modules\` and \`.next\` left out by \`.dockerignore\`, \`.git\`, \`.env\` and \`.env.local\` by zekno; \`DATABASE_URL\` and \`SESSION_KEY\` set; the stand-in Docker says Docker Engine 29.8.2 on x86-64 with 4 GB of memory. Keys in \`memoryKeyStore()\`, profiles in temporary folders. No real server, network, Docker, keychain or \`~/.zekno\`.

Arrangements that are the walk's own: the runner's number set in its \`state.json\` as deploys from elsewhere would leave it (014's \`setNumber\`), so shop runs deploy 6 and the next is 7, as the boards say; a deploy with no terminal first, so that state exists, and the code changed between deploys so each builds; the stand-in for Docker told how a build ends (\`nextBuilds\`), and the runner's answers rewritten or answered in its place by \`apps/cli/test/support/build-session.ts\` where a scene says so.

Conventions, as 015's walkthrough: the first row is the typed command, dim whole, where the boards draw only \`$ \` dim; it is compared by its text. With no terminal, standard error comes first, then standard output, each line cut every 100 columns as the boards draw them. Trailing empty rows are left out. Rows are compared by their text, the spinner drawn as the boards draw it (\`⠹\`); the looks are in \`walk/built.json\`, and a difference of looks is named only where it was seen. A board's frame often starts at the panel or ends before the result: the rows above or below it are counted, not compared. In each \`diff\` block, \`-\` is a row only the board has, \`+\` a row only the program has.

Classes of a difference: (a) the program is wrong, fixed with a test that fails first; (b) the board shows what the program cannot know, or a value the walk did not set; (c) a state the program shows that no board covers. (b) and (c) are for the maintainer.

Rows of lines.md's section "Written after the approval of 2026-11-27" (A5's lines, A5a, A14's form with no \`Dockerfile\`, B15, B26's \`.git\` form, B30, C7's long path, C19's \`.git\` form, C21a to C21c, R12a, D14, D19, D20, E15a, E20, F4a, G20's \`zekno.invalid\` form, G22's notes, G25's \`.dockerignore\` form, G26's \`logs\` line, G30's restart, G34a, G39a, G43 and G44 found before signing) are skipped on the boards of T185 and drawn under BuildNewLines (T186). A draft of 2026-11-28 (lines.md, "Written on 2026-11-28") is in no scene.

No row of any capture holds a path, user name or host name of this machine: walk.ts refuses a scene whose rows hold its temporary folder, \`/private/\`, \`/var/folders\`, a \`/Users/\` other than the boards' \`/Users/ada\`, or this machine's user or host name, and with no terminal the walk's home is shown as the boards' \`/Users/ada\`.

Not drawn, each for the reason given, and listed for the maintainer: B12 (a folder of 184 MB); C2 (61,240 files); C3 and C4 (with a \`.dockerignore\` of \`*\` zekno still sends the Dockerfile and the \`.dockerignore\` and deploys, so C4 could not be reached; C3 likewise); C6 (a file changed while it is read); C21b (it names the person's home folder, a path of this machine); D3 (a second round of pieces); D14 and D20 (the upload is over before a Ctrl-C can reach it; a rewritten \`pack_missing\` makes the runner start the deploy first); D16 (a connection dropped during the build); D19, E15 and E15a (another app's build that holds the server while shop waits); E7 (the stand-in for Docker has no failure for a file the Dockerfile copies and zekno left out); E13 (a team list taken during the build); F7 to F10 (zekno 0.1.1 itself); F11; G36 and the Runner line of F14 (\`zekno doctor\` against runner 0.1.1); G43 and G44 found by the runner; J8 past one minute; J12 for B26; J17 to J19 (changes made on the settings screen); BuildRunner's panels 13 to 15, 17, 19 and 21, the kept lines of 015 and zekno 0.1.1. "Today's" panels are compared only where a scene draws them anyway.

Step 1b (T211, T212) is drawn in the same world, shop's web reading the build secret NPM_TOKEN as board BuildSecrets names it: the Dockerfile's \`RUN npm ci\`, still on line 9, reads it with \`--mount=type=secret,id=NPM_TOKEN\`, web's \`build.secrets\` names it, and it is set on prod-1 with \`zekno secret set\`, its value a marker made in the scene's own process (\`walk/secrets-kit.ts\`). \`driver.ts\` refuses a scene whose drawing holds one of those markers. The yes to H4 is the program's own, typed at a terminal, never written into \`agreed.json\` by the walk; where a scene needs it kept, shop's first deploy answered y at B24 and at H4, then the number was set to 5 and deploy 6 made with no terminal (\`secretsAt\`; for G45 and G46 deploys 4 and 6, as the boards roll back to deploy 4). The stand-in for Docker says Docker Engine 29.8.2, older than the newest the runner was checked with for build secrets (Docker Engine 29.10.1 with buildx 0.39.1, the runner's \`COVERED\`), so a build with secrets builds; F4b's scenes tell it to say 29.12.0. The rows of step 1b in lines.md's section "Written after the approval of 2026-11-27" (R12b, F4b, G22's note for a build with build secrets, H20) are skipped on the boards of T211 and drawn under BuildNewLinesLater (T212). Step 1b ships with step 1, in runner 0.1.2-dev.1 and protocol 6 (\`BUILD_SECRETS_PROTOCOL\`), so F3 (BuildSecrets' panels 16 and 17, BuildRunner's 26 and 27) is never said: a runner below protocol 6 gets F1 first. Not drawn for step 1b: F3, for that reason; B18's step 1 form (BuildSecrets' panel 13), since step 1b ships with step 1 and says B19 in its place; H6's second form, \`✖ Nothing more was done. …\`, which needs a run that made the key, a server or a value before H4; the docs rows (K29's step 1b form on BuildNewLinesLater, panel 13); the panels with no rows (BuildSecrets' 3, BuildSettings' 16, BuildRunner's 23); \`zekno secret set\` itself on BuildSecrets' panel 8, since the walk's value is a marker; and the panels of step 2. A scene compared with a panel that draws several commands names the one it is compared with ("its command 2"), whose empty rows at the end are left out; one that names none is compared with the command that matches best, as step 1's are. Where another board draws the same state, the scene is compared with it too ("Also compared with"). Since step 1b, walk.ts makes each scene's temporary folder by its real path, so the home under it is a real path, as a person's is: the program names a settings file by its real path, so with a home whose own path goes through a link, as the walk's had, the app's deploy panel showed that real path in its \`from\` row, not \`~/…\`.

Every scene was drawn again on 2026-12-01, so step 1's scenes show the forms decided after their boards were drawn. Each is a (b), said here once and not repeated in a scene's classes: every summary lists \`zekno.app.json\` and \`zekno.json\` (in a monorepo, with their path) under zekno's own rule, since zekno's own files are never sent (decided on 2026-11-29); with no terminal, a build of one service is \`web is built with Dockerfile.\` (B29, 2026-11-29); \`summary-warnings\` says B19 in place of B18, and \`settings-unknown\` and \`settings-build-key\` list \`build-secrets\` in G18 (step 1b); the app's Build section has its \`secrets\` row (J16, step 1b), so \`app-settings-build\` shows less of Networking. R14, E10 and G38 say the floor of 3 GB decided on 2026-11-30, as the boards now draw it, and \`runner-low-disk\`'s answer names the runner's floor, 3 GiB. The stand-in's builder stamps each of its lines with its step's start, so they read \`#7 0.000\`. The walk's \`folder\` (walk/first-deploy.ts) writes no file in place of the settings files a first deploy lacks: since zekno's own files are left out, scene/build.ts's own files keep 1,204.

Step 2 (T254, T255) is drawn in the same world with shop's folder holding no Dockerfile, no Compose file and, for a first deploy, no settings file: a Node app's \`package.json\`, its lockfile and \`server.js\`. The CLI's stand-ins for Railpack's release and mise's (\`apps/cli/test/railpack/stand-ins.ts\`) serve both from a table, as GitHub redirects, and the stand-in \`railpack\` writes the plan Railpack 0.44.0 made for \`node-railpack\` and the info file a check kept (\`results/railpack-info.macos.json\`), once the checked mise is placed; a temporary folder stands in for \`/tmp/railpack\`. Nothing reaches the network and no real Railpack, mise or Docker runs. So the versions shown are the stand-in pin's, Railpack 1.2.3 and mise 2026.11.12, where the boards say Railpack 0.43.1, and the sizes are the stand-in files', 1 MB each, where the boards say 24 MB and 38 MB: each is a (b). Drawn for step 2 on 2026-12-01: what zekno says on this machine before anything is signed. Drawn since 2026-12-27 too: the scenes that need a kept copy made first (a command of the real program in the scene, its rows not kept), the summary's short plan, and the scenes whose deploy builds on the server, \`zekno status\`, \`zekno doctor\` and the app's screens after one. The runner's stand-in for Docker builds a Railpack plan as it builds a Dockerfile, so such a deploy runs to its end, and the build lines under it are the stand-in's, not Railpack's. Not drawn for step 2, each listed for the maintainer: I30, which needs a deploy signed by a zekno that pinned another Railpack; I23, since the pin names the four systems zekno runs on and the walk runs on one of them; I32 to I35 and I40, whose folder is the machine's own \`/tmp/railpack\` in the program and a temporary one in the walk; the rows drawn only on the boards \`BuildNewLines1201Step2\` and \`BuildNewLines1201Step2Docs\`, which the walk does not read (R12c and G50's warning among them); and the docs rows of BuildNewLinesLater's panels 17 to 21.

Every scene was drawn again on 2026-12-27, against the commit named below, with the 29 scenes added that day (\`walk/railpack-kept.ts\`, \`walk/railpack-boards.ts\`). With step 2 built, four of step 1's scenes draw another state than their panel does: \`fault-railpack\` and \`fault-railpack-plain\` stop at I36 in place of F5, \`settings-railpack\` shows G14's change in place of G20's refusal and is compared with no panel, and \`settings-not-builder\` says \`Use dockerfile or railpack.\`; the help has \`zekno settings plan\`; and the runner is 0.1.2-dev.2. Each is classed in its scene. That day the walk found one (a): the spinner of a step, the fetch lines among them, was drawn in cyan, a colour the stored screens' format does not know, where the boards draw it in the brand's blue. It is fixed with a test that failed first (\`apps/cli/src/ui/ink/spinner.tsx\`, \`apps/cli/test/ui/ink/spinner.test.ts\`), and the two scenes of a fetch in progress are drawn with it. Two (a) are listed and not fixed, for the maintainer to say which is right: the empty rows around a first deploy's summary (\`railpack-second-question\`, as step 1's), and the Builder question of the settings screen, a list on the board and a typed field in the program (\`railpack-app-builder\`).

Drawn against: ${drawn}.
`
