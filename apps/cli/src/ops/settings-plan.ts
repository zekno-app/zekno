/**
 * `zekno settings plan` (specs/016-build-from-source, step 2; contracts/cli.md
 * CL10, "zekno settings plan"; choice I-a; FR-059; tasks T241): Railpack's
 * plan of each Railpack build of this folder's settings, exactly the bytes a
 * deploy from here signs (G23), made as a deploy makes it: the stops of
 * CL7 step 3 (`ops/deploy-build-read.ts`: I36, H15, I37, I27 among them),
 * pass 1 and its limits, then the fetches, mise's folder around the run and
 * the plan read strictly (railpack/prepare.ts: I20 to I25, I32 to I35), said
 * in the same words though the command signs nothing. A system the pin has
 * no file for is I23. Nothing is sealed or sent.
 *
 * With no Railpack build: G24 for the first service, its form for a service
 * that runs an image, exit status 1, and nothing fetched or run.
 *
 * The app and the server are those of `zekno settings compose`
 * (`ops/settings-build.ts`): the app's secrets, which a Railpack build is
 * never given as a plain variable, are read from this machine's store when
 * the profile names that server, so the plan is the one a deploy signs.
 */
import type { OpDeps } from "../cli/context"
import { checkLimits, limitsOf } from "../pack/limits"
import { openRunFolder } from "../profile/run-folder"
import type { PlanSay } from "../railpack/prepare"
import { planBuild } from "../railpack/prepare"
import type { ProjectLink } from "../project/file"
import type { SettingsRead } from "../settings/types"
import { BuildStop } from "../shared/build-lines"
import { packKeyOf, readBuilds } from "./deploy-build-read"
import { railpackOf, railpackSystem } from "./deploy-railpack"
import { NO_SERVER, NO_TEAM, whereOf } from "./settings-build"

/** One build's plan as `zekno settings plan` prints it: the services it serves, and its bytes in zekno's one form. */
export type FolderPlan = {
  readonly services: readonly string[]
  readonly bytes: Uint8Array
}

/**
 * The plan of each Railpack build of the settings `read`, in the settings'
 * order of their first services, as zekno's one form gives it: one per
 * build, two services of one build sharing it (G23's form of 2026-12-01).
 */
export async function railpackPlans(
  deps: Pick<
    OpDeps,
    "home" | "cwd" | "keyStore" | "team" | "fetch" | "railpack"
  >,
  read: SettingsRead,
  link: ProjectLink | undefined,
  say?: PlanSay
): Promise<FolderPlan[]> {
  const services = read.settings.services
  if (!services.some(([, service]) => service.build?.builder === "railpack")) {
    // G24 names the first built service, else the first, which runs an image.
    const [service, settings] =
      services.find(([, each]) => each.build !== undefined) ?? services[0]!
    throw new BuildStop({
      id: "G24",
      service,
      ...(settings.build === undefined ? { image: true } : {}),
    })
  }
  const where = await whereOf(deps, link)
  const { groups } = readBuilds({
    home: deps.home,
    cwd: deps.cwd,
    team: where.team ?? NO_TEAM,
    server: where.server ?? NO_SERVER,
    app: where.app,
    read,
  })
  const planned = groups.filter(({ first }) => first.builder === "railpack")
  // Pass 1's limits for each folder, as a deploy checks them before anything is read for pass 2 (CL7 step 4).
  const walks = new Map(
    planned.map(({ first }) => [packKeyOf(first.walk), first.walk])
  )
  for (const walk of walks.values()) checkLimits(walk, limitsOf(walk))
  const { pin, folder } = railpackOf(deps)
  const system = railpackSystem(pin)
  const run = openRunFolder(deps.home)
  try {
    const plans: FolderPlan[] = []
    for (const { first, members } of planned) {
      const made = await planBuild(deps, {
        pin,
        system,
        run: run.path,
        entries: first.walk.entries,
        variables: first.reads.args,
        start: first.settings.start ?? null,
        service: first.service,
        ...(say === undefined ? {} : { say }),
        ...(folder === undefined ? {} : { folder }),
      })
      plans.push({
        services: members.map(({ service }) => service),
        bytes: made.plan.bytes,
      })
    }
    return plans
  } finally {
    run.remove()
  }
}
