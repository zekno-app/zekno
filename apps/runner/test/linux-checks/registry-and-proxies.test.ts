/**
 * Check L8, asserting through the runner (specs/016-build-from-source,
 * T162; FR-036, plan items 3 (a) and 13; contracts/runner.md RB7, the ten
 * proxy names). It runs only in the Linux stand-in `gate.ts` names; without
 * ZEKNO_LINUX_SERVER it prints its one skip line. `jobs.ts` runs it in
 * `checks` at the floor and the newest, on both stores.
 *
 * Through the runner itself (`through-runner/`), with a runner of its own
 * set up for a team made in the run, the deploy signed in the test. The
 * runner's Docker configuration, a folder of the check's that stands in
 * for the server's (`proxies-runner.ts`), is logged in to the check's
 * registry (`registry.ts`, run with an htpasswd file of a user and a
 * password made in the run, the password never in an argument), which
 * holds a small image of the fixtures' base as `check/base:1`. Then that
 * configuration's `config.json` gets `proxies.default`, its five keys set
 * to marker values. The deploy's Dockerfile starts `FROM
 * 127.0.0.1:5000/check/base@<digest>` and a step prints its environment.
 *
 * Asserted: the deploy builds and starts, so the private base resolved
 * through the runner's login; the step's environment was seen in the
 * builder's lines; no marker of `config.json`, and none of the ten proxy
 * names with a value, in either case, reached the step. The record line,
 * `L8 <engine> <store>: ...`, never holds a marker.
 *
 * Every command runs in the stand-in. It removes what it made there, by
 * name, also after a failure: the base it pushed and pulled, the small
 * image, the registry and its files, and, through the world, the runner's
 * app, images and folder, the login and the proxies with it.
 */
import { describe, expect, test } from "bun:test"

import {
  ENV_BEGIN,
  ENV_END,
  htpasswdLine,
  loginArgs,
  proxyFindings,
  proxyMarkers,
  type ProxyMarkers,
  proxyWords,
  withProxies,
} from "../support/linux-server/checks/client-config"
import {
  configIn,
  proxyFiles,
  stepOutputOf,
  withDockerConfig,
} from "../support/linux-server/checks/proxies-runner"
import { gate } from "../support/linux-server/gate"
import { firstLine } from "../support/linux-server/host/host-lists"
import { randomHex } from "../support/linux-server/build-runs/marker-search"
import {
  hide,
  linesBetween,
} from "../support/linux-server/build-runs/rawjson-logs"
import {
  removeImages,
  type InStandIn,
} from "../support/linux-server/build-runs/rb7"
import { record } from "../support/linux-server/jobs/record"
import {
  inRegistry,
  REGISTRY,
  type Registry,
  requestWords,
  smallImage,
  startRegistry,
  stopRegistry,
} from "../support/linux-server/build-runs/registry"
import {
  readInStandIn,
  writeInStandIn,
} from "../support/linux-server/build-runs/stand-in-files"
import {
  throughRunner,
  type RunnerWorld,
} from "../support/linux-server/through-runner/world"

const CHECK = "L8"
const open = gate(CHECK)
if (!open.ready) console.log(open.skip)

const MINUTE = 60_000
const ROOT = "/tmp/zekno-check-registry-runner"
const APP = "check-registry-proxies"
const SOURCE = "zekno-check-registry-proxies-source:1"
const BASE_NAME = "check/base:1"
const BASE_REPOSITORY = "check/base"

/** What L8 saw of the deploy FROM the private base. */
type Seen = {
  readonly result: Record<string, unknown>
  readonly states: readonly unknown[]
  readonly asked: readonly string[]
  readonly findings: ReturnType<typeof proxyFindings> | undefined
}

/** The private base pushed, the runner's login and proxies, and one deploy FROM that base. */
async function deployFromBase(
  run: InStandIn,
  world: RunnerWorld,
  markers: ProxyMarkers,
  registry: Registry,
  pushed: { base?: string }
): Promise<Seen> {
  const image = await smallImage(run, SOURCE)
  let digest: string | undefined
  try {
    digest = (await registry.push(image.name, BASE_NAME)).digest
  } finally {
    await image.remove()
  }
  if (digest === undefined)
    throw new Error(`docker push ${inRegistry(BASE_NAME)} printed no digest`)
  const base = `${REGISTRY}/${BASE_REPOSITORY}@${digest}`
  pushed.base = base
  // The proxies come after the push, as the server's would be there before any deploy.
  const config = configIn(world.places.docker)
  await writeInStandIn(
    run,
    config,
    withProxies(await readInStandIn(run, config), markers)
  )
  const mark = await registry.mark()
  const sent = await world.deploy(APP, proxyFiles(base, randomHex()))
  const output = stepOutputOf(sent.lines)
  const env = linesBetween(output, ENV_BEGIN, ENV_END)
  return {
    result: sent.result,
    states: sent.states.map((state) => state.state),
    asked: await registry.requestsSince(mark, BASE_REPOSITORY),
    findings:
      env === undefined ? undefined : proxyFindings(output, env, markers),
  }
}

/** The registry with an htpasswd file, the runner's login, the deploy; then the base and the registry removed, whatever happened. */
async function privateBase(
  run: InStandIn,
  world: RunnerWorld,
  markers: ProxyMarkers
): Promise<Seen> {
  const asRunner = withDockerConfig(run, world.places.docker)
  const user = `check-${randomHex(4)}`
  const password = randomHex()
  const pushed: { base?: string } = {}
  let seen: Seen | undefined
  let failure: { error: unknown } | undefined
  try {
    const registry = await startRegistry(asRunner, {
      htpasswd: await htpasswdLine(user, password),
    })
    const login = await asRunner(loginArgs(user, REGISTRY), {
      stdin: { text: password },
    })
    if (login.code !== 0)
      throw new Error(`docker login ${REGISTRY} failed: ${firstLine(login)}`)
    seen = await deployFromBase(run, world, markers, registry, pushed)
  } catch (error) {
    failure = { error }
  }
  // The base as the build pulled it, by name; then the registry and its files.
  const left =
    pushed.base === undefined ? [] : await removeImages(run, [pushed.base])
  await stopRegistry(run)
  if (failure !== undefined) throw failure.error
  if (left.length > 0) throw new Error(`L8 could not remove ${left.join(", ")}`)
  return seen!
}

describe.skipIf(!open.ready)(
  "L8: a private base through the runner's login, and config.json's proxies kept out of the step, through the runner (asserts)",
  () => {
    test(
      "builds FROM the private base, and no proxy marker or proxy name with a value reaches the step",
      async () => {
        if (!open.ready) return
        const run = open.inStandIn
        const markers = proxyMarkers(randomHex(4))
        const seen = await throughRunner(
          run,
          { root: ROOT, apps: [APP] },
          (world) => privateBase(run, world, markers)
        )
        record(
          CHECK,
          hide(
            [
              `FROM ${REGISTRY}/${BASE_REPOSITORY} by digest, through the runner's login: ${String(seen.result.outcome)}, ${seen.states.join(" then ")}`,
              `the registry after the deploy: ${requestWords(seen.asked, BASE_REPOSITORY)}`,
              `config.json's proxies: ${proxyWords(seen.findings)}`,
            ].join("; "),
            Object.values(markers)
          )
        )
        expect(seen.result).toEqual({
          outcome: "started",
          app: APP,
          sequence: 1,
        })
        expect(seen.states).toEqual(["building", "built"])
        expect(seen.findings).toBeDefined()
        expect(seen.findings!.markers).toEqual([])
        expect(seen.findings!.valued).toEqual([])
      },
      20 * MINUTE
    )
  }
)
