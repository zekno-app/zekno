/**
 * The calls of a Linux check that goes through the runner
 * (specs/016-build-from-source, T158 to T160), each through `inStandIn`
 * (`docker exec -i <stand-in> …`, by `host-docker.ts`), as the gated
 * real-Docker set makes them (`test/support/real-build-calls.ts`), for the
 * check's own places and apps: the runner's one-shot commands and sessions,
 * and the reads of what it left, its state, an app's images, Docker's build
 * history, an app's container, and the stand-in's clock.
 */
import type { InStandIn } from "../build-runs/rb7"
import { HISTORY_LS } from "../build-runs/build-records"
import { firstLine } from "../host/host-lists"
import {
  framesOf,
  recordsIn,
  STAND_IN_PATH,
  type Frames,
} from "../../real-build"
import { must } from "../../real-build-calls"
import { runnerCommand, type Places } from "./places"

const MINUTE = 60_000

/** Lines of what a call printed, empty ones left out, sorted. */
const linesOf = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .sort()

/** A one-shot command of the runner with `message`; gives its one JSON line. */
export async function runnerJson(
  run: InStandIn,
  places: Places,
  command: "setup" | "sync",
  message: unknown
): Promise<Record<string, unknown>> {
  const answer = await run(runnerCommand(places, command), {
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

/**
 * A session given `text`, read to its end: its frames, its exit status, and
 * its whole output, as a relay reads it. `prefix`, when given, is a command
 * the runner's own is started under (strace with its record in a file, so
 * standard output stays the runner's).
 */
export async function sessionOf(
  run: InStandIn,
  places: Places,
  text: string,
  timeoutMs = 15 * MINUTE,
  prefix: readonly string[] = []
): Promise<Frames & { readonly code: number; readonly output: string }> {
  const answer = await run([...prefix, ...runnerCommand(places, "session")], {
    stdin: { text },
    timeoutMs,
  })
  return {
    ...framesOf(answer.stdout),
    code: answer.code,
    output: answer.stdout,
  }
}

/** The runner's `state.json`, parsed. */
export async function stateNow(
  run: InStandIn,
  places: Places
): Promise<Record<string, unknown>> {
  const answer = await must(run, ["cat", `${places.home}/state.json`])
  return JSON.parse(answer.stdout) as Record<string, unknown>
}

/** The tags of `app`'s built images, sorted. */
export async function builtTags(
  run: InStandIn,
  app: string
): Promise<string[]> {
  const answer = await must(run, [
    ...["docker", "image", "ls", "--format", "{{.Repository}}:{{.Tag}}"],
    `zekno.invalid/${app}`,
  ])
  return linesOf(answer.stdout)
}

/** The environment of the check's own buildx reads: its own folder, never the runner's. */
export function readsEnv(places: Places): string[] {
  return [
    ...["env", "-i", `PATH=${STAND_IN_PATH}`, "HOME=/root"],
    `BUILDX_CONFIG=${places.readsBuildx}`,
    `DOCKER_CONFIG=${places.docker}`,
  ]
}

/** How many records Docker's build history holds now. */
export async function recordCount(
  run: InStandIn,
  places: Places
): Promise<number> {
  const answer = await must(run, [...readsEnv(places), ...HISTORY_LS])
  return recordsIn(answer.stdout)
}

/** The ref files buildx keeps in the runner's folder, one for each build whose record is not removed (RB12). */
export async function refFiles(
  run: InStandIn,
  places: Places
): Promise<string[]> {
  const answer = await must(run, [
    ...["sh", "-c"],
    `find ${places.home}/buildx/refs -type f 2>/dev/null || true`,
  ])
  return linesOf(answer.stdout)
}

/** The id of `app`'s one running container of the service `web`. */
export async function appContainer(
  run: InStandIn,
  app: string
): Promise<string> {
  const answer = await must(run, [
    ...["docker", "ps", "--no-trunc", "--format", "{{.ID}}"],
    ...["--filter", `label=com.docker.compose.project=zekno-${app}`],
    ...["--filter", "label=com.docker.compose.service=web"],
  ])
  const ids = linesOf(answer.stdout)
  if (ids.length !== 1)
    throw new Error(`${app} has ${ids.length} running containers, not one`)
  return ids[0]!
}

/** The stand-in's clock, in whole seconds. */
export async function standInNow(run: InStandIn): Promise<number> {
  const text = (await must(run, ["date", "+%s"])).stdout.trim()
  if (!/^\d+$/.test(text)) throw new Error(`date printed ${text}`)
  return Number(text)
}
