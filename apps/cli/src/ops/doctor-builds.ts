/**
 * `zekno doctor`'s build rows of a server (specs/016-build-from-source,
 * contracts/cli.md CL9; FR-078, FR-079; board `BuildStatus`; tasks T136,
 * T139). Asked on the session that already read the runner's `status`, for
 * a server whose runner speaks protocol 6 or more and holds a built app
 * (`builds` with no input names one), and for every server with `--builds`
 * (whose `builds` with no input is then not asked):
 *
 * - `builder` with `usage`, then the rows of choice G-c (B), after the
 *   Runner line and before Disk: Builds (G33; G34 for an engine below 29.5,
 *   G34a for a build plugin below 0.34.1, plan item 11 (a), as check L2
 *   settled it on 2026-11-28; G35 with no build plugin), Build disk (G37),
 *   Memory (G39, a warning below 2 GB), and Build records (G39a) when a
 *   stopped build's record still runs (`stale` is not 0);
 * - the Disk line says G38, in place of today's, when the free disk the
 *   runner reports is below the floor a build needs;
 * - a runner below protocol 6, with `--builds`: G36;
 * - step 2, with `--builds` only, a server whose runner reports its image
 *   store: G50 after Builds, good for `containerd`, a warning for `other`,
 *   since a Dockerfile build still works there (pick 7); none when the
 *   runner says nothing of it;
 * - step 2, this machine (`railpackRows`): G40 for Railpack, then for mise
 *   (pick 1), each from its kept copy (verified, changed since it was
 *   fetched, not fetched), once this machine fetched Railpack, or with
 *   `--builds`; not fetched, drawn dim as a row not checked is, with its
 *   detail and next step (T243).
 *
 * A server with no built app and no `--builds` is asked nothing more than
 * `builds` with no input, and shows exactly today's lines; a runner below
 * protocol 6 without `--builds` is asked nothing more at all. Plain output
 * prints each row as today's rows (G42). `server/check-script.ts` stays as
 * it is.
 *
 * Each row's detail and next step are its row's words (ops/doctor-words.ts;
 * tasks T147, G34a's T154, G39a's T153); the row also carries its line,
 * with the values its words need. A runner's version is cleaned with the
 * rest of the row's words.
 */
import {
  type RunnerBuilder,
  RunnerBuilderSchema,
  RunnerBuildsSchema,
} from "@workspace/core"

import type { Server } from "../profile/profile"
import { keptState } from "../railpack/kept"
import { railpackFileFor, type RailpackRelease } from "../railpack/release"
import type { Session } from "../server/session"
import { type BuildLine, lineText } from "../shared/build-lines"
import { tooOld } from "../shared/docker-floors"
import type { CheckId, CheckLine } from "./doctor"
import {
  buildDisk,
  buildPluginOld,
  canBuild,
  diskBelowFloor,
  dockerOld,
  FETCHED_AGAIN,
  FETCHED_FIRST,
  freeSpaceToBuild,
  good,
  installBuildPlugin,
  installDockerEngine,
  keptChanged,
  keptVerified,
  memoryLow,
  memoryShown,
  moreMemory,
  NO_BUILD_PLUGIN,
  NO_DOCKER,
  notChecked,
  NOT_FETCHED,
  problem,
  runnerDoesNotBuild,
  STALE_RECORDS_NEXT,
  staleRecords,
  STORE_CONTAINERD,
  STORE_OTHER,
  turnOnContainerd,
  updateBuildPlugin,
  updateDocker,
  updateRunner,
  warning,
} from "./doctor-words"
import { answersBuilds } from "./status-builds"

/**
 * The memory below which Memory warns (G39; choice G-c (B)): 2 GB, in the
 * decimal units zekno prints sizes in, a warning figure until a small
 * server is measured (point 22).
 */
export const MEMORY_WARNING_BYTES = 2_000_000_000

/** A server's build rows, and the Disk line in place of today's when free disk is below a build's floor. */
export type BuildRows = {
  readonly rows: readonly CheckLine[]
  readonly disk?: CheckLine
}

/**
 * A build row's detail and its next step, in its row's words (doctor-words.ts;
 * tasks T147, G34a's T154, G39a's T153). The next step of a good row is
 * never shown. A line that is not a doctor's row says its own text and id.
 */
function wordsOf(line: BuildLine): { detail: string; next: string } {
  switch (line.id) {
    case "G33":
      return { detail: canBuild(line.engine, line.arch), next: "" }
    case "G34":
      return line.none === true
        ? { detail: NO_DOCKER, next: installDockerEngine(line.server) }
        : { detail: dockerOld(line.engine), next: updateDocker(line.server) }
    case "G34a":
      return {
        detail: buildPluginOld(line.buildx),
        next: updateBuildPlugin(line.server),
      }
    case "G35":
      return { detail: NO_BUILD_PLUGIN, next: installBuildPlugin(line.server) }
    case "G36":
      return {
        detail: runnerDoesNotBuild(line.version),
        next: updateRunner(line.server),
      }
    case "G37":
      return { detail: buildDisk(line.bytes), next: "" }
    case "G38":
      return {
        detail: diskBelowFloor(line.free, line.floor),
        next: freeSpaceToBuild(line.server),
      }
    case "G39":
      return line.memory < MEMORY_WARNING_BYTES
        ? {
            detail: memoryLow(line.memory, MEMORY_WARNING_BYTES),
            next: moreMemory(line.server),
          }
        : { detail: memoryShown(line.memory), next: "" }
    case "G39a":
      return { detail: staleRecords(line.count), next: STALE_RECORDS_NEXT }
    // Step 2 (T243): this machine's Railpack and mise, and a server's image store.
    case "G40":
      return line.state === "verified"
        ? { detail: keptVerified(line.version), next: "" }
        : line.state === "changed"
          ? { detail: keptChanged(line.version), next: FETCHED_AGAIN }
          : { detail: NOT_FETCHED, next: FETCHED_FIRST }
    case "G50":
      return line.store === "containerd"
        ? { detail: STORE_CONTAINERD, next: "" }
        : { detail: STORE_OTHER, next: turnOnContainerd(line.server) }
    default:
      return { detail: lineText(line), next: line.id }
  }
}

