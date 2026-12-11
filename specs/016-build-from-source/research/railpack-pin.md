# Railpack's pin: the records it was written from

**Feature**: 016-build-from-source · **Written**: 2026-12-01 · **For**: T216 (plan item 1, M3; data-model.md, "The pin"; contracts/cli.md CL10) and pick 1 of `research/step2-decisions.md` (mise is fetched and checked by zekno, never by Railpack).

`apps/cli/src/railpack/railpack-release.json` holds exactly the record of 2026-12-11 below: the Mac's third record of 2026-12-01 in every field but the digests of the plan's two images, whose tags Railpack moved in between ("2026-12-11: the images' tags moved", below). Its test, `apps/cli/test/railpack/release-file.test.ts`, reads the two JSON blocks of this file and holds the pin to them, and to GitHub's record of 2026-12-11 in `results/railpack-pin-github-48809441849.json`.

## The records

| Date | Network | Run | What it held |
|---|---|---|---|
| 2026-11-30 | GitHub's: `ubuntu-24.04`, x86-64 | run 46403114664 of `linux checks` on commit 9ad0338, step "Railpack's release (R6)", `pin.ts latest` (`results/railpack-pin-github.json`) | Railpack 0.44.0: the four archives with size, SHA-256 and the SHA-256 of the `railpack` program inside; the download hosts; the frontend by digest. No image: no plan was committed yet. No mise: pin.ts did not fetch it yet. |
| 2026-12-01, 00:13 on the Mac | the Mac's own (M3, the orchestrator at the maintainer's delegation) | `pin.ts 0.44.0 --keep <scratchpad>`, the four archives kept for T217 and T218 | Equal to GitHub's, field for field. |
| 2026-12-01, 00:26 on the Mac | the Mac's own | `pin.ts 0.44.0`, once `fixtures/node-railpack/plan.macos.json` was committed (T217) | The same, and the plan's two images by digest. This was the pin until the third run. |
| 2026-12-01, 01:59 on the Mac | the Mac's own (the orchestrator, under the maintainer's word of 2026-12-01, "finish step 2 for me"; pick 1) | `pin.ts 0.44.0 --keep <scratchpad>/railpack-pin/keep`, the plans read from the committed fixtures as in the second run; 37 seconds | Railpack's half equal to the second run's, field for field, and `downloads.mise`: mise 2026.11.12's four archives with size and SHA-256, and the `mise/bin/mise` inside each by SHA-256 and size. This was the pin until 2026-12-11. |
| 2026-12-11 | GitHub's: `ubuntu-24.04`, x86-64 (jobs `checks`, both floor legs) and its macOS machine (job `macos`) | run 48809441849 of `linux checks` on commit 05799f5, steps "Railpack's release (R6)" and "The pinned Railpack", `pin.ts --against` the pin of 2026-12-01 (`results/railpack-pin-github-48809441849.json`, the record the floor leg on containerd printed; the `macos` job's is the same bytes) | Equal to the Mac's third record, field for field, mise's four archives and programs among them, but for `images[0].digest` and `images[1].digest`: both tags named another index. The step stopped at the first, as it was written to. |
| 2026-12-11 | The Linux machine the lead worked on (x86-64, its own network; under the maintainer's word of that day, "do it with your picks") | `pin.ts 0.44.0 --keep <scratchpad>` | The same bytes as GitHub's two records of that day (SHA-256 of the record `ff30eae0bc385991313bab19f1b25d3a849cbf5bf3b3788b747319c9af885377`). This is the pin. |

The second Mac run fetched the release's `checksums.txt` and the four archives again, since pin.ts has no way to take kept archives; they were the same bytes. The third did the same, and kept mise's four archives beside Railpack's in the same folder.

### The pin: the record of 2026-12-11

```json
{
  "version": "0.44.0",
  "files": {
    "darwin-arm64": {
      "name": "railpack-v0.44.0-arm64-apple-darwin.tar.gz",
      "size": 8368869,
      "sha256": "0673d8b2c533414c0eaec29291319594b29fc49536e9efdbf779d5f0c626e910",
      "program": "5330504b376bb00c8776189baf53695d8d9b16f46d1749505755b56d860fe9f2"
    },
    "darwin-x64": {
      "name": "railpack-v0.44.0-x86_64-apple-darwin.tar.gz",
      "size": 9057041,
      "sha256": "f8bcf104cb38e2c8be253f16f2bf9d94124fa1de9f7a08e94bea5c1c01784d26",
      "program": "58b41270537afa2b69281f7947c95b77f6e86927d547b2ecae247bf279fee8e1"
    },
    "linux-arm64": {
      "name": "railpack-v0.44.0-arm64-unknown-linux-musl.tar.gz",
      "size": 8003474,
      "sha256": "8f0d88077cf903faeaa463db192221900609f5d7c89d9430d9c3a0800479d18f",
      "program": "1f87ba22567c1aa8c381d5827e8dbf61fe9c5c0b20c31040cc17b6b95cb80398"
    },
    "linux-x64": {
      "name": "railpack-v0.44.0-x86_64-unknown-linux-musl.tar.gz",
      "size": 8870011,
      "sha256": "50b55b6762321c4eb2a2b8850ea0ffcb70b3250f1a2b15519b4901b17ce09411",
      "program": "04bba9b1777b3fadf66ca826d60bbaa334ef9799fc127376438eacd8361654eb"
    }
  },
  "hosts": [
    "github.com",
    "release-assets.githubusercontent.com"
  ],
  "frontend": {
    "tag": "ghcr.io/railwayapp/railpack-frontend:v0.44.0",
    "digest": "sha256:ca7b4f62a572e1910cf51dc181bd5b51111a07efe6604f80536e16a9923ffae2"
  },
  "images": [
    {
      "tag": "ghcr.io/railwayapp/railpack-builder:mise-2026.11.12",
      "digest": "sha256:30c9216b884dc2f92aa5a9f864b83fbbaf974c1c93e1a3c462547111a644af54"
    },
    {
      "tag": "ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12",
      "digest": "sha256:62ff669fb66a0d830adef1a99009716aa6af45c1f59d78526d184dbb680cb882"
    }
  ],
  "downloads": {
    "mise": {
      "version": "2026.11.12",
      "files": {
        "darwin-arm64": {
          "name": "mise-v2026.11.12-macos-arm64.tar.gz",
          "size": 50190338,
          "sha256": "f7bd19aa4e6b7a58d7296f98e2c6af68b2e2643dfd608b0bc46c2b5fdbc8749b",
          "entry": "mise/bin/mise",
          "program": "87b2bd5a1b88a612ee8856df23499404b115870b5a8a8e008763c7cd51c8d412",
          "programSize": 145004064
        },
        "darwin-x64": {
          "name": "mise-v2026.11.12-macos-x64.tar.gz",
          "size": 65915819,
          "sha256": "19c0e3dff9eddaab7a3519e9556be35580ade53b2bffb550f307343cb6b678ef",
          "entry": "mise/bin/mise",
          "program": "14954fb2f451636a53a04c025e1bf896f5f47f3fd19aaac9f6ff792fdfdbc18d",
          "programSize": 175891504
        },
        "linux-arm64": {
          "name": "mise-v2026.11.12-linux-arm64-musl.tar.gz",
          "size": 62040295,
          "sha256": "bd5adc3eaaaa886eac1be7a9f68c722c691ed05177b0169fe1ac944d0b47d177",
          "entry": "mise/bin/mise",
          "program": "aab2e24388543a9bd7d804585d0f129708afe68a3c6bc1020c0c90d3214c6eac",
          "programSize": 163880160
        },
        "linux-x64": {
          "name": "mise-v2026.11.12-linux-x64-musl.tar.gz",
          "size": 55862156,
          "sha256": "4c15d9027d11e85c03c10341cc56d70d8ef31f03db6f82737d7117aec30edb05",
          "entry": "mise/bin/mise",
          "program": "0c4c697240b178ac8bf4f5e25824fc25d04a47a700f79721cfd1b1fd83c1c905",
          "programSize": 173954712
        }
      }
    }
  }
}
```

### GitHub's record of 2026-11-30

```json
{
  "version": "0.44.0",
  "files": {
    "darwin-arm64": {
      "name": "railpack-v0.44.0-arm64-apple-darwin.tar.gz",
      "size": 8368869,
      "sha256": "0673d8b2c533414c0eaec29291319594b29fc49536e9efdbf779d5f0c626e910",
      "program": "5330504b376bb00c8776189baf53695d8d9b16f46d1749505755b56d860fe9f2"
    },
    "darwin-x64": {
      "name": "railpack-v0.44.0-x86_64-apple-darwin.tar.gz",
      "size": 9057041,
      "sha256": "f8bcf104cb38e2c8be253f16f2bf9d94124fa1de9f7a08e94bea5c1c01784d26",
      "program": "58b41270537afa2b69281f7947c95b77f6e86927d547b2ecae247bf279fee8e1"
    },
    "linux-arm64": {
      "name": "railpack-v0.44.0-arm64-unknown-linux-musl.tar.gz",
      "size": 8003474,
      "sha256": "8f0d88077cf903faeaa463db192221900609f5d7c89d9430d9c3a0800479d18f",
      "program": "1f87ba22567c1aa8c381d5827e8dbf61fe9c5c0b20c31040cc17b6b95cb80398"
    },
    "linux-x64": {
      "name": "railpack-v0.44.0-x86_64-unknown-linux-musl.tar.gz",
      "size": 8870011,
      "sha256": "50b55b6762321c4eb2a2b8850ea0ffcb70b3250f1a2b15519b4901b17ce09411",
      "program": "04bba9b1777b3fadf66ca826d60bbaa334ef9799fc127376438eacd8361654eb"
    }
  },
  "hosts": [
    "github.com",
    "release-assets.githubusercontent.com"
  ],
  "frontend": {
    "tag": "ghcr.io/railwayapp/railpack-frontend:v0.44.0",
    "digest": "sha256:ca7b4f62a572e1910cf51dc181bd5b51111a07efe6604f80536e16a9923ffae2"
  },
  "images": [],
  "downloads": []
}
```

## mise: what the third run read and checked

- **Which mise, from where.** Railpack 0.44.0 asks for mise 2026.11.12: the version `railpack prepare` downloaded on the Mac (`fixtures/node-railpack/plan.macos.md`) and in the stand-in (R16, `step2-decisions.md`), and the tag of the plan's two images. Its source (`core/mise/install.go` and `core/mise/mise.go` at v0.44.0, read on 2026-12-01 for R16; the version itself is embedded from `core/mise/version.txt`, which was not read) downloads `https://github.com/jdx/mise/releases/download/v<version>/mise-v<version>-<platform>.tar.gz` with no checksum, its platform `macos-arm64`, `macos-x64`, `linux-arm64-musl` or `linux-x64-musl` for zekno's four systems, and runs `/tmp/railpack/mise/mise-<version>` with no check when that file is there. pin.ts holds the pairing 0.44.0 → 2026.11.12 in `MISE_VERSIONS` (`apps/cli/test/support/railpack/mise.ts`).
- **The entry.** Railpack's `extractTarGz` takes the first tar entry named exactly `mise/bin/mise`; its source names no other form, so the pin names that one (`entry`), and pin.ts stops when the archive has it not at all, more than once, or as anything but a file. Each of the four archives holds 13 entries, `mise/bin/mise` once, a file:

  | Archive | Entries | `mise/bin/mise` | Beside it |
  |---|---|---|---|
  | `mise-v2026.11.12-macos-arm64.tar.gz` | 13 | 145,004,064 bytes | `mise/bin/mise.d` (500,923 bytes) |
  | `mise-v2026.11.12-macos-x64.tar.gz` | 13 | 175,891,504 bytes | `mise/bin/mise.d` (498,452 bytes) |
  | `mise-v2026.11.12-linux-arm64-musl.tar.gz` | 13 | 163,880,160 bytes | `mise/bin/mise.d` (400,546 bytes) |
  | `mise-v2026.11.12-linux-x64-musl.tar.gz` | 13 | 173,954,712 bytes | `mise/bin/mise.d` (398,203 bytes) |

  The other entries, the same in all four: the folders `mise/`, `mise/bin/`, `mise/man/`, `mise/man/man1/`, `mise/share/`, `mise/share/fish/`, `mise/share/fish/vendor_conf.d/`, and the files `mise/man/man1/mise.1` (370,089 bytes), `mise/README.md` (13,789), `mise/LICENSE` (1,068) and `mise/share/fish/vendor_conf.d/mise-activate.fish` (75). The macOS archives list them in another order. Listed afterwards from the kept archives with pin.ts's own tar reader (`tar-entries.ts`), in memory, nothing written.
- **The release's checksums.** The release carries `SHASUMS256.txt`, 36 lines of `<sha256>  ./<name>`. pin.ts fetched it through the same client as Railpack's files (`fetching.ts`, each redirect followed by hand, github.com and release-assets.githubusercontent.com only, no credentials) and checked each of the four archives against it before opening it: all four matched. The same file lists each program bare (`mise-v2026.11.12-<platform>`); each `mise/bin/mise` is that file, byte for byte by SHA-256, compared after the run from the same `SHASUMS256.txt`. pin.ts holds that as a check from then on, so GitHub's next R6 run checks it too.
- **Seen once before the run.** To learn the checksums file's form, the release's asset list (`https://github.com/jdx/mise/releases/expanded_assets/v2026.11.12`, 55 files) and its `SHASUMS256.txt` were fetched once through pin.ts's own client (`fetching.ts`'s `get`), before the run.
- **The program Railpack downloaded itself.** The macOS ARM64 `mise/bin/mise` is the program `railpack prepare` downloaded to `/tmp/railpack/mise/mise-2026.11.12` on the Mac on 2026-12-01 (`fixtures/node-railpack/plan.macos.md`: 145,004,064 bytes, SHA-256 `87b2bd5a…d412`): two observations of the same bytes.
- **The hosts.** mise's downloads went to github.com and release-assets.githubusercontent.com, the two Railpack's went to, so the pin's host list is unchanged. pin.ts refuses any other host for mise, `objects.githubusercontent.com` among them.

