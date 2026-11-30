/**
 * What the tests of the gated real-Docker set share (specs/016-build-from-
 * source, T102): one runner in the Linux stand-in, set up for a team made
 * in the run, and what the set learnt and made, in order. `setUp` makes the
 * set's folder and the small filesystem and sets the runner up; `deploy`
 * signs and sends a deploy as zekno does, its pieces by `pack` first; the
 * checks of SC-005 and SC-012 read the stand-in after each deploy; and
 * `cleanUp` removes by name what the set and the runner made, giving what
 * it could not. Every call is `real-build-calls.ts`'s, in the stand-in.
 */
import { expect } from "bun:test"
import {
  createSigner,
  createTeam,
  generateMemberKeyPair,
  proposeRoster,
  type Envelope,
  type ServerPublicKey,
  type Signer,
  type TeamTrust,
} from "@workspace/core"

import { dockerfileBuild, packOf, sealAll, type PackFile } from "./code-packs"
import { buildDeployV2, payloadOf } from "./deploy-v2"
import {
  cacheRecords,
  removeCacheMade,
} from "./linux-server/build-runs/build-cache"
import type { InStandIn } from "./linux-server/build-runs/rb7"
import { firstLine } from "./linux-server/host/host-lists"
import {
  APP,
  APP_PORT,
  archOf,
  BASE,
  deployText,
  DOMAIN,
  HOME,
  longestGap,
  prepareScript,
  READS,
  removalCalls,
  removeScript,
  strayOf,
  type Arch,
} from "./real-build"
import {
  appContainer,
  bodyOf,
  builtTags,
  must,
  recordCount,
  routesNow,
  runnerJson,
  sessionOf,
  stateNow,
  ticksOf,
} from "./real-build-calls"

const MINUTE = 60_000

export type Team = { signer: Signer; trust: TeamTrust; rosters: Envelope[] }

/** The tag of the app's image built under `key`. */
export const tagOf = (key: string) => `zekno.invalid/${APP}:${key}`

