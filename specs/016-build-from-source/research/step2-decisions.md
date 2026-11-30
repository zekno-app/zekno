# Step 2: what the Railpack checks showed, and the picks made on 2026-12-01

The maintainer's word of 2026-12-01 was "finish step 2 for me", after "Follow your picks". The checks
R1 to R10 and R16 ran in record mode in the Mac's Linux stand-in that night (ARM64; the floor on both
stores; `scratchpad/r-runs`, copied into quickstart.md "Results" by T221). Several results are gates the
plan kept for the maintainer. Each was decided by the orchestrator in the safe direction, and each is
listed here so the maintainer can overturn it. Nothing here is the maintainer's own decision yet.

## What the checks showed

- **R2, R3**: the plan Railpack 0.44.0 makes for `node-railpack` on Linux equals the one made on macOS
  byte for byte (4,081 bytes). Built on Linux with the pinned frontend, the app answers on 8080.
- **R16, Linux**: `railpack prepare` starts only itself and `mise` (`--version`, `list --current --json`,
  `latest node@<version>`). A hostile project (a `mise.toml` with an `exec` template and `_.source`, a
  `.tool-versions`, a `railpack.json` with commands) made it start nothing of its own: no marker was
  written. `railpack.json`'s commands and `.tool-versions`' version do reach the plan, which is signed
  and shown. The macOS side rests on GitHub's `macos` job.
- **R16, the download**: Railpack downloads `mise` (version 2026.11.12, about 145 MB unpacked) from
  `github.com/jdx/mise/releases/download/v<version>/mise-v<version>-<platform>.tar.gz` with **no
  checksum** (read in its source, `core/mise/install.go` at v0.44.0), into the **fixed** folder
  `/tmp/railpack/mise`, whatever `HOME` and `TMPDIR` it is given, and runs it. A file already at
  `/tmp/railpack/mise/mise-<version>` is used with no check. `mise` leaves a version cache, state and
  lock files there, which the next run reads. Hosts asked: `github.com`,
  `release-assets.githubusercontent.com`, `mise.jdx.dev`, `mise-versions.jdx.dev`.
- **R1**: the frontend applies neither a `.dockerignore` nor a `.rego` in the code folder.
- **R5**: the frontend pulls a named image from four fields of a plan: a step's input, a copy command,
  the deploy's base and a deploy input. An unknown key holding an image is not pulled. With RB8's
  environment (`BUILDX_GIT_INFO=0`, `BUILDX_GIT_LABELS=0`) `git` never runs on the server and no program
  named in a `.git` ran.
- **R7**: a build step reads a plain variable only when the plan names it under `secrets` and the build
  gives it as a build secret (`--secret id=NAME,env=…`). `railpack prepare` puts the name in the plan
  only when it is given the variable (`--env NAME=value`); the value is nowhere in the plan.
  `--build-arg` does not reach the step.
- **R8**: with the value changed and `secrets-hash` changed, the build step runs again; with the value
  changed and `secrets-hash` left, it does not. So `secrets-hash` must cover the values, as core's
  `secretsHash` does.
- **R4**: a fresh build (`--no-cache --pull`) builds. `--network none` was not shown either way (the
  step was cached). By CO7 neither changes protocol 7.
- **R9**: not shown. The probe did not find its own cache folder again, so "b did not read a's" proves
  nothing. The check is corrected before it asserts (T246).
- **R10**: a secret given as a build secret reaches the step's environment; neither it nor its hash is
  in the image, its history or its metadata. Railpack secrets stay refused in step 2 (`railpack_secrets`).
- **On the overlay2 image store every Railpack build fails**: `requested experimental feature mergeop
  has been disabled on the build server: only enabled with containerd image store backend`. Docker's
  builder gives Railpack's frontend what it needs only with the containerd image store.

## The picks

1. **mise is fetched and checked by zekno, never by Railpack.** The pin (`railpack-release.json`,
   `downloads`) holds, for each platform zekno runs on (darwin-arm64, darwin-x64, linux-x64,
   linux-arm64), mise's archive name, size and SHA-256 and the SHA-256 of the program inside it, for the
   exact version Railpack 0.44.0 asks for (2026.11.12), recorded from two networks as the Railpack
   archives are (the Mac's on 2026-12-01; GitHub's by the R6 step, which fails on a difference). zekno
   keeps the checked program beside Railpack's under `~/.zekno/tools/`. Before every `railpack prepare`
   zekno makes sure `/tmp/railpack` and `/tmp/railpack/mise` are real folders (not links) owned by the
   person running zekno and closed to others (mode 700, set when zekno makes them); if either exists and
   is another user's, or is a link, zekno stops before running anything. It then places the checked
   program at `/tmp/railpack/mise/mise-<version>` (checking the hash of what is there first, replacing
   it when it differs), runs Railpack, and afterwards removes everything else under
   `/tmp/railpack/mise` (cache, data, state, system, lock files), so no run reads what another left.
   One zekno at a time uses the folder (a lock file in `~/.zekno`); a second waits. If Railpack would
   still download (the program missing after the run began), the run is stopped: zekno watches that the
   program's hash is unchanged after the run.
   Why: an unchecked program from the network, run on the machine that holds the signing key, in a
   folder any local user can prepare, is the thing the pin exists to prevent.
2. **Item 26**: no program the project supplies was started, so step 2 goes on. `sudo -n fs_usage` in
   the `macos` job on GitHub's throwaway machine is accepted for the record of the macOS side.
3. **Plain variables of a Railpack build** (R7, R8; FR-036d): zekno gives `railpack prepare` each plain
   variable the service's settings give the build, with its real value (`--env NAME=value`; they are
   signed, shown, and not secret). The runner gives each to the build as a build secret from its own
   environment (`--secret id=NAME,env=ZEKNO_BUILD_VAR_<n>`), never as `--build-arg`, and passes
   `secrets-hash=<secretsHash(build, listed)>`. T224 in the safe direction: a name starting
   `RAILPACK_` or `MISE_`, in any case, is never given to a Railpack build (Railpack and mise read such
   names as instructions; remembered, not shown by a check), refused before signing by its row.
4. **Image fields** (R5; T225): `railpackPlanImages` reads exactly the four fields R5 saw pulled; the
   plan is read strictly, an unknown key is `"unreadable"`.
5. **`.git`** (R5; T231): nothing more is refused; RB8's environment is enough.
6. **The ignore file** (R1; FR-049): the frontend applies none, so what zekno packs is what is built.
7. **Railpack needs the containerd image store.** A Railpack build on a server whose Docker uses
   another image store (overlay2, the classic store) is refused: by zekno before signing when the
   `builder` request says so, and by the runner before the deploy's number is used. Dockerfile builds
   are unchanged on both stores. The `builder` answer gains the image store's fact if it lacks it.
   `zekno doctor --builds` says it. The docs say how Docker is set to the containerd image store, as
   Docker's own docs give it, and that zekno changes nothing on the server to meet it.
8. **R4, R9, R10**: as above; I26 and G21 stay refused; R9's check is corrected, then asserts.
9. **New words** for all of this (the mise fetch and its stops, the image-store stop and doctor row, the
   `RAILPACK_`/`MISE_` refusal, T245's stops) are written by the writer in lines.md's own section for
   step 2, by the same word of 2026-12-01, and shown on a board afterwards.
