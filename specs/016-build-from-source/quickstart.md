# Quickstart: proving build from source (feature 016)

How each user story is shown to work, end to end, step by step, and where. Contracts: [core](./contracts/core.md), [runner](./contracts/runner.md), [CLI](./contracts/cli.md). The checks L1 to L20 with L4b, R1 to R10 and B1 to B6 are those of [research/map-checks.md](./research/map-checks.md), part 7. L1 to L16 come from the map; the plan adds L4b (file times and the cache, item 14), L17 (zekno's file choice and Dockerfile reading against BuildKit's), L18 (no host network, device, insecure step or SSH agent, FR-033) and R16 (what `railpack prepare` starts, writes and reaches, item 26; R11 to R15 are lines of `lines.md`, so the check takes the next free number). L19 (how the builder reads a line in the JSON form with text after it, CL3) and L20 (what `docker buildx history inspect` gives, CO14) were added on 2026-11-28. Which job runs which check is "The jobs" below, which replaces map-checks part 8's table. Script and fixture names below are written in phase 0 and step 1; they do not exist yet.

## Where things run

| Place | What it is | What it cannot show |
|---|---|---|
| **Mac, tests** | `bun --no-env-file test` in each package: the real runner program with the stand-in for Docker, stand-ins for the SSH host, Railpack's release and `railpack` | real Docker |
| **Mac, real Docker** | the gated sets on Docker Desktop, run by hand; none of them builds: every build of this feature runs in the stand-in's own engine, never Docker Desktop's | Linux; QEMU lets a build for the wrong processor run |
| **Linux stand-in, Mac** | the server stand-in container on the Mac, the same script as on GitHub, with a client container for SC-003 (the same `ubuntu:24.04` digest) | a server's kernel and init; the Mac's VM is shared |
| **GitHub** | `linux checks` on every push: the stand-in on `ubuntu-24.04` (x86-64), and on ARM64 and macOS (items 4 and 5) | a real domain and a public certificate; a real 1 GB server |
| **Server proof** | the maintainer's own server, once, at the end of step 2 (M9), each use with a go-ahead | an older engine; out of memory; ARM64 unless the server is |

Prerequisites: Bun 1.4.4; for the Mac's real-Docker and stand-in runs, Docker running. No run reads `apps/cli/.env.local`: every command uses `bun --no-env-file`. Every key, team list and secret value is made in the run, and secrets are marker values.

**Fixtures.** The repository's `.gitignore` ignores `.env*`, `*.pem`, `build`, `dist`, `out/`, `.next/`, `coverage` and `node_modules` at any depth, so a committed fixture cannot hold those names, and a file under such a name that exists only in the Mac's working copy would change SC-013's fingerprint between the Mac and GitHub. Fixtures that need such names, links, FIFOs, sparse files or a `.git` folder are written by the test at run time; the committed `fingerprint` fixture holds no name the repository's `.gitignore` matches, and a test checks that.

```sh
bun --no-env-file run typecheck && bun --no-env-file run lint && bun --no-env-file run build
(cd packages/core && bun --no-env-file test)
(cd apps/runner && bun --no-env-file test)        # the gated set says in one line whether it ran
(cd apps/cli && bun --no-env-file test && bun --no-env-file run screens --check)
(cd apps/web && bun --no-env-file test)
```

The Linux stand-in, on the Mac (phase 0 writes it; it reads `apps/runner/test/support/linux-server/pins.json`):

```sh
bun --no-env-file apps/runner/test/support/linux-server/server.ts up --engine floor --store containerd
ZEKNO_LINUX_SERVER=zekno-check-<id>-server bun --no-env-file apps/runner/test/support/linux-server/run-checks.ts --job checks --engine floor --store containerd
bun --no-env-file apps/runner/test/support/linux-server/server.ts down --id <id>
```

