# Security Review: Build from source

Everything in [`specs/015-domains-https/security-review.md`](../015-domains-https/security-review.md),
[`specs/014-deploy-v2/security-review.md`](../014-deploy-v2/security-review.md) and the reviews of
features 003 to 012 still applies, except where a part below says otherwise.

This is not an external audit. One independent reviewer, who wrote none of this feature's code, read
the committed source and ran its own probes on 2026-11-28 (T176, FR-088). Nothing was fixed as part of
the review. An external audit is still required before production use.

# Part 1. Step 1: a folder with a Dockerfile

## 1. Scope and method

**Commits.** `32b8059..ae608c5` on `016-build-from-source`: `packages/core/src`, `apps/runner/src` and
`apps/cli/src`, with the tests where they show intent. The source under review had no uncommitted
change when it was read. Step 1b (named build secrets) and step 2 (Railpack) are not built and not
reviewed; each gets its own part.

**Method.** Source first, against spec.md's FR-013 to FR-045 and FR-061 to FR-085, plan.md "Risks" and
the three contracts. For each candidate: the party with less trust, what it controls, the control that
should stop it, and the result, traced with file and line. Probes in a scratch folder outside the
repository, run with a `docker` that fails every call first on `PATH`, `bun --no-env-file test`, no
real Docker, SSH, keychain or network:

- `probe-cli.test.ts` (6 tests, 34 expectations, all as described below): Compose interpolation
  against C9 and core's rule (S1-2); a home folder kept in git and `source.root` (S1-3); names the
  secret-looking list does not hold (S1-7); syntax line forms; a secret-looking file named as
  `build.dockerfile` (S1-6); a Dockerfile path under `.git`, which brings nothing of `.git` in.
- `probe-runner.test.ts` (2 tests, 20 expectations): the materials check against a material named by
  digest (S1-1); the argument list and the whole environment of the build client.

The suites that cover the reviewed folders, run as they are: core `test/pack`, `test/deploy/gate`,
`test/deploy/build*` 254 pass, 0 fail; runner `test/pack`, `test/builder`, `test/kept` 265 pass,
0 fail; CLI `test/pack`, `test/dockerfile`, `test/git`, `test/profile/run-folder`,
`test/profile/agreed`, `test/project/compose-build`, `test/settings/build-reach` 540 pass, 0 fail.
The Linux checks were read from `results/`, not run.

**Parties considered.** Those of 014 and 015, and: the relay, SSH and the server's disk until a
signature is checked; a stranger who wrote the project folder (Dockerfile, `.dockerignore`,
`.gitignore`, `zekno.app.json`, a shipped `.git`); the builder's output, read as hostile text; another
app's deployer on the same server; a teammate removed from the team.

**Summary.** Nothing critical or high. No way was found for a party without a member's key to change
what is built, to read the code sent, or to make the runner build with a host network, a device, the
SSH agent, a privileged step, a secret or another frontend. A removed teammate's build stops within
about 7 seconds and nothing of it is recorded. The worst finding is S1-4, of medium severity: the disk
floor does not keep a build from filling the disk under the running apps.

**Outcomes (T178, 2026-11-29).** S1-3 fixed. S1-1 fixed in the safe direction; tried by hand on Linux the same day, where Docker did not take the local image.
S1-2 fixed for what the file writes; a name held by a variable is left for the maintainer. S1-4
partly fixed (the disk read every second); the floor's value is the maintainer's. Each outcome is
written under its finding. None critical or high was found, so none is left open (SC-017).

## 2. Findings

