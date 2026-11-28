/**
 * Check L17, asserting (specs/016-build-from-source, T163; contracts/cli.md
 * CL2 and CL3, "Checked against BuildKit"; quickstart.md US2, GitHub L17;
 * plan.md "Risks", the row on the Dockerfile reader and the ignore rules).
 * It runs only in the Linux stand-in `gate.ts` names; without
 * ZEKNO_LINUX_SERVER it prints its one skip line. Its job is `checks`, at
 * the floor and the newest on both stores.
 *
 * For each `ignore-*` fixture of `apps/runner/test/support/linux-server/
 * fixtures/`, written in the stand-in with the names the repository's
 * `.gitignore` keeps out of a commit, a link and an empty folder beside it
 * (T019's commands, `checks/file-choice.ts`): what a `FROM scratch` build
 * copies out with `--output type=local`, and the stages `docker buildx build
 * --call=targets` lists. The same fixture is written here in a temporary
 * folder, and zekno's pass 1 (`pack/walk.ts` with `pack/ignore.ts`) and its
 * Dockerfile reader read it (`support/linux-proof-file-choice.ts`). It
 * prints its record line, `L17 <engine> <store>: ...`, then asserts: zekno
 * sends what BuildKit copied, but the entries zekno's own rules leave out
 * and the Dockerfile and ignore file it always sends; a pattern zekno cannot
 * reproduce is refused by zekno, never guessed; the stages are the same.
 *
 * Every build runs on the stand-in's own engine through `docker exec`,
 * never on this machine's builder. It removes what it made in the stand-in,
 * by name: its folder, and the build records its builds left in its own
 * BUILDX_CONFIG; it touches nothing of this machine's Docker. Every bun
 * command in apps/cli is `bun --no-env-file ...`.
 */
import { describe, expect, test } from "bun:test"

import {
  CHECK,
  cleanUpFileChoice,
  type FileChoiceMade,
} from "../../../runner/test/support/linux-server/checks/file-choice"
import { gate } from "../../../runner/test/support/linux-server/gate"
import { record } from "../../../runner/test/support/linux-server/jobs/record"
import {
  type BuildKitSeen,
  compareFixture,
  observeBuildKit,
} from "../support/linux-proof-file-choice"

const open = gate(CHECK)
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000

describe.skipIf(!open.ready)(
  "L17: zekno's pass 1 and Dockerfile reader against what BuildKit copies and lists, for each ignore-* fixture",
  () => {
    test(
      "zekno sends what BuildKit copied, refuses what it cannot reproduce, and reads the same stages",
      async () => {
        if (!open.ready) return
        const made: FileChoiceMade = { refs: [] }
        let observed: { buildx: string; seen: BuildKitSeen[] } | undefined
        let failure: { error: unknown } | undefined
        try {
          observed = await observeBuildKit(open.inStandIn, made)
        } catch (error) {
          failure = { error }
        }
        const left = await cleanUpFileChoice(open.inStandIn, made)
        if (failure !== undefined) throw failure.error
        expect(left).toEqual([])

        const compared = observed!.seen.map((seen) => compareFixture(seen))
        record(
          CHECK,
          [
            `buildx ${observed!.buildx}`,
            ...compared.map((each) => each.words),
          ].join(" | ")
        )
        for (const each of compared)
          expect({ fixture: each.name, differences: each.differences }).toEqual(
            {
              fixture: each.name,
              differences: [],
            }
          )
        // A refusal is allowed, never a guess; and some fixture is compared file by file.
        expect(compared.some((each) => !each.refused)).toBe(true)
      },
      30 * MINUTE
    )
  }
)
