/**
 * A deploy's Railpack builds (specs/016-build-from-source, step 2;
 * contracts/cli.md CL7 step 3 and CL10, "Refused before signing"; FR-008,
 * FR-036d, FR-037h; tasks T239). For each Railpack service, after the reach
 * of its root (deploy-build-read.ts), before anything is walked, fetched or
 * run, each a stop with nothing signed, exit status 1:
 *
 * 1. I36: the file sets `build.network` `none`, a `build.dockerfile` or a
 *    `build.stage`, the first in that order (`set` refuses them: G21, G49);
 * 2. H15: a build secret, the first in the file's order (FR-037h);
 * 3. pass 1 with the root's ignore file only (CL2; check R1: the frontend
 *    applies none, so what is packed is what is built, pick 6);
 * 4. the plain variables (FR-036d; R7; pick 3): every plain variable of the
 *    service, `PORT` set by zekno among them, with its value, but the app's
 *    secrets; I37 for the first name starting `RAILPACK_` or `MISE_`, in any
 *    case, in the build's sorted order; core's other never-given names left
 *    out, each with I16; more than 32 is I27, a value past 4 KiB C15.
 *
 * Then, once the deploy's packs are sealed (`ops/deploy-build.ts`), its plan
 * is made on this machine (railpack/prepare.ts: the fetches, mise's folder
 * and the run, I20 to I25, I32 to I35) from the files packed, and sealed as
 * its own piece; its build entry is `{ name: "railpack", version, frontend,
 * images, plan }`. Before that, a system the pin has no file for is I23, and
 * `--fresh` with a Railpack build I26 (R4 changes nothing at protocol 7,
 * pick 8). `.git` named in `source.include` is not refused (R5, pick 5).
 * Every line says its row's words (T243 to T245). Each plan is kept for its
 * services once the deploy is signed and sent, for I12 at the next one
 * (`keepRailpackPlans`, T238).
 */
import {
  type Build,
  isCredentialName,
  isNeverGivenArg,
  LIMITS,
} from "@workspace/core"

import type { OpDeps } from "../cli/context"
import { neverGiven } from "../dockerfile/args"
import type { SealedPiece, Sealing } from "../pack/chunks"
import type { Server } from "../profile/profile"
import type { RailpackInfo } from "../railpack/info"
import { keepPlans } from "../railpack/kept-plans"
import { RAILPACK_PIN } from "../railpack/pin"
import { planBuild, type PlanSay } from "../railpack/prepare"
import { type RailpackPlan, sealPlan } from "../railpack/plan"
import {
  railpackFileFor,
  type RailpackRelease,
  type RailpackSystem,
} from "../railpack/release"
import type { ServiceSettings } from "../settings/types"
import { BuildStop, type LineOf } from "../shared/build-lines"
import type { NotForRailpack } from "../shared/build-lines-step2"
import { isRailpackOwn } from "../shared/railpack-names"
import type { BuildArg, BuildReads } from "./build-reads"

/** The pin and the folder Railpack runs mise from, for this run: `deps.railpack`'s, else the pin this zekno carries and `/tmp/railpack`. */
export const railpackOf = (
  deps: Pick<OpDeps, "railpack">
): { pin: RailpackRelease; folder?: string } =>
  deps.railpack ?? { pin: RAILPACK_PIN }

/**
 * I36's setting, the first of `build.network` `none`, `build.dockerfile`
 * and `build.stage` a Railpack service's file sets; undefined for none.
 */
function notForRailpack(
  build: NonNullable<ServiceSettings["build"]>
): NotForRailpack | undefined {
  if (build.network === "none") return "network"
  if (build.dockerfile !== undefined) return "dockerfile"
  if (build.stage !== undefined) return "stage"
  return undefined
}

/** Steps 1 and 2 for a Railpack service, from its settings alone: I36, then H15. */
export function checkRailpackSettings(
  file: string,
  service: string,
  settings: ServiceSettings
): void {
  const build = settings.build!
  const setting = notForRailpack(build)
  if (setting !== undefined)
    throw new BuildStop({ id: "I36", file, service, setting })
  const secret = build.secrets?.[0]
  if (secret !== undefined) throw new BuildStop({ id: "H15", service, secret })
}

/**
 * A Railpack service's plain variables in the order its Compose text gives
 * them: the file's, then `PORT` when zekno sets it (FR-072a), as for a
 * Dockerfile build (build-reads.ts).
 */
function plainOf(settings: ServiceSettings): [string, string][] {
  const plain = (settings.plain ?? []).map(
    ([name, value]): [string, string] => [name, value]
  )
  const sets = (name: string) =>
    plain.some(([each]) => each === name) ||
    (settings.secrets ?? []).includes(name)
  if (settings.port !== undefined && !sets("PORT"))
    plain.push(["PORT", String(settings.port)])
  return plain
}

/**
 * What a Railpack build reads (FR-036d; R7; pick 3): every plain variable of
 * the service with its value, sorted by name, but a secret of the app, which
 * never reaches a build as a plain variable, and core's never-given names:
 * I37 for the first starting `RAILPACK_` or `MISE_`, in the sorted order, a
 * stop; each other a warning, by its reason as K17 tells them apart
 * (security review S3-14): I16 for a credential name (FR-037b), B16 for a
 * name the builder reads as its own, B17 for one zekno reserves. More than
 * 32 is I27, a value past 4 KiB C15. B20's Railpack form names the service's
 * secrets only.
 */