| #     | Severity                                                | Finding                                                                                                       | Where                                                                                                     | How verified                                            |
| ----- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| S1-1  | Low, unverified (medium if the check reaches the image) | The source policy and the materials check go by name: a base named by another image's digest is not looked at | `apps/runner/src/builder/metadata.ts:131-144`, `:215-219`; `policy.ts:35-46`                              | Probe (the check); Docker's side remembered, unverified |
| S1-2  | Low                                                     | Compose interpolation names `zekno.invalid` past C9 and core's rule of the Compose text                       | `apps/cli/src/project/compose-build.ts:30`, `:41-48`, `:90`; `packages/core/src/deploy/builds.ts:290-309` | Probe                                                   |
| S1-3  | Low                                                     | A home folder kept in git puts credential folders under it in `source.root`'s reach                           | `apps/cli/src/settings/build-reach.ts:87`, `:140-157`                                                     | Probe                                                   |
| S1-4  | Medium                                                  | The disk floor is below what one build uses, and is read every 5 seconds                                      | `apps/runner/src/builder/watch.ts:122`, `:184-188`; `packages/core/src/protocol/limits.ts:136`            | Read; results and open notes                            |
| S1-5  | Note, for the maintainer                                | What a step printed stays in Docker's storage after `docker buildx history rm`                                | `apps/runner/src/builder/history.ts:179`                                                                  | Results L10                                             |
| S1-6  | Note                                                    | The Dockerfile and the ignore file in use skip the secret-looking list                                        | `apps/cli/src/pack/walk.ts:239`, `:324`                                                                   | Probe                                                   |
| S1-7  | Note                                                    | Common credential files are not on the secret-looking list                                                    | `apps/cli/src/pack/secret-looking.ts:33-82`                                                               | Probe                                                   |
| S1-8  | Note                                                    | Two test seams are read from the environment by the shipped runner                                            | `apps/runner/src/home/home.ts:199`; `builder/restart.ts:235`; `commands/commands.ts:228`                  | Read                                                    |
| S1-9  | Note                                                    | The wait for another app's build is bounded by the runner's unsigned word, up to 16 hours                     | `apps/cli/src/ops/deploy-upload.ts:362`                                                                   | Read                                                    |
| S1-10 | Note                                                    | A `pack` of an earlier envelope for the same app and number empties the newer deploy's staged pieces          | `apps/runner/src/pack/stage.ts:185-197`                                                                   | Read                                                    |
| S1-11 | Note                                                    | A `sent` entry leaves the history while its envelope can still run                                            | `apps/cli/src/ops/deploy-drops.ts:155-161`; `deploy-history.ts:78`                                        | Read                                                    |
| S1-12 | Note, said in the docs                                  | Only cache mounts are kept apart per app: the layer cache answers another app's guesses                       | `apps/runner/src/builder/args.ts:157`                                                                     | Remembered, unverified                                  |

### S1-1. A base named by digest is not looked at (Low, unverified)

**Who.** Another app's deployer, with a member's signature for app B, against app A's built image,
which holds app A's code (FR-042, item 17).

**Path.** The source policy denies one identifier pattern, `docker-image://zekno.invalid/*`
(`policy.ts:35-46`). The materials check refuses a material whose name has the registry
`zekno.invalid` (`namesReserved`, `metadata.ts:131-144`); it never compares a material's digest with
the digests the runner recorded. App A's digests are not secret from app B's deployer: `builds`
answers any session with each app's `records`, and `zekno status` shows them (G29). So `FROM
docker.io/library/busybox@sha256:<A's digest>` passes zekno's reader (resolved fully, with a digest),
the policy and the materials check. The probe shows the last: a material
`pkg:docker/library/busybox@sha256:<digest>` is not `reserved` and is kept as a base.

**What is not known.** Whether Docker then takes app A's image from the local store. Remembered, not
run: BuildKit's own puller looks up a digest in the content store first, but, as remembered, only
uses it when the content's labels name the same repository as its source; Docker's adapter for the
classic store looks a name up in its reference store. If either takes a local image by digest alone,
app B builds from app A's image. A signed deploy of app B can already do more with its Compose text
(015 S6), so this narrows defense in depth, not a boundary between members.

**Fix proposed.** In `readMeta` or `checkBuiltImage`, fail as `reserved_image` when any material's
digest is one the state records under `images` or `drop` for any app, this build's own key aside. A
Linux check beside L9 builds `FROM docker.io/library/busybox@<recorded manifest digest>` and
`@<config digest>` of another app's image, on both stores, and records whether it builds.

**Tried in the Linux stand-in on 2026-11-29, by hand** (the Mac's ARM64 stand-in, the floor engine
29.5.0 with buildx 0.34.1, on both stores): an image was built and tagged `zekno.invalid/other:k1`,
then a Dockerfile `FROM docker.io/library/busybox@sha256:<its manifest digest>`, and again with its
config digest, was built. Each time the build stopped before any step with `not found`: Docker asked
the registry for that digest under busybox's name and did not take the local image. So at the floor
the path this finding describes does not exist, and the fix below only refuses more. Not tried on
the newest engine, and not written as a check that runs on every push.

