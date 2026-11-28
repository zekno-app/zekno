/**
 * The words above the scenes of walkthrough.md, and the boards in the order
 * their scenes are written, each with a line on what its scenes cover.
 */

/** The boards of step 1 (T185), then the board of the rows written after the approval (T186). */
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
]

/** The opening of walkthrough.md, with the commit the scenes were drawn against. */
export const HEADER = (
  commit: string
): string => `# Feature 016, step 1: the walkthrough (T185, T186), captured from the real program

Drawn by \`driver.ts\` (one scene per process) and \`walk.ts\`, both in this folder, with the scenes in \`walk/\`, run with \`bun --no-env-file walk.ts\` from this folder. Each scene ran with \`FORCE_COLOR=3\`, \`TZ=UTC\`, \`NO_COLOR\` unset and a temporary folder of its own as \`TMPDIR\`, removed after it. The imports are relative paths into \`apps/cli\`, so nothing here names this machine.

Every single-command scene is \`run\` of \`apps/cli/src/cli/cli.ts\` with \`inkUi\` on the stand-in terminal of \`apps/cli/test/support/terminal.ts\` (100 columns, interactive), or with \`plainUi\` for no terminal; every app scene is the app's store, effects and \`AppView\` as \`apps/cli/test/screens/scene/app.ts\` opens them (100 by 30). The world is the docs' example world (\`apps/cli/test/screens/scene/server.ts\`): the stand-in server \`prod-1\` at \`deploy@203.0.113.7\`, reached over its stand-in \`ssh\`, whose release is this repository's runner, with the runner's stand-in for Docker (\`apps/runner/test/support/docker/\`), which builds; the runner's work folders for builds in a temporary folder. shop is built from source as \`apps/cli/test/screens/scene/build.ts\` writes it, with lines.md's example values: \`web\` on port 3000 and \`worker\`, one build with \`Dockerfile\` (\`FROM node:22-slim\`, \`ARG API_URL\`, \`EXPOSE 3000\`, \`RUN npm ci\` on line 9), 1,204 files and 18 MB sent (src 9 MB, public 6 MB, prisma 1 MB), \`node_modules\` and \`.next\` left out by \`.dockerignore\`, \`.git\`, \`.env\` and \`.env.local\` by zekno; \`DATABASE_URL\` and \`SESSION_KEY\` set; the stand-in Docker says Docker Engine 29.8.2 on x86-64 with 4 GB of memory. Keys in \`memoryKeyStore()\`, profiles in temporary folders. No real server, network, Docker, keychain or \`~/.zekno\`.

Arrangements that are the walk's own: the runner's number set in its \`state.json\` as deploys from elsewhere would leave it (014's \`setNumber\`), so shop runs deploy 6 and the next is 7, as the boards say; a deploy with no terminal first, so that state exists, and the code changed between deploys so each builds; the stand-in for Docker told how a build ends (\`nextBuilds\`), and the runner's answers rewritten or answered in its place by \`apps/cli/test/support/build-session.ts\` where a scene says so.

Conventions, as 015's walkthrough: the first row is the typed command, dim whole, where the boards draw only \`$ \` dim; it is compared by its text. With no terminal, standard error comes first, then standard output, each line cut every 100 columns as the boards draw them. Trailing empty rows are left out. Rows are compared by their text, the spinner drawn as the boards draw it (\`⠹\`); the looks are in \`walk/built.json\`, and a difference of looks is named only where it was seen. A board's frame often starts at the panel or ends before the result: the rows above or below it are counted, not compared. In each \`diff\` block, \`-\` is a row only the board has, \`+\` a row only the program has.

Classes of a difference: (a) the program is wrong, fixed with a test that fails first; (b) the board shows what the program cannot know, or a value the walk did not set; (c) a state the program shows that no board covers. (b) and (c) are for the maintainer.

Rows of lines.md's section "Written after the approval of 2026-11-27" (A5's lines, A5a, A14's form with no \`Dockerfile\`, B15, B26's \`.git\` form, B30, C7's long path, C19's \`.git\` form, C21a to C21c, R12a, D14, D19, D20, E15a, E20, F4a, G20's \`zekno.invalid\` form, G22's notes, G25's \`.dockerignore\` form, G26's \`logs\` line, G30's restart, G34a, G39a, G43 and G44 found before signing) are skipped on the boards of T185 and drawn under BuildNewLines (T186). A draft of 2026-11-28 (lines.md, "Written on 2026-11-28") is in no scene.

No row of any capture holds a path, user name or host name of this machine: walk.ts refuses a scene whose rows hold its temporary folder, \`/private/\`, \`/var/folders\`, a \`/Users/\` other than the boards' \`/Users/ada\`, or this machine's user or host name, and with no terminal the walk's home is shown as the boards' \`/Users/ada\`.

Not drawn, each for the reason given, and listed for the maintainer: B12 (a folder of 184 MB); C2 (61,240 files); C3 and C4 (with a \`.dockerignore\` of \`*\` zekno still sends the Dockerfile and the \`.dockerignore\` and deploys, so C4 could not be reached; C3 likewise); C6 (a file changed while it is read); C21b (it names the person's home folder, a path of this machine); D3 (a second round of pieces); D14 and D20 (the upload is over before a Ctrl-C can reach it; a rewritten \`pack_missing\` makes the runner start the deploy first); D16 (a connection dropped during the build); D19, E15 and E15a (another app's build that holds the server while shop waits); E7 (the stand-in for Docker has no failure for a file the Dockerfile copies and zekno left out); E13 (a team list taken during the build); F7 to F10 (zekno 0.1.1 itself); F11; G36 and the Runner line of F14 (\`zekno doctor\` against runner 0.1.1); G43 and G44 found by the runner; J8 past one minute; J12 for B26; J17 to J19 (changes made on the settings screen); BuildRunner's panels 13 to 15, 17, 19 and 21, the kept lines of 015 and zekno 0.1.1. "Today's" panels are compared only where a scene draws them anyway.

Drawn against: ${commit}.
`