export function railpackReads(input: {
  readonly service: string
  readonly settings: ServiceSettings
  readonly appSecrets: readonly string[]
}): BuildReads {
  const { service, settings } = input
  const secrets = new Set([...input.appSecrets, ...(settings.secrets ?? [])])
  const plain = plainOf(settings)
    .filter(([name]) => !secrets.has(name))
    .sort(([a], [b]) => (a < b ? -1 : 1))
  const own = plain.find(([name]) => isRailpackOwn(name))
  if (own !== undefined)
    throw new BuildStop({ id: "I37", service, name: own[0] })
  const notGiven: LineOf<"B16" | "B17" | "I16">[] = []
  const args: BuildArg[] = []
  for (const [name, value] of plain)
    if (!isNeverGivenArg(name, "railpack")) args.push({ name, value })
    else if (isCredentialName(name)) notGiven.push({ id: "I16", service, name })
    else notGiven.push({ id: neverGiven(name) ?? "B17", service, name })
  if (args.length > LIMITS.argsPerBuild)
    throw new BuildStop({ id: "I27", service, count: args.length })
  for (const { name, value } of args) {
    const bytes = Buffer.byteLength(value, "utf8")
    if (bytes > LIMITS.argValueBytes)
      throw new BuildStop({ id: "C15", service, name, bytes })
  }
  const onlyApp = [...(settings.secrets ?? [])]
  return {
    service,
    args,
    given: new Map(args.map(({ name, value }) => [name, value])),
    secrets: [],
    notGiven,
    onlyApp:
      onlyApp.length === 0 ? null : { id: "B20", service, names: onlyApp },
  }
}

/**
 * The system this zekno runs on, as the pin names it, or I23 before anything
 * is fetched or run: a folder with a Dockerfile still deploys (FR-057).
 */
export function railpackSystem(
  pin: RailpackRelease,
  platform: string = process.platform,
  arch: string = process.arch
): RailpackSystem {
  const found = railpackFileFor(pin, platform, arch)
  if ("id" in found) throw new BuildStop({ id: "I23", platform, arch })
  return found.system
}

/** A Railpack build's entry, as core's build entry holds it (CO1), but its key and `fresh`. */
export type RailpackBuilder = Extract<Build["builder"], { name: "railpack" }>

/** What one Railpack build is planned from: its first service, the entries of its pass 1, and what that service's build reads. */
export type RailpackGroup = {
  readonly service: string
  readonly settings: ServiceSettings
  readonly entries: Parameters<typeof planBuild>[1]["entries"]
  readonly args: readonly BuildArg[]
}

/** One Railpack build planned: its builder entry, its sealed plan, and the plan and info file the summary reads (T238). */
export type PlannedRailpack = {
  readonly builder: RailpackBuilder
  readonly piece: SealedPiece
  readonly plan: RailpackPlan
  readonly info: RailpackInfo
}

/**
 * The plan of one Railpack build, made on this machine from the files packed
 * (CL10), sealed as its own piece in this run's folder for the server's key;
 * its builder entry, with the pin's version and frontend.
 */
export async function planRailpack(
  deps: Pick<OpDeps, "fetch" | "home" | "railpack">,
  input: {
    readonly group: RailpackGroup
    readonly system: RailpackSystem
    readonly seal: Sealing
    readonly say?: PlanSay
  }
): Promise<PlannedRailpack> {
  const { pin, folder } = railpackOf(deps)
  const { group } = input
  const planned = await planBuild(deps, {
    pin,
    system: input.system,
    run: input.seal.folder,
    entries: group.entries,
    variables: group.args,
    start: group.settings.start ?? null,
    service: group.service,
    ...(input.say === undefined ? {} : { say: input.say }),
    ...(folder === undefined ? {} : { folder }),
  })
  const { plan, info } = planned
  const piece = sealPlan(plan, input.seal)
  return {
    builder: {
      name: "railpack",
      version: pin.version,
      frontend: `${pin.frontend.tag}@${pin.frontend.digest}`,
      images: [...plan.images],
      plan: { hash: plan.hash, size: plan.size, piece: piece.fingerprint },
    },
    piece,
    plan,
    info,
  }
}

/**
 * Keeps each Railpack build's plan for its services once the deploy is
 * signed and sent (T238; railpack/kept-plans.ts), with the Node version its
 * info file named, which I12 reads at the next deploy. A file that cannot be
 * written is left as it was, and I13 stands for I12: the deploy was sent,
 * so nothing here may stop it.
 */
export function keepRailpackPlans(
  home: string,
  server: Pick<Server, "serverId">,
  app: string,
  planned: readonly {
    readonly services: readonly string[]
    readonly made: PlannedRailpack | undefined
  }[]
): void {
  try {
    keepPlans(
      home,
      server.serverId,
      app,
      planned.flatMap(({ services, made }) =>
        made === undefined
          ? []
          : [
              {
                services,
                hash: made.plan.hash,
                bytes: made.plan.bytes,
                ...(made.info.language === "node" &&
                made.info.version !== undefined
                  ? { node: made.info.version }
                  : {}),
              },
            ]
      )
    )
  } catch {
    // The deploy was sent: nothing here may stop it.
  }
}