**Outcome (T178, 2026-11-29): fixed in the safe direction, unverified.** `readMeta` takes
`builtDigests(state.builds, app, key)` (`metadata.ts`): both digests of every image the state K17
wrote records under `images` or `drop`, for every app, but this build's own key under its own app.
A material that carries one of them, as its `digest.sha256` or as a `sha256:` digest written in its
name, marks the build reserved, and `checkBuiltImage` fails it as `reserved_image`
(`deploy-build.ts`, `buildOne`). Tests: `apps/runner/test/builder/metadata-digests.test.ts` (7
tests), and in `apps/runner/test/commands/deploy-build.test.ts` "reserved_image: a base named by the
digest of another app's built image, under another name (security review S1-1)", which answered
`started` before the change. Not done, for the orchestrator: the Linux check beside L9 is neither
written nor run, so whether either store takes such a base from local content is still not known.
For the maintainer: the check runs after the build, as item 17 (a)'s check by name does, so if
Docker does take the local image, app B's steps run with it before the deploy fails. Only a policy
rule per recorded digest (deny `docker-image://*@sha256:<digest>`) would stop the steps first, and
that rests on BuildKit's wildcard matching, which no check has shown. A public base whose digest is
one a runner recorded (an app's image identical to it) is now refused too; that image then holds
nothing of the app.

### S1-2. Compose interpolation names `zekno.invalid` (Low)

**Who.** A member who deploys a hand-written Compose file, or a stranger who wrote it.

**Path.** C9 reads the parsed `image:` values and the raw text with
`/zekno\.invalid(?::[0-9]*)?\//i` (`compose-build.ts:30`, `:90`). Core's rule matches
`/zekno\.invalid\//gi` on the text (`builds.ts:298`). Neither applies Compose's interpolation, which
`docker compose up` does on the server, with the deploy's secrets in its environment
(`apps/runner/src/docker/compose.ts:136-142`). The probe: `image: "${NOPE:-zekno.invalid}/other:<key>"`,
`image: "zekno.invali${NOPE:-d}/other:<key>"` and `image: "${IMG}"` pass C9 and are well formed for
core, while the plain spelling is refused by both. Compose then runs `zekno.invalid/other:<key>`, which
is local: app B's container runs app A's built image. The settings path is not open: its writer
writes each `$` as `$$` (`settings/compose.ts:48`).

**Result.** FR-077 does not hold for a hand-written file. Contract CO2 already calls the rule lexical
and not a boundary, and a signed Compose text is root on the server by design (015 S6), so nothing
new is reached; what the spec promises is not what holds.

**Fix proposed.** In C9, refuse a `$` in an `image:` value of a hand-written file (after YAML's own
escapes, `$$` aside). On the runner, as a boundary, run `docker compose config --images` with the
environment `up` gets, before the number, and refuse any `zekno.invalid/` image that is not one of
the deploy's builds.

**Outcome (T178, 2026-11-29): fixed for what the file writes; the rest left for the maintainer.**
C9 now also reads each service's image, as parsed, and the whole text as Compose's interpolation
could make them from the file alone (`compose-build.ts`, `interpolatedReserved`): a variable not set
gives nothing, `:-` its word, `-`, `+` and `:+` their word or nothing, `?` and `:?` nothing, `$$` a
`$`, every combination followed in one pass with a stack. The probe's first two texts now stop at C9,
its row's sentence naming the image as the file writes it. Tests: in
`apps/cli/test/project/compose-build.test.ts`, "C9: a name Compose's interpolation makes from the
file (security review S1-2)", 13 tests, of which 10 failed before. Not fixed: `image: "${IMG}"`, the
name held by a secret or the runner's environment, which the file does not decide; a test pins that
it passes. Not done: refusing every `$` in an image, the first proposal. No row says such a refusal
(C9's sentence would call `${REGISTRY}/app:${TAG}` a reserved name), and it would stop ordinary files
that take a tag or a registry from a variable. Core's rule of the Compose text is unchanged (CO2: a
lexical check, not a boundary). For the maintainer: the runner boundary (`docker compose config
--images` with `up`'s environment before the number) needs a Docker call before the number for each
deploy whose text interpolates, a refusal reason and its sentence (no row yet), and a Linux check.
Low, as 015 S6 keeps it.

### S1-3. A home folder kept in git widens `source.root` (Low)

**Who.** A stranger who wrote `zekno.app.json` in a folder with no `.git` of its own (an archive
unpacked under the home folder), where the home folder is a git repository (dotfiles).

**Path.** The reach of `source.root` is the repository's top when there is one
(`build-reach.ts:87`). C21b refuses a root that is or holds the home folder or zekno's own
(`:140-157`), not one inside it. The probe: home at the git top, the settings file in
`~/Downloads/proj`, `source.root: ../../.config/gh`: in reach, not refused, and the walk sends
`hosts.yml` (a GitHub token), which is not on the secret-looking list. The build's own steps can then
send it anywhere. The same holds for `~/.config/gcloud`, `~/.gnupg`, `~/.password-store`.

**Mitigation.** At a terminal, B2 says `Sends ../../.config/gh` and B24 asks before the first deploy
from that folder. With no terminal nothing is asked.

**Fix proposed.** Where the repository's top is the home folder, or holds it, take the settings
file's folder as the reach, as outside a repository.

**Outcome (T178, 2026-11-29): fixed.** `rootReach` and `checkReach` take the home folder (`homedir()`
when not given). When the repository's top is the home folder or holds it, compared by real path, the
reach is the settings file's folder, as outside a repository: beyond it is C22 in its form for no
repository (`use the folder of zekno.app.json or one inside it`), a link out of it is C23, both as
their rows write them. A repository inside the home folder keeps its whole reach. Tests: in
`apps/cli/test/settings/build-reach.test.ts`, "rootReach: a home folder kept in git (security review
S1-3)", 3 tests, failing before; the C21b test "a home folder made a git repository: a root reaching
it is beyond the reach (S1-3), and is C21b, `is` the home" now expects C22 where it expected the home
folder. For the maintainer: C22's row names its condition "outside a repository"; a home folder kept
in git now gets that form too. A repository whose top is zekno's own folder is not narrowed; C21b
still refuses a root that is or holds it.

### S1-4. The disk floor does not hold (Medium)

**Who.** Any build, hostile or not, against the apps already running on the server (FR-040).

**Path.** K14c lets a build start when the least free space is at least 2 GiB
(`limits.ts:136`). During the build the disk is read every 5 seconds (`watch.ts:122`, `:184-188`).
Through the runner, one 512 MiB pack grew Docker's root by 2.01 GiB on the containerd store, and L7
measured 2.50 GiB (tasks.md, open notes, "L7 and the floor"). A step that writes fast, or a large base
image being unpacked, passes 2 GiB well within 5 seconds. The running apps then meet a full disk
until the watch stops the build.

**Fix proposed.** Raise the floor (the open notes propose 3 GB), and before the number also require
free space of the floor plus a multiple of the pack's size; read the disk every second during a
build. The docs already say a build shares the disk with the running apps (FR-043a).

**Outcome (T178, 2026-11-29): partly fixed; open at medium until the maintainer decides the floor.**
Fixed: during a build the disk is read every second, the team lists still every 5 seconds
(`watch.ts`, `diskEveryMs`). Tests: in `apps/runner/test/builder/watch-team.test.ts`, "with the
contract's bounds the disk is read every second, not every 5 seconds (security review S1-4)" (it took
5,004 ms before) and "with the contract's bounds the team list is still read every 5 seconds, the
disk at each second before (security review S1-4)" (2 readings before). contracts/runner.md RB6 and
RB10 still say 5 seconds for the disk. Left for the maintainer, since FR-040 makes the floor a fixed
number the plan confirms from L7: (1) the floor's value, 3 GB or another; CO16, `building.mdx` ("below
2 GB of free disk"), `doctor.mdx`'s example and the L7 check's containerd leg change with it; (2)
whether K14c also asks for the floor plus a multiple of the pack sizes, which FR-040 as written does
not, and whose figure R14 would then name with nothing in the docs to explain it. A step that writes
more than the floor's margin within one second still meets a full disk.