## The attestation

`gh attestation verify`, run at M3 on 2026-12-01 for each of Railpack's four archives, found no attestation for any of them (HTTP 404). So plan item 1 takes its branch (iii): no tool, and the checksums compared from two networks only.

For mise, no attestation tool was run. Its release lists, beside `SHASUMS256.txt`, the files `SHASUMS256.asc`, `SHASUMS256.txt.minisig` and `packslip.sigstore.json`; none was fetched or checked, since that needs a tool plan item 1 did not choose. Until the maintainer chooses otherwise, mise's half takes branch (iii) as Railpack's does.

## What each value rests on

Railpack's archives and the frontend were compared from two networks on 2026-11-30 and 2026-12-01, and again from GitHub's and the Linux machine's on 2026-12-11. The whole of `downloads.mise` was the Mac's network's only until 2026-12-11, when GitHub's two records and the Linux machine's held the same values, field for field. The plan's two images are those of 2026-12-11, equal on GitHub's Linux and macOS networks and the Linux machine's; the Mac has not fetched them.

The R6 step runs `pin.ts --against apps/cli/src/railpack/railpack-release.json --keep "$RUNNER_TEMP/railpack-archives"` on each floor leg of `checks`, before the checks, and does not go on after an error: the version is the pin's, the record is printed as before, and the first field in which it differs from the committed pin stops it with one line, but for an image tag that moved off a pinned index the registry still serves, which is a note ("2026-12-11: the images' tags moved"). The `macos` job runs the same command to get the darwin archive for B3's Railpack part. The folder it keeps holds Railpack's four archives and mise's four, the ones the Railpack checks take (`ZEKNO_RAILPACK_ARCHIVES`), each checked again against the pin before its program is used (`kept-program.ts`: `keptProgram` for Railpack's, `keptMise` for mise's).