/** The set's world in the stand-in reached by `run`. */
export function realWorld(run: InStandIn) {
  const w = {
    serverId: "",
    serverKey: "" as ServerPublicKey,
    team: undefined as Team | undefined,
    /** The app's last number. */
    sequence: 0,
    arch: "amd64" as Arch,
    /** Docker's build records before the set: each deploy leaves as many. */
    records: 0,
    /** Whether the work folders' parent was there before: then the set leaves it. */
    unpackedThere: true,
    /** Whether the base was in the stand-in's images before: then the set leaves it. */
    basePresent: true,
    /** The build cache's records before the set; undefined until read, and then nothing is removed. */
    cacheBefore: undefined as string[] | undefined,
    /** The key of each deploy that built, in order. */
    built: [] as string[],
  }

  /** The set's folder and small filesystem, what was there before, and the runner set up and synced. */
  async function setUp(): Promise<void> {
    const prepared = await must(run, ["sh", "-c", prepareScript()])
    w.unpackedThere = prepared.stdout.trim().endsWith("there")
    w.arch = archOf((await must(run, ["uname", "-m"])).stdout)
    const base = ["docker", "image", "inspect", "--format", "{{.Id}}", BASE]
    w.basePresent = (await run(base)).code === 0
    w.cacheBefore = (await cacheRecords(run, READS)).map((record) => record.id)
    w.records = await recordCount(run)

    const signer = createSigner(generateMemberKeyPair().secretKey)
    const team = await createTeam({ founderName: "Ada", signer })
    const setup = await runnerJson(run, "setup", {
      founding: team.envelope,
      teamCode: team.confirmationCode,
    })
    if (typeof setup.serverPublicKey !== "string")
      throw new Error(`setup was refused: ${JSON.stringify(setup)}`)
    w.serverId = String(setup.serverId)
    w.serverKey = setup.serverPublicKey as ServerPublicKey
    const added = await proposeRoster({
      trust: team.trust,
      servers: [{ name: "stand-in", publicKey: w.serverKey }],
      signer,
    })
    w.team = {
      signer,
      trust: added.trust,
      rosters: [team.envelope, added.envelope],
    }
    const synced = await runnerJson(run, "sync", { rosters: w.team.rosters })
    if (synced.outcome !== "ok")
      throw new Error(`sync was refused: ${JSON.stringify(synced)}`)
  }

  /** Removes by name what the set and the runner made; gives what it could not remove. */
  async function cleanUp(): Promise<string[]> {
    const left: string[] = []
    const tags = await builtTags(run).catch(() => [] as string[])
    for (const call of removalCalls(tags)) {
      const answer = await run(call, { timeoutMs: 2 * MINUTE })
      // A network or a volume the runner never made is no fault; an image left is.
      if (answer.code !== 0 && call[1] === "image")
        left.push(`${call.join(" ")}: ${firstLine(answer)}`)
    }
    const base = ["docker", "image", "inspect", "--format", "{{.Id}}", BASE]
    if (!w.basePresent && (await run(base)).code === 0) {
      const removed = await run(["docker", "image", "rm", BASE])
      if (removed.code !== 0) left.push(`${BASE}: ${firstLine(removed)}`)
    }
    if (w.cacheBefore !== undefined)
      left.push(...(await removeCacheMade(run, READS, w.cacheBefore)))
    const removed = await run(["sh", "-c", removeScript(w.unpackedThere)])
    if (removed.code !== 0) left.push(`the set's folder: ${firstLine(removed)}`)
    return left
  }

  /**
   * A deploy of the app made against its last number, with one Dockerfile
   * build of `files` and the route, signed by the team's signer (or `as`'s),
   * its pieces sent first by `pack` unless `send` is false, as zekno does.
   * `during` runs while the deploy's session is open.
   */
  async function deploy(
    files: readonly PackFile[],
    change: Parameters<typeof dockerfileBuild>[2] = {},
    options: { as?: Team; send?: boolean; during?: () => Promise<void> } = {}
  ) {
    const team = options.as ?? w.team!
    const pack = packOf(files)
    const pieces = sealAll(pack.tar, w.serverKey)
    const { envelope, records } = await buildDeployV2({
      trust: team.trust,
      serverId: w.serverId,
      signer: team.signer,
      previous: w.sequence,
      app: APP,
      builds: [
        dockerfileBuild(
          { hash: pack.hash, size: pack.tar.length },
          pieces,
          change
        ),
      ],
      routes: [{ domain: DOMAIN, service: "web", port: APP_PORT }],
    })
    const key = (payloadOf(envelope).builds as { key: string }[])[0]!.key
    const input = { rosters: team.rosters, envelope, records }
    const sent = options.send === false ? [] : pieces.map((each) => each.sealed)
    const answering = sessionOf(run, deployText(input, sent))
    await options.during?.()
    const frames = await answering
    expect(frames.unreadable).toEqual([])
    const result = frames.results.at(-1)!
    if (typeof result.sequence === "number") w.sequence = result.sequence
    if (result.outcome === "started" && sent.length > 0) w.built.push(key)
    return {
      ...frames,
      result,
      key,
      staged: frames.results.slice(0, -1),
      states: frames.events.filter((event) => event.event === "build"),
    }
  }

  /** Until the deploy's build has started: `building` written at K17, then its record in Docker's history. */
  async function buildRunning(): Promise<void> {
    const until = Date.now() + 5 * MINUTE
    for (;;) {
      const state = await stateNow(run)
      const phase = (state.building as { phase?: string } | null)?.phase
      if (phase === "building" && (await recordCount(run)) > w.records) return
      if (Date.now() > until) throw new Error("the build never started")
      await Bun.sleep(500)
    }
  }

  /** The running app, as SC-005 compares it: its container, its clock, what it answers, its routes. */
  async function runningApp() {
    const container = await appContainer(run)
    const { now } = await ticksOf(run, container)
    return {
      container,
      from: now,
      body: await bodyOf(run),
      routes: await routesNow(run),
    }
  }

  /** SC-005: the same container, writing every second since, answering the same, its routes unchanged. */
  async function expectStillRunning(
    was: Awaited<ReturnType<typeof runningApp>>
  ): Promise<void> {
    const container = await appContainer(run)
    expect(container).toBe(was.container)
    const { now, ticks } = await ticksOf(run, container)
    expect(now - was.from).toBeGreaterThan(0)
    expect(longestGap(ticks, was.from, now)).toBeLessThanOrEqual(3)
    expect(await bodyOf(run)).toBe(was.body)
    expect(await routesNow(run)).toEqual(was.routes)
  }

  /** After each deploy: no build under way, no tag the state does not name, Docker's record gone and its ref file too. */
  async function expectTidy(): Promise<void> {
    const state = await stateNow(run)
    expect(state.building).toBeNull()
    expect(strayOf(await builtTags(run), state, APP)).toEqual([])
    expect(await recordCount(run)).toBe(w.records)
    const refs = await must(run, [
      ...["sh", "-c"],
      `find ${HOME}/buildx/refs -type f 2>/dev/null || true`,
    ])
    expect(refs.stdout.trim()).toBe("")
  }

  /** What the app answers once the proxy has its route, asked again for up to a minute: Caddy may take a moment. */
  async function answered(body: string): Promise<string> {
    const until = Date.now() + MINUTE
    for (;;) {
      const now = await bodyOf(run)
      if (now === body || Date.now() > until) return now
      await Bun.sleep(1000)
    }
  }

  return {
    w,
    setUp,
    cleanUp,
    deploy,
    buildRunning,
    runningApp,
    expectStillRunning,
    expectTidy,
    answered,
  }
}