### S1-5. Builder output stays in Docker's storage (Note, for the maintainer)

L10 found what a step printed in one blob under Docker's root after `docker buildx history rm`, on
both stores (results/phase-0-github.md, lines 45 and 66). FR-031b's removal is done as written
(`history.ts:179`) and does not remove that blob. `building.mdx` says so in its table of checks. In
step 1 a step's output can quote the code and the plain variables; from step 1b, a secret a step
prints. **Proposed:** a check of whether `docker buildx prune` or BuildKit's own collection removes
the blob; the maintainer's word on FR-031b before step 1b.

### S1-6. The Dockerfile skips the secret-looking list (Note)

`walk.ts:239` makes the Dockerfile and the ignore file in use "always sent", and `:324` skips the
secret-looking check for them. The probe: `build.dockerfile: ".env"` sends `.env`, lists nothing as
secret-looking and asks nothing (FR-015a). What stops it today is the reader: a file with no `FROM`
is `dockerfile_no_stage` before signing (`dockerfile/images.ts:113`). A secret-looking file that holds
a `FROM` line would be sent with no question. **Fix proposed:** apply the list to these two files too,
and stop with C19 or ask B26 when one matches.

### S1-7. Gaps in the secret-looking list (Note)

Not on the list, by the probe: `.ENV` (macOS ignores case, Docker sends it), `prod.env`,
`credentials.json`, `.config/gh/hosts.yml`, `terraform.tfstate`, `.yarnrc.yml`, `.pgpass`,
`.vault-token`, `.gnupg/private-keys-v1.d/*.key` (not PEM) and `config/master.key`. A PEM key over
64 KiB is not read for its content. The list is said to be a convenience. **Proposed:** add the
names, and match `.env` without regard to case.

