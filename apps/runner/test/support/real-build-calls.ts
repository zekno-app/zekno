/**
 * The calls of the gated real-Docker set in the Linux stand-in (specs/016-
 * build-from-source, T102), each through `inStandIn` (`docker exec -i
 * <stand-in> …`, by `host-docker.ts`): the runner's one-shot commands and
 * sessions, and the reads of what the runner left there, its state, the
 * app's images, Docker's build history, the app's container, its clock and
 * what it answers through its route. The names and the readings are
 * `real-build.ts`'s.
 */
import type { InStandIn } from "./linux-server/build-runs/rb7"
import { HISTORY_LS } from "./linux-server/build-runs/build-records"
import type { Answer } from "./linux-server/host/host-docker"
import { firstLine } from "./linux-server/host/host-lists"
import {
  APP,
  DOCKER_CONFIG,
  DOMAIN,
  framesOf,
  HOME,
  LISTS,
  MADE,
  PROXY_PORTS,
  READS_BUILDX,
  recordsIn,
  requestLine,
  runnerCommand,
  STAND_IN_PATH,
  type Frames,
  type Inventory,
} from "./real-build"

const MINUTE = 60_000

/** The stand-in's answer to `args`, or a throw of one line naming what failed. */
export async function must(
  run: InStandIn,
  args: readonly string[],
  options?: Parameters<InStandIn>[1]
): Promise<Answer> {
  const answer = await run(args, options)
  if (answer.code !== 0)
    throw new Error(
      `${args.slice(0, 4).join(" ")} failed in the stand-in (exit ${answer.code}): ${firstLine(answer)}`
    )
  return answer
}

/** Lines of what a call printed, empty ones left out, sorted. */
const linesOf = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .sort()

/** The stand-in's lists, by name. */
export async function inventoryOf(run: InStandIn): Promise<Inventory> {
  const read = async (args: readonly string[]) =>
    linesOf((await must(run, args)).stdout)
  return {
    containers: await read(LISTS.containers),
    networks: await read(LISTS.networks),
    volumes: await read(LISTS.volumes),
    images: await read(LISTS.images),
  }
}

/** A one-shot command of the runner with `message`; gives its one JSON line. */
export async function runnerJson(
  run: InStandIn,
  command: "setup" | "sync",
  message: unknown
): Promise<Record<string, unknown>> {
  const answer = await run(runnerCommand(command), {
    stdin: { text: JSON.stringify(message) },
  })
  try {
    return JSON.parse(answer.stdout.trim().split("\n").at(-1) ?? "") as Record<
      string,
      unknown
    >
  } catch {
    throw new Error(
      `the runner's ${command} answered ${firstLine(answer) || `nothing (exit ${answer.code})`}`
    )
  }
}

/** A session given `text`, read to its end: its frames and its exit status. */
export async function sessionOf(
  run: InStandIn,
  text: string,
  timeoutMs = 15 * MINUTE
): Promise<Frames & { readonly code: number }> {
  const answer = await run(runnerCommand("session"), {
    stdin: { text },
    timeoutMs,
  })
  return { ...framesOf(answer.stdout), code: answer.code }
}

/** The routes in force, as the runner's `status` gives them (feature 015). */
export async function routesNow(run: InStandIn): Promise<unknown> {
  const { results } = await sessionOf(
    run,
    requestLine("status", { routes: true }),
    2 * MINUTE
  )
  return results[0]?.routes
}

/** The runner's `state.json`, parsed. */
export async function stateNow(
  run: InStandIn
): Promise<Record<string, unknown>> {
  const answer = await must(run, ["cat", `${HOME}/state.json`])
  return JSON.parse(answer.stdout) as Record<string, unknown>
}

/** The tags of the app's built images, sorted. */
export async function builtTags(run: InStandIn): Promise<string[]> {
  const answer = await must(run, [
    ...["docker", "image", "ls", "--format", "{{.Repository}}:{{.Tag}}"],
    MADE.images,
  ])
  return linesOf(answer.stdout)
}

/** How many records Docker's build history holds now, read with buildx's folder of the set's own. */
export async function recordCount(run: InStandIn): Promise<number> {
  const answer = await must(run, [
    ...["env", "-i", `PATH=${STAND_IN_PATH}`, "HOME=/root"],
    `BUILDX_CONFIG=${READS_BUILDX}`,
    `DOCKER_CONFIG=${DOCKER_CONFIG}`,
    ...HISTORY_LS,
  ])
  return recordsIn(answer.stdout)
}

/** The id of the app's one running container of the service `web`. */
export async function appContainer(run: InStandIn): Promise<string> {
  const answer = await must(run, [
    ...["docker", "ps", "--no-trunc", "--format", "{{.ID}}"],
    ...["--filter", `label=com.docker.compose.project=zekno-${APP}`],
    ...["--filter", "label=com.docker.compose.service=web"],
  ])
  const ids = linesOf(answer.stdout)
  if (ids.length !== 1)
    throw new Error(`the app has ${ids.length} running containers, not one`)
  return ids[0]!
}

/** The time inside the app's container, and every second it wrote. */
export async function ticksOf(
  run: InStandIn,
  container: string
): Promise<{ now: number; ticks: number[] }> {
  const answer = await must(run, [
    ...["docker", "exec", container, "sh", "-c"],
    "date +%s; cat /data/ticks",
  ])
  const [now, ...ticks] = answer.stdout
    .split("\n")
    .filter((line) => /^\d+$/.test(line.trim()))
    .map(Number)
  if (now === undefined) throw new Error("the app's clock could not be read")
  return { now, ticks }
}

/** What the app answers through its route, over HTTPS at the proxy's test port, Caddy's own authority trusted as is. */
export async function bodyOf(run: InStandIn): Promise<string> {
  const answer = await run([
    ...["curl", "--silent", "--show-error", "--insecure", "--max-time", "5"],
    ...["--resolve", `${DOMAIN}:${PROXY_PORTS.https}:127.0.0.1`],
    `https://${DOMAIN}:${PROXY_PORTS.https}/`,
  ])
  return answer.code === 0 ? answer.stdout : `(no answer: ${firstLine(answer)})`
}
