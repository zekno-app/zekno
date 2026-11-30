/**
 * The scenes of the board `BuildRunner`: the runner's refusals of a deploy
 * that builds, as its answer is given in its place by
 * apps/cli/test/support/build-session.ts, and what a runner of 0.1.1 is
 * told. R12a is BuildNewLines'; what zekno 0.1.1 says is not drawn here.
 */
import { standInSessions } from "../../../../apps/cli/test/support/build-session"
import {
  plain,
  shopAtSix,
  terminal,
  type Drawn,
  type Scene,
  type World,
} from "./kit"

const BOARD = "BuildRunner"

const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6; the code changed since"
const PLAIN =
  "`run` of the CLI with no terminal, in shop's folder; shop runs deploy 6; the code changed since"

/** shop at deploy 6, its next `deploy` answered `answer` in the runner's place. */
async function refusedWith(answer: Record<string, unknown>): Promise<World> {
  const world = await shopAtSix()
  standInSessions(world.m.deps, { answer: { deploy: () => answer } })
  return world
}

/** shop at deploy 6 whose runner answers `version` as 0.1.1 of protocol 5. */
async function olderRunner(): Promise<World> {
  const world = await shopAtSix()
  standInSessions(world.m.deps, {
    answer: { version: () => ({ version: "0.1.1", protocol: 5 }) },
  })
  return world
}

/** A refusal at a terminal and with no terminal, compared with `panel` and `plainPanel`. */
function refusal(
  name: string,
  panel: number,
  plainPanel: number,
  reason: string,
  fields: Record<string, unknown> = {}
): Scene[] {
  const answer = { outcome: "refused", reason, ...fields }
  const said = `the runner's answer to \`deploy\` given in its place: \`${JSON.stringify(answer)}\``
  return [
    {
      name,
      board: BOARD,
      panel,
      how: `${HOW}; ${said}.`,
      draw: async (): Promise<Drawn> =>
        terminal(await refusedWith(answer), ["deploy"], 1),
    },
    {
      name: `${name}-plain`,
      board: BOARD,
      panel: plainPanel,
      how: `${PLAIN}; ${said}.`,
      draw: async (): Promise<Drawn> =>
        plain(await refusedWith(answer), ["deploy"], 1),
    },
  ]
}

export const RUNNER: Scene[] = [
  ...refusal("runner-mismatch", 1, 2, "pack_mismatch"),
  ...refusal("runner-docker-old", 3, 4, "docker_too_old", {
    docker: { engine: "28.5.0", buildx: "0.34.1" },
  }),
  ...refusal("runner-no-plugin", 3, 4, "no_build_plugin"),
  // The runner's floor: 3 GiB since 2026-11-30 (core's `LIMITS.diskFloorBytes`), which R14 says as 3 GB.
  ...refusal("runner-low-disk", 3, 5, "low_disk", {
    disk: { free: 1_400_000_000, floor: 3 * 1024 ** 3 },
  }),
  {
    name: "runner-old-version",
    board: BOARD,
    panel: 7,
    how: `${HOW}; the runner's answer to \`version\` given in its place: 0.1.1, protocol 5.`,
    draw: async () => terminal(await olderRunner(), ["deploy"], 1),
  },
  {
    name: "runner-old-version-plain",
    board: BOARD,
    panel: 8,
    how: `${PLAIN}; the runner's answer to \`version\` given in its place: 0.1.1, protocol 5.`,
    draw: async () => plain(await olderRunner(), ["deploy"], 1),
  },
  {
    name: "runner-docker-known-old",
    board: BOARD,
    panel: 9,
    how: `${HOW}; prod-1's Docker says 28.5.0, as \`builder\` tells zekno before signing.`,
    draw: async () => {
      const world = await shopAtSix()
      world.m.docker.script({ docker: { engine: "28.5.0" } })
      return terminal(world, ["deploy"], 1)
    },
  },
  {
    name: "runner-docker-known-old-plain",
    board: BOARD,
    panel: 10,
    how: `${PLAIN}; prod-1's Docker says 28.5.0.`,
    draw: async () => {
      const world = await shopAtSix()
      world.m.docker.script({ docker: { engine: "28.5.0" } })
      return plain(world, ["deploy"], 1)
    },
  },
  {
    name: "runner-status-old",
    board: BOARD,
    panel: 16,
    how: "`run` of the CLI at the stand-in terminal, in shop's folder; shop runs deploy 6; the runner's answer to `version` given in its place: 0.1.1, protocol 5; `zekno status`.",
    draw: async () => terminal(await olderRunner(), ["status"]),
  },
  ...refusal("runner-invalid-state", 20, 22, "invalid_state"),
]