## 2026-12-11: the images' tags moved

Railpack builds the images of its plans again under the same tag. Between the Mac's third record (2026-12-01, 01:59) and GitHub's run 48809441849 (2026-12-11) both tags of mise 2026.11.12 came to name another index:

| Tag | Index on 2026-12-01 | Index on 2026-12-11 |
|---|---|---|
| `ghcr.io/railwayapp/railpack-builder:mise-2026.11.12` | `sha256:5cc8f5e70752265a14743cd62bf2a06751241227575b77653f7cc455ee086a33` | `sha256:30c9216b884dc2f92aa5a9f864b83fbbaf974c1c93e1a3c462547111a644af54` |
| `ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12` | `sha256:ebba6b09dc4ab069333b26696c8e78477d68f381b7806a594e4a37cc8937bf44` | `sha256:62ff669fb66a0d830adef1a99009716aa6af45c1f59d78526d184dbb680cb882` |

The frontend's tag, `v0.44.0`, the release's four archives and mise's four did not change. On 2026-12-11 ghcr.io still answered 200 for each of the two older indexes asked for by its digest, with that digest as its `docker-content-digest`.

What follows from it, decided on 2026-12-11 by the lead's pick, under the maintainer's word of that day:

- **The pin was written again** from the three equal records of 2026-12-11, so 0.1.2-dev.2 is cut with digests the tags name at the time. `packages/core/test/fixtures/railpack/plan.pinned.json`, `plan.r5-fields.json`, `plan.r5-unknown.json` and `PINNED_IMAGES` in `packages/core/test/support/railpack-plan.ts` carry the new digests. The Mac's records of step 2 (`results/step2-mac.md`) were made with the older two and are left as they were written.
- **R6 no longer fails on a tag that moved, while the pinned index is still served.** zekno builds from the pin's digests, never from a tag, so a moved tag changes nothing a zekno with that pin builds; a step that failed on it would fail every branch each time Railpack builds its images again. `pin.ts --against` now asks the registry for the pinned index by its digest (`registry.ts`, `indexStillServed`: the bytes must hash to the digest and name both processors). Served: the step passes, with one note for each image naming both digests, a warning of the run on GitHub. Answered 404: the step fails, naming the field, with `the registry no longer serves the committed one`. The frontend's tag is a version's own and is still held exactly, as are the archives and mise.
- **Open, for the maintainer.** A registry keeps an index no tag names only until its owner removes it. If Railpack removes one, a released zekno that pins it can no longer build with Railpack until a zekno with a newer pin is released; R6 shows it on the next run of `linux checks`, and nothing shows it between runs. Whether zekno should hold its own copy of the two images, or say a sentence of its own when a pinned image is gone, is not decided, and no row of lines.md covers it. It stands beside S3-11 in `security-review.md` part 3.

## What `railpack prepare` downloads, now in the pin

The run that made `plan.macos.json` (2026-12-01, the Mac; `fixtures/node-railpack/plan.macos.md`) downloaded `mise` 2026.11.12 into `/tmp/railpack/mise/`, a fixed folder outside the run's home, and ran it: a Mach-O arm64 program of 145,004,064 bytes, SHA-256 `87b2bd5a1b88a612ee8856df23499404b115870b5a8a8e008763c7cd51c8d412` as it lay on disk. The address it came from was not seen: `lsof` showed GitHub's addresses, and the `railpack` program's text holds `https://github.com/jdx/mise/releases/download` and the form `mise-v%s-%s.%s`, which is read, not run; Railpack's source (above) names it. mise also wrote a version cache, a lock and a link to the run's `package.json` there, in a folder every run shares, which the next run read: CL10's home of its own for each run does not reach it. By pick 1, zekno places the pinned program there itself and clears the rest of the folder after each run; the pin now holds that program for each system (`downloads.mise`), as T216 asks of a program R16 shows `railpack prepare` downloads.
