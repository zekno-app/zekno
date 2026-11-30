# Railpack's pin: the records it was written from

**Feature**: 016-build-from-source · **Written**: 2026-12-01 · **For**: T216 (plan item 1, M3; data-model.md, "The pin"; contracts/cli.md CL10).

`apps/cli/src/railpack/railpack-release.json` holds exactly the Mac's record of 2026-12-01 below. Its test, `apps/cli/test/railpack/release-file.test.ts`, reads the two JSON blocks of this file and holds the pin to them.

## The records

| Date | Network | Run | What it held |
|---|---|---|---|
| 2026-11-30 | GitHub's: `ubuntu-24.04`, x86-64 | run 46403114664 of `linux checks` on commit 9ad0338, step "Railpack's release (R6)", `pin.ts latest` (`results/railpack-pin-github.json`) | Railpack 0.44.0: the four archives with size, SHA-256 and the SHA-256 of the `railpack` program inside; the download hosts; the frontend by digest. No image: no plan was committed yet. |
| 2026-12-01, 00:13 on the Mac | the Mac's own (M3, the orchestrator at the maintainer's delegation) | `pin.ts 0.44.0 --keep <scratchpad>`, the four archives kept for T217 and T218 | Equal to GitHub's, field for field. |
| 2026-12-01, 00:26 on the Mac | the Mac's own | `pin.ts 0.44.0`, once `fixtures/node-railpack/plan.macos.json` was committed (T217) | The same, and the plan's two images by digest. This is the pin. |

The second Mac run fetched the release's `checksums.txt` and the four archives again, since pin.ts has no way to take kept archives; they were the same bytes.

### The pin: the Mac's record of 2026-12-01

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
  "downloads": []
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

## The attestation

`gh attestation verify`, run at M3 on 2026-12-01 for each of the four archives, found no attestation for any of them (HTTP 404). So plan item 1 takes its branch (iii): no tool, and the checksums compared from two networks only.

## What each value rests on

The archives and the frontend were compared from two networks on 2026-11-30 and 2026-12-01. The images of the plan are from the Mac's network only until GitHub's next run of the R6 step, which must compare its own record with the committed file and fail on a difference.

That step now runs `pin.ts --against apps/cli/src/railpack/railpack-release.json --keep "$RUNNER_TEMP/railpack-archives"` on each floor leg of `checks`, before the checks, and no longer goes on after an error: the version is the pin's, the record is printed as before, and the first field in which it differs from the committed pin stops it with one line. The `macos` job runs the same command to get the darwin archive for B3's Railpack part. The archives it keeps are the ones the Railpack checks run (`ZEKNO_RAILPACK_ARCHIVES`), each checked again against the pin before its program is used.

## Not in the pin yet: what `railpack prepare` downloaded

The run that made `plan.macos.json` (2026-12-01, the Mac; `fixtures/node-railpack/plan.macos.md`) downloaded `mise` 2026.11.12 into `/tmp/railpack/mise/`, a fixed folder outside the run's home, and ran it: a Mach-O arm64 program of 145,004,064 bytes, SHA-256 `87b2bd5a1b88a612ee8856df23499404b115870b5a8a8e008763c7cd51c8d412` as it lay on disk. The address it came from was not seen: `lsof` showed GitHub's addresses, and the `railpack` program's text holds `https://github.com/jdx/mise/releases/download` and the form `mise-v%s-%s.%s`, which is read, not run. mise also wrote a version cache, a lock and a link to the run's `package.json` there, in a folder every run shares, which the next run read: CL10's home of its own for each run does not reach it. So `downloads` is empty, as pin.ts writes it (it does not look for downloads). By T216, a program check R16 shows `railpack prepare` downloads joins the pin the same way, or step 2 waits; R16 (T218) records it on Linux and on GitHub's macOS.
