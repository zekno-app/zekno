/**
 * What the proofs read and remove in the Linux stand-in (specs/016-build-
 * from-source, T157; T168, T169), each command through `inStandIn`
 * (`docker exec -i <stand-in> …`, by `host-docker.ts`), so every read is of
 * the stand-in's own engine and nothing touches this machine's Docker.
 *
 * Over SSH the runner runs as root with its own folders, `/var/lib/zekno`
 * and `/var/lib/zekno-unpacked`, as on a server. A proof refuses to start
 * when the stand-in already holds the runner's folder or anything named as
 * the proof would name it (`zekno-proof-*`, `zekno-route-proof-*`,
 * `zekno-proxy`, `zekno.invalid/*`), and afterwards removes by name what it
 * and the runner made: the apps' containers and networks, the proxy and its
 * volumes, the images, the build cache its builds made, the base when it
 * pulled it, the runner's folder and its own folder. Then the stand-in's
 * containers, networks, volumes and images are as before. The next proof
 * of the same run meets a server never set up.
 *
 * Its own folder is `/tmp/zekno-check-proof-<label>`, whose `reads/` holds
 * the buildx folder of its own reads (`rb7Env`), never the runner's.
 */
import {
  cacheRecords,
  removeCacheMade,
} from "../../../runner/test/support/linux-server/build-runs/build-cache"
import { HISTORY_LS } from "../../../runner/test/support/linux-server/build-runs/build-records"
import {
  checkFolder,
  type InStandIn,
  newRunToken,
  rb7Command,
  rb7Env,
} from "../../../runner/test/support/linux-server/build-runs/rb7"
import { firstLine } from "../../../runner/test/support/linux-server/host/host-lists"
import { legOf } from "../../../runner/test/support/linux-server/jobs/record"
import { readsBuilds } from "../../../runner/test/support/linux-server/through-runner/world"
import {
  BASE,
  type Inventory,
  recordsIn,
  strayOf,
} from "../../../runner/test/support/real-build"
import {
  inventoryOf,
  must,
  ticksOf,
} from "../../../runner/test/support/real-build-calls"
import { APP_PORT, PROXY_PORTS } from "./linux-proof"

/** The runner's folders when it runs as root, as over SSH. */
export const RUNNER_HOME = "/var/lib/zekno"
export const RUNNER_UNPACKED = "/var/lib/zekno-unpacked"
/** The proxy the runner starts, its network and its volumes (feature 015). */
export const PROXY = "zekno-proxy"
export const PROXY_VOLUMES = ["zekno-proxy-data", "zekno-proxy-config"]
/** Caddy's own root certificate, in the proxy's container. */
export const CADDY_ROOT = "/data/caddy/pki/authorities/local/root.crt"
/** What a proof's app names start with, so the leftovers of another run are found. */
export const APP_PREFIX = "proof-"

const MINUTE = 60_000

/** A proof's own folder in the stand-in. */
export const proofFolder = (label: string): string =>
  checkFolder(`/tmp/zekno-check-proof-${label}`, "the proof's folder")

/** The tag of an app's image built under `key`. */
export const tagOf = (app: string, key: string): string =>
  `zekno.invalid/${app}:${key}`

/** What of `inventory` a proof would make and remove: it is refused there before the proof. */
export function leftoversOf(inventory: Inventory): string[] {
  const named = [...inventory.containers, ...inventory.networks].filter(
    (name) =>
      name.startsWith(`zekno-${APP_PREFIX}`) ||
      name.startsWith(`zekno-route-${APP_PREFIX}`) ||
      name === PROXY
  )
  const volumes = inventory.volumes.filter((name) =>
    PROXY_VOLUMES.includes(name)
  )
  const images = inventory.images.filter((line) =>
    line.startsWith("zekno.invalid/")
  )
  return [...named, ...volumes, ...images].sort()
}

/** What differs between two inventories, one line a list: `images: +a, -b`. */
export function inventoryChanges(was: Inventory, now: Inventory): string[] {
  return (Object.keys(was) as (keyof Inventory)[]).flatMap((list) => {
    const added = now[list].filter((name) => !was[list].includes(name))
    const gone = was[list].filter((name) => !now[list].includes(name))
    const words = [...added.map((n) => `+${n}`), ...gone.map((n) => `-${n}`)]
    return words.length === 0 ? [] : [`${list}: ${words.join(", ")}`]
  })
}

/**
 * The status of each record `docker buildx history ls --format json`
 * printed (one object a line, or one array): as buildx gives it, or, from
 * an older shape, `Running` until it has a completion time.
 */