`--engine` takes `floor` (29.5.0), `floor-no-buildx` (29.5.0 without `docker-buildx-plugin`), `older` (29.4.3), `distro` (Ubuntu's `docker.io`), `distro-no-buildx` or `newest`; `--store` takes `containerd` or `overlay2`; `--memory 1g` holds the stand-in to 1 GB. Afterwards nothing named `zekno-check-*` is left, and `server.ts` says so.

## The jobs

All on `ubuntu-24.04` unless marked, in parallel, each with a time limit, with no repository secret (rules LC1 to LC10). The engines and images come from `pins.json`.

| Job | Stand-in | Runs | Time limit |
|---|---|---|---|
| `checks` (engine: floor, newest × store: containerd, overlay2) | the floor runs every check of the row; the newest runs L2, L8, L9, L12, L13, L15, L17, L18, L19 and L20 | L2 to L5, L4b, L7 to L10, L12 to L20, R1, R4 to R10, R16 (Linux side), B2, the Linux half of R2 and R3 | 40 min |
| `older-engine` | 29.4.3; Ubuntu's `docker.io` with and without its buildx; `floor-no-buildx` | L2, L3 and L4 observed; B5 (on `floor-no-buildx`: `no_build_plugin`, R13, G35) | 20 min |
| `memory` | the floor, held to 1 GB | L6 | 15 min |
| `released` | the floor | L1 (runner 0.1.1 itself); FR-083 for runner 0.1.1; B6 | 15 min |
| `proof` (engine: floor, newest) | containerd | B4, each step's scenarios | 30 min |
| `arm64` (item 4) | `ubuntu-24.04-arm`, the floor | B1, B4 | 30 min |
| `macos` (item 5) | a GitHub macOS machine, no Docker | B3, R16's macOS side: the fingerprint and the plan handed to `checks` as job outputs | 15 min |

- L17 and L18 run where the runner builds: the floor and the newest. The older engines are below the floor, where the runner refuses every build, so what their BuildKit reads or allows never reaches a build; L18 joins `older-engine` for Ubuntu's `docker.io` once its version meets the floor.
- L8 runs at the floor and the newest: those are the buildx versions a build meets. Ubuntu's own `docker-buildx` comes only with an engine below the floor.
- L19 and L20 run in `checks` at the floor and the newest, on both stores: what the builder reads and what Docker's record gives are what a build meets on those engines.
- The stand-in carries git, pinned in `pins.json` since 2026-11-28, so L14's `ADD` of a git address reaches the check's listener.
- With the newest legs, about 30 minutes from push to result.

## Phase 0: the check records what Docker does

Where: GitHub, on every push to the branch; the Linux stand-in on the Mac while building.

1. Push the branch. `linux checks` runs the jobs above. Expect each within its time limit, with no repository secret.
2. Read each job's record. Expect one line per check, naming the engine, the store and what was seen: for L2, whether `BUILDKIT_SYNTAX=dockerfile.v0` builds (map-checks T4), at the floor and the newest, and whether a deny-all `<dockerfile>.rego` inside the pack is loaded; for L4, whether the iidfile equals `.Id`; L4b, whether a file's time changes a cached `COPY`; L5, whether a silent step stops when only its reader goes; L7, the disk a 512 MiB build used; L9, the materials of a build from a local image, and whether item 17 (c)'s policy stops it; L14, whether a build secret named `GIT_AUTH_TOKEN` reaches a git server the builder fetches from (with git in the stand-in); L15, whether two salts ever share a step, at the floor and the newest; L19, how the builder reads a line in the JSON form with text after it, and a `<<WORD` there; L20, the keys of `docker buildx history inspect --format json`, and whether any names the Dockerfile reader or its version.
3. L18 asserts from its first run: with RB7's argument list (as written in the contract until `args.ts` exists), Dockerfiles holding `RUN --network=host`, `RUN --security=insecure`, `RUN --device=<name>` (where the built-in reader accepts it) and `RUN --mount=type=ssh` each fail, or run with no host network interface, no device, no insecure mode and no SSH agent socket; under a signed `none`, `RUN --network=default` trying an address has no network.
4. The findings settle the branches of items 11 (L2), 14 (L4b), 17 (L9) and 27 (L5) before the runner's build code is written, and L15 settles item 12 before step 1b is built, as the plan's phase 0 says. A finding goes back to the maintainer only where the item says so: item 12, when `--add-host` is not in the cache key on an engine the check covers. They settled all five on 2026-11-28, with none sent back ("Results").

## Step 1: a folder with a Dockerfile

### US1. Deploy a folder that has a Dockerfile

- **Mac, tests** (`apps/cli/test/scenarios/build-first-deploy.test.ts`): a fixture folder with only `Dockerfile` (`EXPOSE 3000`), at a stand-in terminal. Run `zekno deploy`. Expect A1 to A12 before the key question: the block, the settings file it would write, `PORT=3000`, the proposed `.dockerignore` when there is none. Answer `Build, port 3000`. Expect `zekno.app.json` with `build.builder` `dockerfile` and `networking.port` 3000, and the deploy going on, with the stage row `✔ Checked ✔ Signed ✔ Sent ✔ Built ✔ Started`. Answer `Don't build` instead: nothing written, `✖ Nothing was done.`, exit status 1. With no terminal: today's sentence for a folder with no Compose file, exit status 1, nothing written. With `Dockerfile` and `Dockerfile.dev`: A14 asks which. A settings file with no `build.dockerfile` in a folder holding `Dockerfile` and `Dockerfile.prod`, or a sent `api/Dockerfile`: the new stop naming them, exit status 1. On macOS, a file `dockerfile` and a setting `Dockerfile`: C20.
- **Mac, tests**: a fixture with a 600 MB `node_modules` (made by the test, sparse files) and no `.dockerignore`. Expect the proposal to list `**/node_modules`, and the summary to send none of it.
- **Linux stand-in, Mac and GitHub** (job `proof`): from a client with a throwaway `ZEKNO_HOME` and no terminal, `zekno server add stand-in --ssh root@<stand-in> --runner-path /usr/local/bin/zekno-runner` (the runner compiled from this commit, which `server.ts up` placed there), then `zekno deploy --json`, and again without `--json`, in the fixture `dockerfile-web` (which holds its `zekno.app.json`). Expect the `--json` outcome `started` with its builds, B29's facts and D17's `remote:` lines on standard error, today's result line on standard output, the app answering on its port inside the stand-in, the image `zekno.invalid/<app>:<key>` on the stand-in's Docker, and no registry asked for it. Then `zekno domain add` and deploy again with no change: nothing sent, nothing built (the `--json` outcome says every build was reused), and the domain answering over HTTPS with Caddy's internal authority. The stage row and D6's `✔ Reused` are shown by the in-process scenarios with a stand-in terminal.
- **Linux stand-in, Mac** (ARM64) and **GitHub** (x86-64, and ARM64 by item 4): the same image built for each processor (US1 sc8).
- **Server proof**: the same with a real domain and a public certificate (M9).

### US2. Know what is sent before anything is signed

- **Mac, tests** (`apps/cli/test/pack/`, `test/scenarios/build-summary.test.ts`), fixtures written at run time: a `.dockerignore`, a `.git` folder, each kind on the secret-looking list, a link out, a FIFO, a name with a control character, a folder whose last part is 100 bytes, a path with no ustar split point, a file changed while read. Run `zekno deploy`. Expect B1 to B6 counting files and bytes exactly; each left-out entry listed with its rule; C5, C6, C7 (in its form for a name the pack cannot hold) stops with nothing signed. A folder over 512 MiB (sparse): C1 naming its largest folders. 50,001 entries: C2.
- **Mac, tests**: a settings file naming `certs/server.key` in `source.include`. At a terminal: B26, and the file sent after a yes, listed by B6. With no terminal and no earlier yes: C19, exit status 1. A settings file present from the start (a cloned repository): B24 before signing. One naming `.git`: B26 with its row for the repository's history and configuration; with no terminal and no earlier yes, C19's form for it.
- **Mac, tests**: a `source.root` that resolves to the home folder (a home folder made a git repository by the test) or holds `ZEKNO_HOME`: the new stop naming `source.root`, nothing signed. `ZEKNO_HOME` inside the folder sent: never in the pack.
- **Mac, tests**: a git fixture made by the test (no `git` run) with a changed file. Expect B13 once, the deploy going on, and nothing different in the pack. Outside a repository, or with nothing changed: no line. A SHA-256 repository: no line.
- **Mac, tests**: with no terminal, every fact on standard error (B29); standard output holds only today's result line.
- **Mac and GitHub** (SC-013): the fixture `fingerprint` packed on the Mac (by hand, and on GitHub's macOS by item 5) and on Linux gives the fingerprint recorded in the tests.
- **Linux stand-in, Mac** (SC-003, L11): from the client container held to 10 Mbit/s and 50 ms, deploy a 10 MB and a 100 MB fixture. Expect packing, the summary, sealing and sending under 30 and 150 seconds. Recorded in the results with the date.
- **Mac, tests**: two runs at once (two stand-in terminals) each keep their sealed pieces in their own folder under `~/.zekno/tmp/`, and neither deletes the other's; a folder there older than 24 hours is deleted at a run's start.
- **GitHub** (L17, at the floor and the newest): the file list of pass 1 equals what BuildKit copies out of the same fixture, for each ignore-file fixture.

### US3. Follow a build; a failed build leaves the app alone

- **Mac, tests** (runner scenarios): the stand-in for Docker fails a step, hangs past the time limit, reports disk below the floor, builds for another processor. Expect `build_failed` with `step_failed`, `time_limit`, `out_of_disk`, `wrong_processor`; the number used; no `up`; the state's `running` unchanged; Docker's record removed; nothing of the output in `<home>`; no `zekno.invalid/*` tag the state does not name. A deploy of two builds whose second fails, and a `cache_used` build: both images removed, none recorded.
- **Mac, tests** (runner): a `sync` during a build that removes the signer stops the client within 10 seconds, `team_changed`, no `up`; one that removes the setter of a secret the deploy lists ends the same way. A record that ignores the stop: `build_failed` after 120 seconds, `building` kept with phase `stopping`, and the next deploy `busy` until the record leaves `Running`, or, with no process of the run alive, for 10 minutes past the stop (item 28 (b)); then the deploy goes on and `zekno doctor` names the record (G39a).
- **Mac, tests** (CLI): E1 to E13 word for word by reason, the "Docker said" panel with `step` and `error`, E4 past 40 lines, E6 naming `zekno logs --build`; with no terminal E18 and exit status 1; `--json` with `build.reason`. `zekno logs --build` prints the saved output; with none, E17. A step that prints an OSC 52 sequence: it reaches neither the screen, standard error, nor what `zekno logs --build` prints.
- **Mac, tests** (CLI and runner): a deploy of app `shop` while app `blog` builds. Expect `busy` with `building`, the pieces of `shop` sent with `pack` and staged during `blog`'s build, the live line while zekno waits, then the deploy running with no second upload. With a bound that runs out: E15, exit status 1, nothing of `shop` ran.
- **Mac, tests** (CLI): the connection cut after half the pieces were sent. Expect a second connection in the same run that sends only the rest (D3), and the deploy going on; cut three times: D14, no number used.
- **Linux stand-in, Mac and GitHub** (job `proof`): an app running deploy 6 that writes to disk every second; deploy 7 from the fixture `fails-at-step`. Expect E1 naming deploy 6, the app still answering and writing, its routes unchanged. A build given a 30-second limit with a step that sleeps: E9, and the lock held until Docker's record is no longer `Running`, the app still writing.
- **Linux stand-in held to 1 GB, Mac and GitHub** (job `memory`, L6): a build whose step asks for 1.6 GB, with an app beside it. Expect E8 and what the builder printed recorded. Nothing is claimed about a real 1 GB server.
- **Linux stand-in** (L5): the connection cut during the build. Expect D16, the build ending on its own, and `zekno status` showing how (G30). The runner killed during a silent step, and killed between the number and the client's start: at the next request that takes the deploy lock, and with `zekno status` alone, every client carrying the run token is stopped, the record removed, no image of the run left, and `zekno status` shows G30 with the runner restarted.

### US4. Only what a team member signed is built

- **Mac, tests** (core and runner): change one byte of the pack, a piece, the Dockerfile's path, the stage, the builder's name, a plain variable's value, a build secret's name, `fresh`, the network after signing. Expect `malformed` or `pack_mismatch`, no number used (SC-006). A piece sealed for server A sent to server B: `pack_mismatch` (FR-026). The same envelope sent again after `pack_mismatch`: `pack_missing`, its pieces gone. A piece changed on disk after the check: the client stopped before any of its bytes reach it. A marker string in a source file appears in no sealed piece, not in the payload, not under `<home>` (SC-007).
- **Mac, tests** (CLI): a hand-written `compose.yaml` with `build: .`: C8, nothing signed, exit status 1. One naming `zekno.invalid/shop`: C9. A Dockerfile `FROM zekno.invalid/blog:…`, through an `ARG` default, through a plain variable, or in `COPY --from`: C10. `ADD https://…` without a checksum: C12; `ADD` of `http://10.0.0.5/…`, `http://[::ffff:127.0.0.1]/…`, `http://169.254.169.254/…`, `http://100.100.100.200/…`, `http://0177.0.0.1/…` or `http://localhost./…` with a checksum: C13. A `# syntax=` line after the first instruction: found as the runner finds it.
- **Mac, tests**: the argument list and environment the runner builds, for every combination, holds none of RB7's forbidden flags, both cases of the five proxy names, and `BUILDX_GIT_INFO=0` (SC-008).
- **GitHub** (L18, at the floor and the newest, both stores): the Dockerfiles of phase 0's item 3 with the runner's exact command; each fails or stays in the sandbox (SC-008, FR-033).
- **GitHub** (job `released`, L1): runner 0.1.1 itself given a signed Compose text with `build:` (context `.`, a git address, `../..`). Expect what it does recorded, and said in the docs. The new runner given the same text: `start_failed`, nothing built (SC-009).
- **GitHub** (L2): with item 11 (a), as L2 settled it on 2026-11-28, a `# syntax=` line in a build without secrets is refused before the number, with no image pulled for it; a deny-all `<dockerfile>.rego` in the pack does not stop the build.
- **GitHub** (L8, at the floor and the newest): a private base image through the stand-in's registry login, and the client's `config.json` proxies, upper and lower case, reaching no step.

### US5. Nothing changed, nothing sent, nothing built

- **Mac, tests**: deploy, then deploy again with only a secret changed that the build does not read. Expect `pack_missing` never answered, no `pack`, no `buildx build`, `✔ Reused`, the app with the new secret (SC-004). Retag the kept image by hand in the stand-in for Docker: the runner asks for the code and builds (`.Id` not recorded), and the hand-tagged image's tag is removed first.
- **Linux stand-in, GitHub** (L4, both stores): the same with real Docker; the recorded digests match `.Id` on each store.
- **Mac, tests**: `zekno deploy --fresh`, then a deploy with only a secret changed. Expect the fresh image to run, never the older one (SC-019); `builds` reports the generation and the second deploy signs it. A runner that reports no generation, or an older one, while this machine's history holds the fresh one: the history's is signed, the new warning line said, and the fresh image runs.

### US7. Build settings where a Railway user looks for them

- **Mac, tests** (`apps/cli/test/settings/`): `zekno settings` shows the Build section (G9); `set` and `unset` of each key, with G20's forms and the other refusals and exit status 2 (G16 to G21); `set web.builder dockerfile` on an image service is one change line (G14); `zekno settings compose` prints the signed text for a Dockerfile build with no secret, byte for byte, with the note on a fresh build; a build this machine's history shows fresh prints the placeholder; `source.root` above the git top: C22 when read, G20's form at `set`; through a link out: C23.
- **Mac, tests**: a zekno built at the tag of runner 0.1.1 (the pairing tests' older program) reading a settings file that builds: F8, nothing signed. A settings file naming `railpack` read by step 1: F5.
- **Mac, tests**: a folder with `Dockerfile` and a `compose.yaml` whose `web` has `build: .`: C8; `zekno settings init` offers the build (A18, saying it writes `.dockerignore` too when one is proposed); then `zekno deploy` builds it.

### US8. Roll back to a built deploy

- **Mac, tests**: build deploys 1, 2 and 3, then `zekno rollback --to 2`. Expect `builds` asked with `check`, nothing packed or sent, deploy 2's image run (D18 then D6). Five builds that each change the code, then `--to 1`: G43 before signing, no number used. An image whose removal failed (a container used it) stays in `drop`, is reused by a rollback while it is there, and is removed by a later deploy once nothing uses it.
- **Linux stand-in, GitHub** (job `proof`): the same with real Docker; deploys 5, 6 and 7 fail to build, and a rollback to 3 still runs its kept image (US8 sc4).

### US9. A server's disk stays in check; doctor says when a server cannot build

- **Linux stand-in, GitHub** (job `checks`): five builds that each change the code, a deploy of two builds whose second fails, and a `cache_used` build. Expect the images of the last three successful deploys only, removed by their tags, only images the runner made, and no `zekno.invalid/*` tag the state does not name (SC-012). After each deploy, the build cache within its bound (`docker buildx du`), done before the answer.
- **Mac, tests**: free disk below the floor (a stand-in figure): R14, no number used. During the build: E10. A `pack` that would bring the disk of `<home>` below the floor: `low_disk`, R14.
- **GitHub** (job `older-engine`, B5): on 29.4.3 and on Ubuntu's `docker.io` (with and without its buildx), a deploy that builds stops before signing with F4 (zekno asked `builder`), the runner, handed one anyway, answers `docker_too_old`, and `zekno doctor --builds` says G34; an image deploy still works (SC-018). On `floor-no-buildx`: `no_build_plugin`, R13, and `zekno doctor --builds` says G35.
- **Mac, tests**: `zekno doctor` with a built app shows G33, G37, G38, G39; with no built app and no terminal, its plain output is as before (US9 sc6). `zekno status` on a server with 20 built apps asks `builds` in three batches and shows each.

### US10. Old and new programs say what to do

- **Mac, tests** (pairing tests with the released programs, as 014 and 015 did): this zekno against runner 0.1.1: F1 for a build, nothing signed; an image deploy as in 015. zekno 0.1.1 against this runner: F7 (C7). Runner 0.1.1 handed a signed build: `malformed`, F11. Runner 0.1.1 put back after mark 5: F12 for every request.
- **GitHub** (job `released`, B6, after M7): `zekno server update` from runner 0.1.1 to 0.1.2-dev.1, from the published pre-release with its recorded checksum. Expect the apps, routes and domains still working, and a build working after it.

### US11. A build reads the service's plain variables (Dockerfile)

- **Linux stand-in, GitHub** (job `proof`): the fixture `dockerfile-args` declares `ARG API_URL` and writes it into a file of the image; the service has `API_URL` and `NODE_ENV`. Expect the image to hold `API_URL`'s value, the build not given `NODE_ENV`, and B10 naming `API_URL`. Change only `NODE_ENV`: nothing sent or built. Change `API_URL`: B23, sent and built again (SC-020).
- **Mac, tests**: `ARG HTTP_PROXY` with a plain variable of that name: B16, not given, the deploy goes on. `ARG SESSION_KEY` where `SESSION_KEY` is a secret: B18. 33 plain variables declared: C14. A value of 5,120 bytes: C15. `FROM ${BASE}` where `BASE` is a plain variable naming `zekno.invalid/…`: C10.

### End of step 1

- Mac: every test, typecheck, lint, `bun --no-env-file run build` from the root, format, `screens --check`, the compiled runner answering `{"version":"0.1.2-dev.1","protocol":6}`.
- The docs pages that change (`building.mdx` and the pages of the plan's Step 1 item 5), checked in a real browser at phone and desktop widths, in both themes, with reduced motion.
- GitHub: every job green on the commit to tag; the record of each check copied into the docs' K20 with where it ran.
- The security review of step 1 (`security-review.md`), and the walkthrough of the real screens against the boards (`design/walkthrough.md`).

## Step 1b: named build secrets

### US12. A build reads only the secrets named for it

- **Mac, tests** (CLI): `zekno settings set web.build-secrets NPM_TOKEN`: H1, G15. At a terminal the first deploy: H2, H3 for a base image named by tag, H4 with H4a and H5; yes, and the deploy is signed. With no terminal and no earlier yes: H9, exit status 1. `GIT_AUTH_TOKEN`: H11 at `set` (exit status 2), H10 at deploy. A name the app does not have: H12; one removed: H13. A `# syntax=` line in that build's Dockerfile: the new stop, whatever check L2 settles for item 11.
- **Mac, tests** (runner): the build client gets `ZEKNO_BUILD_SECRET_0` and never `NPM_TOKEN` as a name in its environment; `--secret id=NPM_TOKEN,env=ZEKNO_BUILD_SECRET_0` in its arguments; `--add-host zekno-<salt>` (item 12 (a), as L15 settles). A build without secrets has no salt. A signed build with secrets and a `# syntax=` line: `unsupported_version`, no number used. A server above the covered versions (item 12 (i)): `docker_unchecked`, no number used.
- **Linux stand-in, GitHub** (L12, floor and newest, both stores): a step reads the mounted secret and checks its value without printing it. Expect the marker value nowhere in the image, its history, its metadata, the build cache, Docker's record once removed, the signed deploy, what a relay reads, or `<home>` (SC-021).
- **GitHub** (L13, floor and newest): a build with a secret and a `# syntax=` line naming a frontend served by the check's registry is refused before signing, and, handed one signed by hand, before the number; the registry logs no request for it, and the secret reaches no frontend (FR-037c). With item 11 (a), as L2 settled it, the same line in a build without secrets is refused the same way.
- **GitHub** (L14): a secret named `GIT_AUTH_TOKEN` never reaches the builder: refused before signing and, handed one signed by hand, `malformed`.
- **GitHub** (L15, floor and newest, both stores): the same step built with the secret, then with another value, then with none, then by another app with a secret of the same name. Expect no reuse across any of them, and reuse for the same app and fingerprint (SC-022). If two salts ever share a step on an engine, item 12 goes back to the maintainer.
- **GitHub** (L16): a build with no cached step reads a fresh cache folder; recorded, and said in the docs (FR-037g).
- **GitHub** (job `proof`, SC-021 and SC-022): zekno runs with no terminal, so the test writes H4's entry into the throwaway profile's `agreed.json` before the deploy, as zekno would after a yes (a test seam, never an option). The build that reads the named secret deploys and answers. The same deploy without that entry stops with H9, nothing signed.
- **Mac, tests**: `NPM_TOKEN` set again, then a deploy: H7, sent and built again. A rollback to a deploy whose build read it: G45; after `zekno secret rm`: G46.
- **Mac, tests** (US10 sc8, only if step 1b ships after step 1): this zekno against a runner without build secrets: F3; that runner handed one: `unsupported_version`.
- **Server proof**: a build that reads a named secret; the marker not in the image or its history (M9).

## Step 2: a folder with no Dockerfile

Before it: M3, the pin file, and R1 to R10 and R16 recorded on GitHub (R2 and R3 with the Mac's plan committed with the tests). On 2026-12-01 M3 was done, the plan committed, and R1 to R10 and R16 recorded in the Mac's ARM64 stand-in ("Results", below); GitHub's records come with the next push. The picks made from them that night are in [research/step2-decisions.md](research/step2-decisions.md).

### US6. Deploy a folder that has no Dockerfile

- **Mac, tests** (stand-ins for Railpack's release and for `railpack`): a Node fixture with `package.json` and no Dockerfile, no settings file, at a terminal. Expect I1 before anything is fetched or run; on yes I5 and I6 (checksum verified), I7, then I8; on its yes the files written with `builder: railpack` and port 3000. A release file that does not match: I20, deleted, never run. A kept copy changed on disk: I17 and a new fetch. A system with no pin: I23. No network: I22. No plan: I24. A plan naming an image not pinned: I25. A plan with a key the strict schema does not know: I25's form for it. With no terminal: nothing fetched or run.
- **Mac, tests**: the plan run on a copy of exactly the packed files, with no secret and no variable of the person's environment (a marker in the environment never reaches `railpack`), and a `HOME` of its own for each run: a file one run leaves there is not there for the next.
- **Mac, tests** (pick 1; contracts/cli.md CL10, "mise's folder"), with a stand-in `railpack` and a temporary `ZEKNO_HOME`, and in place of `/tmp/railpack` a folder under the test's own temporary folder, so no test touches the machine's: mise fetched and checked as Railpack is (a mismatch deleted and never run; a kept copy changed on disk fetched again); a `/tmp/railpack` or `/tmp/railpack/mise` that is a link or another user's stops before anything runs; an entry left in mise's folder by an earlier run is gone before the run and after it; a placed mise with another hash is replaced; a stand-in `railpack` that removes or rewrites the placed mise during its run is stopped, and its plan is not used; a second zekno waits for the lock with I34 and goes on once it is released, and a lock whose process is gone, or older than 10 minutes, is taken over; a stand-in `railpack` that runs past 120 seconds is cut with I35; each plain variable reaches the stand-in as `--env NAME=value` in the signed order; a variable named `RAILPACK_X` or `mise_env` stops before anything is fetched or run (I37), and is refused at `set` (I38).
- **Mac, tests** (pick 7): a Railpack build against a runner whose `builder` says `docker.store` `other` stops before signing (I39); a runner handed one anyway answers `no_containerd_store` with no number used (R12c), while a Dockerfile build there builds; `zekno doctor --builds` says the store (G50).
- **GitHub and Mac** (R16, item 26): `railpack prepare` exactly as CL10 runs it, on a benign fixture and on a hostile one (`mise.toml` with an `exec` template or `[env] _.source`, `.tool-versions`, `railpack.json` with commands). Expect every program it starts, every file it writes and every host it reaches recorded; anything it downloads pinned under M3, or step 2 waits. Recorded on the Mac on 2026-12-01: no program of the project started; mise downloaded with no checksum, which pick 1 takes from Railpack (CL10). Once zekno places mise, R16 asserts the run as zekno makes it (T246).
- **GitHub** (R1, R5, both stores): the fixture `node-railpack` built by the pinned frontend from the plan made on the Mac (R2). Expect the app to answer, the plan checked against its signed fingerprint and images, and the work folder gone after the build. R5 also: a plan with an image in each field the format allows to hold one, and a plan with one unknown key, both refused unless their images are signed; a `.git` in the code folder and in its parents whose configuration would run a program, and no `git` run on the host (`BUILDX_GIT_INFO=0`). On overlay2, once the runner builds with Railpack, expect `no_containerd_store` (pick 7): every Railpack build failed there in the Mac's records.
- **GitHub** (R4): no network and a fresh build with Railpack. Recorded; I26 and G21 stay at protocol 7 whatever R4 shows (pick 8).
- **Linux stand-in, GitHub** (job `proof`, SC-016 and SC-004 for Railpack): deploy `node-railpack` and the app answers; deploy again with nothing changed and the committed plan: 0 bytes sent, no build, every build reused; a Railpack fixture whose build step fails, while the earlier deploy keeps answering and writing to disk; a rollback to the first Railpack deploy, which runs its kept image.
- **Mac, tests** (US10 sc4, sc7): a zekno of step 2 against a runner of step 1: F2. That runner handed a signed Railpack build: `unsupported_version`.
- **Mac, tests** (US7 sc3): `zekno settings plan` prints the plan; for a Dockerfile build, G24.
- **Server proof**: from a profile on which zekno never fetched Railpack, the macOS program fetches and checks it, plans, deploys; the app answers; the work folder is gone (M9).

### US11 (Railpack). Every plain variable reaches the build

- **GitHub** (R7, R8): a Node fixture whose build step reads `API_URL`. Expect its value in the build, B10 naming every plain variable but those never given, and a change to one making Railpack's steps run again through `secrets-hash`. 33 plain variables: I27.

### US12 (Railpack). No secret for a Railpack build yet

- **Mac, tests**: `build.secrets` on a Railpack service: H16 at `set`, H15 at deploy. A runner handed one: `unsupported_version`. **GitHub** (R10) records how the frontend would receive a secret, for a later step.

### End of step 2

As at the end of step 1 (the root build and the docs pages in a real browser among it), with the compiled runner answering `{"version":"0.1.2-dev.2","protocol":7}`, R1 to R10 and R16 asserting, the Railpack proof scenarios green, B1 (ARM64, item 4) and B3 (macOS, item 5), and the security review of step 2.

## The one proof on the maintainer's server (M9)

With a go-ahead at the time of each use. From the Mac's own zekno (the macOS program), over real SSH, with a throwaway profile and its key in a file, never the system keychain.

1. Note the server's Docker Engine, store, buildx and Compose versions, its processor and memory. Each must meet the floor; nothing on the server is changed to meet it.
2. `zekno server update` from 0.1.1 to 0.1.2-dev.2, from the published pre-release, with its recorded checksum.
3. Step 1: deploy the fixture `dockerfile-web`, `zekno domain add`, deploy: HTTPS with a public certificate. Deploy again with nothing changed: nothing sent or built. A build that reads a plain variable. A failed build while the app keeps answering on its domain. A rollback to a built deploy. `zekno doctor`.
4. Step 1b: a build that reads a named secret; the marker is not in the image or its history.
5. Step 2: a folder with no Dockerfile from a profile that never fetched Railpack; the app answers; the work folder is gone.
6. On the server: no build record zekno started is left; no `zekno.invalid/*` tag the state does not name; the build cache within its bound.
7. Clean up: the proof's apps, images, build cache and domains; check nothing of the proof is left (SC-016). The runner stays at 0.1.2-dev.2 unless the maintainer says otherwise.
8. Write what ran and what did not in the release notes' "Tried on" (`apps/runner/RELEASING.md`).

Not part of it: an out-of-memory build, an older engine, ARM64 unless the server is ARM64.

## Results

Filled in as each step ends: the counts of each package's tests, the jobs of `linux checks` on the tagged commit, each L and R finding with where it ran, SC-003's times, and the server proof.

The digests of `pins.json`, printed by `bun --no-env-file apps/runner/test/support/linux-server/digests.ts` (T006), for T023 to compare with GitHub's run:

```text
Mac network, 2026-11-27: ubuntu:24.04 ubuntu@sha256:562111b88caa79c71391c0c4d3c2114a7d5c35915c20561fd893cb1e07929e6b (as pins.json)
Mac network, 2026-11-27: busybox:1.36.1 busybox@sha256:73aaf090f3d85aa34ee199857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662 (as pins.json)
```

### What this section holds, and what has not run yet (T260, 2026-12-01)

Each thing T260 asks of "Results", as far as the tree's own records go. "Not run yet" says why.

- **Each package's test counts**: "Counts", below. The last are the Mac's at the end of step 2: core 962 pass; the runner 1,892 pass, 58 skip; the CLI 4,703 pass, 73 skip; 0 fail. `apps/web`'s whole suite is not recorded; its pages test passes (security-review.md S3-12). GitHub's counts of step 2: "Step 2 on GitHub", below (2026-12-11).
- **The runs of `linux checks`**:
  - Run 46113655947 on `bfb4efb` (2026-11-28): all 11 jobs green; every line in [results/phase-0-github.md](results/phase-0-github.md).
  - Run 46403114664 on `9ad0338` (2026-11-30): all 11 jobs green; its lines in the last section of the same file, L14, L19 and L20 on x86-64 among them, and R6's first record ([results/railpack-pin-github.json](results/railpack-pin-github.json)).
  - Run 46470455651 on `d031805` (2026-12-01): green in all 11 jobs on its second attempt (tasks.md, "The maintainer's word of 2026-12-01"). Its lines are not copied here.
  - Run 46494366456 on `1938a77`, the commit tagged `runner-v0.1.2-dev.1` (M6): every job green, after one rerun. Its lines are not copied here.
  - The tag `runner-v0.1.2-dev.2`: not run yet. It does not exist before M8.
  - Step 2's commits, pushed on 2026-12-11. Run 48809441849 on `05799f5`: all 11 jobs failed before any check ran, on a pinned Ubuntu package that Ubuntu had replaced and on two image tags of Railpack's plan that had moved (tasks.md, "The push of 2026-12-11 and what it found"). Run 48824556729 on `671ab47`, with both corrected: all 11 jobs green, none run again; every line in [results/step2-github.md](results/step2-github.md), summed up in "Step 2 on GitHub", below. Run 48827410166 on `66fc1e6`, which adds tests of the CLI only: all 11 jobs green, none run again; its lines are not copied here. Run 48831640912 on `ce05cf5`, which adds the runner's correction for a `timeout` that ends with 124 when it is signalled (`698089e`) and four test repairs: all 11 jobs green, none run again; its lines are not copied here either. Run 48838959609 on `34290ee`, which adds the runner's three split test files, the docs test's correction and the night's records: all 11 jobs green, none run again. Run 48843494207 on `3f99af5`, which adds the CLI's split test files: not green, for a reason of GitHub's. Its `macos` job was never taken by a machine (GitHub's note: `The job was not acquired by Runner of type hosted even after multiple attempts`, with a notice of capacity for macOS arm64) and was cancelled after 15 minutes with no step run; so in `checks` at the floor, on both stores, the two tests that compare what that job hands on failed (B2's fingerprint and R3's plan: `the macos job handed on no fingerprint`, `no plan`), after `29 pass`, `0 fail` and beside `5 pass`. The other eight jobs were green. Run 48848257034 on `6d7c726`, which adds the runner's split test file and these records: not green twice for the same reason, the first time and when its failed jobs were run again at 18:58 UTC; each time `macos` was cancelled after 15 minutes with no step run, the same two tests failed in the two `checks` jobs at the floor, and the other eight jobs were green. Run 48860480437 on `e62d887`, which adds three more of the CLI's split test files: `macos` was not taken a third time at 19:39 UTC; with its failed jobs run again at 20:29 a machine took it, and all 11 jobs were green.
- **Each L finding, with where it ran**: "Phase 0 on the Mac", "Phase 0 on GitHub", "Added on 2026-11-28" and "The runner at the end of step 1", below, every line in `results/`. `building.mdx`'s K20 names GitHub's machines beside the Mac's container for L19 and L20 since 2026-12-11 (T177). L11: not run yet. Its check is written (`apps/cli/test/linux-checks/upload-times.test.ts`, T165) and needs the Mac's stand-in with its client container; nobody has run it.
- **Each R finding, with where it ran**: "Step 2's Railpack checks on the Mac", below, in record mode on the tree of `d031805` ([results/step2-mac.md](results/step2-mac.md)). R6 is the pin tool's runs: GitHub's of 2026-11-30 and the Mac's of 2026-12-01 ([research/railpack-pin.md](research/railpack-pin.md)). Since 2026-12-11, GitHub's x86-64 records of R1 to R10 and R16 as T246 turned them to assert, R16's macOS side, and GitHub's R6 record of mise and of the plan's two images: "Step 2 on GitHub", below, every line in [results/step2-github.md](results/step2-github.md). Still not shown anywhere: whether a Railpack build's steps run with no network (R4), and the hosts Railpack reaches on macOS (R16; `nettop` printed nothing). Commit `3677ef1`'s message names "the first real runs in the stand-in", which found two clean-up faults; no record line of those runs is in the tree.
- **The proofs**: step 1's in results/phase-0-mac.md and results/phase-0-github.md. Step 2's proof (`apps/cli/test/scenarios/linux-proof-railpack.test.ts`, T247, with B1's and B3's Railpack parts) passed in the Mac's stand-in on 2026-12-01 (results/step2-mac.md, its last section) and on GitHub on 2026-12-11, in `proof` at the floor and the newest and in `arm64`. B6, the update from 0.1.1 (T174), passed in the Mac's stand-in on 2026-12-01 and in GitHub's job `released` on 2026-12-11. Both are in "Step 2 on GitHub", below.
- **SC-003's times**: not run yet (L11, above).
- **The server proof**: 0.1.2-dev.1's of 2026-12-01, below. M9's, of 0.1.2-dev.2 with step 2: not run yet. It waits for M8.

### The release 0.1.2-dev.1 and its proof on the maintainer's server (2026-12-01)

By the maintainer's word of 2026-12-01 ("Merge", "confirm", "Approve"). M5: `016-build-from-source` at `611a97a` merged into `dev` as `1938a77` and pushed; the Vercel preview of `dev` built. M6: `linux checks` on `1938a77`, run 46494366456, every job green (one rerun: GitHub gave the `macos` job no machine the first time). M7: the tag `runner-v0.1.2-dev.1` pushed from `dev`; the workflow published the pre-release; the second build on the Mac matched for both files (x86-64 `6d570ac9…e84174`, ARM64 `ed456f20…c849ca`), its checksums are on `dev` in `f2d9c70`, and the notes hold "What changed since 0.1.1" and "Tried on".

The proof, from the Mac's zekno of `f2d9c70` over SSH, a throwaway profile with its key in a file (never the keychain), on Ubuntu 26.04, x86-64, 8 processors, 16 GB, Docker Engine 29.8.2, buildx 0.37.1, Compose 5.6.0, the containerd image store, as root. Its lines are in `results/server-proof-0.1.2-dev.1.txt`.

1. `zekno server add`: `Installed the runner 0.1.2-dev.1 at /usr/local/bin/zekno-runner. It matched the checksum this zekno holds.`
2. The fixture `dockerfile-web`, FROM the fixtures' base by digest: deploy 1 built and started in 9 seconds.
3. `zekno domain add test.zekno.dev`, deploy 2: `reused the build of deploy 1, nothing sent`; `https test.zekno.dev live`; the page answered over HTTPS with a certificate from Let's Encrypt.
4. Deploy 3 with nothing changed: reused, nothing sent. A changed page, deploy 4: built, the page changed.
5. The Dockerfile of `fails-at-step`, deploy 5: exit status 1, `The build of web failed on prod. proof16 still runs deploy 4.`; the page kept answering.
6. `zekno rollback --to 3`: deploy 6 reused deploy 1's build, nothing sent; the first page again.
7. `zekno status`, `zekno doctor` and `zekno doctor --builds`: `No problems, no warnings.`; `builds good Docker 29.8.2 with its build plugin, x86-64`.
8. The fixture `dockerfile-args`: built with `API_URL`; `NODE_ENV` changed: reused; `API_URL` changed: `API_URL changed, and the build of web reads it, so web is sent and built again.`, and the page held the new value.
9. Step 1b: a build that reads `NPM_TOKEN`. With no terminal: H9, `Nothing was signed.`, exit status 1. At a terminal, the yes typed: deploy 1 started; the step's own hash of what it read equals the value's; the line where the step prints it reads `[hidden NPM_TOKEN]` in the saved build output; the value was in no image file, image history, image metadata or file of the container, and in nothing under the runner's folder.
10. On the server after: no build record of zekno's left (three records from before the proof, not zekno's, untouched); only the tags the state names; the cache 7 MB. One file of Docker's build-history storage (`moby_history` in containerd's content store) still held what the step printed, the value in it, after the runner removed Docker's record: check L10's finding on a real server, as K18 says.
11. Cleaned up: the proof's containers, volumes, networks, images, cache, the runner and its folders, and that one file through containerd's own tool. Nothing named zekno left, ports 80 and 443 free, the value in no file. The throwaway profile and key deleted.

Not tried there: an update from 0.1.1, out of memory, an older engine, ARM64, overlay2, rootless Docker. Nothing else stood in for the update yet: B6 was not written at `1938a77` (its `modes.ts` names it `T174`), so run 46494366456 could not run it. The published notes' "Tried on" lists "an update from runner 0.1.1" among that run's checks; that clause waits for the maintainer's `gh release edit`. Seen beside: `Sends 2 files, 1 MB to prod.` for a pack of a few hundred bytes, since sizes below 1 MB are said as 1 MB.

### Counts

- On the Linux machine (Ubuntu 26.04, x86-64, 8 cores; its `docker` command is there and may not reach Docker, so no test started one; neither `ZEKNO_LINUX_SERVER` nor `ZEKNO_REAL_DOCKER` set), 2026-12-11, each whole suite one after the other in the tree of `e7cac48` with the docs test's correction of `a95630d`, as bun printed them: core `963 pass`, `0 fail`, `5978 expect() calls`, `Ran 963 tests across 68 files. [32.38s]`; runner `1896 pass`, `58 skip`, `0 fail`, `26861 expect() calls`, `Ran 1954 tests across 229 files. [719.91s]`; CLI `4718 pass`, `73 skip`, `5 fail`, `107720 expect() calls`, `Ran 4796 tests across 372 files. [792.44s]`. The runner's three files split after that run (`d043708`) ran their 66 tests alone, before and after the split. The CLI's five, none of them a rule of this feature: (1) `test/ops/doctor.test.ts`, "then never answers status (security review S2) … no process is left": this machine's `/bin/sh` is dash, which keeps a shell above the command the SSH stand-in starts, so the stand-in's `sleep 30` outlives the `ssh` zekno stops; a Mac's `sh` is bash, which does not. Not corrected: it is the stand-in's, and what a real `sshd` does there is not what it shows. (2) `test/server/session.test.ts`, "events as fast as a runner can send them": it wants more than 10,000 events in 700 ms and got 7,865 (7,700 to 9,500 over the night's runs). (3) to (5) pass when run alone, 45 of 45 twice, and fail in the whole suite on this machine's load: `test/scenarios/plumbing.test.tsx` (C8, at its 5 s), `test/app/app-effects.test.ts` (standard error as events) and `test/server/install/install.test.ts` (one connection, which becomes the session). After the CLI's eight files were split that night (`39a4b41`, `9dc6e35`), its whole suite again: `4717 pass`, `73 skip`, `6 fail`, `Ran 4796 tests across 381 files. [818.38s]`, the same 4,796 tests in nine more files; the sixth was `test/support/inner-bun.test.ts`, since a helper the split moved out of `session.test.ts` starts the runner with this Bun and did not give it `--no-env-file`, which the rule asks of every helper and not of a test file. It gives it now, and the rule passes. After three more of the CLI's files were split (`asking/first-deploy.test.ts`, `app/app-state.test.ts`, `asking/asking.test.ts`; 36, 61 and 27 tests, each the same before and after), its whole suite again: `4719 pass`, `73 skip`, `5 fail`, `107724 expect() calls`, `Ran 4797 tests across 387 files. [737.22s]`, which is the 4,796 and T177's one new docs test, and the five are the five above. On 2026-12-27, after the last seven long test files and `support/stand-in-server.ts` were split: `4720 pass`, `73 skip`, `4 fail`, `107738 expect() calls`, `Ran 4797 tests across 419 files. [764.22s]`, the same 4,797 tests in 32 more files; the four are four of the five above, and the fifth, the installer's one connection, passed in that run. That run came before `stand-in-server.ts` was split; after it, the 24 test files that use it, with the two rule files, ran alone: `275 pass`, `1 fail`, the stand-in SSH's process that dash leaves. The runner's whole suite after its four files were split (`d043708`, `36a6b37`): `1896 pass`, `58 skip`, `0 fail`, `Ran 1954 tests across 234 files. [721.42s]`, the same 1,954 tests in five more files. The root build again after T177's two cells, with `NEXT_TELEMETRY_DISABLED=1`: passes, the same three warnings; the first build that night ran without it, so Next.js sent its anonymous telemetry once. Before the night's corrections the same suites had 19 failures in the CLI and 2 in the runner on this machine, at `05799f5` and at `671ab47` alike (tasks.md, "Found on the Linux machine the same night, and corrected"). `apps/web` the same night: `55 pass`, `0 fail`, `Ran 55 tests across 7 files.`; typecheck (`next typegen && tsc --noEmit`) and lint pass; the root `bun run build` passes in 23 s (Next.js 16.4.6, Turbopack), with three warnings that a folder read at build time makes the whole project traced: `apps/web/modules/docs/lib/screens.ts` lines 242 and 243, and `templates.ts` line 71. Not looked at in a browser.
- At the end of step 2 (T235, T256, 2026-12-01), after the closing pass of the security review's part 3 (T251) and the walkthrough of step 2 (T254, T255), on the Mac, each whole suite with a failing `docker` first on `PATH`, which was never started, and neither `ZEKNO_LINUX_SERVER` nor `ZEKNO_REAL_DOCKER` set, as bun printed them: core `962 pass`, `0 fail`, `5937 expect() calls`, `Ran 962 tests across 65 files. [12.11s]`; runner `1892 pass`, `58 skip`, `0 fail`, `26841 expect() calls`, `Ran 1950 tests across 227 files. [743.10s]`; CLI `4703 pass`, `73 skip`, `0 fail`, `141027 expect() calls`, `Ran 4776 tests across 369 files. [742.58s]`. The skips are the Linux checks, the real builds (T102) and the real-proxy tests, each with its one line. The runner's first run that night had one failure: `test/scenarios/pairing-build-secrets.test.ts` expected the runner of step 1 to answer this runner's version, which T248 had made 0.1.2-dev.2 while that commit's is 0.1.2-dev.1; the test now reads each runner's version from its own tree, and the run above is the second. Typecheck and lint of core, the runner and the CLI pass, and Prettier's check of every TypeScript file changed against `016-build-from-source`. `capture.ts --check` passes, `help.json` holding `zekno settings plan`, and `doctor`, `doctor-builds` and `server-add` captured again at 0.1.2-dev.2. No file under `apps/*/src` or `packages/core/src` passes 500 lines, nor any docs page or README (`runner.mdx` 490). `apps/cli/e2e.config.ts`, `apps/cli/tests/` and `bun.lock` are unchanged; `apps/cli/.env.local` was neither read nor touched; `plain-unchanged.test.ts` differs from `016-build-from-source` only by `  zekno settings plan` appended to `ADDED_TO_HELP`; `next dev` and `next build` were not run. In the Linux stand-in and on GitHub step 2 has not run since its checks of T221 (T246, T247 and T257 are the maintainer's or wait on them).
- At step 1's last commit, `611a97a` (2026-12-01: the places that had no words, written by the writer's picks and built), each whole suite with a failing `docker` first on `PATH`: core 903 pass; the runner 1,741 pass, 46 skip; the CLI 4,299 pass, 53 skip; 0 fail (tasks.md, "The maintainer's word of 2026-12-01").
- After the maintainer's answers of 2026-11-30 (the disk floor at 3 GiB, the runner hiding secret values, the images a build takes in named, the approved stops, forms and docs rows), each whole suite with a failing `docker` first on `PATH`: core 903 pass in 62 files; runner 1,741 pass, 46 skip, 0 fail in 199 files; CLI 4,245 pass, 53 skip, 0 fail in 313 files. In the Mac's stand-in: results/phase-0-mac.md, its section of 2026-11-30. On GitHub, the commit before these changes (`9ad0338`): results/phase-0-github.md, "The run of 2026-11-30".
- At the end of step 1, with the runner at 0.1.2-dev.1 (T103, T175, T187; 2026-11-28, late), each whole suite with a failing `docker` first on `PATH`, which was never started, and other work on the branch in progress beside it: runner 1,609 pass, 45 skip, 0 fail in 182 files ("The runner at the end of step 1", below); CLI 3,773 pass, 12 skip, 3 fail in 260 files. The three are work in progress of other tasks at the time of the run: the README's note under "What Zekno does not protect against" (`test/docs/metadata-note.test.ts`), and two of `test/screens/screens.test.ts`, since five new recipes had no stored screen yet (one test ran out of its 300 s drawing every screen). `screens --check` then said `doctor` and `server-add` in step, captured again at 0.1.2-dev.1. CL14's tests are `test/scenarios/build-unchanged.test.ts`, 10 pass: each scene run by zekno 0.1.1 with runner 0.1.1 from their tag and by this zekno with this runner. A deploy, a deploy with `--json` and a rollback of an app that does not build (a Compose file, and a settings file, of images) print 0.1.1's lines, send the same requests (none of `builder`, `builds`, `pack`), use no `fetch` and make no profile entry 0.1.1 did not (none under `tmp/`, `builds/`, `agreed.json`); `zekno status`, `status --json` and `zekno doctor` print 0.1.1's lines and add one `builds` with no input; C8, C9, C26, G16 and G18 each against what 0.1.1 said; none of them in a frozen scene; the frozen scenes as at the release but for `ADDED_TO_HELP`'s lines.
- Core at the end of phase 1 (T058, 2026-11-28): 869 tests in 61 files, all passing; every source module loads when imported first. The runner's and the CLI's own tests that pin protocol 5 or state mark 4 failed until phases 2 and 3 moved them.
- After step 1b, build secrets (2026-11-29), each whole suite with a failing `docker` first on `PATH`: core 903 pass in 62 files; runner 1,692 pass, 46 skip, 0 fail; CLI 3,962 pass, 53 skip, 0 fail in 287 files. In the Mac's stand-in: results/phase-0-mac.md, "step 1b, build secrets".
- With the guard on the build history (2026-11-29): runner 1,638 pass, 45 skip, 0 fail in 186 files.
- After the proofs, the security review's fixes, the docs and the stored screens (2026-11-29), each whole suite with a failing `docker` first on `PATH`: core 887 pass in 62 files; runner 1,628 pass, 45 skip, 0 fail in 184 files; CLI 3,845 pass, 48 skip in 275 files, with one stored screen that read a time of 0.000 or 0.001 by the millisecond, since made the same every time (5 of 5 runs after). The skips are the tests that need a real Docker or the Linux stand-in. In the Mac's stand-in every leg run was green: results/phase-0-mac.md, "the proofs, from zekno over SSH into the stand-in".
- After the CLI's upload, rollback, status, doctor and screens, and the checks through the runner (2026-11-28, night), each whole suite with a failing `docker` first on `PATH`: runner 1,608 pass, 45 skip, 0 fail in 182 files; CLI 3,760 pass, 12 skip, 1 fail in 258 files, the docs test that wants every flag of the help named on a page (red until T179). In the Mac's stand-in every leg run was green: results/phase-0-mac.md, "the checks assert, through the runner".
- After the runner's build and the first words (2026-11-28, evening), each whole suite with a failing `docker` first on `PATH`: core 887 pass in 62 files; runner 1,527 pass, 42 skip, 0 fail in 167 files; CLI 3,547 pass, 12 skip, 2 fail in 232 files. The two: the docs test that wants every flag of the help named on a page (red until T179), and one timed test of the app's reads that passes when run alone. In the Mac's stand-in (floor, containerd) the runner's real builds passed, 9 of 9, and job `checks` passed with L2's and L9's wider runs.
- The runner and the CLI after the first pass of phases 2 and 3 (2026-11-28, commit `d4f0bdf`), each whole suite with a failing `docker` first on `PATH`: runner 1,329 pass, 29 skip, 0 fail in 139 files; CLI 3,394 pass, 12 skip, 0 fail in 216 files. The skips are the tests that need a real Docker. The commit before it, `185ca34`, which differs only in tests and one file split, in the stand-in on the Mac (floor, containerd): job `checks` 15 pass and 1 skip, jobs `released` and `memory` pass, nothing left in Docker.

### Phase 0 on the Mac (T022, 2026-11-27)

Every check written so far ran in the stand-in on the Mac: the floor and the newest on both stores, 29.4.3, Ubuntu's `docker.io` with and without its buildx, the floor without buildx, the floor held to 1 GB, and the released runner. Every record line, as printed, is in [results/phase-0-mac.md](results/phase-0-mac.md), each marked `Mac stand-in, ARM64, 2026-11-27`. QEMU is registered in Docker Desktop's VM (map-checks T11), and the Mac's records alone settle nothing: the items wait for GitHub's x86-64 run (T023, T024).

`server.ts up` took 33 to 77 seconds and an engine swap 4 to 14 seconds. After each stand-in, `down` said nothing named `zekno-check-*` was left, no image was added or removed but its own, and the Mac's build records were 18 before and after. What the Mac saw, in short:

| Check | Seen on the Mac | Bears on |
|---|---|---|
| L1 | Runner 0.1.1, sent a signed Compose text with a `build:` section, let Compose build the image on the server (three contexts tried) | FR-083 |
| L2 | With `BUILDKIT_SYNTAX=dockerfile.v0` the build fails: the builder asks Docker Hub for an image named `dockerfile.v0`. Without it, the frontend a `# syntax=` line names is fetched. The same with buildx 0.30.1, 0.34.1 and 0.39.1. A `Dockerfile.rego` inside the pack changes nothing | item 11 |
| L3 | Another app's cache namespace did not see the first app's cached file; the same app's next build did | FR-035 |
| L4 | The iidfile equals `containerimage.config.digest`; `.Id` equals `containerimage.digest`; the same pack again is cached and both stay the same | FR-061 |
| L4b | The same content with file times a day later: its `COPY` was cached | item 14 |
| L5 | With its reader killed, a silent step ran on for about 80 seconds, to its end; with the client itself killed, the build ended at once | item 27 |
| L6 | A step asking for 1.6 GB in a stand-in held to 1 GB was killed (`ResourceExhausted`, exit 102 after 3 s); the running app kept running and dockerd answered | FR-043a |
| L7 | A 512 MiB context grew Docker's root by at most 2.50 GiB on containerd's store and 1.50 GiB on overlay2 | FR-040, the floor: 2 GiB then, 3 GiB from 2026-11-30 (security review S1-4) |
| L8 | A private base resolved through the stand-in's login; no proxy value of `config.json` reached a step | FR-036 |
| L9 | The materials name a local `zekno.invalid/` image, also behind `ONBUILD`. buildx reads a `--policy` file only from the context's folder, so a pack on standard input can be given none. BuildKit's source-policy file stopped both builds before any step and let the control build | item 17 |
| L10 | After `docker buildx history rm`, what the step printed was still in one file under Docker's root, on both stores | FR-031b, K14 |
| L12 | After the record's removal the secret's value was found nowhere on disk, nor in the image | FR-037 |
| L13 | In a build with a secret, the frontend a `# syntax=` line names was fetched; the value was in no log | FR-037c |
| L14 | The stand-in has no git, so the `ADD` of a git address failed before any request: nothing learnt about `GIT_AUTH_TOKEN` yet | FR-037b |
| L15 | Builds with different salts never shared a step; the same salt again reused its own step | item 12 |
| L16 | A secret copied into the app's cache folder was not there in a later build with no cached step | FR-037g |
| L17 | The same files copied and the same stages read on the floor and the newest, both stores | CL2, CL3 |
| L18 | Passed: host network and insecure steps were refused; a build signed `none` had no address and reached nothing | FR-033 |

### Phase 0 on GitHub (T023, 2026-11-28)

The first `linux checks` run that held the checks: run 46113655947 on commit `bfb4efb`, on GitHub's `ubuntu-24.04` image, x86-64. All 11 jobs were green, the longest in under 5 minutes, with no repository secret. Every record line, as printed, is in [results/phase-0-github.md](results/phase-0-github.md), each marked `GitHub ubuntu-24.04, x86-64, 2026-11-28`.

On every row of the Mac's table above, GitHub saw the same: only the processor in L9's materials differs (`linux/amd64`), and L6's step was killed after 1 second, not 3. L14 still learns nothing, since the stand-in had no git in that run. What the five open items become is in plan.md, each item quoting its records: item 11 (a) with a buildx floor of 0.34.1, item 12 (a), item 14 (A), item 17 (c) by BuildKit's source-policy file with (a) beside it, item 27 (a).

The pins: `pins.json` is pinned from two networks. The workflow has no step that runs `digests.ts`, so no list was printed to compare; the run pulled the stand-in's `ubuntu:24.04` and the fixtures' base by the file's digests and installed every package at its pinned version, in every job, which fails when one is not served.

### Added on 2026-11-28

The stand-in now installs git at a pinned version, and L19 and L20 are new record checks. They ran in the Mac's ARM64 stand-in on 2026-11-28, containerd store, L14 at the floor and L19 and L20 at the floor and the newest, on commit `bfb4efb` plus the working tree that became the next commit; the record lines are in the last section of [results/phase-0-mac.md](results/phase-0-mac.md), and GitHub's x86-64 run of the three follows the next push. L14, with git: the builder's fetch of a git address reached the listener, and the build secret named `GIT_AUTH_TOKEN` reached it as a credential, over plain HTTP, which is what FR-037b refuses a credential name for. L19: the builder takes the JSON form only when the whole rest of the line is the array; with anything after it the line is read in the shell form, and `<<#x` then starts a heredoc whose body holds the next lines, as zekno's reader reads it (CL3). L20: the JSON of `docker buildx history inspect` has no key that names the Dockerfile reader or its version, so the build record takes BuildKit's version (CO14, RB11).

### The runner at the end of step 1 (T103, 2026-11-28)

On the Mac, at version 0.1.2-dev.1, with a failing `docker` first on `PATH` and neither `ZEKNO_LINUX_SERVER` nor `ZEKNO_REAL_DOCKER` set: the whole suite of `apps/runner`, 1,609 pass, 45 skip, 0 fail in 182 files (625 s, with the CLI's tests running beside it). The skips are the Linux checks, the real builds (T102) and the real-proxy tests, each with its one line; the failing `docker` was never started. The compiled runner answers `{"version":"0.1.2-dev.1","protocol":6}` (`test/compiled/compiled.test.ts`, T175). Typecheck, lint and Prettier's check of every runner file pass. No runner file new or changed since `dev` passes 500 lines, no folder is named `build`, and no `package.json` gained a dependency: the one change to any of them is the runner's version.

What each runner rule rests on, by check (contracts/runner.md). Each check below asserts through the runner in the Linux stand-in; so far that has run on the Mac only (ARM64, 2026-11-28, results/phase-0-mac.md, last section). GitHub's run 46113655947 (x86-64) recorded the same checks before the runner built, and its run on the commit to tag is M6.

| Rule | What it rests on | Check |
|---|---|---|
| RB4: every syntax line refused before the number | the builder fetches the frontend a `# syntax=`, `//syntax=` or `{"syntax": …}` line names, on every engine tried | L2 |
| RB5: the buildx floor 0.34.1 | the buildx the floor engine was checked with; 0.30.1 and 0.39.1 behave the same | L2 (B5, T171, asserts the refusals below the floor) |
| RB6: the disk floor, 3 GiB from 2026-11-30 (security review S1-4) | a 512 MiB pack grew the disk by 2.01 GiB on the containerd store, 1.50 GiB on overlay2 | L7 |
| RB7: the build command | no host network, device, insecure step or SSH agent; no proxy value reaches a step and a private base resolves through the login; the source-policy file holds with `--policy reset=true`; the client under `/usr/bin/timeout -k 2`; each file given the build's start time; another app's cache space unseen | L18, L8, L9, L5, L4b, L3 |
| RB9 and RB16: the bounded reasons | `out_of_memory` in a stand-in held to 1 GB, `out_of_disk` at the floor, `reserved_image` for a build the source policy stops | L6, L7, L9 |
| RB10 and RB15: the time limit, stopping, a restart | a silent step outlives its reader, not the client | L5 |
| RB11: the image | the iidfile and `.Id` on both stores; the newest engine's result file with one digest on containerd; five builds keep three | L4; L2, L8 and L9 on the newest engine; L7's kept images part (T167) |
| RB12: Docker's record | what a step printed stays on disk after `history rm`; no record key names the reader's version | L10, L20 (record) |
| RB13 and RB18: Compose text, and runner 0.1.1 | runner 0.1.1 lets Compose build a signed Compose text; this runner starts with `--no-build` | L1 |
| RB14: kept images and the cache | images of the last three good deploys only, none stray | L7's kept images part (T167) |
| RB1 to RB3, RB17 | no check of Docker: the scenarios on the Mac with the stand-in for Docker | none |

### Step 2's Railpack checks on the Mac (T221, 2026-12-01)

R1 to R5, R7 to R10 and R16 ran in record mode in the Linux stand-in on the Mac (ARM64), in job `checks` at the floor, Docker Engine 29.5.0 with buildx 0.34.1, on the containerd store and on overlay2, from the working tree of step 2's first work on commit `d031805`, with Railpack 0.44.0's Linux ARM64 program from the archives M3 kept. Every record line, as printed, is in [results/step2-mac.md](results/step2-mac.md), each marked `Mac stand-in, ARM64, 2026-12-01`. R6 is the pin tool's run ([research/railpack-pin.md](research/railpack-pin.md)). A leg at the newest engine came up and skipped every R check, which runs at the floor only. Each `down` found nothing named `zekno-check-*` left and the Mac's build records 18 before and after. **GitHub's x86-64 records came on 2026-12-11**, from job `checks` of `linux checks`: "Step 2 on GitHub", below. What the records settle, and the picks made from them, are in plan.md, step 2 item 1, and [research/step2-decisions.md](research/step2-decisions.md).

| Check | Seen on the Mac, containerd store | On overlay2 | Bears on |
|---|---|---|---|
| R2 | The macOS plan (4,081 bytes) built on Linux ARM64 with the pinned frontend in 46 s, 0 of 26 steps cached; `/app/server.js` in the image; the app answered on 8080; the work folder gone | not built | plan item 4; x86-64 is GitHub's |
| R3 | Railpack 0.44.0 on Linux made the committed macOS plan byte for byte (`2b8fbe2a…`) | the same | SC-013 |
| R1 | The plan with its images by digest, as zekno signs it, built and answered; a `.dockerignore` naming `server.js` and deny-all `Dockerfile.rego` and `plan.json.rego` in the code folder changed nothing | not built, so not known | FR-049; pick 6 |
| R5 | The frontend asked for an image from each of four fields (a step's input, a copy command, the deploy's base, a deploy input), none from an unknown key. With RB8's environment `git` never ran and no program of a `.git` ran; with buildx's defaults `git` ran 7 times, still no program of a `.git` | not built; `git` the same | CO15, pick 4; RB8, pick 5 |
| R4 | A fresh build (`--no-cache --pull`) built and its step ran; with `--network none` the step was cached, so not shown | not built | CO7, I26, G21; pick 8 |
| R7 | `railpack prepare` names a variable in the plan's `secrets` only when given it with `--env`, its value nowhere in the plan; the step read it from its environment only as a build secret from a plan that names it, not from `/run/secrets/`, and not when given as `--build-arg` | plans as on containerd; not built | FR-036d; pick 3 |
| R8 | With the value and `secrets-hash` changed the step ran again; with the value changed and `secrets-hash` left it did not. What the image held read as none of the three values given: the check's reading, to look at in T246 | not built | CO4, RB8 |
| R9 | Not shown: no build found even its own earlier cache folder | not built | corrected before it asserts (T246) |
| R10 | A secret given as a build secret reached the step's environment; the value, its SHA-256, the stand-in and its SHA-256 were in none of the image's files, its history, `docker image inspect`, `meta.json` or the output; the `secrets-hash` given was in `meta.json` | not built | FR-037h, `railpack_secrets` stays; pick 8 |
| R16 | `railpack prepare` started itself and mise only (`--version`, `list --current --json`, `latest node@…`); the hostile app's `mise.toml` `exec` and `_.source`, `.tool-versions` and `railpack.json` ran nothing; `railpack.json`'s commands and `.tool-versions`' version reached the plan; it downloaded mise 2026.11.12 into `/tmp/railpack/mise` and wrote only there outside its own folders; it asked for `github.com`, `release-assets.githubusercontent.com`, `mise.jdx.dev`, `mise-versions.jdx.dev` | the same | item 26, pick 2; pick 1 |
| The store | Railpack builds built | every Railpack build failed at once: `requested experimental feature mergeop has been disabled on the build server: only enabled with containerd image store backend` | pick 7 |

The tests: on containerd every Railpack check file passed; on overlay2 `railpack-inputs` had 5 failures, each the check's own clean-up finding build records that Docker had not ended, since every build failed at once there; `down` removed them with the stand-in. The macOS sides skipped on Linux, as they should.

What each runner rule of step 2 rests on, by check (contracts/runner.md; T235). The table holds the Mac's ARM64 records above, in record mode. Since 2026-12-11 each rule but the last also rests on GitHub's x86-64 run of the same checks asserting (T246), below; R9's row is shown there for the first time.

| Rule | What it rests on | Check |
|---|---|---|
| RB4, a Railpack build: the plan checked against its signed fingerprint and images before the number | the frontend asked for an image from four fields of a plan, none from an unknown key | R5 |
| RB5 and RB3: a Railpack build needs the containerd image store, else `no_containerd_store` | on overlay2 every Railpack build failed at once, `mergeop` disabled | R1, R2, R4, R5, R7 to R10 on overlay2 |
| RB8: the code in `zekno-unpacked/`, the plan outside it with an empty ignore file | neither a `.dockerignore` nor a `.rego` in the code folder changed the build | R1 |
| RB8: `BUILDX_GIT_INFO=0` and `BUILDX_GIT_LABELS=0` | with them `git` never ran and no program of a `.git` ran; with buildx's defaults `git` ran 7 times | R5 |
| RB8: plain variables as build secrets, `ZEKNO_BUILD_VAR_<i>`, never `--build-arg` | a step read a variable only as a build secret the plan names; `--build-arg` did not reach it | R7 |
| RB8: `secrets-hash` from `secretsHash` | the value and `secrets-hash` changed: the step ran again; the value changed alone: it did not | R8 |
| RB8: `cache-key=zekno-<app>` | not shown on the Mac: no build found even its own earlier cache folder. Shown on GitHub on 2026-12-11: app a's later build found what its first left, app b's found nothing | R9 (security-review.md S3-4) |
| RB8: the build of a signed plan | the macOS plan built on Linux with the pinned frontend, and the app answered on 8080 | R2 |
| CO7 and RB3: a fresh build, no network and secrets stay refused for Railpack | a fresh build built; no network not shown; a build secret reached the step and was in no image, history or metadata | R4, R10 |

### Step 2 on GitHub (T221, T246, T247, T174; 2026-12-11)

The first run of step 2 on GitHub: `linux checks` 48824556729 on commit `671ab47` of `016-build-from-source`, started by the push of 2026-12-11 at 16:24 UTC. All 11 jobs green, none run again. Every record line, as printed and marked with its job, is in [results/step2-github.md](results/step2-github.md), with each job's test counts, what skipped and why, and what is read beside the lines. The machines are GitHub's `ubuntu-24.04` (x86-64), `ubuntu-24.04-arm` and macOS on Apple silicon; each Linux job ran the stand-in with runner 0.1.2-dev.2, protocol 7, compiled from that commit. The R checks ran asserting, through the runner and zekno of step 2 (T246), in job `checks` at the floor (Docker Engine 29.5.0, buildx 0.34.1) on both stores. After every job the stand-in's `down` found nothing named `zekno-check-*` left and the host's build records 0 before and after.

The run before it that day, 48809441849 on `05799f5`, failed in all 11 jobs before any check ran (tasks.md, "The push of 2026-12-11 and what it found"). What was changed for it: the stand-in's `git` pin and the guard that reads it, Railpack's pin written again, and the R6 step passing a tag that moved while the pinned index is served.

| Check | Seen on GitHub, x86-64, containerd store | On overlay2 | Beside the Mac's record |
|---|---|---|---|
| R6 | In six jobs, from Linux x86-64, Linux ARM64 and macOS, the pin tool's record was the committed pin byte for byte, mise's `downloads` among it; no warning | the same | the plan's two image digests are those of 2026-12-11, not the Mac's of 2026-12-01 ([research/railpack-pin.md](research/railpack-pin.md)) |
| R2 | The macOS plan built on Linux x86-64 with the pinned frontend in 36 s, 0 of 26 steps cached; `/app/server.js` in the image; the app answered on 8080; the work folder gone | not built (`mergeop`) | the same, on x86-64 for the first time |
| R3 | Railpack 0.44.0 made the committed plan byte for byte on Linux x86-64, and so did GitHub's macOS, whose plan the `macos` job handed on | the same | the macOS side is new |
| R1 | Through the runner: the plan with its images by digest started and answered; a `.dockerignore` naming `server.js` and deny-all `Dockerfile.rego` and `plan.json.rego` in the code folder changed nothing; the work folders' parent empty after | refused `no_containerd_store`, no image, the work folders' parent empty | the same |
| R5 | An image in each of the four fields, and one unknown key holding an image: each refused `pack_mismatch`, no number used. With a `.git` naming programs, the runner's session started `env`, `zekno-runner`, `docker`, `docker-buildx`, `docker-compose`, `timeout`; `git` never; no mark | refused `no_containerd_store`, numbers used 0; `git` never | the same |
| R4 | Through the runner a fresh build and no network are each refused `unsupported_version`. By buildx itself: a fresh build (`--no-cache --pull`) built and its step ran; with `--network none` the step did not run again, so not shown | not built | the same: no network is still not shown |
| R7 | `API_URL` and `CHECK_LABEL`, each given to `railpack prepare` and to the build as its plain variable, were in the image and on the step's line with their values | refused `no_containerd_store` | the same, now through the runner |
| R8 | One code, one plan; value 1 built, value 2 built again, value 2 again reused the build; each image holds what its step read | refused `no_containerd_store`, no build event | on the Mac in record mode what the image held read as none of the values given; here each image holds what its step read |
| R9 | App a's first build and app b's found nothing in the cache folder; a's later build found `a1`. The folder is mounted at `/app/node_modules/.cache` | refused `no_containerd_store` | shown for the first time |
| R10 | A secret given as a build secret reached the step's environment; the value, its SHA-256, the stand-in and its SHA-256 were in none of the image's files and config, its history, `docker image inspect`, `meta.json` or the output; the `secrets-hash` given was in `meta.json` only. A record: FR-037h keeps secrets refused | not built | the same |
| R16, Linux | As zekno runs it, with its checked mise placed: Railpack started itself and mise only (`list --current --json` twice, `latest node@…`); outside its own folders it changed names only under `/tmp/railpack/mise`; it asked for `mise-versions.jdx.dev` and no other name; the hostile app wrote no marker; its `railpack.json` commands and `.tool-versions`' Node 22.11.0 reached the plan | the same | `github.com`, `release-assets.githubusercontent.com` and `mise.jdx.dev` are gone from Railpack's own run: zekno fetches mise itself now (pick 1) |
| R16, macOS | Job `macos`, watched by `fs_usage` and `nettop`: the only program seen started was `private/tmp/railpack/mise/mise-2026.11.12`, four times; the only name changed outside the run's folders was `/dev/dtracehelper`; the hostile app wrote no marker. `nettop` printed nothing, so no name asked or address reached was seen. Only the first 64 MiB of what `fs_usage` printed was read. The hostile app's plan named Node 22.12.0, `package.json`'s | | its first record; see below |

**Open from this run, for the maintainer.** (1) On macOS the hostile app's plan named Node 22.12.0, and on Linux 22.11.0. The macOS side of R16 does not start Railpack as zekno does: it uses the check's own `prepare-run.ts`, and Railpack fetches mise itself (T218). So the record does not tell whether zekno on a Mac and zekno on Linux would sign different plans for a folder that holds both a `.tool-versions` and a `package.json` naming Node. The Mac's Linux records of 2026-12-01 in record mode were started the way the macOS side is, by `prepare-run.ts` with Railpack fetching mise, and named 22.11.0, so the way Railpack is started does not explain the difference by itself; the system it runs on may. Beside it: R3 shows them equal for `node-railpack`, which holds no `.tool-versions`. (2) The hosts Railpack reaches on macOS are not recorded. (3) R4 still does not show a Railpack build's step with no network; nothing depends on it at protocol 7. (4) The plan's two image digests were written again on 2026-12-11 after their tags moved; whether to keep following a moved tag, and what a released zekno does if the registry stops serving the pinned index, is in [research/railpack-pin.md](research/railpack-pin.md), "2026-12-11: the images' tags moved".

The proofs, each from zekno over SSH into the stand-in:

- **Step 2's proof** (`linux-proof-railpack`; `proof` at the floor and at the newest engine, 29.10.1 with buildx 0.39.1, and `arm64`): from a profile that had never fetched Railpack, deploy 1 fetched and kept Railpack 0.44.0 and mise 2026.11.12 for the server's processor, built and started in 39 s, 44 s and 30 s; deploy 2 sent nothing and reused deploy 1's build; deploy 3 built the new code; deploy 4 `build_failed` `step_failed` while the app wrote for 4 s throughout; deploy 5 rolled back to deploy 1's kept image. `proof` ran 26 tests in 5 files at each engine, `arm64` 14 in 3 files, 0 fail.
- **B1** (`arm64`, on ARM64 hardware): the Dockerfile proof and the Railpack proof each built for arm64 and started.
- **B3** (`macos`, compared in `checks`): the fingerprint fixture packed to `f0b0939b…` (88,576 bytes) on darwin arm64 and on Linux x64; the macOS plan of Railpack 0.44.0 was the committed plan byte for byte.
- **B4**: step 1's proofs again at both engines (the Dockerfile proof, the failed build and the time limit, the rollback, the secrets), each as before.
- **B6**, its first run on GitHub (`released`, 5 tests, 0 fail): runner 0.1.1 fetched as L1 fetches it, answering `{"version":"0.1.1","protocol":5}`, with an app, a route and a domain; zekno said the runner is older and deploys still work; `zekno server update stand-in` said `Updated the runner on stand-in from 0.1.1 to 0.1.2-dev.1. It matched the checksum this zekno holds.`; the runner there then had SHA-256 `6d570ac9…e84174` and answered `{"version":"0.1.2-dev.1","protocol":6}`; the same container answered inside and over HTTPS after it; a build of `dockerfile-web` then built on the server and answered. It updates to 0.1.2-dev.1, the newest runner zekno holds checksums for; 0.1.2-dev.2 is not published.
- **B5** (`older-engine`) and **L6** (`memory`): as in the runs before.

Not run on GitHub: L11 (SC-003's upload times), which needs the Mac's stand-in with its client container; the proof on a real server (M9).

### Release notes of 0.1.2-dev.1, a draft for M7 (T175)

For the maintainer to approve, then add at M7 to the notes file the second build writes (`apps/runner/RELEASING.md`, parts 7 and 8). No row of `design/lines.md` holds these words but the second item of "What changed", which is K37's, itself a draft of 2026-11-28 that names the notes. The "Tried on" lines come from the records above. The Mac's runs were of this branch's runner, on commits `db1b00c` and `a01aaf5` with the working tree that became the next commits, before its version was set; the run of `linux checks` on the commit to tag (M6) is added when it is read.

```markdown
## What changed since 0.1.1

- Protocol 6. When a deploy signed by a team member asks for it, the runner builds the image on the server from a folder that has a Dockerfile, then runs it. A build needs Docker Engine 29.5 or newer with its build plugin, buildx 0.34.1 or newer. A deploy that builds nothing works as before.
- Runner 0.1.1 lets Docker Compose build an image on the server when a signed Compose file asks for one: zekno's checks on Linux saw it do so. From protocol 6 the runner never builds from Compose text, and zekno refuses such a file before signing.
- The runner's state is now marked 5. Runner 0.1.1 put back by hand after this runner wrote its state refuses every request rather than read it wrongly. The way back is to update the runner again.
- A zekno from before this release stops before signing against this runner, and says to update zekno.
- On a machine that deploys, an older zekno reads the history of an app whose build failed (`build_failed`) as damaged. Update zekno on every machine that deploys to a server with this runner.
- Pre-alpha and unaudited, as before.

## Tried on

- 2026-11-28: the runner's own builds (a build that answers; nothing sent when nothing changed; a failed step, a time limit, the wrong processor, a team list change and the disk floor each leaving the running app as it was; five builds keeping three; a fresh build) on Ubuntu 24.04 in a container on Docker Desktop on an Apple-silicon Mac, ARM64, as root: 9 of 9 passed with Docker Engine 29.5.0 and buildx 0.34.1 on the containerd store, and 9 of 9 with Docker Engine 29.10.1 and buildx 0.39.1 on each of the containerd and overlay2 stores.
- 2026-11-28: the Linux checks through the runner on the same system, ARM64, as root: every check that ran passed, with 29.5.0 on both stores, 29.10.1 on both stores, 29.5.0 held to 1 GB of memory, and beside runner 0.1.1 itself.
- 2026-11-28: GitHub's `linux checks`, run 46113655947, on Ubuntu 24.04, x86-64, as root: what Docker itself does, recorded before the runner built; every job green.
- Not tried: a real server (the one proof on the maintainer's own server comes after step 2); the runner's own builds on x86-64, until the run on the commit to tag; the floor engine with the overlay2 store for the runner's own builds; a server below the floor, where the runner refuses every build (job `older-engine`, B5).
```

### Release notes of 0.1.2-dev.2, a draft for M8 (T248)

For the maintainer to approve, then add at M8 to the notes file the second build writes (`apps/runner/RELEASING.md`, parts 7 and 8), as the draft of 0.1.2-dev.1 above was. Written on 2026-12-11. No row of `design/lines.md` holds these words. "What changed" is read from contracts/core.md CO18 and plan.md "As built"; every "Tried on" line comes from a record named in this section's "Results" above, and nothing is listed that did not run. The run of `linux checks` on the commit to tag is added when it is read at M8: the run below is of the branch, on `671ab47`.

```markdown
## What changed since 0.1.2-dev.1

- Protocol 7. When a deploy signed by a team member asks for it, the runner builds the image on the server from a folder that has no Dockerfile. Railpack 0.44.0 makes the build plan on the machine that deploys; zekno shows it and a team member signs it; the runner checks the plan against what was signed before it builds, with Railpack's frontend held to one digest.
- A build with Railpack needs Docker's containerd image store on the server. Where Docker uses another store, zekno stops before signing and the runner refuses the build. A build from a Dockerfile works on both stores, as before.
- A build with Railpack reads the service's plain variables. Build secrets, a fresh build and a build with no network are refused for it in this release; they work for a build from a Dockerfile, as before.
- zekno downloads Railpack 0.44.0 and mise 2026.11.12 itself on the machine that deploys, and checks each against a checksum it holds before running it.
- A zekno from before this release stops before signing against this runner, and says to update zekno.
- On a server whose `timeout` command ends with status 124 when it is stopped, as the one on Ubuntu 26.04 does, a build the runner stopped itself because a piece of the code no longer matched what was signed was reported as past its time limit. It is reported as a failed step, as on other servers.
- The runner's state is still marked 5. A deploy that builds nothing, and a build from a Dockerfile, work as before.
- Pre-alpha and unaudited, as before.

## Tried on

- 2026-12-01: the Linux checks through the runner on Ubuntu 24.04 in a container on Docker Desktop on an Apple-silicon Mac, ARM64, as root, with Docker Engine 29.5.0 and buildx 0.34.1: every check that ran passed on the containerd store, and on the overlay2 store, where the runner refuses each build with Railpack. The proof of a folder with no Dockerfile (a first deploy, nothing sent when nothing changed, changed code, a failed build step leaving the app running, a rollback) passed with 29.5.0 and with 29.10.1 on the containerd store.
- 2026-12-11: GitHub's `linux checks`, run 48824556729, on Ubuntu 24.04 as root: every job green. On x86-64, the checks with Docker Engine 29.5.0 on both stores, and the same proof with 29.5.0 and with 29.10.1 on the containerd store. On ARM64 hardware, the same proof with 29.5.0, the image built for arm64. On macOS, Railpack made the same build plan as on Linux for the checks' Node app.
- 2026-12-11, the same run: an update from runner 0.1.1 to 0.1.2-dev.1 with an app running, which kept answering, and a build after it.
- Not tried: a real server with this release (the one proof on the maintainer's own server comes after it is published); an update to 0.1.2-dev.2 itself, from 0.1.1 or from 0.1.2-dev.1; a folder that Railpack plans for anything but Node; a folder that holds both a `.tool-versions` file and a `package.json` naming other Node versions, for which Railpack on macOS and on Linux named different versions in the checks; rootless Docker; a server below the floor with a folder that has no Dockerfile.
```

The line on `timeout` was added the same night, after the Linux machine found it (`698089e`; tasks.md, "Found on the Linux machine the same night, and corrected"); no check on a server with that `timeout` stands behind it, only the runner's tests on that machine, so "Tried on" does not list it. It was seen on Ubuntu 26.04 (uutils coreutils 0.10.0); that Ubuntu 25.10 has the same `timeout`, as the code's comment and contracts/runner.md say, is what Ubuntu announced, not something a check saw.

Before M8 the maintainer may want to change, from what is open: the fourth "Not tried" item, once T218's macOS side starts Railpack as zekno does; and the date and run of the commit to tag.

## Maintainer steps

Each is the maintainer's, with a go-ahead at the time. On 2026-11-27 the maintainer decided M2 to M4 as the plan recommends, but for the parts their rows leave open. M5 to M10 each keep their own go-ahead (item 25).

| Step | What | State |
|---|---|---|
| M1 | Answer the open points of the spec. | Done on 2026-11-26. |
| M2 | Approve the boards: every new screen and line, the README's and the docs' new words, and the nineteen choices; with them the lines of the plan's item 23. Screens and every sentence are built after it. | Done on 2026-11-27 for the 18 boards and the nineteen choices, each as recommended. The lines of item 23 were drafts in `lines.md`, approved as written on 2026-11-28 (`BuildNewLines`, `BuildNewLinesLater`). Open: the drafts of 2026-11-28 in `lines.md` (C1a, G22's form for a folder with no `zekno.json`, and the docs rows of T024: the forms of K2 and K16 with the buildx floor, a form of K29, K36 and K37). |
| M3 | Approve the tools: the stand-in's engines, packages and images (items 2, 3), the readers written in the project (items 8, 9), zstd (item 10), the tracing tool of R16 (item 26), and `timeout` if check L5 settles item 27 as (a); for step 2, the Railpack pin, how it was established and the attestation tool (item 1). | Decided on 2026-11-27: items 2, 3, 8, 9, 10 and 26, `timeout` as L5 settles item 27 (L5 settled (a) on 2026-11-28, so the runner uses `/usr/bin/timeout` where the server has it), and how the pin is established and verified (item 1). The fetch of Railpack's checksums on the Mac's network was done on 2026-12-01, at the maintainer's delegation: Railpack 0.44.0, equal to GitHub's record of 2026-11-30, no attestation ([research/railpack-pin.md](research/railpack-pin.md)). mise's values (`downloads`, pick 1 of [research/step2-decisions.md](research/step2-decisions.md)) joined the pin from the Mac's network at 01:59 the same night. GitHub's R6 step recorded them on 2026-12-11, equal to the Mac's field for field. Open: the maintainer's look at the plan's two image digests, written again on 2026-12-11 from GitHub's records and one more network after their tags moved, and at the question beside them, what a released zekno does if the registry stops serving a pinned index ([research/railpack-pin.md](research/railpack-pin.md), "2026-12-11: the images' tags moved"). |
| M4 | Where the Linux checks run: decided (D10). Approve the way the check gets its engines (item 2), the two extra jobs (items 4, 5) and the newest-engine legs (item 6). | Done on 2026-11-27 (items 2, 4, 5 and 6). The ruleset setting of item 7 stays the maintainer's, made once `linux checks` has passed on `dev`. |
| M5 | Merge step 1, and step 1b if ready, into `dev` after each one's security review; push `dev`. | Done on 2026-12-01: steps 1 and 1b, `611a97a`, merged into `dev` as `1938a77` and pushed ("The release 0.1.2-dev.1 and its proof", above). |
| M6 | Before the tag, read step 1's proof from `linux checks` on the commit to tag. | Done on 2026-12-01: run 46494366456 on `1938a77`, every job green. |
| M7 | Push `runner-v0.1.2-dev.1` from `dev`; the workflow publishes the pre-release. Run the second build and commit its checksums on `dev`. Then read B6, the update from 0.1.1. | Done on 2026-12-01: the tag on `1938a77`, the pre-release published, the second build matched, its checksums on `dev` in `f2d9c70`, the notes added. B6 first ran on GitHub on 2026-12-11, in job `released` of run 48824556729, and passed ("Step 2 on GitHub", above). The published notes' clause on the update still waits for the maintainer's `gh release edit` (T175). |
| M8 | Merge step 1b (unless it came with step 1) and step 2 into `dev` after their reviews; read their proof; push `runner-v0.1.2-dev.2`; the second build and its checksums. | Open; step 1b came with step 1. Before it: step 2's commits pushed and every job of `linux checks` green on them (done on 2026-12-11: runs 48824556729, 48827410166, 48831640912 and 48838959609, each green in all 11 jobs, and 48860480437 on `e62d887`, green in all 11 once its `macos` job was run again; "Step 2 on GitHub", above; a later commit of the branch needs its own green run); the picks of [research/step2-decisions.md](research/step2-decisions.md) and lines.md's rows of "Written on 2026-12-01, step 2" seen; `security-review.md` part 3's open items answered; the docs in a real browser and the root build. |
| M9 | The one proof on the maintainer's server, above. | Open. Before it: M8, with 0.1.2-dev.2 published and its checksums recorded; for step 2 the server's Docker on the containerd image store (pick 7). |
| M10 | Whether and when to release 0.1.2: merge `dev` into `main`, push `runner-v0.1.2`, approve the release in `prod`, the second build, the short proof of the released files. | Open. |
