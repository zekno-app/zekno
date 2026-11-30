/**
 * The summary's facts of a deploy that builds, from what was prepared before
 * its session (specs/016-build-from-source, contracts/cli.md CL5, "Facts";
 * FR-017, FR-072 to FR-072c): the inputs of `pack/facts.ts`'s one pure
 * function, gathered from step 3's reading (`ops/deploy-build-read.ts`),
 * pass 1 of each folder sent, the uncommitted-changes fact, this machine's
 * history and what `agreed.json` keeps of the notes. No sentence is made
 * here: the screens of phase 4 draw each fact by its id (T141). Step 1b adds
 * each build's secrets, and for H7 what the latest accepted deploy listed of
 * them and the fingerprints this machine's store holds now, never a value.
 * Step 2 adds each Railpack build's facts (railpack/facts.ts, T238): I9 and
 * I10 after the rows said once, I14 before the warnings of names not given
 * (board `BuildRailpack`: I14, then I16), and I12, I13 or I30 after the notes.
 */
import { realpathSync } from "node:fs"
import { dirname, sep } from "node:path"

import { currentSecrets, verifySecret } from "@workspace/core"

import type { Team } from "../cli/context"
import {
  factsOf,
  type Facts,
  type FactsBuild,
  type FactsFolder,
} from "../pack/facts"
import { limitsOf } from "../pack/limits"
import { notesKept } from "../profile/agreed"
import type { Server } from "../profile/profile"
import { hasNodeLockfile, railpackFacts } from "../railpack/facts"
import { readKeptPlans } from "../railpack/kept-plans"
import { sanitize } from "../server/sanitize"
import { gitTop } from "../settings/build-reach"
import type { Settings, SettingsRead } from "../settings/types"
import type { BuildLine } from "../shared/build-lines"
import {
  latestAcceptedBuilds,
  latestAcceptedDeploy,
  latestAcceptedListed,
} from "../shared/history-builds"
import { type Group, packKeyOf } from "./deploy-build-read"
import type { PlannedRailpack } from "./deploy-railpack"

/** The summary's row of one build (`pack/facts.ts`), but its folder and key. */
function factsBuildOf(
  group: Group,
  railpack: string | undefined
): Omit<FactsBuild, "folder" | "key"> {
  const { first } = group
  return {
    services: group.members.map(({ service }) => service),
    dockerfile: first.dockerfile,
    // Step 2: B9's Railpack row names its version, the pin's (T239).
    ...(first.builder === "railpack" && railpack !== undefined
      ? { railpack }
      : {}),
    network: first.network === "none" ? "none" : "internet",
    args: first.reads.args,
    notGiven: first.reads.notGiven.map((line) =>
      line.id === "B19"
        ? { name: line.name, why: "secret", listed: line.secrets }
        : line.id === "I16"
          ? { name: line.name, why: "railpack" }
          : { name: line.name, why: line.id === "B16" ? "builder" : "reserved" }
    ),
    onlyApp: group.members.flatMap(({ reads }) =>
      reads.onlyApp === null
        ? []
        : [{ service: reads.onlyApp.service, names: reads.onlyApp.names }]
    ),
    unpinned: first.unpinned,
    taken: first.taken,
    secrets: first.reads.secrets,
    // B8's advice keeps the paths already there (2026-12-01): read from the file, cleaned before a person is shown them.
    include: (first.settings.include ?? []).map((path) => sanitize(path)),
  }
}

/**
 * The fingerprint of each secret's newest value in this machine's store,
 * verified against the team list, by name (H7): what a deploy from here
 * would list of it, unless another machine set it since. A store that cannot
 * be read gives none, and H7 is left out.
 */
function hashesHere(
  team: Pick<Team, "trust" | "store">,
  server: Server,
  app: string
): Map<string, string> {
  const hashes = new Map<string, string>()
  try {
    const where = { trust: team.trust, serverId: server.serverId, app }
    const current = currentSecrets({
      ...where,
      ...team.store.secrets(server.serverId, app),
    })
    for (const record of current.secrets) {
      const checked = verifySecret({ ...where, record })
      if (checked.ok) hashes.set(checked.value.name, checked.value.hash)
    }
  } catch {
    // Nothing read from the store: no reason is drawn from it.
  }
  return hashes
}

/**
 * B2's values when the folder sent is above the settings file's folder: the
 * root as the file writes it, and whether it is the top of its git
 * repository; null for B1.
 */
