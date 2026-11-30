/**
 * Step 1b and the runner without it (specs/016-build-from-source, T199,
 * beside pairing-builds.test.ts, which would pass 500 lines; contracts/
 * runner.md RB18 second bullet; core.md CO7, CO18; quickstart.md US12,
 * "US10 sc8"; FR-037h, FR-081, FR-083), against the real runner programs
 * and the stand-in for Docker:
 *
 * - the runner of step 1, at the commit where step 1 ends (`16be148`),
 *   taken from this clone's history as pairing-builds.test.ts takes runner
 *   0.1.1, handed a Dockerfile build that reads a secret: `unsupported_version`
 *   at `pack` and at `deploy`, no number used, nothing staged, nothing
 *   written, Docker not called. Its core's table refuses `build_secrets`,
 *   step 1's column of CO7, where this core's carries it out. Skipped, with
 *   its one line, in a clone without that commit.
 * - this runner, of step 1b, stages the same deploy's piece.
 *
 * Step 1b ships with step 1, in runner 0.1.2-dev.1 and protocol 6, so the
 * runner of step 1 was never released: it answers `version` with
 * protocol 6, this runner of step 2 with protocol 7 (CO17), and the only
 * released runner without builds is 0.1.1, which refuses every build as
 * `malformed` (pairing-builds.test.ts). The runner of step 1 as released is
 * the tag `runner-v0.1.2-dev.1` (`STEP_ONE` in `older-programs.ts`, T234),
 * which pairing-builds.test.ts hands a Railpack build.
 */
import { describe, expect, test } from "bun:test"
import {
  CARRIED_OUT,
  createSigner,
  createTeam,
  generateMemberKeyPair,
  proposeRoster,
  RUNNER_PROTOCOL,
  type Envelope,
  type Signer,
  type TeamTrust,
} from "@workspace/core"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  buildDeployV2,
  leftAsItWas,
  type BuildRecipeInput,
} from "../support/deploy-v2"
import { fakeDocker, RUNNER_MAIN, session, tempDir } from "../support/helpers"
import { olderRunner, olderTree } from "../support/older-programs"
import { packRequest, sealedPack, stagedIn } from "../support/pack-staging"

/** The commit where step 1 ends, before step 1b (tasks.md, "Where step 1 ends"). */
const STEP_ONE = "16be148cb8eb941c6f49a9907b6a76f3d7154bc0"
const stepOne = olderTree(STEP_ONE)

/** How a runner is started with the stand-in Docker at `docker`. */
type Start = (docker: string) => string[]
const THIS_RUNNER: Start = () => [process.execPath, RUNNER_MAIN]
const STEP_ONE_RUNNER: Start = (docker) => olderRunner(stepOne!, docker)

const UNSUPPORTED = {
  events: [],
  result: { outcome: "refused", reason: "unsupported_version" },
}

/** One request on a session of its own to the runner `start`; its events and result. */
async function ask(
  start: Start,
  w: { home: string; docker: { path: string } },
  request: object
) {
  const s = session(w.home, w.docker.path, {}, start(w.docker.path))
  const answer = await s.request(request)
  expect((await s.close()).code).toBe(0)
  return answer
}

/** A server set up and synced by one runner, and the pieces to sign deploys for it. */
type Server = {
  readonly home: string
  readonly docker: ReturnType<typeof fakeDocker>
  readonly signer: Signer
  readonly trust: TeamTrust
  readonly rosters: Envelope[]
  readonly serverId: string
  readonly serverKey: string
}

/** A team, and a server the runner `start` set up and synced, as a zekno drives it, with `web` at 1 from a deploy of images. */
async function serverBy(start: Start): Promise<Server> {
  const signer = createSigner(generateMemberKeyPair().secretKey)
  const team = await createTeam({ founderName: "Ada", signer })
  const place = { home: tempDir("runner"), docker: fakeDocker() }
  const setup = await ask(start, place, {
    command: "setup",
    input: { founding: team.envelope, teamCode: team.confirmationCode },
  })
  const serverKey = String(setup.result.serverPublicKey)
  const added = await proposeRoster({
    trust: team.trust,
    servers: [{ name: "prod-1", publicKey: serverKey as never }],
    signer,
  })
  const rosters = [team.envelope, added.envelope]
  const w: Server = {
    ...place,
    signer,
    trust: added.trust,
    rosters,
    serverId: String(setup.result.serverId),
    serverKey,
  }
  expect(
    (await ask(start, w, { command: "sync", input: { rosters } })).result
  ).toEqual({ outcome: "ok" })
  w.docker.app("web", { web: 1 })
  expect((await deployBy(start, w, 0)).result).toEqual({
    outcome: "started",
    app: "web",
    sequence: 1,
  })
  return w
}
/** A version-2 deploy of `web` against `previous`, signed by the admin. */
const signed = (
  w: Server,
  previous: number,
  change: Partial<Parameters<typeof buildDeployV2>[0]> = {}
) =>
  buildDeployV2({
    trust: w.trust,
    serverId: w.serverId,
    signer: w.signer,
    previous,
    ...change,
  })

