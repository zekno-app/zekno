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
written under its finding. None critical or high was found, so none is left open (SC-017). Decided on 2026-11-30: S1-4's floor is 3 GiB, written under the finding.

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

**Decided on 2026-11-30.** (1) The maintainer set the floor to 3 GiB (3,221,225,472 bytes), which
zekno prints `3 GB` (`LIMITS.diskFloorBytes`, CO16). The measurement behind it: the largest pack a
deploy can carry, 512 MiB of bytes that do not compress, grew Docker's storage by at most 2.01 GiB
through the runner and 2.50 GiB with the bare builder on the containerd image store, and by 1.50 GiB
on overlay2 (results/phase-0-mac.md, phase-0-github.md, check L7). (2) Not taken: asking before the
number for the floor plus a multiple of the pack's size. FR-040 keeps one fixed number, and R14 names
only it. Unchanged: a step that writes more than the floor's margin within one second still meets a
full disk; the docs say a build shares the disk with the running apps and stops when free disk falls
below the floor (K15, `building.mdx`, "Memory and disk"). Changed with it: CO16; contracts/runner.md
RB6 and RB10, which now say the disk is read every second; the rows R14, E10, G38 and K15 of
lines.md, `3 GB`, and the boards that draw them; `building.mdx` and `doctor.mdx`'s example; and
check L7, which now holds the peak below the floor on both stores, where its containerd leg was held
to the measurement. That check has not yet run at 3 GiB.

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

# Part 2. Step 1b: named build secrets

## 1. Scope and method

**Source.** The working tree of `016-build-from-source` against `16be148`, step 1's last commit,
read on 2026-11-29 (T210, FR-088): `packages/core/src`, `apps/runner/src` (with the new
`builder/covered.ts`) and `apps/cli/src`, with the step 1b tests where they show intent. Other lanes
were still changing the tree; what is cited is what it held when read. The reviewer wrote none of
this code, and nothing was fixed as part of the review. Read against spec.md FR-037 to FR-037h and
FR-064a, plan.md item 12 and "Risks", the step 1b parts of the three contracts, results/ (L10, L12 to
L16) and part 1.

**Method.** As part 1: source first, then probes in a scratch folder outside the repository, run with
a `docker` that fails every call first on `PATH`, `bun --no-env-file test`, no real Docker, SSH,
keychain or network. Every value is a marker made in the run.

- `probe-runner-1b.test.ts` (3 tests, 34 expectations): the argument list and the client's whole
  environment for a build whose secrets are named `DOCKER_HOST`, `NPM_TOKEN` and `ZEKNO_BUILD_RUN`,
  with a plain variable named `ZEKNO_BUILD_SECRET_0` (all held, section 3 (1)); the size of the
  environment with 32 values of 64 KiB (S2-5); `canBuild` with secrets around `COVERED` (S2-4).
- `probe-cli-1b.test.ts` (3 tests, 11 expectations): the images H3 and H4a name (S2-1); credential
  names in any case.

The step 1b suites, run as they are: core `test/deploy/build-key`, `carried-out`, `builds-across`,
`test/protocol/builder-command`, `report-builds` 125 pass, 0 fail; runner `test/builder/args`,
`args-secrets`, `run-secrets`, `covered`, `facts`, `test/commands/deploy-secrets`, `test/pack/open`,
`test/scenarios/build-secrets`, `build-secrets-refused`, `pairing-build-secrets` 92 pass, 0 fail; CLI
`test/scenarios/build-secrets`, `build-secrets-question`, `build-secrets-rollback`,
`build-secrets-runner`, `test/settings/build-secrets`, `test/app/build-secrets-app`,
`test/shared/build-secrets-words`, `test/pack/facts-secrets`, `test/ui/ink/build-secrets-question`,
`deploy-build-secrets` 82 pass, 0 fail. The Linux checks were read from `results/`, not run.