### S1-8. Test seams in the shipped runner (Note)

`ZEKNO_RUNNER_UNPACKED` names the work folders' parent (`home.ts:199`, `restart.ts:235`), and
`clearUnpacked` deletes every entry of it before each build (`run.ts:133-137`), so a wrong value on a
server deletes a private folder's contents. `ZEKNO_RUNNER_PROC` names the folder that stands for
`/proc` (`commands.ts:228`); a wrong value makes RB15 find no client, and after 10 minutes take a
running record as stale. Neither weakens a check that a deploy, a relay or an SSH client reaches:
only the server's own environment sets them, as it sets `ZEKNO_RUNNER_HOME` and `ZEKNO_DOCKER`.
The open notes call them test seams, not production switches; they are read in production code.
**Proposed:** pass them as options from the tests, or document them beside `ZEKNO_RUNNER_HOME`.

### S1-9. The wait is bounded by the runner's word (Note)

`waitFor` sets its bound once, from the first `busy` answer's `limit - seconds`
(`deploy-upload.ts:362`), which the schema holds to 57,600 seconds. A runner, or a party answering
for it, can keep a terminal waiting 16 hours, with a `deploy` every 10 seconds. Only the person's own
run waits. **Proposed:** none needed; or cap the bound at the most one deploy's builds may take.

### S1-10. An earlier envelope empties the newer deploy's pieces (Note)

`stagePiece` empties `packs/<app>/` when `deploy.json` names another deploy (`stage.ts:185-197`). Two
envelopes for one app against the same `previous` both pass the gate (a deploy refused, then signed
again). Whoever holds the earlier one, which carries no expiry over a session (014 S9), can send one
of its pieces between the newer deploy's, which then needs them again, up to D20. Availability only.
**Proposed:** none needed, or keep each deploy's pieces in a folder of its payload's hash.

### S1-11. The history forgets a deploy that can still run (Note)

At D14, D20, E15, E15a, G43 and G44 the `sent` entry leaves the history (`deploy-drops.ts:155-161`,
`forgetSent`). No `deploy` is in flight then, so the number is not used. But the envelope stays
valid: no expiry, the same `previous`, and with D14 or D20 its pieces may be staged. Only the endpoint
that holds it can send it again (014 S9). If it does, this machine's history lacks a deploy that ran.
Today's refusals already do the same (`deploy-answer.ts`, `forget`). **Proposed:** keep the entry as
`sent`.