/** A deploy of images against `previous`, sent to the runner `start`. */
async function deployBy(start: Start, w: Server, previous: number) {
  const built = await signed(w, previous)
  return ask(start, w, {
    command: "deploy",
    input: { rosters: w.rosters, ...built },
  })
}

/** A deploy against 1 whose one Dockerfile build reads GREETING, and its pieces. */
async function readingGreeting(w: Server) {
  const { pack, pieces } = sealedPack(w.serverKey, "FROM busybox\n")
  const recipe: BuildRecipeInput = {
    pack,
    builder: { name: "dockerfile", dockerfile: "Dockerfile", target: null },
    args: [],
    secrets: ["GREETING"],
    network: "default",
    timeout: 600,
    fresh: null,
  }
  return { built: await signed(w, 1, { builds: [recipe] }), pieces }
}

describe("the runner of step 1 handed a build that reads a secret (RB18, CO18)", () => {
  test.skipIf(stepOne === undefined)(
    "unsupported_version at pack and at deploy: no number used, nothing staged or written, Docker not called; its table refuses build_secrets",
    async () => {
      const older = (await import(
        join(stepOne!, "packages/core/src/deploy/carried-out.ts")
      )) as { CARRIED_OUT: typeof CARRIED_OUT }
      expect(older.CARRIED_OUT.build_secrets).toEqual({ refused: true })
      expect(CARRIED_OUT.build_secrets).toEqual({ refused: false })

      const w = await serverBy(STEP_ONE_RUNNER)
      // Step 1b added no number (CO17): the runner of step 1 speaks 6, with that commit's version; this one, of step 2, 7.
      const versionOf = (tree: string) =>
        (
          JSON.parse(
            readFileSync(join(tree, "apps/runner/package.json"), "utf8")
          ) as { version: string }
        ).version
      expect(
        (await ask(THIS_RUNNER, w, { command: "version" })).result
      ).toEqual({
        version: versionOf(join(RUNNER_MAIN, "../../../..")),
        protocol: 7,
      })
      expect(
        (await ask(STEP_ONE_RUNNER, w, { command: "version" })).result
      ).toEqual({ version: versionOf(stepOne!), protocol: 6 })
      expect(RUNNER_PROTOCOL).toBe(7)

      const { built, pieces } = await readingGreeting(w)
      const before = leftAsItWas(w)
      const s = session(
        w.home,
        w.docker.path,
        {},
        STEP_ONE_RUNNER(w.docker.path)
      )
      // As zekno sends them: the deploy's piece first, then the deploy.
      expect(
        await s.request(packRequest(built.envelope, pieces[0]!.sealed))
      ).toEqual(UNSUPPORTED)
      expect(
        await s.request({
          command: "deploy",
          input: { rosters: w.rosters, ...built },
        })
      ).toEqual(UNSUPPORTED)
      expect((await s.close()).code).toBe(0)
      expect(leftAsItWas(w)).toEqual(before)
      expect(stagedIn(w.home, "web")).toEqual([])
      // No number was used: a deploy of images against 1 is number 2.
      expect((await deployBy(STEP_ONE_RUNNER, w, 1)).result).toEqual({
        outcome: "started",
        app: "web",
        sequence: 2,
      })
    },
    60_000
  )
})

describe("this runner, of step 1b (CO7's step 1b column)", () => {
  test("stages the piece of a deploy whose Dockerfile build reads a secret: the table lets it through", async () => {
    const w = await serverBy(THIS_RUNNER)
    const { built, pieces } = await readingGreeting(w)
    expect(
      await ask(THIS_RUNNER, w, packRequest(built.envelope, pieces[0]!.sealed))
    ).toEqual({ events: [], result: { staged: pieces[0]!.fingerprint } })
    expect(stagedIn(w.home, "web")).toContain(pieces[0]!.fingerprint)
  }, 60_000)
})