**Parties added to part 1's.** A secret's value must reach one build's steps and nothing else. A
stranger who wrote the project folder may name any secret of the app in `build.secrets`, and write
any Dockerfile. Another app's deployer on the same server, and above all another app's build steps,
must not learn a secret through the build cache. The builder's output may echo a secret. A member who
signs a Compose text is root on the server (015 S6), so between members the rules of the cache are
defense in depth; against a hostile recipe or dependency in another app's build they are the
boundary.

**Summary.** Nothing critical, high or medium. A value reaches the build client only in its
environment, under `ZEKNO_BUILD_SECRET_<i>`; no file, state, record, event, log or error of zekno or
the runner holds one unless a step prints it. Only the signed names are given, credential names are
refused on both sides, no folder gets a secret into a build without a typed yes on the machine that
signs, the salt keeps a step built with a secret to its app and listed fingerprints, and a build with
secrets on a newer Docker is refused before the number. Two lows: the question and the summary name
fewer of those who can read the secret than there are (S2-1); and a secret a step prints leaves past
`build.network: none` and outlives the removal of Docker's record, where K18 says it does not (S2-2).

## 2. Findings

| #    | Severity                 | Finding                                                                                                                               | Where                                                                                                      | How verified                               |
| ---- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| S2-1 | Low                      | H3 and H4a name each stage's base only, never an image named by tag in `COPY --from` or `RUN --mount=from`                            | `apps/cli/src/dockerfile/images.ts:265-280`; `ops/deploy-build-read.ts:257`; `ops/deploy-build.ts:374-386` | Probe                                      |
| S2-2 | Low                      | A printed secret leaves past `build.network: none`, and stays in Docker's storage after its record is removed, where K18 says it goes | `apps/runner/src/commands/deploy-build.ts:344`; `apps/web/content/docs/building.mdx:79-81`; lines.md K18   | Read; results L10                          |
| S2-3 | Note                     | L15 ran with the network on only: the salt under `--network none` is not shown                                                        | `apps/runner/test/linux-checks/secret-salts.test.ts`; `apps/runner/src/builder/args.ts:188-196`            | Read; BuildKit remembered, unverified      |
| S2-4 | Note, for the maintainer | `COVERED` bounds the engine's and buildx's three numbers from above only                                                              | `apps/runner/src/builder/facts.ts:304-312`; `covered.ts:20`                                                | Probe                                      |
| S2-5 | Note                     | 32 values near 64 KiB make an environment past Linux's 2 MiB for a command: the client never starts                                   | `apps/runner/src/builder/args.ts:271-291`; `run.ts:361`; `commands/deploy-build.ts:350-352`                | Probe (the size); Linux's limit remembered |
| S2-6 | Note                     | The client's environment reaches every program the server's Docker client starts                                                      | `apps/runner/src/builder/args.ts:271-291`                                                                  | Remembered, unverified                     |
| S2-7 | Note, as specified       | The yes is for a name: a new value, a new recipe, `none` turned to `internet` or another folder for the same app and service reuse it | `apps/cli/src/profile/agreed.ts:57-62`; `ops/deploy-build.ts:285-294`                                      | Read                                       |

### S2-1. The question names fewer images than can read the secret (Low)

**Who.** Whoever answers for an image name written by tag in a Dockerfile, against a build that reads
a secret.

**Path.** `checkImages` reads every image place (`FROM`, `COPY --from`, `RUN --mount=from`) for C10
and C11, but puts only each built stage's base in `unpinned` (`images.ts:265-280`). That list is all
H3 says in the summary and all H4a names under the question (`deploy-build-read.ts:257`,
`deploy-build.ts:382`). The probe: `FROM node@sha256:…`, `COPY --from=docker.io/acme/tools:1.0
/bin/install …` and `RUN --mount=from=docker.io/acme/helper:latest,target=/h
--mount=type=secret,id=NPM_TOKEN /h/run.sh && install` give an empty list. Whoever controls either
tag runs code in the step that reads `NPM_TOKEN`, and the person is told of no one. FR-037f and
FR-042a speak of base images, so the code meets their words; it does not meet what H4a says the
question is for. Step 1's B14 has the same gap, with less at stake.