export function statusesIn(stdout: string): string[] {
  const text = stdout.trim()
  if (text === "") return []
  const items: unknown[] = text.startsWith("[")
    ? (JSON.parse(text) as unknown[])
    : text
        .split("\n")
        .filter((line) => line.trim() !== "")
        .map((line) => JSON.parse(line) as unknown)
  return items.map((item) => {
    const raw = (item ?? {}) as Record<string, unknown>
    const status = raw.status ?? raw.Status
    if (typeof status === "string" && status !== "") return status
    const done = raw.completedAt ?? raw.CompletedAt
    return typeof done === "string" && done !== "" ? "Completed" : "Running"
  })
}

/** The first address of `inspect`'s lines, one a network. */
export const firstAddress = (stdout: string): string | undefined =>
  stdout.split(/\s+/).find((word) => /^\d{1,3}(?:\.\d{1,3}){3}$/.test(word))

export type StandInWorld = ReturnType<typeof standInWorld>

/** A proof's reads and removals in the stand-in `run` reaches; `label` names its folder there. */
export function standInWorld(run: InStandIn, label: string) {
  const folder = proofFolder(label)
  const reads = `${folder}/reads`
  const w = {
    /** The stand-in's lists before the proof; undefined until `setUp` found nothing of a proof there. */
    before: undefined as Inventory | undefined,
    /** Docker's build records before the proof: after each deploy there are as many. */
    records: 0,
    cache: undefined as string[] | undefined,
    basePresent: true,
    unpackedThere: true,
  }
  const there = async (path: string) =>
    (await run(["test", "-e", path])).code === 0
  const readsEnv = () => rb7Env({ home: reads, run: newRunToken() })

  /** How many records Docker's build history holds now. */
  async function recordCount(): Promise<number> {
    return recordsIn(
      (await must(run, rb7Command(HISTORY_LS, readsEnv()))).stdout
    )
  }

  /** How many of Docker's build records are `Running` now. */
  async function runningRecords(): Promise<number> {
    const answer = await must(run, rb7Command(HISTORY_LS, readsEnv()))
    return statusesIn(answer.stdout).filter((status) => status === "Running")
      .length
  }

  /** Refuses a stand-in holding what a proof makes; then what was there, for the end. */
  async function setUp(): Promise<void> {
    const inventory = await inventoryOf(run)
    const left = leftoversOf(inventory)
    if (await there(RUNNER_HOME)) left.push(RUNNER_HOME)
    if (left.length > 0)
      throw new Error(
        `the stand-in holds ${left.join(", ")} already, which a proof makes and removes; make a new stand-in`
      )
    await must(run, [
      "sh",
      "-c",
      `set -eu\nrm -rf ${folder}\nmkdir -p ${reads}\nchmod 700 ${folder}`,
    ])
    w.unpackedThere = await there(RUNNER_UNPACKED)
    w.basePresent =
      (await run(["docker", "image", "inspect", "--format", "{{.Id}}", BASE]))
        .code === 0
    // Below the buildx floor nothing is asked of the build history or cache
    // (`readsBuilds`): the proofs that run there build nothing.
    if (readsBuilds(legOf(process.env).engine)) {
      w.cache = (await cacheRecords(run, reads)).map((record) => record.id)
      w.records = await recordCount()
    }
    w.before = inventory
  }

  /** The runner's state, parsed. */
  async function stateNow(): Promise<Record<string, unknown>> {
    const answer = await must(run, ["cat", `${RUNNER_HOME}/state.json`])
    return JSON.parse(answer.stdout) as Record<string, unknown>
  }

  /** The tags of the app's built images, sorted. */
  async function builtTags(app: string): Promise<string[]> {
    const answer = await must(run, [
      ...["docker", "image", "ls", "--format", "{{.Repository}}:{{.Tag}}"],
      `zekno.invalid/${app}`,
    ])
    return answer.stdout
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .sort()
  }

  /** The tags of the app the state does not name (SC-012). */
  async function strayTags(app: string): Promise<string[]> {
    return strayOf(await builtTags(app), await stateNow(), app)
  }

  /** The keys of the images the state keeps for the app, sorted as it holds them. */
  async function keptKeys(app: string): Promise<string[]> {
    const builds = (await stateNow()).builds as Record<
      string,
      { images?: { key: string }[] }
    >
    return (builds[app]?.images ?? []).map((image) => image.key)
  }

  /** The id of the app's one running container of `service`. */
  async function appContainer(app: string, service = "web"): Promise<string> {
    const answer = await must(run, [
      ...["docker", "ps", "--no-trunc", "--format", "{{.ID}}"],
      ...["--filter", `label=com.docker.compose.project=zekno-${app}`],
      ...["--filter", `label=com.docker.compose.service=${service}`],
    ])
    const ids = answer.stdout
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
    if (ids.length !== 1)
      throw new Error(
        `${app} has ${ids.length} running containers of ${service}, not one`
      )
    return ids[0]!
  }

  /** What the app answers on its port at its container's address, from the stand-in: no route needed. */
  async function insideBody(app: string): Promise<string> {
    const container = await appContainer(app)
    const inspect = await must(run, [
      ...["docker", "inspect", "--format"],
      "{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}",
      container,
    ])
    const address = firstAddress(inspect.stdout)
    if (address === undefined) return "(no address)"
    const answer = await run([
      ...["curl", "--silent", "--show-error", "--max-time", "5"],
      `http://${address}:${APP_PORT}/`,
    ])
    return answer.code === 0
      ? answer.stdout
      : `(no answer: ${firstLine(answer)})`
  }

  /** What `domain` answers over HTTPS at the proxy's test port, Caddy's own root the only one trusted. */
  async function httpsBody(domain: string): Promise<string> {
    if (!/^[a-z0-9.-]{1,253}$/.test(domain))
      throw new Error(`${domain} is not a domain`)
    const root = `${folder}/caddy-root.crt`
    const read = await run([
      "sh",
      "-c",
      `set -eu\ndocker exec ${PROXY} cat ${CADDY_ROOT} > ${root}`,
    ])
    if (read.code !== 0) return `(no root certificate: ${firstLine(read)})`
    const answer = await run([
      ...["curl", "--silent", "--show-error", "--max-time", "5"],
      ...["--cacert", root],
      ...["--resolve", `${domain}:${PROXY_PORTS.https}:127.0.0.1`],
      `https://${domain}:${PROXY_PORTS.https}/`,
    ])
    return answer.code === 0
      ? answer.stdout
      : `(no answer: ${firstLine(answer)})`
  }

  /** `read` asked again for up to a minute until it gives `body`: a container or Caddy may take a moment. */
  async function until(
    read: () => Promise<string>,
    body: string
  ): Promise<string> {
    const stop = Date.now() + MINUTE
    for (;;) {
      const now = await read()
      if (now === body || Date.now() > stop) return now
      await Bun.sleep(1000)
    }
  }

  /** The stand-in's clock, in seconds. */
  async function clock(): Promise<number> {
    return Number((await must(run, ["date", "+%s"])).stdout.trim())
  }

  /** The images under `zekno.invalid/` Docker pulled between two times of the stand-in's clock. */
  async function pulledBetween(since: number, to: number): Promise<string[]> {
    const answer = await must(run, [
      ...[
        "docker",
        "events",
        "--since",
        String(since),
        "--until",
        String(to + 1),
      ],
      ...["--filter", "type=image", "--filter", "event=pull"],
      ...["--format", "{{.Actor.ID}}"],
    ])
    return answer.stdout
      .split("\n")
      .filter((line) => line.includes("zekno.invalid/"))
  }

  /** Removes by name what the proof and the runner made; gives what it could not remove, or what differs from before. */
  async function cleanUp(apps: readonly string[]): Promise<string[]> {
    if (w.before === undefined) return []
    const left: string[] = []
    const quiet = (args: string[]) => run(args, { timeoutMs: 2 * MINUTE })
    for (const app of apps)
      await quiet([
        "docker",
        "compose",
        "-p",
        `zekno-${app}`,
        "down",
        "--remove-orphans",
        "--timeout",
        "1",
      ])
    await quiet(["docker", "rm", "--force", PROXY])
    for (const app of apps)
      for (const tag of await builtTags(app).catch(() => [] as string[])) {
        const removed = await quiet(["docker", "image", "rm", tag])
        if (removed.code !== 0) left.push(`${tag}: ${firstLine(removed)}`)
      }
    // A network or a volume the runner never made is no fault.
    for (const app of apps)
      await quiet(["docker", "network", "rm", `zekno-route-${app}`])
    await quiet(["docker", "network", "rm", PROXY])
    await quiet(["docker", "volume", "rm", ...PROXY_VOLUMES])
    const base = ["docker", "image", "inspect", "--format", "{{.Id}}", BASE]
    if (!w.basePresent && (await run(base)).code === 0) {
      const removed = await quiet(["docker", "image", "rm", BASE])
      if (removed.code !== 0) left.push(`${BASE}: ${firstLine(removed)}`)
    }
    if (w.cache !== undefined)
      left.push(...(await removeCacheMade(run, reads, w.cache)))
    const folders = [
      RUNNER_HOME,
      folder,
      ...(w.unpackedThere ? [] : [RUNNER_UNPACKED]),
    ]
    const removed = await quiet(["rm", "-rf", ...folders])
    if (removed.code !== 0)
      left.push(`${folders.join(", ")}: ${firstLine(removed)}`)
    left.push(...inventoryChanges(w.before, await inventoryOf(run)))
    return left
  }

  return {
    w,
    folder,
    setUp,
    cleanUp,
    stateNow,
    builtTags,
    strayTags,
    keptKeys,
    recordCount,
    runningRecords,
    appContainer,
    ticks: (container: string) => ticksOf(run, container),
    insideBody,
    httpsBody,
    until,
    clock,
    pulledBetween,
  }
}