### S1-12. The layer cache is shared between apps (Note, said in the docs)

`BUILDKIT_CACHE_MOUNT_NS` keeps cache mounts apart per app (`args.ts:157`; check L3). The layer cache
is Docker's, shared by every build on the server. Remembered, not run: a build learns from `CACHED`
whether any app built an identical step from identical inputs, an oracle for guessed file contents.
FR-072 has the docs say the cache is shared. **Proposed:** say what that oracle allows on the
building page.

## 3. Checked and found sound

**(1) Packing, sealing and sending.** What leaves the machine is the signed payload (the relay may
read it, FR-027) and pieces sealed with `crypto_box_seal` for the server key from the signed team list
(`ops/deploy-build.ts:184-193`; `pack/chunks.ts:62-79`). The walk uses `lstat` and never follows a
link; links, FIFOs, sockets and devices are never sent and are listed (`walk.ts:251-262`). `.git` at
any depth is left out unless named and agreed, and the git rule wins over a Dockerfile path under
`.git`. zekno's own folder is left out by device and inode. Names are held to valid UTF-8, no control
character and `splitsAsUstar`. Pass 2 opens each file with `O_NOFOLLOW | O_NONBLOCK` and compares
device, inode, size, mtime and ctime with pass 1 before and after (`spool.ts:79-130`), so a parent
folder swapped for a link reads nothing new; the Dockerfile CL3 reads is read the same way, so what
is checked is what is packed. Plain bytes stay in memory and are wiped once sealed; pieces are
written `wx`, mode 600, in `tmp/<random>/` (mode 700), removed on exit, SIGINT and SIGTERM, and other
runs' folders only after 24 hours (`run-folder.ts`). A pack over 512 MiB, 50,000 entries or 64 pieces
stops before anything is read for pass 2. `agreed.json` is mode 600, read with a bound and a strict
schema, written only by a typed yes.

**(2) What is signed against what is built.** The pack's hash and size, each piece's fingerprint, the
Dockerfile's path and stage, the plain variables with their values, the network, `fresh` and the time
limit are signed (`builds.ts:110-160`); the runner computes each key again (`buildsAreConsistent`).
Nothing the runner hands the builder is unsigned but the app's name, the key, the runner's own fixed
values and each file's time (item 14 (A)). A lying `builds` answer can only make zekno upload, wait or
stop; the fresh generation signed is the newer of the server's word and the history's. Base images by
tag, the server's builder version and the shared cache are not signed, and FR-072 has the docs say so.

**(3) The runner's checks before the number and the build.** `pack` admits a piece only under K4 to
K10 and when a build of that deploy lists its fingerprint (`gate.ts:142-176`). K14d takes only pieces
staged under this payload's hash and `previous`. The first pass opens each piece for a verified
deploy, to exactly L(i), and core's checker rebuilds every header and checks order, parents, padding,
the end, the entry count, the size and the hash; the Dockerfile must be a file under exactly its
signed name and at most 1 MiB (`pack/open.ts`). The second pass checks each sealed piece's
fingerprint before any byte of it reaches the builder (`stream.ts:134-137`). The syntax rule is one
function on both sides, applied to every line, and finds `# syntax=`, `// syntax=` and a JSON object
after a byte order mark and a `#!` line (`build-names.ts:55-105`); the runner decodes with the byte
order mark kept. The Dockerfile path has no `.`, `..`, backslash or NUL, and a stage is held to its
pattern (`args.ts:100-111`, `:145`).

**(4) The build command and its sandbox.** One list, no shell; never `--allow`, `--ssh`,
`--build-context`, `--output`, `--load`, `--push`, `--secret`, `BUILDKIT_SYNTAX` or a host network;
the ten proxy names passed empty; a build argument the builder reads as its own refused by the schema
and again by `args.ts`. The probe found a value with spaces stays one argument. The environment is
at most six of the runner's names (`PATH`, `HOME`, `DOCKER_HOST`, `DOCKER_CONFIG`, `DOCKER_CONTEXT`,
`XDG_RUNTIME_DIR`), `BUILDX_CONFIG`, buildx's git facts off, the run token and the policy's path; no
secret and no other variable of the runner. The builder's driver must be `docker`.
The policy file is written `wx`, mode 600, outside the pack. L18 runs the list on real Docker
(results); the probe and `test/builder/args.test.ts` hold it in code.