**Fix proposed.** For a build that reads a secret, also list each image named without a digest in
`COPY --from` and `RUN --mount=from` of the stages built (`stagesFor` resolves them already). H4a's
words ("It starts from … by tag") do not fit such an image: a form needs a row, which is the
maintainer's.

**Outcome (T210, 2026-11-29): real; left for the maintainer, nothing changed.** Read again:
`stagesFor` resolves each `COPY --from` and mount `from` through `namedBy`, which gives an `image`
with its name and whether it has a digest, and keeps only a stage of them (`images.ts:221-242`);
`checkImages` lists the bases alone (`:265-280`). The probe was run again outside the repository,
from `apps/cli` with `bun --no-env-file test`: C1 gives an empty list, C2 gives `node:22`. A step
that reads the secret can run code from an image it mounts by tag, as C1's step does; a
`COPY --from` gives files that a later step may run. Not fixed, because the only places that could name such an image are H3
and H4a, whose words say the Dockerfile "starts from" it, which is false for an image it copies from
or mounts, and refusing it would be a new line too: no row exists, so nothing new is written. To
decide: (1) whether a build that reads a secret names each image without a digest in `COPY --from`
and `RUN --mount=from` of the stages built, in the summary beside H3 and in H4's block beside H4a,
or refuses it (safer, but it stops common recipes such as copying a tool from an image by tag); (2)
the row for it, a form of H3 and of H4a that says how the build uses the image, drafted in lines.md's
last section and drawn on `BuildSecrets`; (3) whether B14, with no secret, names them too. FR-037f
and FR-042a say "base image", so either way their words change or are read widely. Once decided:
`checkImages` collects those images once each beside `unpinned` (`ImagesRead`), `ServiceRead` in
`ops/deploy-build-read.ts` carries them, H3's lines in `pack/facts.ts:330` and `images` in
`secretAsks` (`ops/deploy-build.ts:374-387`) take them, the row's line goes into
`shared/build-lines.ts` with its words in `shared/build-words.ts` and `shared/build-text.ts`, and the
tests pin it through `test/support/build-rows.ts`. The question's two drawings
(`ui/ink/yes-or-no.tsx`, `app/screens/deploy-questions.tsx`) draw what the block gives. A
`COPY --from` inside an `ONBUILD` line is still not read (item 17).

