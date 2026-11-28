/**
 * The deploys this machine sent for an app keep the builds each signed
 * (specs/016-build-from-source, data-model.md, "The history"; FR-065; tasks
 * T107's last part): `sentDeploys`, which a rollback reads (T134), gives a
 * version-2 deploy's builds as signed, with the services each serves, read
 * from under the signature; a deploy that built nothing, a version-1 deploy
 * and every entry written before the feature read as they did. A team made
 * in memory with a profile folder of its own, never `~/.zekno`.
 */
import { describe, expect, test } from "bun:test"

import {
  buildKey,
  builtImageName,
  createDeployV2,
  type Build,
} from "@workspace/core"

import { sentDeploys } from "../../src/ops/deploy"
import type { History } from "../../src/profile/profile"
import { readDeployEntry } from "../../src/shared/history"
import { signingTeam } from "../support/signing-team"

const hex = (digit: string) => digit.repeat(64)

/** A Dockerfile build of the pack `pack`, its key made by core's `buildKey` (CO4). */
function dockerfileBuild(pack: string): Build {
  const recipe = {
    pack: { hash: pack, size: 10, chunks: [hex("c")] },
    builder: {
      name: "dockerfile" as const,
      dockerfile: "Dockerfile",
      target: null,
    },
    args: [],
    secrets: [],
    network: "default" as const,
    timeout: 1800,
    fresh: null,
  }
  return { key: buildKey(recipe, []), ...recipe }
}

const entry = (
  envelope: History[number]["envelope"],
  outcome: History[number]["outcome"] = "started"
): History[number] => ({ envelope, at: "2026-11-28T10:00:00.000Z", outcome })

describe("sentDeploys keeps each deploy's builds (T107)", () => {
  test("a built deploy gives its builds as signed, with the services each serves; a deploy that built nothing and a version-1 deploy give none", async () => {
    const t = await signingTeam()
    const build = dockerfileBuild(hex("1"))
    const image = builtImageName("demo", build.key)
    const built = await createDeployV2({
      trust: t.trust,
      serverId: t.server.serverId,
      app: "demo",
      previous: 2,
      compose: `services:\n  web:\n    image: "${image}"\n  worker:\n    image: "${image}"\n  db:\n    image: postgres:16\n`,
      statements: [],
      removals: [],
      expiresAt: null,
      builds: [build],
      signer: t.signer,
    })
    const history: History = [
      entry(await t.deployV1(1, "services:\n  web:\n    image: nginx:1\n")),
      entry(await t.deployV2(1, "services:\n  web:\n    image: nginx:2\n")),
      entry(built, "build_failed"),
    ]
    const warnings: string[] = []
    const sent = sentDeploys(t.team, t.server, "demo", history, (text) =>
      warnings.push(text)
    )
    expect(warnings).toEqual([])
    expect(sent.map(({ sequence, outcome }) => [sequence, outcome])).toEqual([
      [1, "started"],
      [2, "started"],
      [3, "build_failed"],
    ])
    expect(sent[0]).not.toHaveProperty("builds")
    expect(sent[1]).not.toHaveProperty("builds")
    expect(sent[2]!.builds).toEqual([{ build, services: ["web", "worker"] }])
    expect(sent[2]!.builds).toEqual(
      readDeployEntry(built, t.trust)!.deploy.builds!
    )
  })

  test("an entry that does not verify is still left out, builds or not", async () => {
    const t = await signingTeam()
    const build = dockerfileBuild(hex("2"))
    const other = await createDeployV2({
      trust: t.trust,
      serverId: t.server.serverId,
      app: "blog",
      previous: 0,
      compose: `services:\n  web:\n    image: "${builtImageName("blog", build.key)}"\n`,
      statements: [],
      removals: [],
      expiresAt: null,
      builds: [build],
      signer: t.signer,
    })
    const warnings: string[] = []
    const sent = sentDeploys(t.team, t.server, "demo", [entry(other)], (text) =>
      warnings.push(text)
    )
    expect(sent).toEqual([])
    expect(warnings).toHaveLength(1)
  })
})
