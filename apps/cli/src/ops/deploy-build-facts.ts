/**
 * The summary's facts of a deploy that builds, from what was prepared before
 * its session (specs/016-build-from-source, contracts/cli.md CL5, "Facts";
 * FR-017, FR-072 to FR-072c): the inputs of `pack/facts.ts`'s one pure
 * function, gathered from step 3's reading (`ops/deploy-build-read.ts`),
 * pass 1 of each folder sent, the uncommitted-changes fact, this machine's
 * history and what `agreed.json` keeps of the notes. No sentence is made
 * here: the screens of phase 4 draw each fact by its id (T141).
 */
import { realpathSync } from "node:fs"
import { dirname, sep } from "node:path"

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
import { gitTop } from "../settings/build-reach"
import type { Settings, SettingsRead } from "../settings/types"
import { latestAcceptedBuilds } from "../shared/history-builds"
import { type Group, packKeyOf } from "./deploy-build-read"

/** The summary's row of one build (`pack/facts.ts`), but its folder and key. */
function factsBuildOf(group: Group): Omit<FactsBuild, "folder" | "key"> {
  const { first } = group
  return {
    services: group.members.map(({ service }) => service),
    dockerfile: first.dockerfile,
    network: first.network === "none" ? "none" : "internet",
    args: first.reads.args,
    notGiven: first.reads.notGiven.map((line) => ({
      name: line.name,
      why:
        line.id === "B16"
          ? "builder"
          : line.id === "B17"
            ? "reserved"
            : "secret",
    })),
    onlyApp: group.members.flatMap(({ reads }) =>
      reads.onlyApp === null
        ? []
        : [{ service: reads.onlyApp.service, names: reads.onlyApp.names }]
    ),
    unpinned: first.unpinned,
  }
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
    return { ...factsBuildOf(group), folder, key: input.bases[at]! }
  })
  return factsOf({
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
  })
}