function aboveOf(
  read: SettingsRead,
  root: string,
  written: string
): { root: string; top: boolean } | null {
  const folder = realpathSync(dirname(read.path))
  if (folder === root || !folder.startsWith(`${root}${sep}`)) return null
  const top = gitTop(folder)
  return { root: written, top: top !== undefined && realpathSync(top) === root }
}

/** The built services zekno gives `PORT` to match their port (B11; FR-072a): with a port, and no `PORT` of their own. */
const portsGiven = (settings: Settings) =>
  settings.services.flatMap(([service, each]) =>
    each.build !== undefined &&
    each.port !== undefined &&
    !(each.plain ?? []).some(([name]) => name === "PORT") &&
    !(each.secrets ?? []).includes("PORT")
      ? [{ service, port: each.port }]
      : []
  )

/**
 * The facts of the deploy's builds (CL5): one folder sent for each pack, as
 * `createPacks` tells them apart, in the order its first build comes in the
 * file; `pack/facts.ts` orders them by their builds' keys (D5). `bases`:
 * each group's base key, in the groups' order. What the notes B8 and B20
 * said before comes from `agreed.json` (D4), which B21 follows too (CL5).
 */
export function buildFacts(input: {
  home: string
  team: Pick<Team, "trust" | "store">
  server: Server
  app: string
  read: SettingsRead
  groups: readonly Group[]
  bases: readonly string[]
  uncommitted: boolean
  fresh: boolean
  /** The version of Railpack that plans the Railpack builds (step 2). */
  railpack?: string
  /** Each group's Railpack plan, in the groups' order; undefined for a Dockerfile build (step 2). */
  planned?: readonly (PlannedRailpack | undefined)[]
}): Facts {
  const { team, server, app, read } = input
  const folders: FactsFolder[] = []
  const places = new Map<string, number>()
  const builds = input.groups.map((group, at): FactsBuild => {
    const { walk, settings } = group.first
    const pack = packKeyOf(walk)
    let folder = places.get(pack)
    if (folder === undefined) {
      folder = folders.length
      places.set(pack, folder)
      folders.push({
        root: walk.root,
        above: aboveOf(read, walk.root, settings.root ?? "."),
        walk,
        limits: limitsOf(walk),
      })
    }
    return {
      ...factsBuildOf(group, input.railpack),
      folder,
      key: input.bases[at]!,
    }
  })
  const facts = factsOf({
    server: server.name,
    app,
    file: read.shown,
    folders,
    builds,
    port: portsGiven(read.settings),
    uncommitted: input.uncommitted,
    fresh: input.fresh,
    history: latestAcceptedBuilds(team, server, app),
    kept: notesKept(input.home, server.serverId, app),
    ...(input.groups.some(({ first }) => first.reads.secrets.length > 0)
      ? {
          listed: latestAcceptedListed(team, server, app) ?? [],
          hashes: hashesHere(team, server, app),
        }
      : {}),
  })
  return withRailpack(facts, input)
}

/** The facts with each Railpack build's (T238): I9 and I10, I14 before the first name not given (I16, B16, B17), and the reasons after the notes. */
function withRailpack(
  facts: Facts,
  input: Parameters<typeof buildFacts>[0]
): Facts {
  const { team, server, app, railpack } = input
  const builds = input.groups.flatMap(({ members, first }, at) => {
    const made = input.planned?.[at]
    return made === undefined
      ? []
      : [
          {
            services: members.map(({ service }) => service),
            plan: { ...made.plan, images: made.builder.images },
            info: made.info,
            start: first.settings.start ?? null,
            lockfile: hasNodeLockfile(first.walk.entries),
          },
        ]
  })
  if (builds.length === 0 || railpack === undefined) return facts
  const made = railpackFacts({
    server: server.name,
    version: railpack,
    builds,
    history: latestAcceptedDeploy(team, server, app),
    kept: readKeptPlans(input.home, server.serverId, app),
  })
  // Before the first name a build is not given: I16, or B16 and B17 as a Railpack build says them too (S3-14).
  const at = facts.warnings.findIndex(({ id }) =>
    ["I16", "B16", "B17"].includes(id)
  )
  const warnings: BuildLine[] = [...facts.warnings]
  warnings.splice(at === -1 ? warnings.length : at, 0, ...made.warnings)
  return {
    ...facts,
    rows: [...facts.rows, ...made.rows],
    warnings,
    notes: [...facts.notes, ...made.notes],
  }
}
