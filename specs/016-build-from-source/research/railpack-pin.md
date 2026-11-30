# Railpack's pin: the records it was written from

**Feature**: 016-build-from-source · **Written**: 2026-12-01 · **For**: T216 (plan item 1, M3; data-model.md, "The pin"; contracts/cli.md CL10) and pick 1 of `research/step2-decisions.md` (mise is fetched and checked by zekno, never by Railpack).

`apps/cli/src/railpack/railpack-release.json` holds exactly the Mac's third record of 2026-12-01 below. Its test, `apps/cli/test/railpack/release-file.test.ts`, reads the two JSON blocks of this file and holds the pin to them.

## The records

| Date | Network | Run | What it held |
|---|---|---|---|
| 2026-11-30 | GitHub's: `ubuntu-24.04`, x86-64 | run 46403114664 of `linux checks` on commit 9ad0338, step "Railpack's release (R6)", `pin.ts latest` (`results/railpack-pin-github.json`) | Railpack 0.44.0: the four archives with size, SHA-256 and the SHA-256 of the `railpack` program inside; the download hosts; the frontend by digest. No image: no plan was committed yet. No mise: pin.ts did not fetch it yet. |
| 2026-12-01, 00:13 on the Mac | the Mac's own (M3, the orchestrator at the maintainer's delegation) | `pin.ts 0.44.0 --keep <scratchpad>`, the four archives kept for T217 and T218 | Equal to GitHub's, field for field. |
| 2026-12-01, 00:26 on the Mac | the Mac's own | `pin.ts 0.44.0`, once `fixtures/node-railpack/plan.macos.json` was committed (T217) | The same, and the plan's two images by digest. This was the pin until the third run. |
| 2026-12-01, 01:59 on the Mac | the Mac's own (the orchestrator, under the maintainer's word of 2026-12-01, "finish step 2 for me"; pick 1) | `pin.ts 0.44.0 --keep <scratchpad>/railpack-pin/keep`, the plans read from the committed fixtures as in the second run; 37 seconds | Railpack's half equal to the second run's, field for field, and `downloads.mise`: mise 2026.11.12's four archives with size and SHA-256, and the `mise/bin/mise` inside each by SHA-256 and size. This is the pin. |

The second Mac run fetched the release's `checksums.txt` and the four archives again, since pin.ts has no way to take kept archives; they were the same bytes. The third did the same, and kept mise's four archives beside Railpack's in the same folder.

### The pin: the Mac's third record of 2026-12-01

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
      "digest": "sha256:5cc8f5e70752265a14743cd62bf2a06751241227575b77653f7cc455ee086a33"
    },
    {
      "tag": "ghcr.io/railwayapp/railpack-runtime:mise-2026.11.12",
      "digest": "sha256:ebba6b09dc4ab069333b26696c8e78477d68f381b7806a594e4a37cc8937bf44"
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

Railpack's archives and the frontend were compared from two networks on 2026-11-30 and 2026-12-01. The images of the plan and the whole of `downloads.mise` are from the Mac's network only until GitHub's next run of the R6 step, which compares its own record with the committed file, mise included, and fails on a difference.

That step runs `pin.ts --against apps/cli/src/railpack/railpack-release.json --keep "$RUNNER_TEMP/railpack-archives"` on each floor leg of `checks`, before the checks, and does not go on after an error: the version is the pin's, the record is printed as before, and the first field in which it differs from the committed pin stops it with one line. The `macos` job runs the same command to get the darwin archive for B3's Railpack part. The folder it keeps holds Railpack's four archives and mise's four, the ones the Railpack checks take (`ZEKNO_RAILPACK_ARCHIVES`), each checked again against the pin before its program is used (`kept-program.ts`: `keptProgram` for Railpack's, `keptMise` for mise's).

## What `railpack prepare` downloads, now in the pin

The run that made `plan.macos.json` (2026-12-01, the Mac; `fixtures/node-railpack/plan.macos.md`) downloaded `mise` 2026.11.12 into `/tmp/railpack/mise/`, a fixed folder outside the run's home, and ran it: a Mach-O arm64 program of 145,004,064 bytes, SHA-256 `87b2bd5a1b88a612ee8856df23499404b115870b5a8a8e008763c7cd51c8d412` as it lay on disk. The address it came from was not seen: `lsof` showed GitHub's addresses, and the `railpack` program's text holds `https://github.com/jdx/mise/releases/download` and the form `mise-v%s-%s.%s`, which is read, not run; Railpack's source (above) names it. mise also wrote a version cache, a lock and a link to the run's `package.json` there, in a folder every run shares, which the next run read: CL10's home of its own for each run does not reach it. By pick 1, zekno places the pinned program there itself and clears the rest of the folder after each run; the pin now holds that program for each system (`downloads.mise`), as T216 asks of a program R16 shows `railpack prepare` downloads.