**Decided on 2026-11-30: fixed by naming the images.** The maintainer took (a), and (3) too: rows H3
(a), H4a (a) and B14 (a) of lines.md ("Written on 2026-11-29", part C) are built; H24, the refusal,
is not. `checkImages` now gives, beside `unpinned`, `taken`: each image a stage built names without
a digest in `COPY --from` or a mount's `from`, once, in the order of the file, with how it first takes
it in (`copy` or `mount`). A stage (by name or number), `scratch`, an image by digest and an image
named only in a stage not built are never listed; an image that is also a base is in both lists, each
line saying how the build takes it in. `ServiceRead` carries `taken`. `pack/facts.ts` says, for each
build, its bases' lines, then one line for each such image: H3 (a) in a build that reads a secret,
B14 (a) in one that reads none, each with its dim line. `secretAsks` gives each `SecretAsk` its
`taken`, and `secretBlock` names them in H4's block after H4a's lines for the bases, before H5; the two
drawings needed no change. The three lines take an optional `use` (`shared/build-lines.ts`,
`ImageUse`, `TakenImage`), their words are in `dockerfile/words.ts` (B14, H3) and
`shared/build-words.ts` (H4a), and `shared/build-text.ts` says them unchanged. Several secrets are
joined with `andList`, which gives the form of H3's row for several secrets. FR-037f and FR-042a,
and contracts/cli.md CL3 and CL5, now name these images. The probe of this finding now lists both
images. A `COPY --from` inside an `ONBUILD` line is still not read (item 17), so an image named only
there is still not listed. Tests, in `apps/cli`: `test/dockerfile/images-taken.test.ts` ("the
review's probe: the base by digest, a COPY --from by tag, a mount by tag; both listed, the base not",
and a stage, a digest, a repeat, a stage not built, `ONBUILD`); `test/shared/build-taken-words.test.ts`
(each form pinned against its row); `test/pack/facts-taken.test.ts`;
`test/ui/ink/deploy-build-taken.test.tsx` (the summary at a terminal and with no terminal);
`test/ui/ink/build-secrets-question.test.tsx` and `test/app/build-secrets-app.test.tsx` ("S2-1: …",
the question's block at a terminal and in the app); `test/scenarios/build-secrets-question.test.ts`
("S2-1: the review's probe, a base by digest and two images taken in by tag; both reach H4's block
and H3 (a)").

### S2-2. A printed secret goes further and stays longer than said (Low)

**Who.** A step of the recipe, or a dependency it installs, in a build that reads a secret, where the
person chose `build.network: none` to keep it in.

**Path.** The runner sends each line of the builder's output as a `build_line` event, as it came
(`deploy-build.ts:344`). It holds every value of the build, and replaces none. A step that prints a
secret, plain or encoded, puts it in zekno's saved output at a terminal and, with no terminal, on
standard error, so in a CI job's log, which may be public. `none` holds the build's `RUN` steps off
the network, and so is no boundary for a secret: the output, and the image the app then runs with
the network, both carry it out. On the server, L10 found what a step printed in one blob under
Docker's root after `docker buildx history rm`, on both stores (part 1, S1-5). K18 says a printed
secret is "in Docker's record of the build on the server until the runner removes it"
(`building.mdx:79-81`, word for word from its approved row): L10 says it stays after.

**Fix proposed.** (a) The runner replaces each value of the build's secrets in every `line`, `step`
and `error` with a fixed mark before it leaves; this catches a plain print, not an encoded one, and
changes the edge case "the line reaches the zekno that sent the deploy", which is the maintainer's.
(b) The maintainer's word on FR-031b, asked in S1-5, and K18's clause brought in line with L10 (a
row change). (c) A sentence that `none` does not keep a secret in (no row yet).

**Outcome (T210, 2026-11-29): real; left for the maintainer, nothing changed.** Read again:
`progress.ts` hands each line of the plain output, cut to its bound, to `onLine` (`:185`), `buildOne`
sends it as `build_line` (`deploy-build.ts:344`), and the failing step and its error go out as
`build_error` (`:383`); nothing compares them with the values `startClient` was given (`run.ts:352`).
`building.mdx:79-81` holds K18's clause word for word, pinned by
`apps/cli/test/docs/build-secrets-docs.test.ts`. Each part needs the maintainer. (a) Replacing the
values in the runner changes the spec's edge case "A step that prints a named secret", and its mark
is text a person reads with no row. To decide: whether, the mark's words, and its limits. It would
catch a value printed whole on one line, not an encoded one; it must run before the line is cut to
its bound, or a value cut in two passes; a value of several lines needs each of its lines replaced;
a short value would blank common text, so a length under which nothing is replaced, or a refusal at
`zekno secret set`, is needed. It goes in `builder/progress.ts` (each line before `cut`, and what
`failed` and `lastError` keep), with the values passed down from `startClient`. zekno cannot do it:
it holds no value at a deploy. (b) K18's clause "until the runner removes it" against L10, with the
word on FR-031b asked in S1-5: a row change, then `building.mdx`, its pin above and the boards
`BuildDocs` and `BuildDocsLater`, none of them in this fix's files. (c) A sentence that
`build.network: none` keeps no secret in: no row; K12 says only that `none` holds the `RUN` steps
off the network. Not shown on Linux, for the orchestrator: that a secret a step prints through
`--secret` reaches the builder's output unchanged (remembered: BuildKit replaces no value); L10
printed a plain marker, and L12 printed none.

**Decided on 2026-11-30.** The maintainer took (a) and the docs' words together: the runner
replaces the values, with the mark `[hidden <NAME>]` and the length 8 characters, and the docs say
so (lines.md K38 in its form (b), with K18's and K30's new clauses; K38 (a) is not used). Built for
(a), in the runner only: `builder/hide.ts` replaces each value of 8 characters or more, and each
line of 8 or more of a value of several lines, by its mark (`SHORTEST_HIDDEN`, 8, the maintainer's);
when values overlap or one holds another the longer goes first, text two share is replaced once by
both marks, and the same text under two names takes the first name in the signed order.
`builder/progress.ts` applies it to every text taken from the output (a step's name, its error, a
status, a warning, a line a step printed, text that is not JSON) before it is cut, sent or kept, so
`build_line`, `build_error`'s `step` and `error`, and `lastError` hold no value printed whole; whether
a step was cached is still read from its name as given. `builder/step-lines.ts` holds a step's lines
so the cut never comes first: a line is kept to its bound and the longest value more; a line cut
short by another step's is said only up to where no value can reach across, its rest held for that
step's next line or its end; the rest of a line past its bound is dropped to its line feed.
`startClient` (`builder/run.ts`) hands the values down in memory; nothing logs or writes them. A
build that reads no secret is passed on byte for byte as before (pinned against the output read
before the change). Not caught, as K38 (b) says: a value changed or encoded, and one shorter than 8
characters; Docker's own record still holds the output as printed until the runner removes it, and
L10's file after that (K18's and K30's new clauses, which the docs lane writes). Tests, run on
2026-11-30 with `bun --no-env-file test` and no Docker: `test/builder/hide.test.ts` (17),
`step-lines.test.ts` (7), `progress-hide.test.ts` (12), one more in `run-secrets.test.ts`, and
`test/scenarios/build-secrets-printed.test.ts` (3: the real runner in a session, the stand-in's new
`printsSecrets` step printing each value it was given; every `build_line` holds the mark, and no
event, answer, output, standard error or file holds a value, also for a build that fails after
printing); without the change, the scenario and the `run-secrets` test fail on the printed value.
With real Docker: L12 now deploys a second time, after its search, with a step that prints the
value (`printingFiles`), and asserts `[hidden NPM_TOKEN]` in the build lines and the value in
nothing a relay reads; written, typechecked and skipping without `ZEKNO_LINUX_SERVER`, not yet run.
Changed with it: spec.md's edge case "A step that prints a named secret" and contracts/runner.md
RB9.

### S2-3. The salt with no network is not checked (Note)

L15 builds through the runner with each deploy's network left as `default`
(`secret-salts.test.ts`); no leg builds with `build.network: none`. A build with secrets and no
network rests on the same `--add-host` reaching the cache key. Remembered, not run: BuildKit writes a
state's extra hosts into each exec op whatever its network mode, and its cache key blanks a host's
address but keeps its name, which is where the runner puts the salt (`args.ts:188-196`). If that
were wrong, two apps' builds with no network and an identical step reading a secret of the same name
would share the step. **Fix proposed:** a sixth and seventh deploy in L15 with `none`, two salts and
one step, at the floor and the newest on both stores.

### S2-4. What `COVERED` holds (Note, for the maintainer)

`canBuild` compares the engine's and buildx's first three numbers with `COVERED` and refuses only
what is newer (`facts.ts:304-312`). The probe: `29.10.2` and buildx `0.39.2` are `docker_unchecked`;
`29.10.1+dfsg1` with `0.39.1+ds1` (a distribution's own build of the covered numbers) and `29.7.3`
with `0.36.0` (between the floor and the newest, where L15 never ran) build; and the BuildKit version
`dockerFacts` already reads takes no part. The salt rests on BuildKit's behaviour, and a distribution
may build an engine against another BuildKit. Item 12 decided (i) as "newer than the newest", so this
is as planned. **Proposed:** hold `facts.buildkit` to the BuildKit versions of the covered legs too,
recorded in `covered.ts` beside the engine and buildx; or refuse an engine version with a suffix for a
build with secrets.

### S2-5. Too many large values cannot start (Note)

A secret's value may hold 64 KiB (`LIMITS.secretValueBytes`) and a build may read 32. The probe:
`buildEnv` with 32 values of 64 KiB is 2,099,344 bytes of environment, over the 2 MiB Linux gives a
command's arguments and environment under the usual 8 MiB stack (remembered). `Bun.spawn` then
fails, `buildOne` takes it as `step_failed` after the number was used (`deploy-build.ts:350-352`),
and nothing says why. Nothing leaks: the error is dropped unread. **Proposed:** a bound on a build's
secret values together, checked by the runner at K16 before the number and by zekno from the sealed
records' sizes before signing; a refusal and its row are the maintainer's.

### S2-6. The values reach the server's own Docker programs (Note)

The client is `docker`, which starts `docker-buildx`; both inherit the whole environment, the values
among it. Remembered, not run: with that environment, buildx starts the credential helper
`config.json` names when the builder asks for a registry's login (a private base), both start an
`ssh` for an `ssh://` `DOCKER_HOST`, and `docker` starts any CLI plugin hook the server's Docker
configuration enables after `buildx build`. These are the
server's own programs, run as the runner's user, which already holds the server's key; none is chosen
by the folder or the deploy, and none reads the recipe (FR-037c). **Proposed:** pass
`DOCKER_CLI_HOOKS=0` among the runner's fixed values (remembered to turn hooks off whatever the
configuration says); the docs may say that the server's credential helper sees a build's secrets.

### S2-7. What the yes covers (Note, as specified)

An answer kept in `agreed.json` is a server id, an app, a service and a secret's name
(`agreed.ts:57-62`). FR-037f and K18 ask once for those four, "and not again when the recipe
changes". So the yes also holds after the secret is removed and set again under its name with
another value, after the Dockerfile changes to send it, after `build.network` turns from `none` to
`internet`, and for any other folder deployed to that app, by a `zekno.json` the team signed or by
`--app`, whose settings name that service: at a terminal B24 asks about the new folder, with no
terminal nothing does (part 1). Such a folder's settings can already give the running app any secret
of the app with no question at all, so the build adds little. **Proposed:** none needed; the
maintainer may want `none` turned to `internet` to ask again.

## 3. Checked and found sound

**(1) The path of a value.** K16 opens every listed secret into an object with no prototype, in
memory, and again at K17 when the state changed (`commands/deploy.ts:337-374`; core `openSecrets`,
which opens only the records K13 verified against the listing). `afterNumber` and `buildOne` hand it
to `startClient` (`deploy-after.ts:400`, `deploy-build.ts:343`). `secretValues` takes the build's
signed names in order, by own property, and throws naming no value (`args.ts:300-310`); `buildEnv`
puts the `i`th under `ZEKNO_BUILD_SECRET_<i>` and refuses a NUL or more than 32 (`:271-291`). The
list holds `--secret id=<NAME>,env=ZEKNO_BUILD_SECRET_<i>`, never `src=`, and the salt host
(`:164-196`). The probe found the marker in no argument; a plain variable named
`ZEKNO_BUILD_SECRET_0` went as `ZEKNO_BUILD_SECRET_0=`, so buildx never takes its value from the
environment (it does only for a name with no `=`, remembered); secrets named `DOCKER_HOST` and
`ZEKNO_BUILD_RUN` changed no variable. The whole environment: `dockerEnv`'s six names,
`BUILDX_CONFIG`, `BUILDX_GIT_INFO=0`, `BUILDX_GIT_LABELS=0`, `ZEKNO_BUILD_RUN`,
`EXPERIMENTAL_BUILDKIT_SOURCE_POLICY` and the values. The argument list is readable by any user of
the server, the environment only by the runner's user and root (remembered). The runner writes no
value to a file: the work folder holds the policy and `meta.json`; the build path writes nothing to
the console; a throw from `startClient` is caught unread and becomes `step_failed`; the record,
`building`, the events and the answer hold names, keys and reasons, and the runner's tests assert the
marker under no file of `<home>`, in no event and no answer. RB15 reads `/proc/<pid>/environ` of the
runner's own user to match one entry, in memory, and writes nothing (`run-processes.ts:98-116`); the
run token comes before the values, so its 1 MiB read finds it. zekno never holds a value at a
deploy, only sealed records; its saved output holds one only when a step printed it and the runner could not replace it: changed, encoded or shorter than 8 characters (S2-2, decided on 2026-11-30). A build
stopped: SIGTERM, SIGKILL after 2 seconds, and L5 showed killing the client stops the step, so the
values go with its processes. A runner that dies: the client runs on under `timeout`, the values in
its memory and BuildKit's, until it ends or meets its limit; nothing of them reaches a disk from the
runner's side. Core dumps: Docker's Go programs write none unless `GOTRACEBACK=crash`, which the
fixed environment never holds (remembered); the runner itself has held every opened secret in
memory since feature 014. L12, at the floor and the newest on both stores, found the value in none
of the image, its history, its metadata, Docker's root, containerd's data or the check's folder once
the record was removed.

**(2) Which secrets a build may read.** Only `secrets` of the signed entry, which core holds to secret
names, sorted, each once, at most 32, none a credential name, each listed by the deploy
(`builds.ts:146-150`, `:372-386`), and which the runner checks again (`args.ts:164-184`). The
credential rule covers `GIT_AUTH_TOKEN`, `GIT_AUTH_HEADER` and both prefixes in any case
(`build-names.ts:22-32`; probe). BuildKit's git source also asks for `<name>.<host>` first
(remembered), which no secret can be named, since `SECRET_NAME` allows no `.`. zekno refuses at `set`
(H11, exit status 2) and before the folder is walked at deploy (H10); L14 is why. A secret the
service does not read is given when named, and must still be listed (H12, H13 at step 10). One not
named never reaches the build, though K16 opens it for `up`.

**(3) The question H4 and `agreed.json`.** One gate: `sendDeploy` calls `checkAgreed` for every
deploy that builds, before the session opens, reading `agreed.json` again (`ops/deploy.ts:379`,
`deploy-build.ts:401-416`), and the single command and the full-screen app sign only through
`sendDeploy` (`commands/deploy.ts:162`, `app/effects/deploy-events.ts:61`). An entry is a strict
object, compared field by field, so no separator can join two (`agreed.ts:57-62`, `:102-120`). It is
written only after a typed `y`: `askBuildYes` (`build-yes.ts:88-96`) and the app's `agreeTo` for the
question it showed (`deploys.ts:404-405`; only `y` answers, `questions.ts:26-29`). `zekno deploy`
takes no `--yes`, and `settings set --yes` writes the setting only (test). With no terminal it is H9.
A renamed service or app, or another server id, is another entry and asks again; a damaged file reads
as empty and asks again. Which runs count as having a terminal is the rule of B24 and B26, not looked
at again. What the yes does not cover: S2-7.

**(4) The salt and `docker_unchecked`.** `buildSalt` hashes `JSON.stringify([app, [[name, listed
hash]…]])` under its own domain and keeps 128 bits (`builds.ts:289-312`). A value set again is a new
sealed record, so a new listed hash and a new salt; a removed secret cannot be listed; another app or
another set of names gives another salt. App B cannot get app A's: the runner takes the app from the
signed deploy, and neither the Dockerfile nor an allowed build argument adds a host (`add-hosts` is a
client attribute, remembered). Every `RUN` of a build with secrets carries the salt (remembered: the
frontend gives a build's hosts to each of its steps), so it reuses no
unsalted step and no other build reuses its steps (L15, floor and newest, both stores, network on).
Two services of one app with the same secrets share steps, as FR-037d allows. `docker_unchecked` is
K14b, before K15 to K17 and so before the number, for any build not kept that reads a secret
(`deploy-build.ts:139-140`, `facts.ts:304-312`); a version that does not read is `no_docker` or
`no_build_plugin`, so it fails closed. zekno's F4b reads `covered` from the runner over SSH; a lying
answer can only make zekno sign what that runner refuses, or stop. S2-3 and S2-4 for what L15 does not
show.

**(5) The key and what is signed.** The key takes each build secret's name and listed fingerprint,
never a value (`builds.ts:250-257`), and the runner computes it again (`buildsAreConsistent`). A
secret set again between zekno's listing and the build: the deploy names its record by hash, K13
verifies that record, K16 opens exactly it, and K17 runs K4 to K16 again when the state changed, so
the value built with is the one the key and the salt took. Rollback: zekno says G45 or G46 before
signing when its history holds the deploy (`rollback-build.ts`); else the runner's key check makes
the deploy `malformed`. A rollback never uploads, so a build whose image is gone cannot run again.

**(6) The syntax line and other readers.** Each of the three forms is refused by zekno, H20 with
secrets and B15 without (`deploy-build-read.ts:226-233`), and by the runner before the number in
every build (`pack/open.ts:306`). `BUILDKIT_SYNTAX` is reserved, and no `--call`, `--build-context`
or frontend option is passed. L13 showed the frontend a line names is fetched when nothing refuses
it, so the refusal is what holds. A base image's `ONBUILD` lines run with the build's secrets: H3 and
H4a warn for a base named by tag, and S2-1 names what they miss. The source policy is the runner's own
file, handed to every build; it only denies.

**(7) What a person is shown.** H2 to H13, H20, F4b, R12b, G45 and G46 hold names, images, versions
and numbers (`shared/build-words.ts`); H7 compares fingerprints and shows none; the settings rows and
`--json` hold names. A fingerprint is the hash of a sealed record and tells nothing of the value or
its length. The stored screens `deploy-build-secret.json` and `build-secret-stops.json` hold no long
token; walkthrough.md says its values are markers and that its driver refuses a drawing that holds
one (read, not run).

**(8) Older and newer programs.** Runner 0.1.1 reads a build as `malformed`. A runner with step 1's
table (`16be148`) refuses a build with secrets as `unsupported_version` before the number (F7). This
runner refuses a Railpack build, secrets or not, by its own row. zekno says F1 below protocol 6, so
F3 is never reached while `BUILD_SECRETS_PROTOCOL` is 6. The choice is held in two constants,
`BUILD_SECRETS_PROTOCOL` (`ops/deploy-format.ts:53`) and `CARRIED_OUT.build_secrets`
(`carried-out.ts:45`), with the comment in `protocol/session.ts`, K27 or K28 in the runner README and
`runner.mdx`, and the tests that pin each. Set apart, they fail safe: zekno signs what a runner refuses
with no number, or stops with F3. A zekno of step 1 alone, never released, would read this runner's
`builder` answer, which carries `covered`, as unexpected.

**(9) Switches.** Step 1b adds no `process.env` read to core, the runner or the CLI. `ZEKNO_DOCKER`
(part 1) names the program that receives the values; only the server's own environment sets it.

## 4. Could not be decided from source

1. That `--add-host` stays in the cache key under `--network none` (S2-3).
2. Which names BuildKit sends as a credential for an `ADD https://`: L14 checked git only, and the
   list's two prefixes rest on the research.
3. Whether buildx writes anything of a value under `BUILDX_CONFIG` (remembered: its refs hold paths).
   L12 searched the check's own folder; T205 searches the runner's `<home>` through the runner, not
   run here.
4. Whether the prune after each deploy removes the blob L10 found (S1-5, S2-2).
5. That BuildKit mounts a secret on a memory-backed folder and writes no copy, on both stores; L12's
   search after the build agrees.

## 5. Carried over

Part 1's S1-5 now holds a secret a step prints (S2-2). S1-12 does not reach a step built with a
secret, which the salt keeps to its app; the layer cache still answers for every step before the
first `RUN`. 015's S6 makes the cross-app rules defense in depth between members. 014's S9 is
unchanged.

## 6. Not reviewed

The Ink screens and the full-screen app beyond the question's path; the settings writers beyond
`build.secrets`' reading and refusals; `zekno settings compose` beyond its placeholder; the docs pages
and the READMEs beyond K18's clause; the Linux check files beyond L15's network; `history-builds.ts`
and `deploy-build-facts.ts` beyond H7's inputs; core's K13 and `openSecrets` beyond what they open
(014's); the stand-in for Docker; and anything only Docker on Linux shows. The security-audit skill
was not run (not asked).