/** One build row, its words cleaned as every line's are (doctor-words.ts), carrying its line. */
function row(
  check: CheckId,
  result: "good" | "warning" | "problem",
  line: BuildLine
): CheckLine {
  const { detail, next } = wordsOf(line)
  const made =
    result === "good"
      ? good(check, detail)
      : result === "warning"
        ? warning(check, detail, next)
        : problem(check, detail, next)
  return { ...made, line }
}

/**
 * The Builds row from `builder`'s `can`. A server with no Docker at all is
 * G34 in its own form, `no Docker found` (approved on 2026-11-30); the
 * Docker line above says the rest.
 */
function buildsRow(server: string, builder: RunnerBuilder): CheckLine {
  const { docker } = builder
  switch (builder.can) {
    case "yes":
      return row("builds", "good", {
        id: "G33",
        engine: docker.engine ?? "",
        arch: builder.arch,
      })
    case "docker_too_old":
      return tooOld(docker) === "buildx"
        ? row("builds", "problem", {
            id: "G34a",
            server,
            buildx: docker.buildx!,
          })
        : row("builds", "problem", {
            id: "G34",
            server,
            engine: docker.engine ?? "",
          })
    case "no_build_plugin":
      return row("builds", "problem", { id: "G35", server })
    case "no_docker":
      return row("builds", "problem", {
        id: "G34",
        server,
        engine: "",
        none: true,
      })
  }
}

/** G50 (step 2, pick 7), with `--builds` only: the image store the runner reports; none when it says nothing of it. */
function storeRows(
  server: string,
  builder: RunnerBuilder,
  builds: boolean
): CheckLine[] {
  const { store } = builder.docker
  if (!builds || store === undefined || store === null) return []
  return [
    row("image_store", store === "containerd" ? "good" : "warning", {
      id: "G50",
      server,
      store,
    }),
  ]
}

/**
 * G40 (step 2): this machine's kept Railpack, then mise (pick 1), each from
 * its kept copy, once this machine fetched Railpack, or with `--builds`;
 * none on a system the pin has no file for. Reads only.
 */
export function railpackRows(
  home: string,
  pin: RailpackRelease,
  builds: boolean
): CheckLine[] {
  const found = railpackFileFor(pin, process.platform, process.arch)
  if ("id" in found) return []
  const state = keptState(home, pin, found.system)
  if (state.railpack === "missing" && !builds) return []
  const versions = { railpack: pin.version, mise: pin.downloads.mise.version }
  return (["railpack", "mise"] as const).map((program) => {
    const line = {
      id: "G40",
      program,
      version: versions[program],
      state: state[program],
    } as const
    if (state[program] === "verified") return row(program, "good", line)
    if (state[program] === "changed") return row(program, "warning", line)
    const { detail, next } = wordsOf(line)
    return { ...notChecked(program), detail, next, line }
  })
}

/** The rows `builder`'s answer gives, in the board's order. What the runner did not say is not checked. */
export function rowsOf(
  server: string,
  builder: RunnerBuilder,
  builds = false
): BuildRows {
  const { usage, memory, stale } = builder
  const { free, floor } = builder.disk
  return {
    rows: [
      buildsRow(server, builder),
      ...storeRows(server, builder, builds),
      usage === undefined || usage === null
        ? notChecked("build_disk")
        : row("build_disk", "good", {
            id: "G37",
            bytes: usage.images + usage.cache,
          }),
      memory === null
        ? notChecked("memory")
        : row("memory", memory < MEMORY_WARNING_BYTES ? "warning" : "good", {
            id: "G39",
            server,
            memory,
          }),
      ...(stale > 0
        ? [row("build_records", "warning", { id: "G39a", count: stale })]
        : []),
    ],
    ...(free !== null && free < floor
      ? { disk: row("disk", "warning", { id: "G38", server, free, floor }) }
      : {}),
  }
}

/**
 * Asks what the rows need, on an open session whose runner answered
 * `status` as the server connected: undefined when no row is shown, so the
 * server's lines are today's. `builds`: `zekno doctor --builds`. Without it,
 * a runner that refuses or garbles `builds` with no input showed no built
 * app, so its lines are today's too (CL9, CL14); a `builder` that fails is
 * the caller's to show as not checked.
 */
export async function buildRows(
  session: Pick<Session, "mode" | "runner" | "request">,
  server: Pick<Server, "name">,
  options: { builds: boolean }
): Promise<BuildRows | undefined> {
  if (!answersBuilds(session))
    return options.builds
      ? {
          rows: [
            row("builds", "problem", {
              id: "G36",
              server: server.name,
              version: session.runner?.version,
            }),
          ],
        }
      : undefined
  if (!options.builds) {
    const named = await session
      .request("builds", RunnerBuildsSchema, { input: {} })
      .catch(() => undefined)
    if (named === undefined || !("built" in named)) return undefined
    if (named.built.length === 0) return undefined
  }
  const builder = await session.request("builder", RunnerBuilderSchema, {
    input: { usage: true },
  })
  return rowsOf(server.name, builder, options.builds)
}
