/**
 * What the pairing tests of feature 016 share (specs/016-build-from-source,
 * T101, T234; contracts/runner.md RB18; core.md CO18), moved out of
 * pairing-builds.test.ts so it stays under 500 lines: how a runner is
 * started (this one, or an older one taken from git, `older-programs.ts`),
 * one command of it run as SSH would, one request on a session of its own,
 * a team and a server it set up and synced, and version-2 deploys signed
 * for that server and sent to it.
 */
import { expect } from "bun:test"
import {
  createSigner,
  createTeam,
  generateMemberKeyPair,
  proposeRoster,
} from "@workspace/core"

import { buildDeployV2 } from "./deploy-v2"
import { fakeDocker, RUNNER_MAIN, session, tempDir } from "./helpers"

/** How a runner is started with the stand-in Docker at `docker`: this one, or an older one taken from git. */
export type Start = (docker: string) => string[]
export const THIS_RUNNER: Start = () => [process.execPath, RUNNER_MAIN]

/** The runner's folder and the stand-in Docker. */
export type Place = { home: string; docker: ReturnType<typeof fakeDocker> }
/** A server set up and synced by one runner, and the pieces to sign deploys for it. */
export type Server = Awaited<ReturnType<typeof serverBy>>

/** Runs one command of the runner `start` as its own process, the way SSH would. */
export async function once(
  start: Start,
  w: Place,
  command: string,
  message?: unknown
): Promise<Record<string, unknown>> {
  const child = Bun.spawn([...start(w.docker.path), command], {
    env: {
      ...process.env,
      ZEKNO_RUNNER_HOME: w.home,
      ZEKNO_DOCKER: w.docker.path,
    },
    stdin: "pipe",
    stdout: "pipe",
    stderr: "pipe",
  })
  if (message !== undefined) child.stdin.write(JSON.stringify(message))
  child.stdin.end()
  const stdout = await new Response(child.stdout).text()
  await child.exited
  return JSON.parse(stdout) as Record<string, unknown>
}

/** Sends one request to the runner `start` on a session of its own, and gives its events and its result. */
export async function askBy(start: Start, w: Place, request: object) {
  const s = session(w.home, w.docker.path, {}, start(w.docker.path))
  const answer = await s.request(request)
  expect((await s.close()).code).toBe(0)
  return answer
}

/** A team and a server set up and synced by the runner `start`, as a zekno drives it. */
export async function serverBy(start: Start) {
  const signer = createSigner(generateMemberKeyPair().secretKey)
  const team = await createTeam({ founderName: "Ada", signer })
  const place = { home: tempDir("runner"), docker: fakeDocker() }
  const setup = await once(start, place, "setup", {
    founding: team.envelope,
    teamCode: team.confirmationCode,
  })
  const added = await proposeRoster({
    trust: team.trust,
    servers: [{ name: "prod-1", publicKey: setup.serverPublicKey as never }],
    signer,
  })
  const rosters = [team.envelope, added.envelope]
  expect(await once(start, place, "sync", { rosters })).toEqual({
    outcome: "ok",
  })
  return {
    ...place,
    signer,
    team,
    trust: added.trust,
    rosters,
    serverId: String(setup.serverId),
    serverKey: String(setup.serverPublicKey),
  }
}

/** A version-2 deploy against `previous`, `change` for anything else `buildDeployV2` takes. */
export const signed = (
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

/** Signs a version-2 deploy and sends it to the runner `start` on a session of its own. */
export async function deployBy(
  start: Start,
  w: Server,
  previous: number,
  change: Partial<Parameters<typeof buildDeployV2>[0]> = {}
) {
  const built = await signed(w, previous, change)
  return askBy(start, w, {
    command: "deploy",
    input: { rosters: w.rosters, ...built },
  })
}