**(5) Limits, and a runner that dies.** The time limit is held by the watch and by `/usr/bin/timeout
-k 2` where the server has it; the run token is in the state before any client starts, and RB15 finds
clients by `/proc/<pid>/environ` of the runner's own user only, checks again before SIGKILL and
never signals itself. Staging is held to 2 GiB, 24 hours and the floor of `<home>`. The team list is
read before each build, every 5 seconds during one and again at B3; a removed signer or setter stops
the build (SIGTERM, SIGKILL after 2 seconds), records nothing and removes the deploy's images. Memory
is not bounded, and without the runner the disk floor waits for the next request; the docs say both
(FR-043a; K36).

**(6) What is kept and shown.** The runner writes no builder line to a file; `meta.json` is read
with a bound and deleted; the record of CO14 holds no free text; the reason is one of a fixed list,
chosen past any step's quoted command. The CLI passes `line`, `step` and `error` through `sanitize`
in the session (`session-events.ts:35-61`), before any screen, `remote:` line or the saved output
gets them, and `zekno logs --build` cleans each line again as it prints (`logs-build.ts:84`); names from
the folder and the Dockerfile are cleaned before any line holds them. The saved output is mode 600,
bounded at 32 MiB, under `builds/<server id>/<app>.log` with both parts held to their patterns.

**(7) The CLI's upload, wait, drops and rollback.** Nothing is sent after a refusal other than
`pack_missing` or `busy` with `building`. Only pieces this deploy sealed can be asked for; a `staged`
answer must name the piece. At most three rounds and two new sessions, each checked for the runner's
version and the server's identity again. A rollback never uploads; G43 and G44 count only images of
the builds it signed.

**(8) Older and newer programs.** Runner 0.1.1 reads a build as `malformed` and mark 5 as
`invalid_state`; this zekno stops before signing a build for a runner below protocol 6 (F1); zekno
0.1.1 meets protocol 6 with C7. A deploy with no build makes today's requests. Read, with the tests
of T101; the released runner was not run here.

**(9) Switches.** No `process.env` read was added to core or the CLI. The runner's two are S1-8. The
deploy's seams (`statfs`, the bounds, `procRoot`, the time-limit program) are function options, not
reachable from a request. `linux-checks.yml` runs on push and on a fork's pull request
(`pull_request`, never `_target`), with `permissions: {}`, read-only contents per job, actions pinned
by digest, `persist-credentials: false` and no repository secret.

## 4. Could not be decided from source

1. S1-1: whether either image store resolves a digest-pinned reference of another repository from
   local content. A check beside L9 decides it.
2. Whether `docker buildx prune` or BuildKit's collection removes the blob L10 found (S1-5).
3. That `--network none` holds a `RUN --network=default` step to none on the engines covered; the
   sandbox check covers `--network=host` only.
4. That the daemon's `builder.entitlements` settings on a server cannot grant what the client never
   asks for. Remembered: both must agree; L18 shows the default engine.

## 5. Carried over

014's S9 (a deploy over a session carries no expiry) widens S1-10 and S1-11 and stays as it was.
015's S6 (a signed Compose text is root on the server) is why S1-2 is low.

## 6. Not reviewed

The full-screen app (`apps/cli/src/app/`) and the Ink screens; the settings writers beyond
`build-reach.ts`; the Dockerfile lexer, shell expansion and reference parser beyond `add.ts` and the
entry points of `images.ts` and `instructions.ts`; the ignore matcher (`ignore-match.ts`) line by
line; the git readers beyond their bounded reads; `commands/deploy.ts` and `deploy-after.ts` (K15 to
K17, B3, U, R) line by line; `kept/retain.ts`, `prune.ts`, `records.ts`; `disk/free.ts`;
`builder/facts.ts` and `history.ts`; `home/locks.ts`; core's state marks and `build-messages.ts`
frame bounds; `asking/first-build.ts` and the `.dockerignore` it proposes; the stand-in's privileged
container; the docs pages; and anything only Docker on Linux shows. The security-audit skill was
not run (not asked).
