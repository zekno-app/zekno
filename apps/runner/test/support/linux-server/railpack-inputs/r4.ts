/**
 * Check R4's builds with the builder itself, held to T221's record
 * (specs/016-build-from-source, T246; results/step2-mac.md; research/
 * step2-decisions.md, picks 7 and 8): the app built with network default,
 * the same code fresh (`--no-cache --pull`), and with `--network none` and
 * the code changed so the build step runs again. By CO7 nothing R4 shows
 * changes protocol 7 (I26 and G21 stay refused, and the runner refuses
 * both before the number); what R4 asserts is that the frontend still does
 * what T221 recorded, so a change of it is seen:
 *
 * - on containerd, network default and fresh each built and ran the build
 *   step, the first reaching github.com:443;
 * - on overlay2, each not built, with the builder's mergeop error;
 * - the `--network none` build stays a record: its step was cached in
 *   T221's run, so whether no network reaches a step was not shown.
 */
import { randomHex } from "../build-runs/marker-search"
import { MERGEOP_ERROR, railpackOn } from "../railpack-runner/expected"
import type { AppConfig } from "./inputs-app"
import { outcomeWords, vertexWords, yesNo } from "./words"
import {
  type AppBuild,
  buildApp,
  planOf,
  seenAfter,
  type Made,
  type World,
} from "./world"

/** What R4's build step tries to reach. */
export const R4_PROBE = { host: "github.com", port: 443 } as const

export type R4Build = {
  readonly built: boolean
  /** The builder's first error, when it did not build. */
  readonly error: string | undefined
  /** Whether the build step ran in this build. */
  readonly ran: boolean
  /** What the build step said of its connection, in this build or as the image holds it. */
  readonly network: string | undefined
}

export type R4Name = "warm" | "fresh" | "none"

export type R4Seen = {
  /** The record's lines, as T221's. */
  readonly lines: readonly string[]
  /** Each build R4 made; none when no plan was made. */
  readonly builds: Readonly<Partial<Record<R4Name, R4Build>>>
}

const WORDS: Readonly<Record<R4Name, string>> = {
  warm: "network default",
  fresh: "the same code fresh (--no-cache --pull)",
  none: "--network none, the code changed so the build step runs again",
}

/** R4's three builds of one plan, each read as T221's record reads it. */
export async function observeR4Builds(
  world: World,
  made: Made
): Promise<R4Seen> {
  const plan = await planOf(world, [])
  const lines = [
    `Railpack ${world.pin.version} (${world.system}) made the plan of a Node app with a build step, run as CL10 runs it: exit ${plan.prepared.code}`,
  ]
  if (plan.built === undefined)
    return { lines: [...lines, "no plan to build; nothing built"], builds: {} }
  const code: AppConfig = {
    token: randomHex(),
    salt: `zekno-check-r4-${randomHex(8)}/`,
    probe: R4_PROBE,
  }
  const base = { app: "check-rp-network", plan: plan.built, code }
  const builds: Partial<Record<R4Name, R4Build>> = {}
  const changes: Record<
    R4Name,
    Partial<Pick<AppBuild, "code" | "fresh" | "network">>
  > = {
    warm: {},
    fresh: { fresh: true },
    none: { code: { ...code, token: randomHex() }, network: "none" },
  }
  for (const name of ["warm", "fresh", "none"] as const) {
    const done = await buildApp(world, made, {
      ...base,
      key: name,
      ...changes[name],
    })
    const seen = await seenAfter(world, done)
    const network = seen.ran?.network ?? seen.held?.network
    builds[name] = {
      built: done.built.built,
      error: done.built.built ? undefined : done.built.error,
      ran: seen.ran !== undefined,
      network,
    }
    lines.push(
      `${WORDS[name]}: ${outcomeWords(done.built)}; ${vertexWords(done.built.progress)}; the build step ran: ${yesNo(seen.ran !== undefined)}${network === undefined ? "" : `; its connection to ${R4_PROBE.host}:${R4_PROBE.port}: ${network}${seen.ran ? "" : " (as the image holds it)"}`}`
    )
  }
  return { lines, builds }
}

/** What differs from T221's record on `store`; the `--network none` build is never held to it. */
export function r4Faults(seen: R4Seen, store: string): string[] {
  const faults: string[] = []
  const builds = railpackOn(store).builds
  for (const name of ["warm", "fresh"] as const) {
    const build = seen.builds[name]
    if (build === undefined) {
      faults.push(`${WORDS[name]}: not made`)
      continue
    }
    if (builds) {
      if (!build.built)
        faults.push(`${WORDS[name]}: not built (${build.error ?? "no error"})`)
      else if (!build.ran)
        faults.push(`${WORDS[name]}: built, but its build step did not run`)
    } else if (build.built || !MERGEOP_ERROR.test(build.error ?? ""))
      faults.push(
        `${WORDS[name]}: ${build.built ? "built" : `not built with another error (${build.error ?? "none"})`}, where T221 saw the mergeop error`
      )
  }
  const warm = seen.builds.warm
  if (builds && warm?.built && warm.network !== "reached")
    faults.push(
      `${WORDS.warm}: its connection to ${R4_PROBE.host}:${R4_PROBE.port}: ${warm.network ?? "not said"}`
    )
  return faults
}
