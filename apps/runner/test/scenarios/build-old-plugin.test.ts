/**
 * A ref left on a Docker whose build plugin is now below its floor, or gone
 * (specs/016-build-from-source, contracts/runner.md RB12, RB17; history.ts),
 * against the real runner program and the stand-in for Docker. Deploy 2 of
 * `web` built, and Docker's removal of its record failed, so its ref file
 * stays (RB12). Then the server's Docker is replaced by Ubuntu's own
 * package (buildx 0.30.1, whose `docker buildx history ls` took the Docker
 * daemon down in the Linux stand-in on 2026-11-29), or its build plugin is
 * removed. A version-2 deploy of images is `started` and makes no `buildx
 * history` call, the ref file stays and `builder` counts it `stale`; once
 * Docker can read the history again, the next deploy removes the record.
 */
import { afterEach, describe, expect, test } from "bun:test"

import { refsNow } from "../../src/builder/history"
import { APP, ready, type Ready } from "../support/build-checks"
import {
  askRunner,
  callsSince,
  deployOf,
  sendDeploy,
  stopClients,
} from "../support/build-kept-restart"
import { buildDeployV2 } from "../support/deploy-v2"

const worlds: Ready[] = []
afterEach(() => {
  for (const w of worlds.splice(0)) stopClients(w)
})

/** A version-2 deploy of `web` with no build, made against `previous`. */
async function imagesOnly(w: Ready, previous: number) {
  const { envelope, records } = await buildDeployV2({
    trust: w.newer.trust,
    serverId: w.serverId,
    signer: w.signer,
    previous,
  })
  return { rosters: w.newer.rosters, envelope, records }
}

const historyCalls = (calls: readonly string[]) =>
  calls.filter((args) => args.startsWith("buildx history"))

describe("a ref left on a Docker that can no longer read its build history (RB12)", () => {
  for (const [label, buildx] of [
    ["buildx 0.30.1", "0.30.1"],
    ["no build plugin", null],
  ] as const)
    test(`${label}: a deploy of images is started with no \`buildx history\` call, the ref file stays and builder counts it; the record goes once Docker can read it again`, async () => {
      const w = await ready()
      worlds.push(w)
      w.docker.script({ historyRmFails: 1 })
      const first = await deployOf(w)
      expect((await sendDeploy(w, first.input)).result).toEqual({
        outcome: "started",
        app: APP,
        sequence: 2,
      })
      const [ref] = refsNow(w.home)
      expect(ref).toBeDefined()

      // The server's Docker replaced: its build plugin older, or gone.
      w.docker.script({ docker: { buildx } })
      const from = w.docker.calls().length
      expect((await sendDeploy(w, await imagesOnly(w, 2))).result).toEqual({
        outcome: "started",
        app: APP,
        sequence: 3,
      })
      const made = callsSince(w, from)
      expect(historyCalls(made)).toEqual([])
      // The deploy's first call reads the plugin's version, once, before K17; step R reads Docker's facts
      // again, as it does for an app with builds when nothing was built (kept/prune.ts).
      expect(made[0]).toBe("buildx version")
      const factsAt = made.indexOf("version --format json")
      expect(factsAt).toBeGreaterThan(0)
      expect(made.slice(1, factsAt)).not.toContain("buildx version")
      expect(refsNow(w.home)).toEqual([ref!])
      expect((await askRunner(w, "builder")).stale).toBe(1)
      expect(historyCalls(callsSince(w, from))).toEqual([])

      // Docker that can read its build history again: the next deploy removes the record first.
      w.docker.script({ docker: { buildx: "v0.34.1" } })
      const again = w.docker.calls().length
      expect((await sendDeploy(w, await imagesOnly(w, 3))).result).toEqual({
        outcome: "started",
        app: APP,
        sequence: 4,
      })
      expect(historyCalls(callsSince(w, again))).toEqual([
        `buildx history rm --builder default ${ref!.id}`,
      ])
      expect(refsNow(w.home)).toEqual([])
      expect((await askRunner(w, "builder")).stale).toBe(0)
    }, 120_000)
})
